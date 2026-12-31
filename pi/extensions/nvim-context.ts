/**
 * Tells the model where the user is in Neovim, so a question like "why is this written first?" needs no file
 * and line. Neovim listens on a socket by default, so it needs no plugin or setting: when a message is sent,
 * every running Neovim is asked for its cursor and selection, and the one used last goes along as a message of
 * its own, shown as one dim line. The user's words stay as typed, since learn reads them back as said.
 * `/nvim` switches it for every chat and is remembered, like `/fast`; `[nvim]` in the status line means it is on
 * and a Neovim is running.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir, userInfo } from "node:os";
import { dirname, join, sep } from "node:path";
import { getAgentDir, type ExtensionAPI, type ExtensionContext } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";

const ID = "nvim-context";
const COMMAND_ARGS = ["on", "off", "status"];
/** A Neovim waiting for the rest of a command does not answer; the message goes out without it. */
const ASK_TIMEOUT_MS = 300;
const STATUS_INTERVAL_MS = 3_000;
const MAX_BUFFER_CHARS = 8_000;

export interface Position {
  file: string;
  line: number;
  /** Selected lines, and the words themselves when the selection is part of one line. */
  selection?: { from: number; to: number; words?: string };
  /** The lines around the cursor or the selection, only when the buffer differs from the file. */
  unsaved?: { from: number; to: number; text: string };
  /** When a key was last pressed there, or when it started, in milliseconds. */
  active: number;
}

/**
 * Runs inside Neovim. From a window without a file (a terminal, help, a picker) it falls back to the window
 * before it. Passed in a single-quoted Vim string, so it must not contain a single quote.
 */
const QUERY = `(function()
  local current = vim.api.nvim_get_current_win()
  for _, win in ipairs({ current, vim.fn.win_getid(vim.fn.winnr("#")) }) do
    local buf = vim.api.nvim_win_is_valid(win) and vim.api.nvim_win_get_buf(win)
    local name = buf and vim.api.nvim_buf_get_name(buf) or ""
    if name ~= "" and vim.bo[buf].buftype == "" and not name:find("^%a[%w+.-]*://") then
      local line = vim.api.nvim_win_get_cursor(win)[1]
      local found = { file = name, line = line, active = vim.v.useractive / 1e6 }
      local mode = vim.fn.mode()
      local from, to = line - 20, line + 20
      if win == current and mode:find("^[vV\\22]") then
        local a, b = vim.fn.getpos("v"), vim.fn.getpos(".")
        from, to = math.min(a[2], b[2]), math.max(a[2], b[2])
        found.selection = { from = from, to = to }
        if mode == "v" and from == to then
          found.selection.words = vim.fn.getregion(a, b, { type = "v" })[1]
        end
      end
      if vim.bo[buf].modified then
        from, to = math.max(from, 1), math.min(to, vim.api.nvim_buf_line_count(buf))
        local text = table.concat(vim.api.nvim_buf_get_lines(buf, from - 1, to, false), "\\n")
        found.unsaved = { from = from, to = to, text = text }
      end
      return vim.json.encode(found)
    end
  end
  return ""
end)()`;

/** The switch, shared by every chat. A missing or unreadable file means on. */
const statePath = () => join(getAgentDir(), "extensions", `${ID}.json`);

export function readEnabled(path = statePath()): boolean {
  try {
    return JSON.parse(readFileSync(path, "utf8"))?.enabled !== false;
  } catch {
    return true;
  }
}

