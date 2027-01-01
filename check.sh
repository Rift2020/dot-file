#!/bin/sh
# 静态检查当前部署。只读，不加载用户配置，不联网。警告不影响退出状态。
command -v python3 >/dev/null || { echo "✗ 需要 Python 3" >&2; exit 1; }
exec python3 -ISB - "$0" <<'PY'
import json
import os
from pathlib import Path
import re
from shutil import which
import subprocess
import sys

root = Path(sys.argv[1]).resolve().parent
home = Path.home()
config = Path(os.getenv("XDG_CONFIG_HOME") or home / ".config")
data = Path(os.getenv("XDG_DATA_HOME") or home / ".local/share")
cache = Path(os.getenv("XDG_CACHE_HOME") or home / ".cache")
agent = Path(os.getenv("PI_CODING_AGENT_DIR") or home / ".pi/agent")
errors = 0


def check(ok, label, problem=None, warning=False):
    global errors
    if not ok and not warning:
        errors += 1
    print("✓" if ok else "⚠" if warning else "✗", label if ok else problem or label)


def read(path):
    try:
        return path.read_text(encoding="utf-8")
    except (OSError, UnicodeError):
        return ""


def run(*args):
    try:
        return subprocess.check_output(args, stderr=subprocess.DEVNULL, timeout=5).decode().strip()
    except (OSError, subprocess.SubprocessError, UnicodeError):
        return None


def same(target, source):
    try:
        return target.samefile(source)
    except OSError:
        return False


print("检查仓库", root)
for item in ("zsh/.zshrc", "nvim/init.lua", "kitty/kitty.conf", "alacritty/alacritty.toml",
             "tmux/tmux.conf", "pi/link.sh"):
    directory = item.split("/")[0]
    check(same(config / directory, root / directory) and (root / item).is_file(),
          f"{config / item} 指向当前仓库", f"{config / item} 缺失或目录指向其他位置")
if not which("tmux"):
    check(False, "PATH 中没有 tmux，配置暂不生效", warning=True)
elif (home / ".tmux.conf").exists() and not same(home / ".tmux.conf", root / "tmux/tmux.conf"):
    check(False, "~/.tmux.conf 可能优先于 tmux/tmux.conf", warning=True)


def expand(path):
    return Path(os.path.expanduser(os.path.expandvars(
        path.replace("${XDG_CONFIG_HOME:-$HOME/.config}", str(config)))))


# 不执行 .zshrc，只识别标准入口并用 -n 检查语法。
rc = Path(os.getenv("ZDOTDIR") or home) / ".zshrc"
sources = re.findall(r"""^\s*(?:source|\.)\s+["']?([^"'\s]+)""", read(rc), re.M)
check(same(rc, root / "zsh/.zshrc") or any(same(expand(p), root / "zsh/.zshrc") for p in sources),
      "Zsh 入口直接加载仓库 .zshrc", f"未在 {rc} 中识别到当前仓库的加载语句")
for name in (".zshrc", "paths.zsh"):
    check(run("zsh", "-dfn", root / "zsh" / name) is not None,
          f"zsh/{name} 语法正确", f"请检查 zsh 是否可用及 zsh/{name} 语法")

prefixes = [os.getenv("HOMEBREW_PREFIX"), "/opt/homebrew", "/usr/local"]
loaders = [Path(prefix) / "opt/antidote/share/antidote/antidote.zsh" for prefix in prefixes if prefix]
loaders += [Path(os.getenv("ANTIDOTE_ZSH", "")), Path("/usr/share/zsh-antidote/antidote.zsh"),
            Path("/usr/share/antidote/antidote.zsh"), data / "zsh/antidote/antidote.zsh"]
check(any(p.is_file() for p in loaders), "找到 Antidote 加载脚本", "未找到 Antidote 加载脚本", warning=True)
plugins = read(cache / "zsh/plugins.zsh")
files = re.findall(r"""^source ["']?([^"'\n]+)""", plugins, re.M)
repos = [line.split()[0] for line in read(root / "zsh/.zsh_plugins.txt").splitlines()
         if line.strip() and not line.lstrip().startswith("#")]
