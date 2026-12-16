# 用自己的 Monid 免费接口查资料

在 [Monid](https://app.monid.ai/) 申请个人密钥。只在本机使用。没有知乎授权也能查。Node.js 20+，无需 npm install。

**先试零次调用**，检查输出结构，不联网，无需密钥。

```sh
node social.cjs "DeepSeek V4.1 1214" 0
```

**只搜一个平台**。在 Mac 的 zsh 里进入解压后的项目目录，执行下面这段。在隐藏提示中粘贴密钥。小括号让环境变量在命令完成后随子进程退出。

```zsh
(
  read -rs 'MONID_API_KEY?Monid Key > ' || exit 1
  echo
  export MONID_API_KEY
  node social.cjs "DeepSeek V4.1 1214" 1 Reddit
)
```

要查四个平台，把上面的 node 那一行换成下面这一行。确认自己的剩余额度足够再执行。

```sh
node social.cjs "DeepSeek V4.1 1214" 4 Reddit,YouTube,TikTok,X
```

**在 Agent 或 Node 项目里调用**。宿主通过本机安全环境变量 MONID_API_KEY 提供授权，别把密钥发给 Agent 或放在前端网页里。

```js
const { searchSocial } = require("./social.cjs");
async function collect(term) {
  const { groups } = await searchSocial({
    term, platforms: ["YouTube", "Reddit"], limit: 2
  });
  return groups; // 每组有 name、rows，跳过或失败时另有 error
}
```

想同时查知乎可使用 [双平台模式](../README.md)。只用公开来源可以运行 `node research.cjs "DeepSeek V4.1 1214" --web-only`。

## 如何限制调用

- [Monid 免费说明](https://monid.ai/lp/free-social-api)在 2026-12-16 列出 Reddit、TikTok 和 YouTube 合计每小时 50 次、每天 200 次，所有免费工具合计每天 300 次。X 单独核价，不保证持续开放。以你的账户和最新说明为准。
- limit 限制本轮搜索任务数，默认 1，范围 0–4。按给定顺序去重。每个来源仅尝试一次，另有核价和状态轮询。attempted 为进入二次核价的次数，可能多于实际提交数。
- 只对指定 /free/ 路径运行，先后两次检查免费标签、固定零价及路径，提交时指定 maxCost 为 0。未确认零价就跳过。限流、授权失败或网络异常时停止后续搜索，不切换付费接口。
- 本仓库 social、radar、cards、start 共用本机计数。每次提交前在 ~/.topicradar/social-usage.json 留一个时间戳，过去 60 分钟最多 50 次，过去 24 小时最多 200 次。只记时间，不记密钥、查询或结果。失败也占本地一次。记录损坏或并发冲突时停止。
- 该计数无法读取账户真实余额，不能覆盖其他设备、桌面 App、其他工具或其他免费接口。知乎也有单独配额。额度不明请用零次模式或离线演示。不要把个人密钥部署成共享代理。
- 离线测试用 `node test-social.cjs`，不消耗免费次数。

## 一次实际检索

2026 年 12 月 16 日，桌面端用 DeepSeek V4.1 1214 搜到了 YouTube 10 条、TikTok 10 条、Reddit 9 条和 X 10 条。举例见 [YouTube 本地运行演示](https://www.youtube.com/watch?v=vg1mbIZEVz4)、[TikTok 同提示词对照](https://www.tiktok.com/@sky.wav/video/7719512661548961046)、[Reddit 模型对比](https://www.reddit.com/r/DeepSeek/comments/1ykm1gd/) 和 [DeepSeek 发布帖](https://x.com/deepseek_ai/status/2132452693746864478)。这 39 条是搜索命中数，可能有重复报道，不能当成 39 份独立评测。换用 DeepSeek V4.1 Claude Code 后，Reddit 返回 404。脚本与桌面端分开验证，以上数字仅代表桌面端的这次记录。
