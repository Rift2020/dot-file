# OpenClaw（T480s）

T480s 上的 OpenClaw（2026.12.5）用来聊日常和 CS 以外的话题，CS 学习留在 learn。这里记录在它上面加了什么、为什么这样配，以及怎么更新。配置都在那台机器的 `~/.openclaw/openclaw.json`；这个目录只放可以公开的源文件和说明，不放密钥。

## 联网

| 项 | 设置 |
| --- | --- |
| 插件 | `@openclaw/exa-plugin`、`@openclaw/firecrawl-plugin`，装在 `~/.openclaw/extensions/` |
| 密钥 | `~/.openclaw/secrets/exa-key`、`firecrawl-key`（0600），登记为 file/singleValue 的 secrets provider；和 Pi 用同一个账号，共用额度 |
| 搜索 | `plugins.entries.exa.config.webSearch.apiKey` 指向 exa-key，`tools.web.search.provider: "exa"` |
| 抓取 | `plugins.entries.firecrawl.config.webFetch.apiKey` 指向 firecrawl-key，`tools.web.fetch.provider: "firecrawl"` |
| 屏蔽 | `tools.deny: ["firecrawl_search", "firecrawl_scrape"]` |
| 代理 | `tools.web.fetch.useTrustedEnvProxy: true`；网关服务的环境里有 `HTTP(S)_PROXY=http://127.0.0.1:7890`（mihomo 的混合端口，按规则分流）和 `NO_PROXY=localhost,127.0.0.1,::1` |

- **搜索固定成 Exa，没有回退。** 不固定时 OpenClaw 按固定顺序自动选：Firecrawl（60）排在 Exa（65）前面。Firecrawl 的搜索会把抓取用的 key 当成自己的凭据（插件里的 `getConfiguredFirecrawlFetchCredentialFallback`），所以 key 只写在抓取配置里也会被选中。固定以后，Claude 轮次和 GPT 轮次都走 Exa，不再用 Claude Code 或 OpenAI 自带的搜索。
- **抓取先在本机抓。** 本机 GET 加 Readability；遇到网络错误、非 2xx 状态或抽不出正文时，交给 Firecrawl。被 SSRF 规则拦下的网址不会交给 Firecrawl。只能接一家托管抓取服务，没有 Jina 这一层。
- **屏蔽两个工具。** Firecrawl 插件还会给模型加 `firecrawl_search` 和 `firecrawl_scrape` 两个工具，屏蔽是为了不绕过上面的分工去花 Firecrawl 额度。
- **被墙网站经 mihomo 的本地端口抓。** 系统 DNS 交给 mihomo（`127.0.0.1:1053`），它给被墙域名返回的是污染地址，其中 AAAA 记录是 `2001::1`（特殊用途网段）。浏览器和 curl 不受影响：TUN 从 TLS 握手里认出域名，再按规则走代理。`web_fetch` 却要在连接前自己解析域名、检查 IP，看到 `2001::1` 就拒绝。这不是 fake-IP，`allowRfc2544BenchmarkRange` 管不到。现在 `web_fetch` 把请求交给 mihomo 的混合端口 7890，域名由 mihomo 按规则解析，它自己只做主机名检查。
  - **变量放在哪**：写在 `~/.config/systemd/user/openclaw-gateway.service.d/web-fetch-proxy.env`，由同目录的 `web-fetch-proxy.conf` 用 `EnvironmentFile=` 读入。不放进 `openclaw.json` 的 `env.vars`，因为 OpenClaw 把代理变量当成危险变量，校验能通过，运行时却直接丢掉。也不直接写成 `Environment=`，否则 doctor 会报 "embeds proxy environment values"。目录和两个文件要设成只有自己能读写（700 和 600）：这台机器的 umask 是 002，新建的目录和文件默认组内可写，`openclaw update` 发现服务定义目录组内可写，会拒绝刷新服务定义，整次升级也就不做了。
  - **影响范围**：网关本身和它启动的子进程（Claude CLI、exec 跑的命令）都会读到这些变量，出站请求改从 mihomo 的混合端口进。走哪条线路仍由 mihomo 的规则决定，只是入口换了。mihomo 的端口变了，要同步改这个文件。
  - **别用 7892 和 7893**：那是给 Chrome 的两个专用监听，分别固定走代理节点和直连，不看规则。
  - **代价**：域名交给代理解析后，`web_fetch` 不再按解析出的 IP 拦内网，所以解析到局域网地址的公网域名能被抓到。`localhost` 和直接写内网 IP 的网址仍会被拦。
  - **撤销**：删掉这两个文件，运行 `systemctl --user daemon-reload` 和 `openclaw config set tools.web.fetch.useTrustedEnvProxy false`，再重启网关。

