const channels = [
    "YouTube",
    "TikTok",
    "Reddit",
    "X",
    "微博",
    "知乎",
    "今日头条",
  ],
  kinds = ["搜索", "详情", "评论", "字幕"];
async function gateway(key, path, data) {
  let r = await fetch("https://api.monid.ai/v1/" + path, {
    method: data ? "POST" : "GET",
    credentials: "omit",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(path === "run" ? 120000 : 26000),
  });
  let j = await r.json().catch(() => ({}));
  if (!r.ok || j.errorCode) throw Error("Monid HTTP " + r.status + "，请检查授权或额度");
  return j;
}
function free(j) {
  let p = j.price;
  if (
    !Array.isArray(j.tags) || !j.tags.includes("free") ||
    !p ||
    !/^(free|flat|flat_fee|fixed|fixed_price|per_call|per_request)$/i.test(p.type)
  )
    return false;
  let zero = (z) =>
    (z?.currency === "USD" && [0, "0", "0.00", "0.000000"].includes(z.value)) ||
    (z?.currency === "USD" && /^0\.0+$/.test(String(z.value)));
  return (
    (zero(p.amount) || (!p.amount && /^free$/i.test(p.type))) &&
    (!p.flatFee || zero(p.flatFee)) &&
    !p.tiers?.length &&
    !p.rates?.length &&
    !p.default &&
    !p.rules?.length
  );
}
function guess(j, kind) {
  let o = {};
  for (let part of ["body", "queryParams", "pathParams"]) {
    let schema = j.input?.[part] || {},
      props = schema.properties || {},
      keys = Object.keys(props);
    for (let k of keys) {
      let n = k.toLowerCase().replaceAll("_", ""),
        v;
      if (
        !kind &&
        /^(q|keyword|query|searchquery|searchterm|keywords|text|search|term)$/.test(
          n,
        )
      )
        v = "{term}";
      if (kind && /^(link|url|posturl|videourl|permalink|shareurl)$/.test(n))
        v = "{url}";
      if (kind && /^(id|awemeid|videoid|postid|tweetid)$/.test(n)) v = "{id}";
      if (/^(limit|maxresults|count|pagesize)$/.test(n)) v = 10;
      if (v === undefined && schema.required?.includes(k))
        v = props[k].default ?? "请填写";
      if (v !== undefined)
        (o[part] ??= {})[k] = props[k].type === "array" ? [v] : v;
    }
  }
  return o;
}
function fill(template, vals) {
  if (typeof template === "string")
    return template.replace(/\{(term|id|url)\}/g, (_, key) => vals[key] || "");
  if (Array.isArray(template)) return template.map((x) => fill(x, vals));
  if (template && typeof template === "object")
    return Object.fromEntries(
      Object.entries(template).map(([k, v]) => [k, fill(v, vals)]),
    );
  return template;
}
async function execute(key, c, vars) {
  let route = { provider: c.provider, endpoint: c.endpoint },
    j = await gateway(key, "inspect", route);
  if (
    !free(j) ||
    j.provider !== route.provider ||
    j.endpoint !== route.endpoint
  )
    throw Error("无法确认固定零价，已拦截");
  let input = fill(c.template, vars);
  require("./quota.cjs").reserve();
  let r = await gateway(key, "run", { ...route, input, maxCost: 0 });
  for (
    let i = 0;
    i < 60 && ["READY", "RUNNING"].includes(r.status) && r.runId;
    i++
  ) {
    await new Promise((resolve) => setTimeout(resolve, 1600));
    r = await gateway(key, "runs/" + encodeURIComponent(r.runId));
  }
  if (["READY", "RUNNING"].includes(r.status))
    throw Error("仍在运行，请查 Usage · " + r.runId);
  if (
    r.status !== "COMPLETED" ||
    r.providerResponse?.httpStatus >= 300 ||
    r.output == null
  )
    throw Error("请求没有完成，停止后续调用");
  return r;
}
function objects(root) {
  let a = [],
    seen = new Set();
  function walk(z, d) {
    if (
      d > 10 ||
      !z ||
      typeof z !== "object" ||
      seen.has(z) ||
      seen.size > 4000
    )
      return;
    seen.add(z);
    if (!Array.isArray(z)) a.push(z);
    for (let v of Object.values(z)) walk(v, d + 1);
  }
  walk(root, 0);
  return a;
}
function scalar(...v) {
  return v.find(
    (x) => (typeof x === "string" && x.trim()) || Number.isFinite(x),
  );
}
function count(...args) {
  let v = scalar(...args);
  if (v == null) return;
  let m = String(v)
    .replaceAll(",", "")
    .match(/^(-?[\d.]+)\s*([kmb万亿]?)(?: views| 播放)?$/i);
  if (m)
    return Math.round(
      +m[1] *
        ({ k: 1e3, m: 1e6, b: 1e9, 万: 1e4, 亿: 1e8 }[m[2].toLowerCase()] || 1),
    );
}
function normalize(output, src, term) {
  let out = new Map();
  for (let z of objects(output)) {
    let s = z.statistics || z.stats || z.statsV2 || z.public_metrics || z,
      meta = z.snippet || z;
    let title = scalar(
      meta.title,
      z.desc,
      z.description,
      z.full_text,
      z.text,
      z.content,
      z.title?.simpleText,
      z.title?.runs?.[0]?.text,
    );
    let id = scalar(
        z.videoId,
        z.id?.videoId,
        z.aweme_id,
        z.id_str,
        z.post_id,
        z.video_id,
        z.id,
        z.name,
      ),
      url = scalar(
        z.permalink,
        z.webVideoUrl,
        z.share_url,
        z.shareUrl,
        z.videoUrl,
        z.link,
        z.url,
      );
    if (!title || (!id && !url)) continue;
    if (src === "Reddit" && url?.startsWith("/"))
      url = "https://www.reddit.com" + url;
    if (src === "YouTube" && id)
      url = "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
    if (src === "TikTok" && id && (z.author?.uniqueId || z.author?.unique_id))
      url =
        "https://www.tiktok.com/@" +
        encodeURIComponent(z.author.uniqueId || z.author.unique_id) +
        "/video/" +
        id;
    if (src === "X" && id && !url) url = "https://x.com/i/status/" + id;
    try {
      let u = new URL(url),
        host = [
          "youtube.com",
          "tiktok.com",
          "reddit.com",
          "x.com",
          "weibo.com",
          "zhihu.com",
          "toutiao.com",
        ][channels.indexOf(src)];
      if (
        u.protocol !== "https:" ||
        !host ||
        !(
          u.hostname === host ||
          u.hostname.endsWith("." + host) ||
          (src === "X" && u.hostname === "twitter.com")
        )
      )
        continue;
      url = u.href;
    } catch {
      continue;
    }
    let raw = scalar(
      z.postedAt,
      meta.publishedAt,
      z.published_at,
      z.created_utc,
      z.createTime,
      z.create_time,
      z.created_at,
      z.timestamp,
      z.publish_time,
      z.uploadDate,
      z.published,
      z.publishedTime,
      z.publishedTimeText?.simpleText,
    );
    let date = +raw ? (+raw < 1e11 ? raw * 1000 : +raw) : Date.parse(raw);
    let v = count(
        s.viewCount,
        s.playCount,
        s.play_count,
        s.views,
        s.view_count,
        s.impression_count,
        z.views,
        z.viewCountText?.simpleText,
      ),
      l = count(
        s.likeCount,
        s.diggCount,
        s.digg_count,
        s.like_count,
        s.likes,
        z.score,
        z.ups,
        z.likes,
      ),
      c = count(
        s.commentCount,
        s.comment_count,
        s.reply_count,
        z.replies,
        z.num_comments,
        z.comments,
      ),
      f = count(
        s.collectCount,
        s.collect_count,
        s.favorite_count,
        s.bookmark_count,
        z.saves,
      );
    let row = {
      src,
      title: String(title).slice(0, 350),
      date: date || null,
      url,
      id: String(id || url),
      term,
      desc: String(
        scalar(meta.description, z.selftext, z.desc, z.full_text, z.text) || "",
      ).slice(0, 850),
      v,
      l,
      c,
      f,
      monid: true,
    };
    if (!out.has(url) || (date && v != null)) out.set(url, row);
  }
  return [...out.values()].slice(0, 15);
}

module.exports = { gateway, free, guess, execute, normalize };