export function writeEnabled(enabled: boolean, path = statePath()): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify({ enabled }, null, 2)}\n`, { mode: 0o600 });
  renameSync(temporary, path);
}

/** Where every Neovim of this user listens on macOS: $TMPDIR/nvim.<user>/<random>/nvim.<pid>.0 */
const socketDir = () => join(tmpdir(), `nvim.${userInfo().username}`);

/** Sockets of the Neovims still running; one that crashed leaves its socket behind. */
export function sockets(dir = socketDir()): string[] {
  let paths: string[];
  try {
    paths = readdirSync(dir, { recursive: true, encoding: "utf8" });
  } catch {
    return [];
  }
  return paths.filter((path) => {
    const pid = /(?:^|\/)nvim\.(\d+)\.\d+$/.exec(path)?.[1];
    if (!pid) return false;
    try {
      process.kill(Number(pid), 0);
      return true;
    } catch {
      return false;
    }
  }).map((path) => join(dir, path));
}

function ask(socket: string): Promise<Position | undefined> {
  return new Promise((resolve) => {
    execFile("nvim", ["--clean", "--server", socket, "--remote-expr", `luaeval('${QUERY}')`],
      { timeout: ASK_TIMEOUT_MS, killSignal: "SIGKILL", maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => {
        try {
          const position = JSON.parse(stdout) as Position;
          // A Neovim opened just now, with no key pressed yet, is newer than one used an hour ago.
          resolve(error ? undefined : { ...position, active: Math.max(position.active, statSync(socket).birthtimeMs) });
        } catch {
          resolve(undefined);
        }
      });
  });
}

const real = (path: string) => {
  try { return realpathSync(path); } catch { return path; }
};

/** The Git checkout around a folder; undefined outside one, such as the home folder. */
function projectRoot(cwd: string): string | undefined {
  for (let dir = real(cwd); ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".git"))) return dir;
    if (dir === dirname(dir)) return undefined;
  }
}

/** The Neovim used last. A chat started inside a project only sees files of that project. */
export async function locate(cwd: string, dir = socketDir()): Promise<Position | undefined> {
  const root = projectRoot(cwd);
  const found = (await Promise.all(sockets(dir).map(ask))).filter((position) => position !== undefined)
    .filter((position) => !root || real(position.file).startsWith(root + sep));
  return found.sort((a, b) => b.active - a.active)[0];
}

/** The dim line the user sees, and what the model reads. */
export function describe({ file, line, selection, unsaved }: Position): { label: string; content: string } {
  const home = homedir() + sep;
  const lines = (range: { from: number; to: number }) => (range.from === range.to ? `${range.from}` : `${range.from}–${range.to}`);
  const where = `第 ${line} 行${!selection ? "" : selection.words ? `，选中“${selection.words}”` : `，选中 ${lines(selection)} 行`}${unsaved ? "，有未保存的修改" : ""}`;
  const text = unsaved && unsaved.text.length > MAX_BUFFER_CHARS ? `${unsaved.text.slice(0, MAX_BUFFER_CHARS)}…` : unsaved?.text;
  return {
    label: `[Neovim] ${file.startsWith(home) ? `~/${file.slice(home.length)}` : file} ${where}`,
    content: `[Neovim] ${file} ${where}\n（用户发上一条消息时的光标位置，自动附上；和问题无关就忽略。）`
      + (unsaved ? `\n磁盘上的文件还没有这些修改，编辑器里第 ${lines(unsaved)} 行现在是：\n<buffer>\n${text}\n</buffer>` : ""),
  };
}

export default function nvimContext(pi: ExtensionAPI, dir = socketDir()): void {
  let timer: ReturnType<typeof setInterval> | undefined;
  let shown = false;
  /** What the model was told last; the same place is not repeated. */
  let last: string | undefined;

  const stop = () => {
    clearInterval(timer);
    timer = undefined;
  };
  const updateStatus = (ctx: ExtensionContext) => {
    const show = readEnabled() && sockets(dir).length > 0;
    if (show !== shown) ctx.ui.setStatus(ID, show ? ctx.ui.theme.fg("dim", "[nvim]") : undefined);
    shown = show;
  };

  pi.registerMessageRenderer<{ label: string }>(ID, (message, { outputPad }, theme) =>
    message.details ? new Text(theme.fg("dim", message.details.label), outputPad, 0) : undefined);

  pi.registerCommand("nvim", {
    description: "开关 Neovim 位置：发消息时附上光标所在的文件和行；所有聊天共用，重启后保留",
    getArgumentCompletions: (prefix) => {
      const matches = COMMAND_ARGS.filter((arg) => arg.startsWith(prefix)).map((arg) => ({ value: arg, label: arg }));
      return matches.length > 0 ? matches : null;
    },
    handler: async (args, ctx) => {
      const command = args.trim().toLowerCase();
      if (command !== "" && !COMMAND_ARGS.includes(command)) {
        ctx.ui.notify("用法：/nvim [on|off|status]", "warning");
        return;
      }
      if (command !== "status") {
        try {
          writeEnabled(command === "" ? !readEnabled() : command === "on");
        } catch (error) {
          ctx.ui.notify(`Neovim 位置的开关保存失败：${error instanceof Error ? error.message : String(error)}`, "error");
          return;
        }
        last = undefined;
      }
      if (ctx.mode === "tui") updateStatus(ctx);
      if (!readEnabled()) {
        ctx.ui.notify("Neovim 位置已关闭，开着 nvim 也不会附上。", "info");
        return;
      }
      const position = await locate(ctx.cwd, dir);
      ctx.ui.notify(`Neovim 位置已开启。${position ? `现在是：${describe(position).label}` : "现在没有可附上的文件。"}`, "info");
    },
  });

  pi.on("session_start", (_event, ctx) => {
    stop();
    last = undefined;
    // Print, JSON and RPC runs have nobody at an editor next to them.
    if (ctx.mode !== "tui") return;
    updateStatus(ctx);
    timer = setInterval(() => updateStatus(ctx), STATUS_INTERVAL_MS);
    timer.unref?.();
  });
  pi.on("session_shutdown", (_event, ctx) => {
    stop();
    if (shown) ctx.ui.setStatus(ID, undefined);
    shown = false;
  });
  // The place told last may no longer be in what the model sees.
  pi.on("session_compact", () => { last = undefined; });
  pi.on("session_tree", () => { last = undefined; });

  pi.on("before_agent_start", async (event, ctx) => {
    if (ctx.mode !== "tui" || event.messageType !== "user" || !readEnabled()) return;
    const position = await locate(ctx.cwd, dir);
    if (!position) return;
    const { label, content } = describe(position);
    if (content === last) return;
    last = content;
    return { message: { customType: ID, content, display: true, details: { label } } };
  });
}
