# Zsh 配置与快捷键指南

这是一套供 macOS、Arch Linux 与 Debian/Ubuntu 共用的 Zsh 配置。软件包列表和各平台安装命令位于 `.zshrc` 顶部。

## 首次部署

每台机器在自己的 `~/.zshrc` 中加载同步下来的主配置：

```zsh
source "${XDG_CONFIG_HOME:-$HOME/.config}/zsh/.zshrc"
```

配置会根据主文件自身的位置加载 `paths.zsh`、`.zsh_plugins.txt`、`starship.toml` 和可选的本机配置 `local.zsh`（已被 `.gitignore` 忽略），不依赖 `~/.zshenv` 或 `ZDOTDIR`。

macOS 可以执行：

```zsh
brew install antidote starship zoxide fzf vivid eza bat tealdeer
brew install --cask font-jetbrains-mono-nerd-font
```

Arch Linux 可以安装图标字体：

```zsh
sudo pacman -S ttf-jetbrains-mono-nerd
```

Debian/Ubuntu 若没有对应软件包，从 Nerd Fonts 官方发布页下载 `JetBrainsMono.tar.xz`，将字体解压到 `~/.local/share/fonts/JetBrainsMono`，然后执行 `fc-cache -f`。终端字体请选择 `JetBrainsMono Nerd Font Mono`。

其余 Arch Linux 与 Debian/Ubuntu 安装说明见 `.zshrc` 顶部。

## 快捷键

| 快捷键 | 作用 |
| --- | --- |
| `Tab` | 通过 fzf-tab 打开模糊补全菜单（菜单内 `Ctrl-Space` 多选、`<` / `>` 切换分组） |
| `Ctrl-R` | 使用 fzf 模糊搜索命令历史（支持空格并集、`!排除`、`^开头`、`结尾$`、`'精确`） |
| `Ctrl-T` | 使用 fzf 选择文件或目录并插入当前命令行（菜单内 `Tab` 可多选） |
| `Alt-C` | 使用 fzf 选择并进入子目录（macOS 可按 `Esc` 再按 `c`） |
| `↑` / `↓` | 按已经输入的前缀搜索历史 |
| `Ctrl-P` | 上一条符合前缀的历史记录 |
| `Ctrl-N` | 接受整条灰色自动建议；插件不可用时退化为下一条历史记录 |
| `→` 或 `End` | 光标位于行尾时接受整条自动建议 |
| `Ctrl-→` / `Ctrl-←` | 按词左右移动（行尾按 `Ctrl-→` 可逐词采纳自动建议；按 `/` `.` `_` `-` 分词） |
| `Ctrl-A` / `Ctrl-E` | 移动到行首或行尾 |
| `Ctrl-U` / `Ctrl-K` | 删除光标到行首或行尾的内容 |
| `Ctrl-W` | 删除光标前一个单词（按 `/` `.` `_` `-` 分词，删路径一段一段删） |
| `Ctrl-Z` | 空行切回后台挂起的任务（`fg`）；非空行暂存当前命令行 |
| `Ctrl-L` | 清空终端画面 |
| `粘贴 URL` | 自动转义 `?` / `&` 等特殊字符，避免 `no matches found` |

在 fzf-tab 菜单内，可以使用 `Tab` 或方向键移动、`Enter` 接受、`Ctrl-Space` 多选、`<` / `>` 切换补全分组。

## 辅助命令

- `ls` / `ll` / `la` / `lt`：基于 `eza` 的目录列表与树形视图（图标、目录优先、Git 状态；`lt -L 3` 可指定层数）。
- `cat` / `man`：基于 `bat` 的高亮查看与彩色 `man` 手册。
- `tldr <命令>`：通过 `tealdeer` 离线速查命令最常用示例（如 `tldr tar`、`tldr fd`）；执行 `tldr --update` 更新缓存。
- `z <名称>` / `zi`：通过 `zoxide` 极速跳转到常用目录，或用 `fzf` 交互选择目录。
- `tips`：模糊搜索全部快捷键与实用提示（与开窗随机小贴士共用本列表）。
- `gst` / `gd` / `gaa` / `gcmsg` / `gco` / `gl` / `gp`：常用 Git 别名；手敲完整命令时 `you-should-use` 会自动提醒。
- `proxy_on [主机] [端口]`：启用 HTTP、HTTPS 与 SOCKS 代理，默认是 `127.0.0.1:7897`。
- `proxy_off` / `proxy_status`：清除终端代理环境变量或查看当前代理状态。
- `conda ...`：第一次调用时才懒加载初始化 Conda，之后与普通 Conda 命令相同。
- `antidote update`：更新 Zsh 插件；Antidote 会保留自动快照。
