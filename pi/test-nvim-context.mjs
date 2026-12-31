import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { homedir, tmpdir, userInfo } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import test from "node:test";
import { pathToFileURL } from "node:url";

// The extension imports Pi's packages at runtime; inside Pi they come from the
// installed release, so resolve them from there for the test as well.
const install = join(homedir(), ".pi/agent/install");
const release = join(install, "releases", readFileSync(join(install, "current-version"), "utf8").trim());
register(`data:text/javascript,${encodeURIComponent(`
const parentURL = ${JSON.stringify(pathToFileURL(join(release, "resolve.js")).href)};
export function resolve(specifier, context, next) {
  return next(specifier, specifier.startsWith("@earendil-works/") ? { ...context, parentURL } : context);
}`)}`);

// A state folder of the test's own: the user's switch is neither read nor changed.
const agent = mkdtempSync(join(tmpdir(), "nvc-agent-"));
process.env.PI_CODING_AGENT_DIR = agent;
test.after(() => rmSync(agent, { recursive: true, force: true }));
const { default: nvimContext, describe, locate, readEnabled, sockets, writeEnabled } = await import("./extensions/nvim-context.ts");
const needsNvim = { skip: spawnSync("nvim", ["--version"]).error ? "nvim is not installed" : false };

/** A folder of its own for sockets and files, so the user's running Neovims are never asked. */
function fixture(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "nvc-")));
  const dir = join(root, `nvim.${userInfo().username}`);
  const running = [];
  t.after(async () => {
    for (const child of running) child.kill("SIGKILL");
    await sleep(50);
    rmSync(root, { recursive: true, force: true });
  });
  const file = (name, lines = 60) => {
    const path = join(root, name);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, Array.from({ length: lines }, (_, i) => `line ${i + 1} word`).join("\n") + "\n");
    return path;
  };
  const open = async (path) => {
    const known = sockets(dir);
    const child = spawn("nvim", ["--clean", "--headless", path], { env: { ...process.env, TMPDIR: root }, stdio: "ignore" });
    running.push(child);
    for (let i = 0; i < 100; i += 1) {
      const socket = sockets(dir).find((candidate) => !known.includes(candidate));
      if (socket && spawnSync("nvim", ["--clean", "--server", socket, "--remote-expr", "1"], { timeout: 1000 }).status === 0) {
        const keys = (text, answers = true) => {
          execFileSync("nvim", ["--clean", "--server", socket, "--remote-send", text]);
          // Answers once the keys are done; the first :help can take longer than the extension waits.
          if (answers) execFileSync("nvim", ["--clean", "--server", socket, "--remote-expr", "1"], { timeout: 10_000 });
        };
        return { child, keys };
      }
      await sleep(20);
    }
    throw new Error("nvim did not start");
  };
  return { root, dir, file, open };
}

function chat(dir, { mode = "tui", cwd = "/" } = {}) {
  const handlers = new Map(), statuses = [], notices = [];
  let command;
  nvimContext({ on: (event, handler) => handlers.set(event, handler), registerMessageRenderer() {}, registerCommand: (_name, options) => { command = options.handler; } }, dir);
  const ctx = { mode, cwd, ui: { theme: { fg: (_color, text) => text }, setStatus: (_key, text) => statuses.push(text), notify: (message, level) => notices.push([message, level]) } };
  const fire = (event, fields = {}) => handlers.get(event)({ type: event, ...fields }, ctx);
  return { statuses, notices, fire, send: (messageType = "user") => fire("before_agent_start", { messageType }), nvim: (args = "") => command(args, ctx) };
}

test("cursor, selected lines, selected words and unsaved text", needsNvim, async (t) => {
  const f = fixture(t);
  const path = f.file("a.txt");
  const nvim = await f.open(path);
  nvim.keys("30G");
  let found = await locate("/", f.dir);
  assert.deepEqual([found.file, found.line, found.selection, found.unsaved], [path, 30, undefined, undefined]);
  nvim.keys("Vjj");
  assert.deepEqual((await locate("/", f.dir)).selection, { from: 30, to: 32 });
  nvim.keys("<Esc>30G0wviwl<Esc>0viw");
  assert.deepEqual((await locate("/", f.dir)).selection, { from: 30, to: 30, words: "line" });
  nvim.keys("<Esc>ochanged<Esc>");
  found = await locate("/", f.dir);
  assert.deepEqual([found.line, found.unsaved.from, found.unsaved.to], [31, 11, 51]);
  assert.match(found.unsaved.text, /line 30 word\nchanged\nline 31 word/);
});

test("help falls back to the file before it; a buffer without a file gives nothing", needsNvim, async (t) => {
  const f = fixture(t);
  const path = f.file("a.txt");
  const nvim = await f.open(path);
  nvim.keys("7G:help<CR>");
  const found = await locate("/", f.dir);
  assert.deepEqual([found.file, found.line], [path, 7]);
  nvim.keys(":only<CR>");
  assert.equal(await locate("/", f.dir), undefined);
});

