const scratch = require("node:fs").mkdtempSync(require("node:path").join(require("node:os").tmpdir(),"radar-test-"));
process.env.HOME=process.env.USERPROFILE=scratch;
process.on("exit",()=>require("node:fs").rmSync(scratch,{recursive:true,force:true}));
const assert = require("node:assert/strict"),
  { main } = require("./radar.cjs");
(async () => {
  const demo = await main(["demo"]);
  assert.equal(demo.pairs.length, 3);
  await assert.rejects(main(["live", "a", "b"]));
  process.env.MONID_API_KEY = "mockM";
  process.env.ZHIHU_ACCESS_SECRET = "mockZ";
  let runs = 0,
    zh = 0;
  global.fetch = async (u, o) => {
    u = new URL(u);
    let body = JSON.parse(o.body || "{}");
    if (u.hostname === "developer.zhihu.com") {
      assert.equal(o.headers.Authorization, "Bearer mockZ");
      zh++;
      return Response.json({
        Code: 0,
        Data: {
          Items: [1, 2].map((i) => ({
            Title: "长程任务",
            Url:
              "https://www.zhihu.com/question/1234567891234567890/answer/" + i,
          })),
        },
      });
    }
    assert.equal(o.headers.Authorization, "Bearer mockM");
    if (u.pathname.endsWith("/inspect"))
      return Response.json({
        ...body,
        tags: ["free"],
        price: {
          type: "fixed",
          amount: {
            value: body.endpoint.includes("reddit") ? 0 : 1,
            currency: "USD",
          },
        },
        input: { queryParams: { properties: { q: {} } } },
      });
    assert.equal(body.maxCost, 0);
    assert.equal(body.endpoint, "/free/reddit/search");
    runs++;
    return Response.json({
      status: "COMPLETED",
      output: [
        { title: "parallel agents", permalink: "/r/example/comments/123" },
      ],
    });
  };
  const result = await main([
    "live",
    "agent",
    "智能体",
    "--quota-checked",
    "--hot",
  ]);
  assert.equal(result.pairs.length, 1);
  assert.equal(result.pairs[0].right.rank, 1);
  assert.equal(result.failed.length, 3);
  assert.equal(zh, 2);
  assert.equal(runs, 1);
  assert.equal(result.unmatched.length, 0);
  assert(!JSON.stringify(result).includes("mock"));
  console.log("PASS");
})();
