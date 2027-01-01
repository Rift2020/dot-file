#!/bin/sh
# 为当前用户建立目录链接。已有配置须先由维护者确认、备份。
set -eu
umask 077

if [ "$#" -gt 1 ] || { [ "$#" -eq 1 ] && [ "$1" != --pi ]; }; then
  printf 'Usage: %s [--pi]\n' "$0" >&2
  exit 2
fi

root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
config=${XDG_CONFIG_HOME:-"$HOME/.config"}
rc=${ZDOTDIR:-"$HOME"}/.zshrc
dirs='zsh nvim kitty alacritty tmux pi'

# 先检查全部目录，防止遇到冲突时只部署了一部分。
for name in $dirs; do
  src=$root/$name
  dest=$config/$name
  if [ ! -d "$src" ]; then
    printf '缺少源目录 %s\n' "$src" >&2
    exit 1
  fi
  if [ -e "$dest" ] || [ -L "$dest" ]; then
    if [ ! "$dest" -ef "$src" ]; then
      printf '保留已有路径 %s，请先核对并备份。\n' "$dest" >&2
      exit 1
    fi
  fi
done

mkdir -p "$config" "$(dirname -- "$rc")"
for name in $dirs; do
  if [ ! -e "$config/$name" ]; then
    ln -s "$root/$name" "$config/$name"
    printf '已链接 %s\n' "$config/$name"
  fi
done

if [ ! -e "$rc" ] && [ ! -L "$rc" ]; then
  (set -C; printf '%s\n' 'source "${XDG_CONFIG_HOME:-$HOME/.config}/zsh/.zshrc"' > "$rc")
  printf '已创建 %s\n' "$rc"
else
  printf '保留已有 %s，可用 ./check.sh 检查加载路径。\n' "$rc"
fi

if [ "${1:-}" = --pi ]; then
  exec sh "$root/pi/link.sh"
fi
