# Pi 个人配置

配置用于日常聊天、代码任务和纯文本 / Markdown 工作交付，以自然语言区分任务，不实现三套模式或权限切换。

## 文件与设置

| 文件 | 用途 |
| --- | --- |
| `settings.json` | 可跨机器同步的偏好：项目信任、界面、上下文压缩、默认模型、轮换与插件列表 |
| `web-search.json` | pi-web-access 的 Clash fake-IP 地址池兼容设置、联网工具加载方式和托管抓取兜底；不存放密钥 |
| `models.json` | 内置模型的元数据覆盖，目前把 GPT-6.1 Sol、GPT-6.2 Sol、GPT-6.2 Astra 和 GPT-6.3 Astra 的上下文窗口设为 500K（见下文）；不存放端点或密钥 |
| `claude-bridge.json` | pi-claude-bridge 的设置：不加 Claude Code 自己的系统提示预设，只发 Pi 渲染的提示（见下文） |
| `AGENTS.md` | 中文协作、简单任务直接执行、复杂任务先讨论、尊重只读要求、难以撤销的操作先确认、证据与交付约定 |
| `extensions/base-prompt.ts` | 全局扩展：替换 Pi 默认系统提示的身份句，去掉固定的“Be concise”，并告诉每个会话当天日期 |
| `extensions/prompt-export.ts` | 全局扩展：`/export-prompt` 导出最近一次实际发给模型的系统提示、工具定义和请求原文 |
| `extensions/recap.ts` | 全局扩展：仿 Claude Code，每次回复结束后在对话里补一行 `※ recap:`，一两句话说明目标、当前任务和下一步；`/recap` 开关 |
| `extensions/paste-image.ts` | 全局扩展：SSH 连到 kitty 时，`Ctrl+V` 经 kitty 读取本地剪贴板里的图片 |
| `extensions/turn-time.ts` | 全局扩展：仿 Claude Code，运行中输入框边框显示 `Working 1m 5s`，结束后在对话里补一行 `✻ Worked for 5m 26s · done 14:16`；只在终端显示，不写入会话 |
| `extensions/idle-notify.ts` | 全局扩展：仿 Claude Code，回复结束时 kitty 窗口不在焦点上、一分钟内也没切回来，就弹一条 kitty 通知（见下文） |
| `extensions/background-service-tier.ts` | 全局扩展：非交互 OpenAI 请求固定 Standard，保留手动会话保存的 Fast 开关（见下文） |
| `extensions/subagent.ts` | 全局扩展：`subagent` 工具，派几个子代理并行做事、各自交回结论；最多两层，只在前台运行，模型限 flash 和 astra；`/subagent-clean` 清理子代理目录（见下文） |
| `extensions/nvim-context.ts` | 全局扩展：发消息时自动附上 Neovim 光标所在的文件和行；`/nvim` 开关，状态栏显示 `[nvim]`；只在 macOS 上链接（见下文） |
| `extensions/xiaohongshu.ts` | 全局扩展：`xiaohongshu_search`、`xiaohongshu_note` 两个工具，经本机的 xiaohongshu-mcp 服务搜小红书、读笔记，图片按需取回；只在提到小红书或 last30days 的聊天里加载；本机所有 Pi 进程共用排队，同时最多 2 个请求；只在装了服务的机器上链接（见下文） |
| `skills/external-agents/` | 全局 skill：用户点名时把任务交给本机的 Codex（`codex exec`）或 Claude Code（`claude -p`），需要时让它们自己开子代理；`claude-progress.py` 把 Claude Code 的运行过程显示成每个子代理一行（见下文） |
| `skills/archify/` | 全局 skill：用户点名时把系统、流程或代码仓库画成可交互的图，或把这一次的回答做成一页 HTML（archify）；只在装了它的机器上链接（见下文） |
| `skills/html-page/` | 暂停使用，先由 archify 代替：用户点名时把回答做成一页 HTML（answer-me-with-html）；只在没有 archify、装了它的机器上链接（见下文） |
| `skills/last30days/`、`prompts/last30days.md` | 全局 skill 和 `/last30days` 命令：用户点名时调研一个话题最近 30 天的讨论（last30days）；只在装了它的机器上链接（见下文） |
| `link.sh` | 部署入口：合并设置、搜索配置、模型覆盖和 Claude 桥接设置，链接协作约定、扩展和 skill |
| `apply-settings.mjs` | 将仓库偏好合并到本机可写的 `settings.json`、`web-search.json`、`models.json` 与 `claude-bridge.json`，保留本机状态 |
| `test-link.mjs` | 部署、重复执行、迁移、冲突与异常处理测试 |
| `test-base-prompt.mjs` | 系统提示改写与日期的测试 |
| `test-prompt-export.mjs` | 各服务商请求格式的提取与导出测试 |
| `test-recap.mjs` | recap 的触发条件、请求内容、缓存前缀、开关、黑名单与失败处理测试 |
| `test-paste-image.mjs` | 图片粘贴的启用条件、kitten 调用、授权密码传递与失败处理测试 |
| `test-external-agents.mjs` | `claude-progress.py` 的进度行、结论、失败与被拒工具的测试（喂假的事件流，不调用 Claude） |
| `test-turn-time.mjs` | 用时格式、实时计时、结束行，以及只在终端显示的测试 |
| `test-idle-notify.mjs` | 通知转义码，以及离开、切回、中断、新一轮、关闭各种情况下发不发的测试 |
| `test-nvim-context.mjs` | 光标、选区、未保存内容、多个 Neovim 的取舍、超时、去重、开关与状态栏的测试（开临时的 Neovim，不碰正在用的） |
| `test-background-service-tier.mjs` | 验证交互保留 Fast、后台固定 Standard，以及两个扩展的加载顺序 |
| `test-subagent.mjs` | 子代理的并行与排队、追问、嵌套层数、工具档位、沙箱、中断、抖动重试、花费合计与目录清理的测试（用 Pi 的假模型，不联网） |
| `test-xiaohongshu.mjs` | 小红书工具的按需加载、结果精简、链接解析、跨进程排队与间隔、失败后停止、用量提醒、按需取图与缓存的测试（用假服务，不连小红书） |
| `.gitignore` | 使用显式白名单，避免凭据、会话、缓存和运行状态误入 Git |

`settings.json` 中由本方案设置的四项基础设置：

- `defaultProjectTrust: "always"`：默认信任项目，不弹出首次信任询问。已有显式信任决定或命令行覆盖仍遵循 Pi 自身的优先级。
- `theme: "system"`：使用终端配色。
- `tuiMode: "fullscreen"`：使用全屏界面。
- `compaction.enabled: true`：保留自动上下文压缩，阈值沿用 Pi 默认值。

后三项本身也是 Pi 1.0.4 的默认行为，在文件中写明以便理解和同步。`hideThinkingBlock: true` 隐藏对话中的思考块，不改变模型的推理强度。`branchSummary.skipPrompt: true` 让 `/tree` 跳到别处时不再询问是否总结被离开的分支，直接按不总结处理。本方案保留原生 `read`、`bash`、`edit`、`write` 工具和自动保存会话。编辑器继承 `VISUAL` / `EDITOR`，不写机器专属路径。

`retry` 把出错后的自动重试改为依次等 5、10、20、40、60 秒（Pi 默认等 2、4、8 秒，约 14 秒就放弃）。Vertex 上 Gemini 的 429 限流常持续几分钟，每次失败的请求本身也要 7–18 秒才返回，默认的重试等不到恢复。learn 的会话沿用这里的重试设置。

Pi 在界面中保存的偏好只写入本机配置，不会自动修改仓库；需要同步的改动应更新本目录的 `settings.json`，然后重新运行 `link.sh`。

## 系统提示

Pi 默认系统提示的开头是 “You are an expert coding assistant…”，规则里固定有一条 “Be concise in your responses”。这里的用途不只是编程，回答长度也交给 `AGENTS.md` 的协作约定，所以 `extensions/base-prompt.ts` 在每轮开始前做三件事：

- 把身份句换成“通用助手，帮助用户编程、学习、研究和写作”。
- 删掉 “Be concise” 这一条，其他规则保持不变。
- 增加 `<current_date>` 小节，写明本机时区的当天日期和星期。只写到日期，一天只变一次，对提示缓存影响很小；Pi 自己不提供日期。

工具列表、工具规则、Pi 文档索引、`AGENTS.md`、skills 等部分仍由 Pi 和各扩展按原样生成。不用 `SYSTEM.md` 的原因：它会连同工具列表、工具规则和文档索引一起替换掉，其他扩展写的工具说明也会消失。项目自带 `SYSTEM.md` 时只加日期，不改写。

扩展通过 `before_agent_start` 返回改写后的完整提示；会话记录里仍保存 Pi 的原始分节。Pi 升级后如果默认身份句的措辞变了，扩展不做改写，并在界面提示一次需要更新。learn 聊天和阅读线批处理也会加载这个全局扩展；learn 的整理工作会话不加载扩展，不受影响。

