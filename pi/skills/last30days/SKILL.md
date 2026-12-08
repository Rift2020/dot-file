---
name: last30days
description: 调研一个话题最近 30 天在 X、Reddit、YouTube、Hacker News、GitHub、小红书等处的讨论，写成带出处的报告（last30days）。只在用户点名 last30days 或输入 /last30days 时用；用户没点名时不要用，也不要提议。
---

# last30days

上游装在 `$HOME/.local/share/last30days-skill/skills/last30days/`（固定在 v4.9.0）。把这个目录的绝对路径当成上游说的 `SKILL_DIR`，把里面的 `SKILL.md` 当成"宿主加载的根 SKILL.md"：先完整读它，读工具截断时分段读完，再按它的路由表读需要的 references 并照做。这个文件不存在时，告诉用户这台机器没装，然后停下。

下面几条和上游写的不一样，以这里为准：

- **什么时候用**：只在用户这一次点名时开始调研。同一场聊天里接着问这次调研的内容，按上游的追问规则用已有结果；用户没再点名，就不要开新的调研。
- **语言**：报告用中文写。上游模板里的英文固定标签（`What I learned:`、`KEY PATTERNS from the research:`）和结尾的邀请都换成中文；第一行徽章和引擎的 footer 代码块照原样复制。引语保留原文，不是中文的在后面附一句中文意思。
- **出处**：按上游 LAW 8 的 hidden-link 规则，每个来源第一次出现时写成 `[名字](URL)` 行内链接，URL 照证据原样复制。learn 的记忆整理和聊天搜索只读得到正文，链接留在正文里以后才追得到出处。
- **网页搜索**：上游说的宿主网页搜索（WebSearch）就是这里的 `web_search` 工具，读网页用 `fetch_content`。照上游用它们做预调研和补充，并在跑引擎的同一个 shell 里 `export LAST30DAYS_NATIVE_SEARCH=1`。
- **提问**：上游让用 AskUserQuestion 的地方，这里没有那个工具，直接在回复里问一句，然后停下等用户回答。
- **登录和配置**：已经配好（`~/.config/last30days/.env`）：X 和 Reddit 由引擎按配置读用户 Chrome 里的登录，用户已经同意。不要在命令里加 `--no-browser-cookies`、`FROM_BROWSER=off` 或 `REDDIT_BROWSER_CONSENT=false`；不跑 `setup` 或 `setup --install-hooks`，不改 `.env`，也不在聊天里问登录或 key。首次运行检查没有打印 `1` 时，告诉用户结果，然后停下。doctor 给的修复办法只转告用户，不自己执行。
- **小红书**：只在用户这一次提到小红书、或话题明显是中文圈的时候搜。做法：在跑 `--diagnose` 和引擎的同一个 shell 里 `export INCLUDE_SOURCES=xiaohongshu`（不要为了加小红书用 `--search`，它会把这次调研限定在列出的来源里），并把 `xiaohongshu` 加进查询计划主查询的 `sources`，检索词用中文。它靠本机的 xiaohongshu-mcp 服务和它单独的登录；`--diagnose` 的 `available_sources` 里没有它时，告诉用户服务没在跑或登录过期，其余来源照常调研。小红书的搜索结果不带日期（引擎标 `date unknown`）；笔记 ID（链接里 `/explore/` 后面那段）的前 8 位十六进制就是发布时间的 Unix 秒数，要判断新旧时换算一下，写进报告时注明是按 ID 推算的。引擎只拿到标题和赞数：要读正文、评论或图片，用 `xiaohongshu_note` 工具读和问题最相关的几篇（链接照引擎给的用）；要换关键词补搜，用 `xiaohongshu_search`。这两个工具会自己排队，一次调研大约补搜 8 次、读 15 篇为宜，更多先问用户。不要写脚本或用 curl 直接调小红书服务，也不要 import 引擎里的小红书函数。
- **只用或不用某些来源**：用户说只用某几个来源时，引擎命令加 `--search=<这几个，逗号分隔>`（小红书写 `xiaohongshu`），计划里也只写这几个；这样引擎只跑它们，不会自动补 Digg、arXiv、Techmeme、News RSS。用户说不要某个来源时，从计划的所有子查询里去掉，并写进计划的 `omit_sources`。计划里没有 `x` 时，引擎不会用用户的登录访问 X。
- **这台机器上不全的来源**：Polymarket 时通时不通；TikTok 和 Instagram 通常拿不到。引擎会在 `## Partial Coverage` 里写明，按上游规则说清覆盖不全，不要说成"没人讨论"。
