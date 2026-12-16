const { main } = require("./radar.cjs");
const line = (s) => String(s).replace(/[\r\n\x00-\x1f\x7f]/g, " ");
function show(item) {
  console.log("  " + item.src + " · " + line(item.title));
  console.log("  " + line(item.url));
  if (item.author) console.log("  来源作者 " + line(item.author));
  if (item.rank) console.log("  知乎热榜第 " + item.rank + " 名");
  if (item.excerpt) console.log("  摘要 " + line(item.excerpt));
}
main(process.argv.length > 2 ? process.argv.slice(2) : ["demo"])
  .then((d) => {
    console.log(d.mode, d.at || "");
    if (d.failed?.length) {
      console.log("未取得结果", d.failed.join("、"));
      process.exitCode = 2;
    }
    for (const p of d.pairs) {
      console.log("\n● " + p.theme);
      show(p.left);
      show(p.right);
      console.log("  可以追问 · " + p.ask);
    }
    if (!d.pairs.length)
      console.log("词表没有配出候选。请人工对照两边的素材。");
    if (d.unmatched.length) {
      console.log("\n未配对 · 留给你复查");
      d.unmatched.forEach(show);
    }
  })
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
