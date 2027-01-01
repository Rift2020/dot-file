#!/bin/sh
set -eu

if [ "$#" -gt 0 ] && { [ "$#" -ne 1 ] || [ "$1" != --list ]; }; then
  printf 'Usage: %s [--list]\n' "$0" >&2
  exit 2
fi

# Settings files are merged into local writable copies; the rest are symlinked.
pi_config_merged="settings.json web-search.json models.json claude-bridge.json"
pi_config_linked="AGENTS.md extensions/base-prompt.ts extensions/prompt-export.ts extensions/recap.ts extensions/paste-image.ts extensions/turn-time.ts extensions/idle-notify.ts extensions/subagent.ts extensions/background-service-tier.ts skills/external-agents/SKILL.md skills/external-agents/claude-progress.py"
# nvim-context looks for Neovim's sockets where macOS puts them; the server does not have it for now.
if [ "$(uname -s)" = Darwin ]; then
  pi_config_linked="$pi_config_linked extensions/nvim-context.ts"
fi
# archify draws diagrams and HTML pages from its own folder (see README). It stands in for the html-page skill
# for now, so html-page is linked only where archify is missing and its own checkout exists.
pi_archify=$HOME/.local/share/archify/bin/archify.mjs
pi_html_tool=$HOME/.local/share/answer-me-with-html/skills/answer-me-with-html/scripts/am.mjs
if [ -f "$pi_archify" ]; then
  pi_config_linked="$pi_config_linked skills/archify/SKILL.md"
elif [ -f "$pi_html_tool" ]; then
  pi_config_linked="$pi_config_linked skills/html-page/SKILL.md"
elif [ "$#" -eq 0 ]; then
  printf 'Not installed, archify skill left out: %s\n' "$pi_archify"
fi
# last30days also drives a separate checkout (see README): link its skill and /last30days only where it exists.
pi_last30days=$HOME/.local/share/last30days-skill/skills/last30days/SKILL.md
if [ -f "$pi_last30days" ]; then
  pi_config_linked="$pi_config_linked skills/last30days/SKILL.md prompts/last30days.md"
elif [ "$#" -eq 0 ]; then
  printf 'Not installed, last30days skill left out: %s\n' "$pi_last30days"
fi
# The Xiaohongshu tools call a local xiaohongshu-mcp service (see README): link them only where it is installed.
pi_xiaohongshu=$HOME/.local/share/xiaohongshu-mcp/xiaohongshu-mcp
if [ -f "$pi_xiaohongshu" ]; then
  pi_config_linked="$pi_config_linked extensions/xiaohongshu.ts"
elif [ "$#" -eq 0 ]; then
  printf 'Not installed, xiaohongshu tools left out: %s\n' "$pi_xiaohongshu"
fi

# check.sh shares the same machine-specific list without entering deployment.
if [ "${1:-}" = --list ]; then
  printf 'merge %s\n' $pi_config_merged
  printf 'link %s\n' $pi_config_linked
  exit 0
fi

# Preflight all destinations before changing any configuration files.
pi_config_source=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
pi_config_target=${PI_CODING_AGENT_DIR:-"$HOME/.pi/agent"}
command -v node >/dev/null 2>&1 || {
  printf 'Node.js is required to merge Pi settings.\n' >&2
  exit 1
}
# Resolve once, just as apply-settings.mjs does, even if the target does not exist yet.
pi_config_target=$(node -p 'require("node:path").resolve(process.argv[1])' -- "$pi_config_target")
if [ -z "$pi_config_target" ] || [ "$pi_config_target" = / ]; then
  printf 'Refusing to deploy Pi settings at the filesystem root.\n' >&2
  exit 1
fi
for pi_config_item in $pi_config_merged $pi_config_linked apply-settings.mjs patches/statusline-today-cost.patch; do
  if [ ! -f "$pi_config_source/$pi_config_item" ]; then
    printf 'Missing source: %s\n' "$pi_config_source/$pi_config_item" >&2
    exit 1
  fi
done
# Every folder a link goes into must be a folder or not exist yet.
for pi_config_item in $pi_config_linked; do
  # Walk only the relative components, so the loop cannot climb past the target.
  pi_config_parent=$pi_config_item
  while [ "${pi_config_parent%/*}" != "$pi_config_parent" ]; do
    pi_config_parent=${pi_config_parent%/*}
    pi_config_dir=$pi_config_target/$pi_config_parent
    if [ -e "$pi_config_dir" ] && [ ! -d "$pi_config_dir" ]; then
      printf 'Existing path left untouched: %s\n' "$pi_config_dir" >&2
      exit 1
    fi
  done
done
for pi_config_item in $pi_config_merged $pi_config_linked; do
  pi_config_from=$pi_config_source/$pi_config_item
  pi_config_to=$pi_config_target/$pi_config_item
  if [ -L "$pi_config_to" ] && [ "$(readlink "$pi_config_to")" = "$pi_config_from" ]; then
    continue
  fi
  case " $pi_config_merged " in
    *" $pi_config_item "*)
      if [ -f "$pi_config_to" ] && [ ! -L "$pi_config_to" ]; then
        continue
      fi
      ;;
  esac
  if [ -e "$pi_config_to" ] || [ -L "$pi_config_to" ]; then
    printf 'Existing path left untouched: %s\n' "$pi_config_to" >&2
    exit 1
  fi
done

set --
for pi_config_item in $pi_config_merged; do
  set -- "$@" "$pi_config_source/$pi_config_item" "$pi_config_target/$pi_config_item"
done
node "$pi_config_source/apply-settings.mjs" "$@"
for pi_config_item in $pi_config_linked; do
  pi_config_to=$pi_config_target/$pi_config_item
  mkdir -p "$(dirname -- "$pi_config_to")"
  if [ ! -L "$pi_config_to" ]; then
    ln -s "$pi_config_source/$pi_config_item" "$pi_config_to"
  fi
  printf 'Linked: %s\n' "$pi_config_to"
done

# Local fix to the pinned statusline package until upstream ships it (see README).
# Pi installs packages on its own, so run this script again after `pi install`.
pi_package=$pi_config_target/npm/node_modules/@reedchan/statusline
pi_patch=$pi_config_source/patches/statusline-today-cost.patch
if [ ! -d "$pi_package" ]; then
  printf 'Not installed yet; run link.sh again after pi install: %s\n' "$pi_package"
elif ! command -v patch >/dev/null 2>&1; then
  printf 'patch(1) is missing; statusline left unpatched\n' >&2
elif patch -d "$pi_package" -p1 -R -s -f --dry-run < "$pi_patch" >/dev/null 2>&1; then
  printf 'Already patched: %s\n' "$pi_package"
elif patch -d "$pi_package" -p1 -s -f --dry-run < "$pi_patch" >/dev/null 2>&1; then
  patch -d "$pi_package" -p1 -s -f < "$pi_patch"
  printf 'Patched: %s\n' "$pi_package"
else
  printf 'Patch no longer applies; check whether upstream fixed it: %s\n' "$pi_patch" >&2
fi
