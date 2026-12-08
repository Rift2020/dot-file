---
name: last30days
description: 调研一个话题最近 30 天在 Reddit、YouTube、Hacker News、GitHub 等处的讨论，写成带出处的报告（last30days）。只在用户点名 last30days 或输入 /last30days 时用；用户没点名时不要用，也不要提议。
---

# last30days

上游装在这个 SKILL.md 所在目录下的 `upstream/skills/last30days/`，在这台机器上就是 `/home/ds/.openclaw/workspace/skills/last30days/upstream/skills/last30days/`（固定在 v4.9.0）。把这个绝对路径当成上游说的 `SKILL_DIR`，把里面的 `SKILL.md` 当成"宿主加载的根 SKILL.md"：用 `read` 先完整读它，被截断时按 offset 分段读完，再按它的路由表读需要的 references 并照做。上游的 `SKILL.md` 不存在时，告诉用户这台机器没装，然后停下。

下面几条和上游写的不一样，以这里为准：

- **什么时候用**：只在用户这一次点名时开始调研。同一场聊天里接着问这次调研的内容，按上游的追问规则用已有结果；用户没再点名，就不要开新的调研。
- **跑命令**：上游的 shell 命令都用 `exec` 跑。每次 `exec` 是新的 shell，变量不跨调用保留，所以每条引擎命令前都带上 `LAST30DAYS_PYTHON=…`、`SKILL_DIR=…` 和 `LAST30DAYS_NATIVE_SEARCH=1`。引擎调研要几分钟：用 `awaitResults: true`、`timeoutSeconds: 900` 等它跑完，同一个调研不要再开第二次。
- **语言**：报告用中文写。上游模板里的英文固定标签（`What I learned:`、`KEY PATTERNS from the research:`）和结尾的邀请都换成中文；第一行徽章和引擎的 footer 代码块照原样复制。引语保留原文，不是中文的在后面附一句中文意思。
- **出处**：按上游 LAW 8 的 hidden-link 规则，每个来源第一次出现时写成 `[名字](URL)` 行内链接，URL 照证据原样复制。以后翻聊天记录时，链接在正文里才追得到出处。
- **网页搜索**：上游说的宿主网页搜索（WebSearch）就是这里的 `web_search` 工具，读网页用 `web_fetch`。照上游用它们做预调研和补充。`web_fetch` 报错的网址不要反复重试，改用搜索结果里看得到的内容。
- **提问**：上游让用 AskUserQuestion 的地方，直接在回复里问一句，然后停下等用户回答。
- **登录和配置**：这台机器不登录 X、Reddit 和小红书，也不读任何浏览器 cookie；`~/.config/last30days/.env` 已写好 `SETUP_COMPLETE=true`、`FROM_BROWSER=off` 和 `REDDIT_BROWSER_CONSENT=false`，这是用户的决定。不跑 `setup` 或 `setup --install-hooks`，不改 `.env`，不在聊天里问登录、key 或 ScrapeCreators 注册，也跳过上游首次运行后补问的这些步骤。首次运行检查没有打印 `1` 时，告诉用户结果，然后停下。doctor 给的修复办法只转告用户，不自己执行。
- **来源**：查询计划里不放 `x`。不搜小红书；用户问到时，说这台机器没配小红书。
- **Reddit**：Reddit 拒绝这台机器所在网络的匿名访问（搜索和帖子接口都返回 403），引擎会自动跳过 Reddit；`--reddit-threads` 也补不回帖子，不要传它。需要 Reddit 上的讨论时，用 `web_search` 搜（查询里带 reddit），只引用搜索结果里看得到的内容，并在报告里写明 Reddit 部分只来自网页搜索。
- **只用或不用某些来源**：用户说只用某几个来源时，引擎命令加 `--search=<这几个，逗号分隔>`，计划里也只写这几个；这样引擎只跑它们，不会自动补 Digg、arXiv、Techmeme、News RSS。用户说不要某个来源时，从计划的所有子查询里去掉，并写进计划的 `omit_sources`。
- **这台机器上不全的来源**：X 没登录；Reddit 见上一条；TikTok 和 Instagram 通常拿不到；Polymarket 时通时不通；YouTube 靠本机的 yt-dlp，引擎报它出错时照实说明，修复办法只转告用户。引擎会在 `## Partial Coverage` 里写明，按上游规则说清覆盖不全，不要说成"没人讨论"。
