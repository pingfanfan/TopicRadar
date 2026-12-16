"use strict";
const m = require("./monid.cjs");
const rules = [
  [
    "协作与反馈",
    /parallel|merged PR|feedback|long.horizon|并行|合并|长程|反馈|协作/i,
    "追踪一次返工，谁发现了问题，信息传到哪一步开始走样？",
  ],
  [
    "工作与监督",
    /oversight|clarification|interrupt|job|workplace|工作|监督|接手|提问|干预/i,
    "哪一次暂停是你特意要求的？如果它不停，会多花多少时间补救？",
  ],
  [
    "入门与实操",
    /course|tutorial|beginner|guide|入门|教程|新手|学习路线/i,
    "照着做一遍，在哪一步需要教程没提到的经验？",
  ],
  [
    "实际成本",
    /price|cost|budget|expensive|便宜|价格|预算|成本|多少钱|划算/i,
    "把时间、消耗品和后续维护也算进去，结论会变吗？",
  ],
  [
    "使用体验",
    /review|hands.on|experience|用后|体验|测评|评测|实测/i,
    "谁在什么条件下用过，换个场景还成立吗？",
  ],
  [
    "选择与取舍",
    /versus|compare|\bvs\b|对比|怎么选|哪个|推荐/i,
    "两种选择分别适合谁，什么条件下会换一个答案？",
  ],
];
function compare(rows) {
  const pairs = [],
    used = new Set();
  for (const [theme, re, ask] of rules) {
    const pick = (cn) =>
      rows.find(
        (r) =>
          (r.src === "知乎") === cn && !used.has(r.url) && re.test(r.title),
      );
    const left = pick(false),
      right = pick(true);
    if (left && right) {
      used.add(left.url);
      used.add(right.url);
      pairs.push({ theme, left, right, ask });
    }
  }
  return { pairs, unmatched: rows.filter((r) => !used.has(r.url)) };
}
async function foreign(key, src, term) {
  const route = {
    provider: "sft",
    endpoint: "/free/" + src.toLowerCase() + "/search",
  };
  const j = await m.gateway(key, "inspect", route);
  if (
    !m.free(j) ||
    j.provider !== route.provider ||
    j.endpoint !== route.endpoint
  )
    throw Error();
  const template = m.guess(j, 0),
    raw = JSON.stringify(template);
  if (!raw.includes("{term}") || raw.includes("请填写")) throw Error();
  const reply = await m.execute(key, { ...route, template }, { term });
  return m
    .normalize(reply.output, src, term)
    .slice(0, 10)
    .map(({ title, url }) => ({ src, title, url }));
}
async function zh(token, term, hot) {
  const url = new URL(
    "https://developer.zhihu.com/api/v1/content/" +
      (hot ? "hot_list" : "zhihu_search"),
  );
  url.search = new URLSearchParams(
    hot ? { Limit: "20" } : { Query: term, Count: "10" },
  );
  const res = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(25000),
    headers: {
      Authorization: "Bearer " + token,
      "X-Request-Timestamp": String(Math.floor(Date.now() / 1000)),
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) throw Error();
  const j = await res.json();
  if (j.Code !== 0 || !Array.isArray(j.Data?.Items)) throw Error();
  const rows = [];
  for (const [i, o] of j.Data.Items.entries()) {
    let u;
    try {
      u = new URL(o.Url);
    } catch {
      continue;
    }
    if (
      !o.Title ||
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      !/(^|\.)zhihu\.com$/i.test(u.hostname)
    )
      continue;
    const q = u.pathname.match(/^\/question\/(\d+)/);
    rows.push({
      src: "知乎",
      title: String(o.Title).slice(0, 260),
      url: u.href,
      question: q ? "https://www.zhihu.com/question/" + q[1] : undefined,
      author: o.AuthorName,
      excerpt: String(o.ContentText || o.Summary || "").slice(0, 240),
      rank: hot ? i + 1 : undefined,
    });
  }
  return rows;
}
async function main(args) {
  if (args.length === 1 && args[0] === "demo")
    return {
      mode: "离线样例 · 2026-12-15 选取的公开素材题意，非实时榜单",
      ...compare(require("./demo.json")),
    };
  const [mode, en, cn, quota, opt] = args;
  if (
    mode !== "live" ||
    !en?.trim() ||
    !cn?.trim() ||
    en.length > 100 ||
    cn.length > 100 ||
    quota !== "--quota-checked" ||
    (opt && opt !== "--hot") ||
    args.length > 5
  )
    throw Error(
      "用法见 README。先运行 node radar.cjs demo。实时模式须核对知乎限免余量。",
    );
  const { MONID_API_KEY: k, ZHIHU_ACCESS_SECRET: z } = process.env;
  if (!k || !z)
    throw Error(
      "请在本地安全配置 MONID_API_KEY 和 ZHIHU_ACCESS_SECRET。不要将密钥发送到聊天中。",
    );
  const failed = [],
    counts = {},
    seen = new Map(),
    rows = [];
  async function take(name, fn) {
    try {
      const found = await fn();
      counts[name] = found.length;
      for (const r of found) {
        let id = r.question || r.url;
        if (!seen.has(id)) {
          rows.push(r);
          seen.set(id, r);
        } else if (r.rank && !seen.get(id).rank) {
          seen.get(id).rank = r.rank;
        }
      }
    } catch {
      failed.push(name);
    }
  }
  await take("知乎搜索", () => zh(z, cn, false));
  if (failed.length)
    throw Error("知乎搜索失败，检查网络、密钥、权限及剩余限免次数。已停止。");
  if (opt) await take("知乎热榜", () => zh(z, cn, true));
  await Promise.all(
    ["Reddit", "YouTube", "TikTok", "X"].map((s) =>
      take(s, () => foreign(k, s, en)),
    ),
  );
  return {
    mode: "实时查询",
    at: new Date().toISOString(),
    counts,
    failed,
    notice: "仅按标题粗配。未匹配条目交给 Agent 复查。失败来源不补假数据。",
    ...compare(rows),
  };
}
if (require.main === module)
  main(process.argv.slice(2))
    .then((x) => {
      console.log(JSON.stringify(x, null, 2));
      if (x.failed?.length) process.exitCode = 2;
    })
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
module.exports = { compare, main };