### 查看实际发送的提示

在会话里输入 `/export-prompt`，把本会话最近一次实际发给模型的请求导出到 `~/.cache/pi-prompt-exports/<时间>/`；也可以写 `/export-prompt <目录>` 指定位置（相对路径按当前工作目录）。导出三个文件：

- `system-prompt.md`：系统提示原文，已经包含 `base-prompt` 等扩展的改写、`AGENTS.md`、skill 清单和应用追加的内容。会话记录里存的是 Pi 改写前的分节，看实际发送内容以这里为准。
- `tools.md`：每个工具的名称、说明和参数结构，模型看到的工具说明都在这里。
- `request.json`：完整请求体，包括对话内容。

扩展只在内存里保留最近一次请求的引用，执行命令时才写文件；目录权限 0700、文件 0600，因为其中可能有记忆、规则和对话。新会话开始后要先发一条消息才能导出。支持 OpenAI（Responses 与 Chat Completions）、Anthropic 和 Google 的请求格式；`request.json` 总是原样保存。

### 会话回顾

仿 Claude Code 的 session recap。Claude Code 在终端失焦几分钟后才生成；这里不检测失焦，每次回复结束就生成，显示为对话里一行灰色的 `※ recap: …`。

- **触发条件**沿用 Claude Code：会话里至少有 3 轮用户消息，上一次回顾之后至少又有 2 轮；输入框里有草稿、还有排队的消息时跳过。生成途中发出新消息或开始新一轮，这次回顾作废。只在交互界面生成，`--print`、JSON 和 RPC 模式不生成。
- **生成方式**照 Claude Code 的做法：用当前会话的模型和完整对话，末尾追加 Claude Code 的回顾指令（另加一句：用户写中文就用中文，不超过 80 字）；thinking 跟随会话（high 及以下同档，xhigh、max 用 low），禁止调用工具，超过 400 字符截断。请求沿用主对话最近一次实际请求的系统提示和工具列表（Pi 自己只知道 base-prompt 改写前的提示），并去掉会话里记录系统提示变化的条目，前缀与主对话一致。OpenAI 的提示缓存按推理档位区分，同档才能复用主对话的缓存：2026-10-16 用约 2.8 万 token 的对话实测，high 同档回顾约 $0.006、4–9 秒，固定用 low 则整段按原价约 $0.057、4–6 秒；xhigh 同档要 11–15 秒，所以 xhigh、max 会话仍用 low，按原价计。
- **显示与保存**：回顾作为自定义条目存进会话记录，翻历史还能看到，但不会发给模型；learn 的整理也会跳过它。条目里另存了模型和用量（输入、缓存命中、输出、花费）。
- **开关**：`/recap off`、`/recap on` 或 `/recap`（切换），所有模型共用；`/recap status` 查看。状态存在 `~/.pi/agent/extensions/recap.json`，留在本机、不提交 Git，新会话、`/reload` 和重启沿用；没有这个文件时为开启。
- **模型黑名单**：`recap.ts` 里的 `EXCLUDED_MODELS`，目前是 `openai/gpt-6-astra`、`openai/gpt-6.2-astra` 和 `openai/gpt-6.3-astra`；名单里的模型无论开关如何都不生成回顾。

### 粘贴图片

Pi 自带的 `Ctrl+V` 会把剪贴板里的图片存成临时文件，再把路径插进输入框，由模型用 `read` 打开。它读的是运行 Pi 那台机器的剪贴板；通过 SSH 使用时远端没有图形界面，读不到本地截图。`extensions/paste-image.ts` 在这种情况下接管 `Ctrl+V`：

- **启用条件**：SSH 会话、终端是 kitty、不在 tmux 里（tmux 会拦下 kitty 的剪贴板请求），且 `PATH` 里有 `kitten`。用 `kitten ssh` 登录时 kitty 会在远端装好 `kitten`。条件不满足时不接管，`Ctrl+V` 仍是 Pi 自带的行为。只在交互界面生效。
- **做法**：仿 Pi 示例 `interactive-shell.ts`，先暂停界面、把终端交给 `kitten clipboard --get-clipboard`，由它经 kitty 读取本地剪贴板里的图片并转成 PNG；读完恢复界面。图片和 Pi 自带粘贴一样存成 `/tmp/pi-clipboard-<uuid>.png`，路径插进输入框。剪贴板里没有图片时只提示，文字仍用 kitty 的 `Ctrl+Shift+V` 粘贴。
- **授权**：kitty 默认在程序读取剪贴板前弹窗询问。扩展每个 Pi 进程生成一个随机密码，通过文件描述符交给 kitten，不出现在命令行参数里。kitty 弹窗时选择记住这个密码，同一个 Pi 进程之后的粘贴就不再询问；`/reload` 或重启 Pi 后会再问一次。弹窗两分钟没有回应则放弃这次粘贴。

### 空闲通知

`extensions/idle-notify.ts` 仿 Claude Code 的 “Claude is waiting for your input”，但看的是焦点，不是按键：

- **规则**：一次运行完全结束（`agent_settled`，重试、压缩和排队消息都跑完）时，如果这个 kitty 窗口不在焦点上，就计时一分钟；期间切回来或开始新一轮就取消，到点就发。结束时窗口在焦点上不发；按 Esc 中断的不发；出错停下的照发。
- **通知**：kitty 的 OSC 99 通知，标题 `Pi · <目录名>`。带 `o=unfocused`，kitty 显示前会再确认一次窗口没焦点。声音用 macOS 给 kitty 通知配的声音（系统设置 → 通知 → kitty），扩展不另外响铃。点通知回到那个窗口或标签。同一个 Pi 进程的新通知替换旧的。
- **焦点从哪来**：全屏模式下 Pi 自己打开了终端的焦点上报（`ESC[I` / `ESC[O`），但它的输入监听排在扩展前面，会把这两个信号吃掉，扩展的 `onTerminalInput` 收不到（Pi 1.5.2 `pi-tui/dist/tui-alt-screen.js` 的 `handleViewportInput`）。所以扩展直接在 `process.stdin` 上再挂一个只读的监听，不拦任何输入。
- **范围**：只在终端界面（`ctx.mode === "tui"`）生效，手机（RPC）和打印模式不受影响，也不用 `ctx.ui.notify`（它会转发到手机）。焦点上报和通知都是转义码，所以 SSH 到服务器上跑也一样，由本机 kitty 弹。非全屏模式下 Pi 不打开焦点上报，扩展当作一直有焦点，不发；tmux 默认不转发 kitty 通知，这种情况没有处理。

### Neovim 位置

`extensions/nvim-context.ts` 让 agent 知道用户正在 Neovim 里看哪里，问“这里为什么这样写”时不用再说文件和行号：

- **做法**：Neovim 启动时默认就监听一个 socket（macOS 上是 `$TMPDIR/nvim.<用户>/<随机>/nvim.<pid>.0`），不需要插件或配置。每次发消息时用 `nvim --server … --remote-expr` 问所有开着的 Neovim，约 25 ms；Neovim 停在按了一半的命令上时不会回答，300 ms 后放弃，这条消息就不附。用 Ctrl-Z 挂起的 Neovim 也能问到，因为界面和服务端是两个进程。
- **附什么**：文件、行号和选区，不附代码，agent 需要时自己读。选区要还在可视模式里才算；只选了一行里的几个字时附上这几个字。文件有未保存的修改时，再附编辑器里选中的行，没有选区就附光标上下各 20 行，最多 8,000 字符。光标在帮助、终端这类没有文件的窗口里时，用上一个窗口。
- **附哪个**：开着多个 Neovim 时取最近按过键（或刚打开）的。Pi 在 Git 仓库里启动时只认这个仓库里的文件；在家目录这类地方启动时不限。
- **怎么附**：作为单独的一条消息跟在用户的话后面，界面上是一行灰字，不改写用户的原话，因为 learn 的整理和搜索按原话读。和上次附的一样就不再附；压缩或 `/tree` 之后重新附。agent 正在回答时插进去的消息不附。
- **开关**：`/nvim on`、`/nvim off` 和 `/nvim`，`/nvim status` 查看现在会附什么。默认开，保存在本机的 `~/.pi/agent/extensions/nvim-context.json`，重启后保留。和 `/fast` 不同，已经开着的聊天也立即跟着变。开着并且有 Neovim 在运行时，状态栏显示 `[nvim]`，每 3 秒更新一次。
- **范围**：只在终端界面（`ctx.mode === "tui"`）生效。Linux 的 socket 路径不同，`link.sh` 暂时只在 macOS 上链接它。

### 子代理

`extensions/subagent.ts` 注册 `subagent` 工具：主代理把几件事分给子代理，它们在同一个 Pi 进程里同时开工，做完后各自的最后一条回复合成一条工具结果交回。工具说明要求只在用户要求用子代理时才用，平时只占一个工具说明（约 1.1k 字符，不到 300 token）。

