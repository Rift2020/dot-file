---
name: last30days
description: 调研一个话题最近 30 天在 YouTube、Hacker News、GitHub、Digg、arXiv、Techmeme 等处的讨论，写成带出处的报告（last30days）。只在用户点名 last30days 或输入 /last30days 时用；用户没点名时不要用，也不要提议。
---

# last30days

上游装在 `$HOME/.local/share/last30days-skill/skills/last30days/`（固定在 v4.9.0）。把这个目录的绝对路径当成上游说的 `SKILL_DIR`，把里面的 `SKILL.md` 当成"宿主加载的根 SKILL.md"：先完整读它，读工具截断时分段读完，再按它的路由表读需要的 references 并照做。这个文件不存在时，告诉用户这台机器没装，然后停下。

下面几条和上游写的不一样，以这里为准：

- **什么时候用**：只在用户这一次点名时开始调研。同一场聊天里接着问这次调研的内容，按上游的追问规则用已有结果；用户没再点名，就不要开新的调研。
- **语言**：报告用中文写。上游模板里的英文固定标签（`What I learned:`、`KEY PATTERNS from the research:`）和结尾的邀请都换成中文；第一行徽章和引擎的 footer 代码块照原样复制。引语保留原文，不是中文的在后面附一句中文意思。
- **出处**：按上游 LAW 8 的 hidden-link 规则，每个来源第一次出现时写成 `[名字](URL)` 行内链接，URL 照证据原样复制。learn 的记忆整理和聊天搜索只读得到正文，链接留在正文里以后才追得到出处。
- **网页搜索**：上游说的宿主网页搜索（WebSearch）就是这里的 `web_search` 工具，读网页用 `fetch_content`。照上游用它们做预调研和补充，并在跑引擎的同一个 shell 里 `export LAST30DAYS_NATIVE_SEARCH=1`。
- **提问**：上游让用 AskUserQuestion 的地方，这里没有那个工具，直接在回复里问一句，然后停下等用户回答。
- **登录和配置**：第一次运行的设置已经做好（`~/.config/last30days/.env`）。不读浏览器 cookie，不跑 `setup` 或 `setup --install-hooks`，不改 `.env`，也不在聊天里问 X、Reddit 登录、ScrapeCreators 或其他 key，这些用户以后统一配。首次运行检查没有打印 `1` 时，告诉用户结果，然后停下。doctor 给的修复办法只转告用户，不自己执行。
- **这台机器上不全的来源**：Reddit 的站内搜索对代理的出口 IP 返回 403，帖子要靠 `web_search` 找到的链接（上游的 `--reddit-threads`）和引擎自带的补充；Polymarket 时通时不通；TikTok 和 Instagram 通常拿不到。引擎会在 `## Partial Coverage` 里写明，按上游规则说清覆盖不全，不要说成"没人讨论"。