test("the Neovim used last wins, and a project chat only sees its own files", needsNvim, async (t) => {
  const f = fixture(t);
  const inside = f.file("project/src/a.txt"), outside = f.file("other/b.txt");
  mkdirSync(join(f.root, "project/.git"));
  const first = await f.open(inside);
  first.keys("5G");
  const second = await f.open(outside); // no key pressed yet, but it was opened later
  assert.equal((await locate("/", f.dir)).file, outside);
  assert.equal((await locate(join(f.root, "project/src"), f.dir)).file, inside);
  assert.equal(await locate(join(f.root, "project"), join(f.root, "none")), undefined);
  first.keys("6G");
  assert.equal((await locate("/", f.dir)).file, inside);
  second.child.kill("SIGKILL"); // a crash leaves the socket behind
  await sleep(100);
  assert.equal(sockets(f.dir).length, 1);
});

test("a Neovim in the middle of a command does not hold the message up", needsNvim, async (t) => {
  const f = fixture(t);
  const nvim = await f.open(f.file("a.txt"));
  nvim.keys("2", false);
  await sleep(100);
  const begin = Date.now();
  assert.equal(await locate("/", f.dir), undefined);
  assert.ok(Date.now() - begin < 1_000);
});

test("a place is told once, again after a compaction, and only for typed messages in the terminal", needsNvim, async (t) => {
  const f = fixture(t);
  const path = f.file("a.txt");
  const nvim = await f.open(path);
  const { fire, send } = chat(f.dir);
  t.after(() => fire("session_shutdown"));
  fire("session_start");
  const { message } = await send();
  assert.equal(message.customType, "nvim-context");
  assert.equal(message.display, true);
  assert.equal(message.details.label, `[Neovim] ${path} 第 1 行`);
  assert.ok(message.content.startsWith(`${message.details.label}\n`));
  assert.equal(await send(), undefined);
  fire("session_compact");
  assert.ok(await send());
  nvim.keys("j");
  assert.equal(await send("custom"), undefined);
  assert.match((await send()).message.content, /第 2 行/);
  assert.equal(await chat(f.dir, { mode: "rpc" }).send(), undefined);
});

test("/nvim is remembered, reaches chats already open, and shows in the status line", needsNvim, async (t) => {
  t.after(() => rmSync(join(agent, "extensions"), { recursive: true, force: true }));
  const f = fixture(t);
  await f.open(f.file("a.txt"));
  const one = chat(f.dir), two = chat(f.dir);
  t.after(() => { one.fire("session_shutdown"); two.fire("session_shutdown"); });
  one.fire("session_start");
  two.fire("session_start");
  assert.deepEqual(one.statuses, ["[nvim]"]);
  await one.nvim();
  assert.equal(readEnabled(), false);
  assert.deepEqual(one.statuses, ["[nvim]", undefined]);
  assert.match(one.notices.at(-1)[0], /已关闭/);
  assert.equal(await one.send(), undefined);
  assert.equal(await two.send(), undefined);
  const later = chat(f.dir);
  later.fire("session_start");
  later.fire("session_shutdown");
  assert.deepEqual(later.statuses, []);
  await two.nvim("on");
  assert.match(two.notices.at(-1)[0], /已开启。现在是：\[Neovim\] .*a\.txt 第 1 行/);
  assert.ok(await one.send());
  await one.nvim("maybe");
  assert.deepEqual(one.notices.at(-1), ["用法：/nvim [on|off|status]", "warning"]);
  assert.equal(readEnabled(), true);
});

test("the switch is on until it is turned off, and a broken file counts as on", () => {
  const path = join(agent, "switch", "state.json");
  assert.equal(readEnabled(path), true);
  writeEnabled(false, path);
  assert.equal(readEnabled(path), false);
  writeFileSync(path, "{");
  assert.equal(readEnabled(path), true);
});

test("without a running Neovim nothing is shown or added", async (t) => {
  const f = fixture(t);
  const { statuses, notices, fire, send, nvim } = chat(f.dir);
  t.after(() => fire("session_shutdown"));
  fire("session_start");
  assert.equal(await send(), undefined);
  await nvim("status");
  assert.deepEqual(statuses, []);
  assert.deepEqual(notices, [["Neovim 位置已开启。现在没有可附上的文件。", "info"]]);
});

test("the shown line shortens the home folder; the model gets the full path and the unsaved text", () => {
  const file = join(homedir(), "code/a.ts");
  const { label, content } = describe({ file, line: 47, selection: { from: 45, to: 49 }, unsaved: { from: 45, to: 49, text: "x".repeat(9_000) }, active: 0 });
  assert.equal(label, "[Neovim] ~/code/a.ts 第 47 行，选中 45–49 行，有未保存的修改");
  assert.ok(content.startsWith(`[Neovim] ${file} 第 47 行`));
  assert.match(content, /第 45–49 行现在是：\n<buffer>\nx{8000}…\n<\/buffer>$/);
  assert.equal(describe({ file: "/a", line: 3, selection: { from: 3, to: 3, words: "foo" }, active: 0 }).label, "[Neovim] /a 第 3 行，选中“foo”");
});
