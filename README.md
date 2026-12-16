# TopicRadar · 选题雷达

把一条海外讨论和一道知乎问题放在一起，看看你能多讲哪段亲身经历。

**[下载源码 ZIP](https://github.com/pingfanfan/TopicRadar/archive/refs/heads/main.zip)　·　[实测过程与两张截图](docs/experiment.md)　·　[查看离线输出](docs/result.json)　·　[Agent 指令](SKILL.md)**

## 只想搜海外资料？

[用自己的 Monid 密钥查一个或多个平台](docs/monid.md)，无需知乎授权。支持 CLI 和 Node 函数。默认最多提交 1 个搜索任务，支持自设 0–4 次上限。先用下面的命令离线试一下。

```sh
node social.cjs "DeepSeek V4.1 1214" 0
```

## 先看看它能找到什么

| 海外线索 | 知乎问题 | 留给作者的一问 |
| --- | --- | --- |
| [Claude Code 会主动停下来问](https://x.com/AnthropicAI/status/2024210048516575324) | [今年怎么向朋友介绍工作？](https://www.zhihu.com/question/2113717825311462390) | 哪一次暂停是你特意要求的？ |
| [并行编程，写代码反而容易](https://www.reddit.com/r/claude/comments/1yjrhk5/3800_merged_prs_in_nine_weeks_with_parallel/) | [长任务靠模型还是反馈？](https://www.zhihu.com/question/2077824745517617230) | 一条报错传到哪一层变了样？ |
| [30 分钟入门教程](https://www.youtube.com/watch?v=AOfogJZ70OQ) | [Agent 学习路线怎么选？](https://www.zhihu.com/question/1979245388159537776) | 你在哪一步卡了半天，教程里却一带而过？ |

这些是 2026 年 12 月 15 日实测后挑出的公开例子，标题做了中文转述。没有实时查询也能试。

## 第一次用，先别申请密钥

下载并解压，用 Claude Code、Codex 等能运行本地命令的 Agent 打开文件夹，发这段话。

> 请读这个目录的 SKILL.md，先运行离线演示。挑两组值得回答的问题，附原文链接。说说已有材料讲了什么，再问我一个只有我能回答的问题。先别写稿。

也可以自己在这个目录打开终端，用 Node.js 20 或更新版本直接运行。无需 npm install。

```sh
node cards.cjs
```

这会显示三张选题卡。想改成自己的案例，可以把 [demo.json](demo.json) 复制一份备份，替换工作副本里的标题和链接后重跑。src 写“知乎”或其他来源名。用 `node radar.cjs demo` 可获得供 Agent 读取的 JSON。按标题词表初配，剩下的保存在 unmatched，交给人或 Agent 复查。词表在 [radar.cjs](radar.cjs) 开头。

## 换成你正在写的题

需要两个平台各自的凭证，保存在自己电脑上。不要贴进对话、Issue 或仓库。

1. 在 [Monid](https://app.monid.ai/) 申请 API Key。程序尝试 Reddit、YouTube、TikTok 和 X 的指定搜索路径，先核价，再用 maxCost=0 请求。未确认零价、无权限或不可用的来源会跳过。
2. 在 [知乎数据开放平台](https://developer.zhihu.com/profile) 申请 Access Secret，在用量统计中核对搜索和热榜各自剩余的限免次数。[计费说明](https://developer.zhihu.com/docs?key=billing_price)。脚本不能自动核实余额，限免用完可能扣费。只想免费体验时，没有余量就用离线版。
3. 在本机终端运行 `node start.cjs`，按提示填中英文检索词和密钥。密钥隐藏输入，仅在本次进程中使用。联网会向各自平台发送检索词，别输入私密材料。

已有安全环境变量 MONID_API_KEY 和 ZHIHU_ACCESS_SECRET 的用户，核实额度后可以运行下面任一条。每条都会发起新查询。

```sh
node cards.cjs live "electric car winter range" "电动车冬季续航" --quota-checked
node radar.cjs live "Claude Code" "AI Agent" --quota-checked --hot
```

第一条显示选题卡，第二条输出 JSON 并额外取热榜。每次知乎搜索最多 10 条，--hot 另取前 20 条。每个海外来源最多一次搜索，另有价格检查和状态轮询。同一知乎问题保留首条结果，如同时上榜会补充名次。程序本身不调用写稿模型，Agent 套餐和用量按你自己的设置计算。

## 怎么判断结果靠不靠谱

- 打开两边原文，核对人、时间、条件和数字。相关性不代表互相印证。
- 看 failed 和 unmatched。部分来源失败时 CLI 退出码为 2，仍返回可用结果。退出码 1 表示查询未完成。
- 运行 `node test.cjs` 做离线自检。测试使用模拟响应，涵盖重复问题合并、热榜名次保留、价格拦截和部分失败。可运行 `node radar.cjs demo` 与 [结果样本](docs/result.json) 对照。
- 采集截图来自原型 Mac App。本仓库提供可独立使用的 Agent 指令和命令行源码。独立版已验证离线回放与模拟请求，尚未用两个真实账号完成整轮联网验证。

## 许可

原创代码和说明采用 [MIT](LICENSE)。原帖、平台标识与截图中的第三方内容归各自权利人。请遵守数据来源的使用条款。欢迎提交不含密钥、私人记录的改进建议和新词表。

**[多源搜索示例和使用方法](docs/deepseek-example.md)** · 免密钥查 Hacker News 和 GitHub，授权后可同时查知乎搜索和热榜。
