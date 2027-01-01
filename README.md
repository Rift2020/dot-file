# 个人配置

维护源放在 `~/code/dotfiles`。Zsh、Neovim、Kitty、Alacritty、tmux 和 Pi 的配置目录通过软链接放到 `${XDG_CONFIG_HOME:-$HOME/.config}`。在链接下编辑文件也会改到仓库。查看差异、提交和更新都在仓库根目录进行。

## 首次部署

```sh
cd ~/code/dotfiles
./bootstrap.sh
./check.sh
```

脚本会先检查六个目标目录。已有同名目录或指向其他位置的链接时会停止。先对比内容，把本机文件备份到仓库外，再决定如何合并。重复执行会复用已就位的链接。脚本不安装软件，也不会部署 OpenClaw 或管理系统配置。

- **Zsh** 的启动文件不存在时，脚本会在 `${ZDOTDIR:-$HOME}/.zshrc` 创建加载入口。已有文件保留原状，需要时按 [Zsh 说明](zsh/README.md) 添加 `source`。单机配置放在 Git 忽略的 `zsh/local.zsh`。
- **Neovim** 的依赖见 [init.lua](nvim/init.lua) 开头。`nvim/lazy-lock.json` 留在本机，换机器时如需复用，请单独保留。
- **Pi** 默认只链接配置目录。需要部署到 `~/.pi/agent` 时，先看 [Pi 说明](pi/README.md)，再运行 `./bootstrap.sh --pi` 或 `sh pi/link.sh`。这会合并共享偏好、链接扩展和技能，并在适用时为本机状态栏插件打补丁。换仓库位置前可用 `sh pi/link.sh --list` 核对具体文件。已有指向其他仓库的链接会触发冲突保护。
- **OpenClaw** 的单机部署说明见 [openclaw/README.md](openclaw/README.md)。

## 日常检查

运行 `./check.sh` 只读核对目录指向、Zsh 入口和插件缓存、字体、工具、配置语法、Neovim 已安装插件与本机锁文件、Pi 链接与共享偏好。需要 Python 3，建议使用 3.11 或更新版本以检查 TOML。脚本不加载交互式配置，不联网，不安装或修复任何内容。缺少可选软件会给出警告，检查失败时退出码为 1。

更新仓库后，链接的文件会直接反映改动。Pi 的四份 JSON 是本机可写副本，共享偏好有变化时需要重新执行 `sh pi/link.sh`。已打开的应用可能需要重新加载配置。