check(files and repos and all(expand(p).is_file() for p in files) and all(r in plugins for r in repos),
      "Antidote 缓存和插件脚本齐全", "Antidote 缓存缺失或插件不全", warning=True)

for group, commands in [("Zsh", "git starship zoxide fzf vivid eza bat tldr"),
                        ("Neovim", "nvim rg tree-sitter clang-format node")]:
    missing = [c for c in commands.split() if not which(c)]
    check(not missing, group + (" 缺少命令 " + ", ".join(missing) if missing else " 常用命令齐全"), warning=True)

try:
    import tomllib
except ImportError:
    check(False, "Python 低于 3.11，跳过 TOML 检查", warning=True)
else:
    for name in ("zsh/starship.toml", "alacritty/alacritty.toml"):
        try:
            tomllib.loads((root / name).read_text(encoding="utf-8"))
            check(True, name + " 语法正确")
        except (ValueError, OSError):
            check(False, name + " 无法读取或 TOML 语法错误")

fonts = [home / "Library/Fonts", Path("/Library/Fonts"), data / "fonts",
         home / ".fonts", Path("/usr/share/fonts"), Path("/usr/local/share/fonts")]
font = "JetBrainsMono Nerd Font Mono"
check(any(next(d.rglob(font.replace(" ", "") + "-Regular.*"), None) for d in fonts),
      f"常用字体目录中有 {font}", f"常用字体目录中未发现 {font}", warning=True)

lock = config / "nvim/lazy-lock.json"
if not lock.exists():
    check(False, "没有本机 lazy-lock.json，跳过插件版本检查", warning=True)
else:
    try:
        plugins = json.loads(read(lock))
        if not isinstance(plugins, dict) or not plugins:
            raise ValueError
        mismatches = []
        for name, meta in plugins.items():
            directory = data / "nvim/lazy" / name
            if not (directory / ".git").exists() or run("git", "-C", directory, "rev-parse", "HEAD") != meta["commit"]:
                mismatches.append(name)
        check(not mismatches, "Neovim 插件缺失或版本不符 " + ", ".join(mismatches) if mismatches
              else f"Neovim 的 {len(plugins)} 个插件与本机锁文件一致", warning=True)
    except (ValueError, TypeError, KeyError):
        check(False, "无法解析本机 lazy-lock.json")


# 与 apply-settings.mjs 一致，忽略本机额外字段，数组整体比较。
def matches(shared, local):
    if isinstance(shared, dict):
        return isinstance(local, dict) and all(k in local and matches(v, local[k]) for k, v in shared.items())
    return type(shared) is type(local) and shared == local


link = root / "pi/link.sh"
# 旧版 link.sh 会忽略参数并直接部署。缺少只读模式时绝不调用。
manifest = run("sh", link, "--list") if "--list" in read(link) else None
if not manifest:
    check(False, "pi/link.sh 未提供只读部署清单")
elif not agent.exists():
    check(False, "没有 Pi 运行目录，跳过 Pi 部署检查", warning=True)
else:
    broken = []
    for line in manifest.splitlines():
        kind, _, name = line.partition(" ")
        dest, src = agent / name, root / "pi" / name
        if kind == "link":
            if not dest.is_symlink() or not same(dest, src):
                broken.append(name)
        elif kind == "merge":
            try:
                shared, local = json.loads(read(src)), json.loads(read(dest))
                ok = isinstance(shared, dict) and matches(shared, local) and not dest.is_symlink()
                check(ok, f"Pi {name} " + ("共享偏好一致" if ok else "未正确合并"))
            except ValueError:
                check(False, f"Pi {name} 缺失、不可读或 JSON 无效")
        else:
            check(False, "Pi 部署清单格式异常")
    check(not broken, "Pi 链接缺失或指向其他位置 " + ", ".join(broken) if broken else "Pi 链接均指向当前仓库")

sys.exit(int(errors > 0))
PY
