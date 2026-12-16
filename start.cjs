const readline = require("node:readline"),
  { Writable } = require("node:stream");
if (!process.stdin.isTTY) throw Error("请用本机交互终端打开");
let hidden = false;
const out = new Writable({
  write(chunk, enc, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const rl = readline.createInterface({
  input: process.stdin,
  output: out,
  terminal: true,
  historySize: 0,
});
async function ask(s, mask = false) {
  process.stdout.write(s);
  hidden = mask;
  const answer = await new Promise((resolve) => rl.question("", resolve));
  hidden = false;
  if (mask) console.log();
  return answer.trim();
}
(async () => {
  const en = await ask("海外搜索词 > "),
    cn = await ask("知乎搜索词 > ");
  if (
    (await ask(
      "已确认知乎搜索还有至少一次限免？输入 y 继续，其他回答退出 > ",
    )) !== "y"
  )
    return;
  const hot = await ask("同时取热榜且已确认热榜也有限免？仅 y 代表是 > ");
  process.env.MONID_API_KEY = await ask("Monid Key（隐藏输入）> ", true);
  process.env.ZHIHU_ACCESS_SECRET = await ask(
    "知乎 Access Secret（隐藏输入）> ",
    true,
  );
  rl.close();
  const result = await require("./radar.cjs").main([
    "live",
    en,
    cn,
    "--quota-checked",
    ...(hot === "y" ? ["--hot"] : []),
  ]);
  console.log(JSON.stringify(result, null, 2));
})()
  .catch(() => {
    console.error("查询未完成，请核对凭证、限免和网络。");
    process.exitCode = 1;
  })
  .finally(() => rl.close());