- **从空白开始**：子代理看不到主对话，任务说明要写全。它不加载其他扩展、技能和提示词模板，只有 Pi 默认的系统提示、`AGENTS.md` 和一段"你是子代理"的说明：最后一条回复原样交给主代理，不能向用户提问，回复只写结论和依据。像 `learn video` 怎么用，由主代理写进任务。
- **模型**：只有 `flash`（`vercel-ai-gateway/deepseek/deepseek-v4.1-flash-1214`，默认，思考 high；经 Vercel 时 Pi 最高只到 high）和 `astra`（`openai/gpt-6.3-astra`，思考 high），名单在文件开头的 `MODELS`；每个任务可以另指定思考等级，模型不支持的等级由 Pi 取最接近的一档。2026-12-12 以前第二档是 `sol`（`openai/gpt-6.2-sol`，思考沿用 `modelThinkingLevels`，即 high）；那时开的子代理按编号接着问，仍用 6.2 Sol（`RETIRED`）。
- **并行**：一次调用的任务个数不限，每一层同时最多跑 4 个，其余排队。两层各用一个计数器，因为第 1 层子代理会占着名额等自己的孙代理，共用一个会卡死。
- **层数与权限**：子代理还能再派孙代理，孙代理没有这个工具，所以最多两层。只读子代理只能新建或继续只读的孙代理，旧会话也遵守这一限制。可写子代理可以选择任一档。
- **工具档位**：
  - `read`（默认）：`read`、`grep`、`find`、`ls`、`bash`，没有 `edit` 和 `write`。bash 在子代理自己的空目录里启动，套在系统沙箱里，除了这个目录和临时目录哪里都写不了，读文件和联网不受影响，适合 `git clone` 下来读源码。macOS 用自带的 `sandbox-exec`，Linux 用 bubblewrap（Debian 上 `sudo apt-get install bubblewrap`）；两样都没有时只读档的 bash 直接报错，不退回成不受限的 bash。`learn video` 也能用：它把请求交给 learn 的本机视频服务，视频库和缓存由服务写，沙箱只要连得上它的 socket（learn 的 `docs/18-video.md#视频服务`）。
  - `write`：和主代理一样的七个内置工具，不加限制，工作目录是主代理的。
  - 两档都带 pi-web-access 的 `web_search`、`fetch_content`、`get_search_content`：子代理加载主会话里注册 `web_search` 的那个扩展文件。拿不到 learn 的记忆工具，它们只注册在 learn 自己的聊天会话里。
- **追问**：每段结果开头是编号，如 `[a1 · flash max · read · 6 次工具调用]`。主代理以后把编号填进 `followUp`，就是给那个子代理追加消息，它沿用原来的模型、工具和上下文；重开 Pi 后也能接着问。
- **重试**：沿用 `retry` 设置的指数退避，但子代理每次的等待乘一个 0.5–1.5 的随机数（到 60 秒封顶后也一样），并行的子代理遇到限流不会挤在同一时刻重试；主代理的重试不变。
- **进度、中断和花费**：运行中工具结果处每秒刷新一行一个子代理（用时、工具调用次数、正在用的工具）；按 Esc 会停下所有子代理；子代理和孙代理的用量用 Pi 1.8.0 的 `pi.appendUsage` 记进主会话（每个子代理、每个模型一条 `usage` 条目，备注是 `a1` 这样的编号），计入页脚和 `/session` 总花费，`/session` 的按模型明细也把它算在实际用的模型名下（原来笼统归入 Tools/summaries）；工具结果上只剩工具和摘要自己报的用量，不会重复计算。

**存放和清理**：子代理放在 `~/.pi/agent/subagents/<主会话 id>/`，`a1.jsonl` 是会话，`a1/` 是它的独占目录。主会话目录里不多任何文件，所以 learn 的整理、搜索和备份只看到主会话里的那条工具调用和结果，看不到子代理内部。主会话没有会话文件时（`--no-session`、`-p`），子代理只在内存里，独占目录放系统临时目录，主会话结束时删掉。

- 每次启动时，主会话文件已经不存在的目录整个删掉：learn 凌晨删掉的 `/temp` 会话、手动删掉的会话，它们的子代理下一次打开 Pi 时跟着删。
- 独占目录会一直保留，以便追问时还在。`/subagent-clean` 删掉当前会话以外所有的独占目录（子会话保留，之后追问拿到的是新的空目录），并报告释放了多少。启动时总占用超过 5 GB 会提示一次。

### 外部代理（Codex、Claude Code）

`skills/external-agents/SKILL.md` 是一个 skill：用户点名 Codex、Claude Code（CC）或"外部代理"时，主代理把任务写成任务书交给本机的 CLI，需要几个子代理就在任务书里写几个，它们自己并行，最后交回一份结论。没点名时子代理仍走上面的 `subagent` 工具。平时只占 skill 清单里的一行说明，用到时才读全文。

- **怎么跑**：每次在 `~/.cache/external-agents/<随机名>/` 建运行目录，任务书、事件记录和回答都放这里，`work/` 是它的独占目录。不放 `/tmp`，因为主机的 `/tmp` 是内存盘，克隆下来的仓库会占内存。目录留着方便追问，用不着时删掉。
- **两个 CLI 的分工**（2026-11-14 在 Mac 上实测）：
  - Codex：用 ChatGPT 套餐额度，和 Pi 的 openai 模型共用一份。子代理一个一个派出，3 个各要 20 秒的活总共约 66 秒；`-c agents.max_concurrent_threads_per_session=N` 限制同时跑几个，多出来的排队。运行中看不到单个子代理的进度，事件流里只有主代理的等待。
  - Claude Code：用 Claude Pro 额度，额度小，起步每次约 2 万 token（`--safe-mode` 关掉本机插件、MCP、skills 后约 1.5 万）。子代理同时派出，同样的活约 34 秒。`claude-progress.py` 读它的 `stream-json` 事件，每个子代理开始、结束各打一行，Pi 的 bash 输出里实时可见，最后是结论、会话 id 和估算花费。套餐登录下 `claude -p` 算订阅额度，不会被当成第三方应用拦下。
- **档位**：只读档在 `work/` 里启动，能读任何文件、能联网、能连 learn 的视频服务，只能写 `work/` 和临时目录；可写档在项目目录里启动，能写项目目录。两档都写不了 `$HOME` 的其他地方，实测过。
  - Codex：`-s workspace-write -C <目录> -c sandbox_workspace_write.network_access=true`。Codex 关网时连本机的 Unix socket 也一起断，所以只读档要开网才能用 `learn video`。
  - Claude Code：`--settings` 打开它自己的 bash 沙箱（`allowUnsandboxedCommands: false`，所有域名、所有本机 socket），`--allowedTools` 放行读工具、Bash、子代理和联网工具；只读档用 `dontAsk` 并去掉编辑工具，可写档用 `acceptEdits`。不能用 `--add-dir`：加进来的目录在沙箱里会变成可写。`dontAsk` 下沙箱的自动放行不算授权，Bash 要写进 `--allowedTools`。
- **learn 聊天与 ultra**（2026-11-14 在 Mac 的 learn 终端聊天里实测，`/temp` 会话）：主模型都先读 skill 再照做。让 Codex 开 2 个子代理读两个文件 90 秒、让 Claude Code 开 2 个 45 秒，结果都对，Claude Code 的进度行出现在工具输出里。让 Codex 用 ultra 说明 4 个源文件的职责、开不开子代理由它定：170 秒，它开了 1 个子代理并给它也设成 ultra，用量约 49 万输入 token（缓存 44 万）、3.9k 输出，约是同类非 ultra 任务的 3 倍。ultra 走新版多代理工具（`spawn_agent`、`send_message`），`--json` 事件流里完全看不到，只能从 `~/.codex/sessions` 里子代理会话的 `parent_thread_id` 核对。
- **追问**：Codex 用 `codex exec resume <thread_id>`，Claude Code 用 `--resume <会话 id>`，都要回到原来的目录运行。
- **只在主对话里用**：`subagent` 的只读子代理已经套在 `sandbox-exec` 里，macOS 不允许沙箱嵌套，在里面启动 Codex 报 `sandbox_apply: Operation not permitted`。
- **主机**（2026-11-14 实测）：Codex 0.164 的只读档沙箱和 Mac 一样，2 个子代理正常并行；但加了 `--ephemeral`（不存会话）时它派不出子代理，报 `collab spawn failed`，主代理会自己把活做了，所以 skill 不用这个参数。Claude Code 在 Linux 上的沙箱要 bubblewrap 和 socat，2026-11-14 给主机装了 socat（`sudo apt-get install socat`），之后只读档实测同样能联网、连 learn 的视频服务、只写自己的目录。缺这两样时 Claude Code 启动就报 `sandbox required but unavailable` 并退出，不调用模型，也不会退回成无沙箱运行。
- **Codex 的模型**（2026-12-12）：默认从 `gpt-6.1-sol` 换成 `gpt-6.3-astra`（effort high），最难的活把 effort 提到 `xhigh`，不再换用 `gpt-6-astra`。主机的 Codex（npm 全局安装，前缀 `~/.local`）同日从 0.164.0 升到 0.177.3，与 Mac 相同：升级前用它跑 `gpt-6.3-astra` 直接失败（exit 1），升级后两台机器各发一条 `gpt-6.3-astra` high 请求都正常回答。
- **测试留下的记录**：两个 CLI 的会话默认都会保存，会出现在 Codex 和 Claude Code 各自的历史里；Codex 每个子代理单独存一份，`codex delete --force <id>` 删父会话时一起删掉，Claude Code 用 `claude purge <运行目录>/work`。