## 记忆

- 2026-12-08 从 learn 复制了一份：简介和交流偏好写成 `USER.md` 的指令，生活类主题写进 `MEMORY.md`，导入记录写在当天的 `memory/` 日记，`AGENTS.md` 加了一节讲依据标记（自述、作答、推测）和跟 learn 的分工。之后两边各管各的，不同步。
- `memory.search.store.fts.tokenizer: "trigram"`，改善中文关键词检索。改分词器后旧索引不兼容，要停掉网关再跑 `openclaw memory index --force --agent main`；网关运行时只有搜索能用。

## last30days

- **位置**：工作区的 `skills/last30days/`。包装 `SKILL.md` 的源文件是这里的 `skills/last30days/SKILL.md`，改完复制过去；上游固定在 v4.9.0，放在同目录的 `upstream/`，工作区的 `.gitignore` 忽略它。OpenClaw 找到包装的 `SKILL.md` 就不再往下找，上游自带的 `SKILL.md` 不会变成第二个 skill。
- **为什么放工作区**：Claude（claude-cli）轮次没有 `skills_read`，只能用 `read` 读 skill。当时 `tools.fs.workspaceOnly` 开着，`read` 读不到 `~/.openclaw/skills/`。放在工作区，这个开关开或关都能用；现在它是关的。
- **依赖**：
  - mise 全局的 Go 1.27.4 只在 setup 时用到。
  - Digg、arXiv、Techmeme、News RSS、Yahoo Finance 五个命令行工具装在 `~/.local/bin`。
  - yt-dlp 用机器上原有的那份（`~/.venvs/ytdlp`）。2026-12-08 升到 2026.12.06，并装上 yt-dlp-ejs。`~/.config/yt-dlp/config` 让它用 node 解 YouTube 的 JS 校验，但引擎调用 yt-dlp 时带 `--ignore-config`，不读这个文件。
- **登录**：一律不登录。`~/.config/last30days/.env` 写了 `SETUP_COMPLETE=true`、`BROWSER_CONSENT=false`、`FROM_BROWSER=off`、`REDDIT_BROWSER_CONSENT=false`，引擎不读浏览器登录，首次检查直接通过。
- **YouTube**：同一个 `.env` 里还有 `LAST30DAYS_YT_PLAYER_CLIENT=`（空值）。引擎默认强制 yt-dlp 用 android 客户端，这个客户端现在拿不到 YouTube 的视频格式，整次搜索都会失败。留空就由 yt-dlp 自己挑客户端，这是上游给的开关。
- **来源现状**（2026-12-08）：
  - Hacker News 和 GitHub（匿名接口）能用。
  - YouTube 能用：搜索、评论、字幕都取到了，测试时 6 个视频都有字幕。
  - Reddit 的匿名搜索和帖子接口都对这台的网络返回 403，只能靠 Exa 的搜索结果。
  - X 和小红书没配。
- **更新上游**：在 `upstream/` 里拉取新标签并检出；需要重跑 setup 时用 `mise exec go@1.27.4 -- env FROM_BROWSER=off python3 upstream/skills/last30days/scripts/last30days.py setup`，跑完 `go clean -modcache -cache`。

## 升级

- **怎么升**：用 `openclaw update`。2026.12.5 起新版本装在 `~/.openclaw/git-install/releases/` 下，`git-install/openclaw` 这个链接指向当前版本。网关服务和命令行都经 `~/.openclaw/git-install/openclaw-launcher.mjs` 启动。`~/.openclaw/tools/` 里的 npm 包停在 2026.12.4，不再更新。
- **命令行入口**：安装器写的 `~/.openclaw/bin/openclaw`（`~/.local/bin/openclaw` 链接到它）原来直接调用这个 npm 包，所以升级后还报旧版本号。2026-12-08 改成经启动器运行，旧脚本留作 `openclaw.pre-2026.12.5`。
- **升级前**：确认网关服务的 drop-in 目录只有自己可写（见上面"联网"一节），否则更新程序会拒绝刷新服务定义，整次升级不做。

## 没做的事

- 小红书：同一个账号在两个网页端登录会互相踢下线。
- X 和 Reddit 登录、Exa 之后的搜索后备、Jina、视频文字版、Obsidian。
- 和 learn 的同步，以及工作区的定时提交和备份。
- mihomo 的 DNS 设置：没改成让整台机器的国外域名走代理解析，只给 OpenClaw 的 `web_fetch` 换了入口。
