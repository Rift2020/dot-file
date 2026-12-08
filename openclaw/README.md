# OpenClaw（T480s）

T480s 上的 OpenClaw（2026.12.4）用来聊日常和 CS 以外的话题，CS 学习留在 learn。这里记录在它上面加了什么、为什么这样配，以及怎么更新。配置都在那台机器的 `~/.openclaw/openclaw.json`；这个目录只放可以公开的源文件和说明，不放密钥。

## 联网

| 项 | 设置 |
| --- | --- |
| 插件 | `@openclaw/exa-plugin`、`@openclaw/firecrawl-plugin`，装在 `~/.openclaw/extensions/` |
| 密钥 | `~/.openclaw/secrets/exa-key`、`firecrawl-key`（0600），登记为 file/singleValue 的 secrets provider；和 Pi 用同一个账号，共用额度 |
| 搜索 | `plugins.entries.exa.config.webSearch.apiKey` 指向 exa-key，`tools.web.search.provider: "exa"` |
| 抓取 | `plugins.entries.firecrawl.config.webFetch.apiKey` 指向 firecrawl-key，`tools.web.fetch.provider: "firecrawl"` |
| 屏蔽 | `tools.deny: ["firecrawl_search", "firecrawl_scrape"]` |

- **搜索固定成 Exa，没有回退。** 不固定时 OpenClaw 按固定顺序自动选：Firecrawl（60）排在 Exa（65）前面。Firecrawl 的搜索会把抓取用的 key 当成自己的凭据（插件里的 `getConfiguredFirecrawlFetchCredentialFallback`），所以 key 只写在抓取配置里也会被选中。固定以后，Claude 轮次和 GPT 轮次都走 Exa，不再用 Claude Code 或 OpenAI 自带的搜索。
- **抓取先在本机抓。** 本机 GET 加 Readability；遇到网络错误、非 2xx 状态或抽不出正文时，交给 Firecrawl。被 SSRF 规则拦下的网址不会交给 Firecrawl。只能接一家托管抓取服务，没有 Jina 这一层。
- **屏蔽两个工具。** Firecrawl 插件还会给模型加 `firecrawl_search` 和 `firecrawl_scrape` 两个工具，屏蔽是为了不绕过上面的分工去花 Firecrawl 额度。
- **被墙网站抓不到。** 这台机器的 DNS 给被墙域名返回污染地址，其中有一条 IPv6 `2001::1`；它属于特殊用途网段，`web_fetch` 的 SSRF 检查因此拒绝请求。这不是 fake-IP，`allowRfc2544BenchmarkRange` 管不到。

## 记忆

- 2026-12-08 从 learn 复制了一份：简介和交流偏好写成 `USER.md` 的指令，生活类主题写进 `MEMORY.md`，导入记录写在当天的 `memory/` 日记，`AGENTS.md` 加了一节讲依据标记（自述、作答、推测）和跟 learn 的分工。之后两边各管各的，不同步。
- `memory.search.store.fts.tokenizer: "trigram"`，改善中文关键词检索。改分词器后旧索引不兼容，要停掉网关再跑 `openclaw memory index --force --agent main`；网关运行时只有搜索能用。

## last30days

- **位置**：工作区的 `skills/last30days/`。包装 `SKILL.md` 的源文件是这里的 `skills/last30days/SKILL.md`，改完复制过去；上游固定在 v4.9.0，放在同目录的 `upstream/`，工作区的 `.gitignore` 忽略它。OpenClaw 找到包装的 `SKILL.md` 就不再往下找，上游自带的 `SKILL.md` 不会变成第二个 skill。
- **为什么放工作区**：Claude（claude-cli）轮次没有 `skills_read`，只能用 `read` 读 skill。当时 `tools.fs.workspaceOnly` 开着，`read` 读不到 `~/.openclaw/skills/`。放在工作区，这个开关开或关都能用；现在它是关的。
- **依赖**：mise 全局的 Go 1.27.4 只在 setup 时用到；Digg、arXiv、Techmeme、News RSS、Yahoo Finance 五个命令行工具装在 `~/.local/bin`；yt-dlp 用机器上原有的那份。
- **登录**：一律不登录。`~/.config/last30days/.env` 写了 `SETUP_COMPLETE=true`、`BROWSER_CONSENT=false`、`FROM_BROWSER=off`、`REDDIT_BROWSER_CONSENT=false`，引擎不读浏览器登录，首次检查直接通过。
- **来源现状**（2026-12-08）：Hacker News 和 GitHub（匿名接口）能用。Reddit 的匿名搜索和帖子接口都对这台的网络返回 403，只能靠 Exa 的搜索结果。YouTube 失败：原有的 yt-dlp 是 2026.10.26 版，解不了 YouTube 当前的校验。X 和小红书没配。
- **更新上游**：在 `upstream/` 里拉取新标签并检出；需要重跑 setup 时用 `mise exec go@1.27.4 -- env FROM_BROWSER=off python3 upstream/skills/last30days/scripts/last30days.py setup`，跑完 `go clean -modcache -cache`。

## 没做的事

- 小红书：同一个账号在两个网页端登录会互相踢下线。
- X 和 Reddit 登录、Exa 之后的搜索后备、Jina、视频文字版、Obsidian。
- 和 learn 的同步，以及工作区的定时提交和备份。