### 画图和 HTML 页面（archify）

`skills/archify/SKILL.md` 是一个 skill：用户明确要求时，主代理用 [archify](https://github.com/tt-a1i/archify) 把系统、流程或代码仓库画成一张可交互的图（"用 archify 画一下"），或把这一次的回答做成一页 HTML（"做成一页"）。模型只写一份 JSON 或 Markdown 稿件，排版、画图和检查由它的命令行工具完成。平时只占 skill 清单里的一行说明（117 个字符）。2027-01-01 起先用它代替下一节的 html-page，试用。

- **为什么不直接装上游的 skill**：它自带的说明约 590 个字符，默认还会主动提议做页面、诊断仓库。所以上游放在 skill 目录之外、文件不改，由这个 skill 指过去，并改掉几条：
  - 只在用户点名时用。说画图就只出图，说做成一页才出页面。
  - 文字回复要写全，不是上游要求的一两行：learn 的整理和聊天搜索读不到网页里的内容。
  - 文件都放进 `~/Documents/Archify/`，不落在聊天所在的目录。上游默认写进当前目录的 `.archify/`。
- **只在有浏览器的机器上装**：检查图要用本机的 Chrome（临时 profile，不碰日常的登录，用完就关），成品也在本机打开。`link.sh` 找不到它时不链接这个 skill。在 Mac 上安装（用发布包；仓库检出有 146 MB）：

  ```sh
  gh release download v3.5.0 --repo tt-a1i/archify --pattern archify.zip --dir /tmp
  shasum -a 256 /tmp/archify.zip   # beaf5f36a6d929fcc8bde223c71ead1480236e4d7345e633d905bf366fa7d1cc
  unzip -q /tmp/archify.zip -d ~/.local/share
  sh link.sh
  ```

- **版本固定在 v3.5.0**：它以用户权限运行，上游更新很快。skill 让每条命令带上 `ARCHIFY_UPDATE_CHECK_DISABLED=1`；不带时它每天向 archify.si 查一次新版本，不发送别的内容。要更新时换掉整个目录，再看一遍上游 `SKILL.md` 的改动是否还和上面几条对得上。
- **数据**：每次一个目录，一张图约 1 MB，一页约 5 MB（大半是检查记录），不自动清理。成品是不加载外部内容的 HTML 文件。读仓库时的索引缓存在 `~/.cache/archify/`，可以随时删。
- **换回 html-page**：删掉 archify 和它的链接，再运行 `sh link.sh`，html-page 就会重新链接上：

  ```sh
  rm -r ~/.local/share/archify ~/.pi/agent/skills/archify
  ```

- **实测**（2027-01-01，Mac 的 learn 终端聊天，`/temp` 会话，gpt-6.3-astra high）：
  - 说"用 archify 画一下浏览器第一次打开 HTTPS 网站时，TCP 握手和 TLS 1.3 握手的先后顺序"：先读这个 skill，再读上游的 `SKILL.md` 和画图说明，图一次通过检查，在浏览器里打开。文字回复照常讲完整个过程，最后一行是链接。整轮 62 秒。
  - 接着问 TLS 1.2 多几个来回，没提图：照常用文字回答，16 秒。
  - 说"把 learn 这个仓库里临时会话（/temp）从标记到凌晨删除的过程做成一页"，没提 archify：读了源码，做出 5 个面板的页面，每条出处固定到提交和行号。第一次检查发现图里的字小于 10 像素，改一次后通过。整轮 111 秒，仓库里没有留下文件。

### HTML 页面（answer-me-with-html）

**暂停使用**（2027-01-01 起）：先只用上一节的 archify。上游的检出和这个 skill 都还在，换回来的办法见上一节。

`skills/html-page/SKILL.md` 是一个 skill：用户明确要求（"用 HTML 讲""做成页面"）时，主代理用 [answer-me-with-html](https://github.com/QingYunA/answer-me-with-html) 把这一次的回答做成一页带时序图、流程图和表格的 HTML，在浏览器里打开。模型只写一份 Markdown 稿件，排版和画图由它的命令行工具完成。平时只占 skill 清单里的一行说明（288 个字符）。

- **为什么不直接装上游的 skill**：它自带的说明约 1000 个字符，并要求模型"拿不准就用"，会主动出页面。所以上游放在 skill 目录之外、文件不改，由这个 skill 指过去，并改掉两条：
  - 只在用户这一次点名时出页面，之后的回合没再要求就照常用文字回答。
  - 文字回复要写出每个面板的要点，不是上游要求的 2–3 行。learn 的整理对工具调用的参数只留开头 400 和结尾 100 个字符，聊天搜索只索引正文，只写在页面里的内容进不了记忆。
- **只在有浏览器的机器上装**：页面生成在跑聊天的那台机器上，主机上的终端聊天和手机聊天打不开它。`link.sh` 找不到上游时不链接这个 skill，所以没装的机器的 skill 清单里没有它。在 Mac 上安装：

  ```sh
  git clone --depth 1 --branch v0.5.11 https://github.com/QingYunA/answer-me-with-html ~/.local/share/answer-me-with-html
  node ~/.local/share/answer-me-with-html/skills/answer-me-with-html/scripts/am.mjs config set update_check off
  sh link.sh
  ```

- **版本固定在 v0.5.11**：它是一个约 1 MB 的打包脚本，以用户权限运行，上游更新很快。关掉 `update_check` 后它不再每天向 GitHub 查新版本。要更新时，在检出目录里运行 `git fetch --depth 1 origin tag <版本>` 和 `git checkout <版本>`，再看一遍上游 `SKILL.md` 的改动是否还和上面两条对得上。
- **数据**：页面在 `~/.answer-me-with-html/pages/`，每页是一个不依赖网络的 HTML 文件；设置在 `~/.answer-me-with-html/config.json`。清理用上面那个脚本的 `clean` 命令，默认删 30 天前的页面。
- **实测**（2026-11-14，Mac 的 learn 终端聊天，`/temp` 会话，gpt-6.1-sol high）：
  - 说"用 HTML 讲一下 TCP 三次握手和四次挥手"：模型先读这个 skill，再读上游的 `SKILL.md`（26,000 个字符，只在用到的那场聊天里读），渲染出 8 个面板、4 张时序图的页面。文字回复是一句结论、每个面板一行要点和页面链接。整轮 161 秒，大部分花在查 RFC 和核对上，渲染本身约 0.1 秒。
  - 同一场聊天接着问拥塞控制，没提页面：模型照常用文字回答，没有出页面。

### 最近 30 天调研（last30days）

`skills/last30days/SKILL.md` 是一个 skill：用户点名 last30days 或输入 `/last30days 话题` 时，主代理用 [last30days](https://github.com/mvanhorn/last30days-skill) 调研这个话题最近 30 天在 X、Reddit、YouTube、Hacker News、GitHub、小红书等处的讨论，写成带出处的报告。`prompts/last30days.md` 提供 `/last30days`，只展开成一句"用 last30days 调研：<话题>"。平时只占 skill 清单里的一行说明（134 个字符）。

- **为什么不直接装上游的 skill**：
  - 上游的说明只有一句 "Research the last 30 days"，模型会自己拿来用。每用一次要读 `SKILL.md`、runtime、research-runbook、synthesis 共约 146 KB 英文说明（约 3.5 万 token），所以只在点名时用。
  - 不用 Pi 自带的 `/skill:last30days`：Pi 会把 SKILL.md 的正文拼进用户消息，learn 的整理和聊天搜索会把它当成用户说的话。点名或用 `/last30days` 时，用户消息只有原话，上游的说明由模型用读文件工具读进来，算工具结果，整理不收。
  - 所以上游放在 skill 目录之外、文件不改，由这个 skill 指过去，并改掉几条：报告用中文；来源写成行内链接（上游在 Pi 里默认少写链接，learn 只读得到正文）；网页搜索用 `web_search`、`fetch_content`；不跑 setup，也不在聊天里问登录和 key；小红书只在点名或中文圈话题时搜。
- **只在 Mac 上装**：`link.sh` 找不到上游时，不链接这个 skill 和 `/last30days`，主机和手机聊天里没有它。在 Mac 上安装：

  ```sh
  git clone --depth 1 --branch v4.9.0 https://github.com/mvanhorn/last30days-skill ~/.local/share/last30days-skill
  mise use -g go@1.27.4
  FROM_BROWSER=chrome python3.14 ~/.local/share/last30days-skill/skills/last30days/scripts/last30days.py setup --allow-browser-cookies
  python3.14 ~/.local/share/last30days-skill/skills/last30days/scripts/last30days.py setup --reddit-session
  sh link.sh
  ```

  第一次 `setup` 做四件事：
  - 装 Digg、arXiv、Techmeme、News RSS、Yahoo Finance 五个命令行工具，每个约 20 MB。它们由作者的 npm 安装器 `@mvanhorn/printing-press-library` 按它的在线清单 `go install` 到 `~/.local/bin`，所以要先装 Go。装完可以用 `go clean -modcache -cache` 删掉约 1 GB 的 Go 缓存，升级时会重新下载。
  - 从 GitHub release 下载 Rust 加速程序，校验 SHA-256 后放在 `~/.local/share/last30days/bin/`。
  - 从 Chrome 读 X 的登录（`auth_token`、`ct0`）。
  - 在 `~/.config/last30days/.env` 写入 `SETUP_COMPLETE=true`、`BROWSER_CONSENT=true`、`FROM_BROWSER=chrome`。

  `setup --reddit-session` 在 Chrome 里找到 Reddit 的登录，写入 `REDDIT_BROWSER_CONSENT=true`、`REDDIT_FROM_BROWSER=chrome`。`.env` 里只有这些开关，不存 cookie：每次调研时引擎从 Chrome 现读，Chrome 里重新登录后自动跟上。小红书另外装一个本地服务，见下面的"登录"。
- **版本固定在 v4.9.0**：上游几乎每天提交。要更新时，在检出目录里运行 `git fetch --depth 1 origin tag <版本>` 和 `git checkout <版本>`，再看一遍上游 `SKILL.md` 的改动是否还和这个 skill 改的几条对得上；再跑一次 `setup` 会升级那几个命令行工具。
- **登录**（2026-12-08 配好，用户同意用自己的账号；平台可能把自动搜索判成异常而限制账号）：
  - **X、Reddit**：读 Chrome 的登录。解密 Chrome 的 cookie 要用 `/usr/bin/security` 从钥匙串取「Chrome Safe Storage」，第一次弹框时选了"始终允许"，以后不再弹；代价是本机任何程序通过 `security` 都能不经询问拿到这个密钥。弹框只等 10 秒，没点就这次读不到。Reddit 登录后搜索绕开了代理出口 IP 的 403，每次最多 60 个请求、每秒 1 个。
  - **小红书**：last30days 只会连本地的 [xiaohongshu-mcp](https://github.com/xpzouying/xiaohongshu-mcp)（REST，不带鉴权）；作者的 x-mcp 插件要经过它的云服务、要 token，接不上。服务 v2.8.0 装在 `~/.local/share/xiaohongshu-mcp/`（两个程序按 GitHub 的 SHA-256 核对过），由 LaunchAgent `io.github.rift2020.xiaohongshu-mcp` 常驻，只听 `127.0.0.1:18060`：它不鉴权，又能发帖，不能让局域网连上。日志在 `~/Library/Logs/xiaohongshu-mcp.log`。每个请求开一次它自带的浏览器（第一次从作者的 CDN 下载约 150 MB，放在 `~/Library/Caches/xiaohongshu-mcp/`），用完就关，空闲时只剩一个小 HTTP 服务；查一次登录状态约 4 秒。
  - **小红书登录**：用 `COOKIES_PATH=~/.local/share/xiaohongshu-mcp/cookies.json ~/.local/share/xiaohongshu-mcp/xiaohongshu-login` 弹出窗口，用 App 扫码，登录存在 `cookies.json`（0600）。没复制 Chrome 的登录：作者说同一账号不能同时在两个网页端登录，两个浏览器共用一个会话可能触发风控。代价是之后在 Chrome 网页版登录小红书会把服务踢下线，反之亦然；手机 App 不受影响。被踢或过期时重跑上面的扫码。
  - **小红书只在点名时搜**：上游默认只在要求时搜它。这个 skill 让模型在用户提到小红书或话题明显是中文圈时，在引擎的 shell 里 `export INCLUDE_SOURCES=xiaohongshu` 并把它加进查询计划（`--search` 会把这次限定在列出的来源里，不能用）。搜索结果不带日期，引擎标 `date unknown`；笔记 ID 的前 8 位十六进制就是发布时间的 Unix 秒数（拿一条笔记的详情核对过，分秒不差），skill 让模型需要时自己换算。引擎只拿到标题和赞数；读正文、评论和图片用下面的小红书工具，skill 也让模型别再自己写脚本调服务（12-08 第一次实际使用时，两个模型为读笔记共写了 13 段脚本）。
- **只用或不用某些来源**（2026-12-08 用不需要登录的 Hacker News 实测）：计划里只写 `hackernews`、不加 `--search` 时，引擎会自动补上 Digg、arXiv、Techmeme、News RSS 和网页搜索；加了 `--search=hackernews` 就只跑 HN。上游没有规定用户说"只用某个"时要加 `--search`，所以这个 skill 补了这一条；用户说不要某个来源时，从计划里去掉并写进 `omit_sources`。计划里没有 `x` 时，引擎连查 X 状态的那一条探测都不发（`last30days.py` 里 `probe_x` 的条件），不会用你的登录访问 X。模型自己的 `web_search`、`fetch_content` 不带你的登录，照常会用。
- **来源**（2026-12-08 在 Mac 上实测）：
  - 单独跑引擎、没有登录时（"Claude Code"，105 秒）：YouTube（含字幕）、HN、GitHub、Digg、arXiv、Techmeme、News RSS 有结果。Reddit 的站内搜索对代理出口 IP 返回 403；引擎自带的免费网页搜索（Brave、DDG、Startpage）被拦；Polymarket 连接被断开；TikTok 和 Instagram 找不到链接。
  - 在 learn 聊天里、没有登录时（见下面的实测）：模型用 `web_search` 找到 Reddit 帖子交给引擎补全，引擎再从 Reddit 存档（arctic-shift）和指定版块补充，Reddit 拿到 29 个帖子；Polymarket 这次连上了；另外还有 dev.to、招聘和专利。
  - 配好登录后只搜 X 和 Reddit：X 26 条（68 秒），Reddit 登录搜索 29 个帖子；只搜小红书：15 条，过筛 11 条（30 秒）。
  - TikTok 和 Instagram 仍然没有，要 ScrapeCreators 之类的 key。
- **数据**：
  - 每次调研的原始数据存在 `~/Documents/Last30Days/<话题>-raw-v3.md`，内容是排名证据、统计、评论，以及模型补的网页搜索出处，"Claude Code" 这一份 176 KB。
  - 研究库在 `~/.local/share/last30days/library.db`（SQLite）。以后的调研会把旧结果当"往期参考"带进来，设 `LAST30DAYS_LIBRARY_CONTEXT=off` 可以关。
  - 写给用户的报告只在 learn 聊天里，不另存。
  - 配置在 `~/.config/last30days/.env`。
- **实测**（2026-12-08，Mac 的 learn 终端聊天，`/temp` 会话，gpt-6.2-sol high）：
  - 输入 `/last30days Claude Code`：会话里的用户消息只有"用 last30days 调研：Claude Code"。模型先读这个 skill，再读上游的 `SKILL.md`、runtime、research-runbook、synthesis 等，然后用 `web_search` 预调研、写查询计划、跑引擎、补网页出处。
  - 报告约 4,200 字符，用中文写：第一行是徽章，来源是行内链接，引语附中文意思，footer 原样复制，结尾是追问邀请，也写明了覆盖不全。
  - 整轮 415 秒，22 次模型调用，输入约 154 万 token（其中 140 万命中缓存），输出约 9,500 token；Pi 按标价估算约 0.50 美元。

### 小红书工具

`extensions/xiaohongshu.ts`（2026-12-08）给模型两个工具，经上面那个本地 xiaohongshu-mcp 服务的 REST 接口读小红书，模型不用再写代码：

- `xiaohongshu_search`：搜一个关键词，返回约 20 篇，每篇一行：标题、作者、发布日期（按笔记 ID 推算）、图文或视频时长、赞/评/藏和链接。可选排序、笔记类型和发布时间（服务只有一天内、一周内、半年内）。
- `xiaohongshu_note`：读一篇笔记：正文、发布时间、IP 属地、赞/评/藏/转、评论（默认 10 条，最多 50 条，超过 10 条时服务要滚动加载）和图片张数。视频只给时长和有没有字幕，不读内容。
- **图片按需看**：小红书的内容常在截图里，正文只写"详见 p3"。模型用 `images` 给序号，插件从小红书的图片 CDN 直接下载（不要登录，不经过服务，WebP 约 140 KB 一张），交给模型看。读过的笔记 10 分钟内再要图片，不重新请求笔记。当前模型看不了图时不下载。GPT-6.2 Sol 看一张 1080×1446 的截图约 1,900 token。
- **为什么不接 Pi 自带的 MCP**：
  - 服务的 MCP 有 20 个工具，其中 9 个能发帖、评论、点赞、收藏或删登录。
  - 返回的是整段 JSON，一次搜索约 19 KB，大半是头像、用户 ID 和图片地址。
  - Pi 没法给直接暴露的 MCP 工具排队：一批调用先依次走完调用前检查，再一起执行，在检查里排队会互相卡死；`mcp.json` 也没有并发设置。

  所以插件自己提供这两个工具，只调搜索和详情两个接口，不需要 `mcp.json`。
- **结果精简**：去掉头像、用户 ID、重复的昵称字段、预览图和封面的多尺寸地址、"我有没有点过赞/收藏"、视频的几十条播放地址；话题标签 `#医保[话题]#` 写成 `#医保`。实测一次搜索从 19 KB 变成约 4.8 KB，一篇 10 张图、5 条评论的笔记从 7.9 KB 变成约 1.9 KB。
- **按需加载**：两个工具默认不加载，其他聊天不带它们的说明。用户的消息里出现“小红书”“红书”“xiaohongshu”“xhs”“rednote”、小红书链接或“last30days”时，插件在这一轮请求发出前加上这两个工具，这场聊天之后一直保留：Pi 把它记在会话里，续聊也在。加上后每次请求多约 430 token（GPT-6.2 Sol 实测）。聊到一半才提到时，那一次请求的提示缓存可能失效。
- **排队**：服务每个请求都开一个浏览器，用同一个登录和固定的浏览器指纹。本机所有 Pi 进程（原生 Pi 和 learn 的终端聊天）共用一个排队：同时最多 2 个请求，两次开始之间随机隔 1–3 秒。排队靠 `~/.cache/pi-xiaohongshu/` 里的锁文件，进程退出后留下的锁由下一个请求清掉。模型在一条回复里发几个调用不会多跑轮数，只是多等一会儿。last30days 引擎自己的小红书搜索不经过这个排队。出现验证码或掉登录，就把同时请求数改成 1（文件末尾 `gate(...)` 的第二个参数）。
- **软限制**：工具说明写明"用户要求查小红书时才用（last30days 按它的规则搜也算）""不要用 bash、curl 或脚本直接调服务"，以及每条用户消息大约搜 8 次、读 15 篇；到了这个数，结果末尾提醒模型先问用户。用户再发消息就重新计数。都不硬拦。
- **出错就停**：连续 3 次失败（笔记不存在、参数错不算）后，这一轮不再请求，让模型告诉用户（可能是登录过期或被风控）；服务没在运行时第一次就停。用户再发消息后恢复。插件不自动重试，也不查登录状态。
- **只在 Mac 上装**：`link.sh` 找不到 `~/.local/share/xiaohongshu-mcp/xiaohongshu-mcp` 时不链接这个扩展，主机和手机聊天里没有它。learn 的整理和子代理不加载全局扩展，也用不到它。
- **不支持**：xhslink.com 短链接，要先在浏览器里打开换成完整链接；没有 xsec_token 的链接，要从搜索结果里拿。
- **实测**（2026-12-08，`pi --native --mode json`，GPT-6.2 Sol low）：
  - 问上海 2027 年居民医保的个人缴费标准：模型搜 1 次、读 1 篇（随申办的笔记，正文写"详见 p3"），再只取第 3 张图，从图里答出各年龄段 700、870、1040、400 元并附链接。服务只收到 1 次搜索（5.2 秒）和 1 次读笔记（5.6 秒），整轮 31 秒。
  - 让模型在一条回复里并行读 3 篇：服务日志里前两个几乎同时开始（约隔 1 秒），第三个等第一个结束才开始，每篇约 7.4 秒，整轮 30 秒。
  - 原生 Pi 和 learn 终端聊天（`/temp`）里，不提小红书时模型的工具列表里没有这两个工具；消息里提到小红书后才有，learn 的会话记录里也记下了启用。

## 插件

已安装联网扩展 `pi-web-access`，保留默认自动选择搜索来源和 `workflow: none`（不打开结果整理页面、不额外生成摘要）。选用通过 ChatGPT 登录的 OpenAI 模型时，插件先复用该授权让 OpenAI 搜索，Exa 排第二；其他模型（如 Gemini）先用 Exa，OpenAI 授权作为退路。为抓取兜底配置的 Firecrawl 也会进入自动搜索的候选，但排在 OpenAI 和 Exa 之后，基本用不到。

Exa 用带 key 的正式接口，key 写在各台机器的 `~/.pi/agent/web-search.json`（`exaApiKey`），不进 Git。没配 key 的机器会改走免费的 Exa MCP，结果相同，只是有限流。免费账户每月 $10 额度，不用绑卡，自动搜索每千次 $7，约够 1400 次；2026-10 至 11-15 所有模型合计约 350 次查询，用不完。配 key 不影响抓取：Exa 只有写进 `fetchRouting.providers` 才会参与抓取。2026-11-15 用 18 条历史查询对比：OpenAI 搜索和 Exa 都在 17 条里找到了目标页面，Exa 漏掉的是一条中文查询。OpenAI 返回的是小模型写的短答案加引用，来源列表常混进无关页面和镜像站，每条 6–17 秒；Exa 返回约 3000 字的网页原文摘录，每条约 0.5 秒。

已安装状态栏扩展 `@reedchan/statusline`，沿用插件默认的两行布局，显示上下文占用、模型与 effort、缓存命中率、费用及首字延迟 / 输出速度。运行 `/reload` 或重启 Pi 后加载；`Ctrl+Q` 或 `/breakdown` 可切换上下文明细。当前未配置币种转换，费用按插件默认显示美元。

插件 1.11.3 的当天费用（today）只算到当前会话：汇总其他会话时只看记录顶层的 `usage`，而模型回答的用量记在 `message` 里；它也只扫 `~/.pi/agent/sessions`，不看 learn 的会话目录。因此 `settings.json` 固定 1.11.3，`link.sh` 给已安装的插件打上 [`patches/statusline-today-cost.patch`](patches/statusline-today-cost.patch)：读消息里的用量，当前会话的花费也算上 `usage` 条目（子代理的用量记在这里，插件原来不认），并把当前会话所在的会话根目录一起统计（learn 聊天是 `~/.local/share/learn/sessions`，含整理用的会话）。原生 Pi 里仍只统计 `~/.pi/agent/sessions`。上游修好后去掉补丁和固定版本；补丁对不上新代码时，`link.sh` 会提示。

`web-search.json` 设置 `ssrf.allowRanges: ["198.18.0.0/16"]`，适配本机 Clash 的 fake-IP 地址池，避免读取公网网页时被插件按保留地址拦截。`toolActivation: "eager"` 让联网工具从会话第一轮就可用：插件默认的按需启用要先调用 `web_enable`，多一轮模型往返，而且 GPT 会话启用后的那次请求会丢掉全部提示缓存（2026-10-16 统计的 9 次全部如此）；常驻的工具说明约 2.7k token，基本都能命中缓存。`fetchRouting.allowRemoteHostedProviders: true` 打开托管抓取兜底：本机直接抓取失败（403、提取不完整等）的网页再交给第三方服务抓，正常能抓到的不经过它们。按插件默认顺序先交给 Firecrawl，再交给 Jina Reader（见下面两段）；代价是这些失败的网址和抓回的内容会经过它们的服务器。其他地址的现有防护保留；其他机器使用前应确认该网段同样由可信代理接管，不使用 fake-IP 时应移除此项。搜索服务密钥使用环境变量等本机凭据来源，不写入这个受 Git 管理的文件。只适用于某台机器的设置（例如本机为避开内存盘 `/tmp` 而设的 `githubClone.clonePath`）直接写在那台机器的 `~/.pi/agent/web-search.json`，部署时保留。

Firecrawl 用官方托管服务（`firecrawlBaseUrl`），免费账户每月 1000 个额度。按 2026-10-16 至 11-15 主机上约 400 个抓取网址、3% 需要兜底估算，每月只用十几个。`firecrawlFreshScrape: true` 让它真正去抓页面：插件默认的 `lockdown` 只读 Firecrawl 已有的缓存，而且每次扣 5 个额度（实际抓取每页 1 个）。key 写在各台机器的 `~/.pi/agent/web-search.json`（`firecrawlApiKey`），不进 Git；没配 key 的机器上 Firecrawl 调用失败后照常交给 Jina。2026-11-15 用历史上抓过的 80 个网址对比：本机抓取一直失败的 21 页里，Firecrawl 抓到 14 页，按插件方式调用的 Jina 抓到 11 页，且后者抓到的 Firecrawl 全都抓到了；本机能抓到的 58 页里，Firecrawl 和 Jina 都保留了数据表格（本机把表格拆成一行一个单元格），Firecrawl 的杂项略多。Firecrawl 不支持 reddit。

Jina Reader 是最后一道兜底。2026-10-16 实测它救回了本机抓取失败的 openai.com、help.openai.com 和 docs.github.com 页面。插件 0.47.0 调用 Jina Reader 时不带 key、并强制不用缓存；`jinaApiKey` 只给 Jina 搜索用，配上也解除不了抓取时的匿名限制（Jina 匿名访问 github.com 和 reddit 会被拒）。要让抓取用上 key 得给插件打补丁，目前不打。

`pi-web-access` 的可选命令行依赖：FFmpeg（含 `ffprobe`）和 `yt-dlp` 用于视频时长、缩略图与按时间抽帧，GitHub CLI 用于需要登录的私有仓库。Debian 上用 `sudo apt-get install --no-install-recommends ffmpeg gh`，`yt-dlp` 用独立环境安装 `uv tool install 'yt-dlp[default]'`（`default` 依赖组带匹配的 EJS 解析脚本，一起更新）。在 `~/.config/yt-dlp/config` 写 `--js-runtimes node`；Node 不在该进程的 PATH 中时写成 `--js-runtimes node:/绝对路径/node`，复用 Pi 管理的 Node。私有仓库另需 `gh auth login`。见 [pi-web-access 安装说明](https://github.com/nicobailon/pi-web-access#install)与 [yt-dlp EJS 配置](https://github.com/yt-dlp/yt-dlp/wiki/EJS)。

已安装文档解析扩展 `pi-docparser`，固定版本 4.0.0（`pi update` 不会移动固定版本），提供 `document_parse`、`document_search`、`document_screenshot`：本地解析 PDF、按短语查页码、把页面渲染成图片；Office 转换需要另装 LibreOffice。

已安装 `pi-claude-bridge`，固定版本 0.13.4，用 Claude 订阅（目前是 Pro）的额度在 Pi 里用 Claude。Opus 5.6 `xhigh` 已在 `Ctrl+L` 默认列表和 `Ctrl+P` 轮换里；其他 Claude 模型在 `Ctrl+L` 后按 Tab 切到全部模型，选 `claude-bridge/…`；不要选 `anthropic/…`，那是 Pi 自带的接入，按 API 计费。插件经官方 Claude Agent SDK 启动 Claude Code，工具仍由 Pi 执行；登录用 Claude Code 自己的（`claude auth login`），不是 Pi 的 `/login`。Anthropic 帮助文章（10-07 更新）说，用套餐登录时 Agent SDK 的用量算订阅额度；服务器另外按系统提示判断是不是第三方应用，判中的请求转到 Extra Usage，没开就报 400 "out of extra usage"，插件会提示。插件作者 11-10 实测，Pi 1.4.0 的默认提示会被判中，1.5 起的不会。

`claude-bridge.json` 设 `systemPromptPreset: false`：只发 Pi 渲染的系统提示，前面不加 Claude Code 自己的预设，免得把编程 CLI 的身份和“要简短”一类规则带回来（base-prompt 去掉的正是这些）。作者 11-11 实测，这种形式同样算订阅额度。代价有三条。系统提示一变（learn 的记忆换了版本，或改了 AGENTS.md 后 `/reload`），下一轮就要把整段对话重新导入一个新的 Claude Code 会话，不走缓存。Claude Code 会在 `~/.claude/projects/<启动目录>/` 另存一份对话，默认 30 天后清理，learn 的 `/temp` 凌晨删不到它。没写超时的 bash 命令一律 120 秒。额度和直接用 Claude Code 共用一份。

实测（2026-11-25，Mac 的 learn 终端聊天，`/temp` 会话，Opus 5.5 high）：它答对了系统提示里的星期，并经 Pi 的 bash 跑了命令。服务器按五小时套餐窗口计（`rateLimitType: five_hour`，`isUsingOverage: false`）。这个账号的 Extra Usage 是关的（`org_level_disabled`），所以被误判也只会报 400，不会扣钱。系统提示加工具约 1.98 万 token，第二次请求全部命中缓存。

Fast 使用社区 [pi-gpt-fast-extension](https://github.com/dingdinglz/pi-gpt-fast-extension)，固定在 1.3.0 的提交 `0f635de`（11-18）。`/fast on`、`/fast off` 和 `/fast` 保存最后一次开关；新会话、`/new`、`/resume`、`/reload` 和重启恢复该状态，`/fast status` 查看状态。首次默认关闭。插件只在请求里加 `service_tier: "priority"`，不改变 thinking、模型、提示或工具，也不冒充 Codex 客户端。状态文件 `~/.pi/agent/extensions/fast-mode.json` 留在本机，不提交 Git；两台机器上它的 `models` 只列 `openai/gpt-6.2-sol`、`openai/gpt-6.2-astra` 和 `openai/gpt-6.3-astra`，别的模型开着 Fast 也照常请求（`/fast status` 会说 inactive）。新模型实测有加速再加进去。

实测（2026-11-28，Mac，经 ChatGPT 登录，low 推理，约 350 token 输出，开关交替成对）：GPT-6.2 Sol 6 对，50 → 71 tok/s，每对 1.39–1.50 倍；GPT-6.2 Astra 6 对，32 → 51 tok/s，每对 1.29–1.81 倍。首个 token 都在 2 秒上下，不变，所以短回复的总耗时省得少一些。GPT-6.1 Sol 4 对没有加速（0.76–0.94 倍），10-29 测它看不出提速正是这个原因。GPT-6.3 Astra（2026-12-12，同样做法，Pi 1.10.0）6 对，26 → 39 tok/s，每对 1.38–1.69 倍，总耗时中位数 16.7 → 11.8 秒，因此加入名单。后端回报的 `service_tier` 一律是 `default`，不能拿来判断。Fast 按两倍消耗套餐额度。

`background-service-tier.ts` 对非 TUI 的 OpenAI 请求（print、JSON、RPC）明确设置 `service_tier: "default"`，包括 learn 的摘要、选材与阅读加工；不会修改 Fast 状态文件。learn 的手机聊天例外：它以 RPC 模式运行、对面是人，进程带 `LEARN_MANUAL_SESSION=1`，和终端一样沿用 `/fast`。社区插件尊重已有 `service_tier`，因此无论这两个扩展的加载顺序如何，后台都保持普通档位。learn 的整理不加载全局插件，不读取 Fast 开关；recap 用 runtime 直接调用，子代理的会话不加载全局扩展，都不经过社区插件。

不额外安装搜索 MCP、多代理插件或长期记忆系统（子代理用上面自写的扩展）；不创建固定 Chat / Work 工作目录。模型与推理强度按下方轮换列表设置。提示词模板只有 last30days 的 `/last30days`；自带的 skill 只有上面的外部代理、archify 和 last30days（html-page 暂停）。

## 本机使用

在想工作的目录启动 `pi`，用自然语言说明需求。首次使用模型时在 Pi 中运行 `/login`，完成账号或 API Key 配置，再用 `/model` 选择模型。此配置不会填入密钥；轮换模型需要对应服务商已有可用认证。

直接用自然语言说明需求，例如“分析这个问题，先不要修改”或“检查最近的未提交改动”。全局协作约定属于提示词指导，不是强制只读沙箱。

- `pi --continue`：继续同一工作目录最近的会话。
- `/resume`：选择历史会话。
- `/reload`：重新加载修改后的指令和设置。
- `pi update`：更新官方安装器管理的 Pi。

## 模型与 effort 轮换

使用 Pi 原生 `enabledModels`，按以下顺序循环；`Ctrl+L` 的模型选择器也默认只列这几项（learn 聊天和手机端的模型列表同样取自这里，但手机端的列表不加载插件，没有第 3 项）：

1. GPT-6.3 Astra：`openai/gpt-6.3-astra:xhigh`
2. GPT-6.2 Sol：`openai/gpt-6.2-sol:high`（备选）
3. Claude Opus 5.6（经 pi-claude-bridge）：`claude-bridge/claude-opus-5-6:xhigh`（用 Claude 订阅额度，上下文 1M，从插件 0.13.4 起；单次输出暂时最多 32K，因为插件自带的 Claude Code 还不认识 5.6，等插件升级 SDK；需要 Claude Code 已登录；插件把 Pi 的 `xhigh` 按模型目录原样传成 Claude Code 的 effort `xhigh`，见下文）
4. Gemini 4 Hydrogen：`google-vertex/gemini-4-hydrogen:xhigh`（需要 Vertex AI 认证；与 learn 后台任务同一个模型）
5. DeepSeek V4.1 Flash 1214（经 Vercel AI Gateway）：`vercel-ai-gateway/deepseek/deepseek-v4.1-flash-1214:high`（需要 Vercel AI Gateway 的 key；从 Vercel 的 token plan 额度里扣，2026-12-26 查到每期 $5、每 5 小时最多 $1，按每百万 token 输入 $0.25、输出 $1 折算）

2026-11-18 从 GPT-6.1 Sol、GPT-6 Astra、Gemini 4 Argon 换成 GPT-6.2 Sol、GPT-6.2 Astra、Gemini 4 Hydrogen；2026-11-19 Hydrogen 换成 Neon（$3/$15，Hydrogen 为 $1.50/$7.50；learn 的后台任务仍用 Hydrogen，不受这个列表影响）；2026-11-26 随 Pi 1.6.1 升级将 Neon 和 Hydrogen 默认强度升到 `xhigh`；2026-11-28 加入桥接的 Claude Opus 5.5 `xhigh`，排第 3；2026-12-07 Neon 换回 Hydrogen `xhigh`：Vertex 对 Neon 越来越多地按请求返回 403 `PERMISSION_DENIED`（“Access requires an eligible paid billing account in a supported region”），Mac 和主机实测大多被拒，Hydrogen 同时全部成功，Pi 又不重试这条错误，多步的一轮很少能跑完；2026-12-12 随 Pi 1.10.0 升级，GPT-6.2 Astra 换成 GPT-6.3 Astra `xhigh`（模型目录里两者价格、窗口和推理档位相同，6.3 同样不支持 `off`）；同日默认模型从 GPT-6.2 Sol 换成 GPT-6.3 Astra，Astra 排到第 1，6.2 Sol 退到第 2 作备选（learn 聊天的起始模型和档位由 learn 的 `models.chat` 决定，现在是 `openai/gpt-6.3-astra:high`）；2026-12-22 随 Pi 1.11.0 升级，桥接的 Claude Opus 5.5 换成 5.6 `xhigh`（实测算订阅额度，effort 仍是 `xhigh`）；2026-12-26 DeepSeek V4.1 Flash 从 OpenCode Go 换到 Vercel AI Gateway，因为 OpenCode Go 的订阅到期（403），版本仍是 1214。新型号要先 `pi update --models` 刷新本机模型目录，Pi 才认识。

在 Pi 输入界面按 `Ctrl+P` 切到下一项，按 `Ctrl+Shift+P` 切到上一项；每次轮换同时应用该项指定的 effort。可用 `/thinking` 或 `Shift+Tab` 临时调整，下一次轮换回该模型时仍采用列表中的强度。

默认启动使用 `defaultProvider: "openai"`、`defaultModel: "gpt-6.3-astra"`、`defaultThinkingLevel: "high"`；原生 Pi 新会话实际从轮换列表第 1 项起步（Pi 1.10.0 的 `findInitialModel`），即 6.3 Astra `xhigh`，`modelThinkingLevels` 里 Astra 也是 `xhigh`。`modelThinkingLevels` 声明各模型的默认 effort（两代 Sol 为 `high`、三代 Astra 为 `xhigh`、Argon 为 `high`、Hydrogen 和 Neon 为 `xhigh`、DeepSeek 为 `high`），通过 `/model` 切换时也会应用；快捷轮换以 `enabledModels` 中的显式强度为准。实际启动仍受可用认证与命令行覆盖规则影响；继续历史会话会恢复原会话的模型和 effort。修改仓库中的设置后运行 `link.sh`，重新启动 Pi 使默认值与轮换列表生效。

这里只限制快捷轮换范围，仍可用 `/model` 选择其他已接入模型。不需要预设扩展、提示词模板或 Skill。

### Sol 和 Astra 的上下文窗口

Pi 给 `openai` 提供方的 GPT 模型统一标 272K：用 API key 直连时，输入超过 272K 的请求整次按 2 倍输入价计费，Pi 默认停在这条线以下。这里用的是 Sign in with ChatGPT，OpenAI 说明 GPT-6.1 Sol 在订阅额度内没有长上下文附加费，Codex 和 ChatGPT Work 的默认窗口是 500K，所以 `models.json` 用 `modelOverrides` 把 `openai/gpt-6.1-sol` 设为 500K，自动压缩从约 256K 推迟到约 484K。

2026-11-18 起 GPT-6.2 Sol 和 GPT-6.2 Astra 也设为 500K。依据是 Codex 官方模型目录（openai/codex `codex-rs/models-manager/models.json`，11-17 的提交 `6c0cee5`）：6.2 Sol 默认 `context_window` 500K，和 6.1 Sol 相同；6.2 Astra 默认 272K，但两者的 `max_context_window` 都是 872K，Codex 源码里这个字段的含义是“config 覆盖允许的最大窗口”，即在 Codex 里用 `model_context_window` 把 Astra 调到 500K 是官方允许的。旧的 GPT-6 Astra 也是 272K/872K，没有跟着改。2026-12-12 GPT-6.3 Astra 也设为 500K：Codex 目录 12-11 的提交 `219674a` 给它的仍是 272K/872K，与 6.2 Astra 相同。上下文越长，每条消息消耗的订阅额度越多，Astra 本身又是消耗最大的一档；还没有在这条线路上实际发过超过 272K 的请求。用 API key 时，超过 272K 的请求按长上下文价格计费。

learn 读同一个 `models.json`，聊天和整理也按 500K 计算。改动在新开的 Pi 会话或 `/model` 重新加载后生效；learn 的常驻服务要重启。

## Mac 与 Linux 同步

只同步本目录的配置文件。在每台机器分别安装 Pi（要求 Node.js 22.19 或更新版本），再运行部署脚本：

```sh
curl -fsSL https://pi.dev/install.sh | sh
sh ~/.config/pi/link.sh
pi --version
pi install npm:pi-web-access
pi install npm:@reedchan/statusline@1.11.3
pi install npm:pi-docparser@4.0.0
pi install npm:pi-claude-bridge@0.13.4   # 另需 Claude Code 已登录（claude auth login）
pi install git:github.com/dingdinglz/pi-gpt-fast-extension@0f635deed0e1d6af277104b73c1c648e25458161
sh ~/.config/pi/link.sh   # 装好插件后再运行一次，给状态栏打补丁
```

上面的命令假定已用仓库根目录的 `bootstrap.sh` 把 `~/.config/pi` 链接到仓库。也可以直接运行 `sh ~/code/dotfiles/pi/link.sh`。目标默认是 `~/.pi/agent`，可通过 `PI_CODING_AGENT_DIR` 指定。用 `sh pi/link.sh --list` 可从仓库根目录只读查看本机要合并和链接的文件。Linux 按同样步骤独立安装、部署和登录。

### 偏好与本机状态分离

- `AGENTS.md` 和 `extensions/` 下的扩展使用软链接，仓库修改直接反映到本机文件；扩展的改动在 `/reload` 或重启后生效。
- `settings.json`、`web-search.json`、`models.json` 和 `claude-bridge.json` **不是软链接**：脚本将仓库设置递归合并到本机文件。仓库声明的键优先；没有声明的本机键（包括嵌套键）保留；数组整体替换。
- `deviceId`、`lastChangelogVersion` 不保存在仓库。Pi 可在本机维护这些状态而不会弄脏 Git 工作区。删除仓库中的某个键不会自动删除本机对应的键，需要在本机单独删除。
- 首次变更已有设置时，原文件备份到目标目录的 `<文件名>.before-dotfiles.bak`；不覆盖已有备份。写入通过同目录临时文件与原子替换完成，新设置和新备份权限为 `0600`。
- 旧版指向本仓库 `settings.json` 或 `web-search.json` 的软链接会自动迁移为普通文件，不修改链接源。已有普通设置文件会合并；其他软链接、目录、无效 JSON，以及已有非本仓库的指令 / 扩展均拒绝覆盖。脚本先检查所有目标路径，所有合并文件都通过校验后才开始写入；重复部署相同设置不会重写文件。

部署时避免同时在 Pi 的设置界面修改配置。正在运行的会话可以继续，设置重载或下次启动时读取本机文件。若需要回退本机设置，退出 Pi 后复制备份到 `settings.json`，再重启。

整个 `~/.pi/agent` 不进入 dotfiles：安装目录、`bin/`、插件安装产物 `npm/`、账号 `auth.json`、`models.json` 里本机自己的端点和密钥（合并时保留）、模型缓存 `models-store.json`、会话、日志、信任记录、`web-search-cache/` 与 `statusline/state/` 各机独立。插件通过 `settings.json` 的 `packages` 声明及上面的安装命令重建，不复制 `node_modules`。新增需要同步的资源时，显式更新本目录的 Git 白名单与部署脚本。

### 验证

```sh
sh -n ~/.config/pi/link.sh
node --test ~/.config/pi/test-link.mjs ~/.config/pi/test-base-prompt.mjs ~/.config/pi/test-prompt-export.mjs ~/.config/pi/test-recap.mjs ~/.config/pi/test-paste-image.mjs ~/.config/pi/test-turn-time.mjs ~/.config/pi/test-idle-notify.mjs ~/.config/pi/test-subagent.mjs ~/.config/pi/test-external-agents.mjs ~/.config/pi/test-background-service-tier.mjs ~/.config/pi/test-xiaohongshu.mjs ~/.config/pi/test-nvim-context.mjs
```

测试使用临时目录，不接触本机认证、会话或实际配置。

## 官方说明

- [安装与开始使用](https://pi.dev/docs/latest/quickstart)
- [配置目录](https://pi.dev/docs/latest/configuration)
- [设置参考](https://pi.dev/docs/latest/settings)
