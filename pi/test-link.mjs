import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const config = dirname(fileURLToPath(import.meta.url));
const LINKED = ["AGENTS.md", "extensions/base-prompt.ts", "extensions/prompt-export.ts", "extensions/recap.ts", "extensions/paste-image.ts", "extensions/turn-time.ts", "extensions/idle-notify.ts", "extensions/subagent.ts", "extensions/background-service-tier.ts", "skills/external-agents/SKILL.md", "skills/external-agents/claude-progress.py", ...(process.platform === "darwin" ? ["extensions/nvim-context.ts"] : [])];
const ARCHIFY = "skills/archify/SKILL.md";
const HTML_SKILL = "skills/html-page/SKILL.md";
const LAST30DAYS = ["skills/last30days/SKILL.md", "prompts/last30days.md"];
const XIAOHONGSHU = "extensions/xiaohongshu.ts";
function fixture(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "pi-dotfiles-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = join(root, "dot files");
  const target = join(root, "agent");
  const home = join(root, "home");
  mkdirSync(source);
  mkdirSync(home);
  mkdirSync(join(source, "extensions"));
  mkdirSync(join(source, "patches"));
  mkdirSync(join(source, "skills/external-agents"), { recursive: true });
  mkdirSync(join(source, "skills/archify"));
  mkdirSync(join(source, "skills/html-page"));
  mkdirSync(join(source, "skills/last30days"));
  mkdirSync(join(source, "prompts"));
  for (const file of ["patches/statusline-today-cost.patch", "link.sh", "apply-settings.mjs", "settings.json", "AGENTS.md", "web-search.json", "models.json", "claude-bridge.json", ARCHIFY, HTML_SKILL, ...LAST30DAYS, XIAOHONGSHU, ...LINKED.slice(1)]) {
    copyFileSync(join(config, file), join(source, file));
  }
  const settings = join(target, "settings.json");
  return {
    source, target, settings, home,
    run(destination = target, ...args) {
      const result = spawnSync("sh", [join(source, "link.sh"), ...args], {
        timeout: 10_000,
        encoding: "utf8", env: { ...process.env, HOME: home, PI_CODING_AGENT_DIR: destination },
      });
      if (result.error) throw result.error;
      return result;
    },
    read() { return JSON.parse(readFileSync(settings, "utf8")); },
  };
}

function success(result) {
  assert.equal(result.status, 0, result.stderr);
}

test("--list reports only applicable resources and invalid options never deploy", (t) => {
  const f = fixture(t);
  const expected = ["settings.json", "web-search.json", "models.json", "claude-bridge.json"]
    .map((file) => `merge ${file}`).concat(LINKED.map((file) => `link ${file}`));
  function list() {
    const result = f.run(f.target, "--list");
    success(result);
    return result.stdout.trimEnd().split("\n");
  }
  assert.deepEqual(list(), expected);
  const service = join(f.home, ".local/share/xiaohongshu-mcp/xiaohongshu-mcp");
  mkdirSync(dirname(service), { recursive: true });
  writeFileSync(service, "");
  assert.deepEqual(list(), [...expected, `link ${XIAOHONGSHU}`]);
  assert.equal(f.run(f.target, "--unknown").status, 2);
  assert.equal(f.run(f.target, "--list", "extra").status, 2);
  assert.equal(existsSync(f.target), false);
});

test("fresh deployment and repeated application are idempotent", (t) => {
  const f = fixture(t);
  success(f.run());
  assert.ok(lstatSync(f.settings).isFile());
  assert.equal(statSync(f.settings).mode & 0o777, 0o600);
  assert.deepEqual(f.read(), JSON.parse(readFileSync(join(f.source, "settings.json"))));
  for (const file of LINKED) {
    assert.equal(readlinkSync(join(f.target, file)), join(f.source, file));
  }
  const search = join(f.target, "web-search.json");
  assert.ok(lstatSync(search).isFile());
  assert.deepEqual(JSON.parse(readFileSync(search, "utf8")), JSON.parse(readFileSync(join(f.source, "web-search.json"))));
  const models = join(f.target, "models.json");
  assert.ok(lstatSync(models).isFile());
  assert.equal(statSync(models).mode & 0o777, 0o600);
  assert.deepEqual(JSON.parse(readFileSync(models, "utf8")), JSON.parse(readFileSync(join(f.source, "models.json"))));
  const bridge = join(f.target, "claude-bridge.json");
  assert.ok(lstatSync(bridge).isFile());
  assert.equal(statSync(bridge).mode & 0o777, 0o600);
  assert.deepEqual(JSON.parse(readFileSync(bridge, "utf8")), { provider: { systemPromptPreset: false } });
  const before = statSync(f.settings).mtimeMs;
  const searchBefore = statSync(search).mtimeMs;
  const modelsBefore = statSync(models).mtimeMs;
  success(f.run());
  assert.equal(statSync(f.settings).mtimeMs, before);
  assert.equal(statSync(search).mtimeMs, searchBefore);
  assert.equal(statSync(models).mtimeMs, modelsBefore);
  assert.equal(existsSync(`${f.settings}.before-dotfiles.bak`), false);
});

test("trailing slashes and dot components resolve to the same deployment", (t) => {
  const f = fixture(t);
  success(f.run(`${f.target}/`));
  const before = statSync(f.settings).mtimeMs;
  success(f.run(`${f.target}/.///`));
  assert.equal(statSync(f.settings).mtimeMs, before);
  assert.equal(readlinkSync(join(f.target, "skills/external-agents/SKILL.md")), join(f.source, "skills/external-agents/SKILL.md"));
  assert.equal(existsSync(`${f.settings}.before-dotfiles.bak`), false);
});

test("archify is linked where it is installed, and html-page only where archify is missing", (t) => {
  const install = (f, tool) => {
    const file = join(f.home, ".local/share", tool);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, "");
  };
  const htmlTool = "answer-me-with-html/skills/answer-me-with-html/scripts/am.mjs";
  const f = fixture(t);
  const without = f.run();
  success(without);
  assert.match(without.stdout, /archify skill left out/);
  for (const skill of [ARCHIFY, HTML_SKILL]) assert.equal(existsSync(join(f.target, skill)), false);
  install(f, htmlTool);
  const html = f.run();
  success(html);
  assert.doesNotMatch(html.stdout, /archify skill left out/);
  assert.equal(readlinkSync(join(f.target, HTML_SKILL)), join(f.source, HTML_SKILL));
  assert.equal(existsSync(join(f.target, ARCHIFY)), false);

  const both = fixture(t);
  install(both, htmlTool);
  install(both, "archify/bin/archify.mjs");
  success(both.run());
  assert.equal(readlinkSync(join(both.target, ARCHIFY)), join(both.source, ARCHIFY));
  assert.equal(existsSync(join(both.target, HTML_SKILL)), false);
});

test("the last30days skill and command are linked only on a machine that has its checkout", (t) => {
  const f = fixture(t);
  const without = f.run();
  success(without);
  assert.match(without.stdout, /last30days skill left out/);
  for (const file of LAST30DAYS) assert.equal(existsSync(join(f.target, file)), false);
  const upstream = join(f.home, ".local/share/last30days-skill/skills/last30days/SKILL.md");
  mkdirSync(dirname(upstream), { recursive: true });
  writeFileSync(upstream, "");
  const installed = f.run();
  success(installed);
  assert.doesNotMatch(installed.stdout, /last30days skill left out/);
  for (const file of LAST30DAYS) assert.equal(readlinkSync(join(f.target, file)), join(f.source, file));
});

test("the Xiaohongshu tools are linked only on a machine that has the service", (t) => {
  const f = fixture(t);
  const without = f.run();
  success(without);
  assert.match(without.stdout, /xiaohongshu tools left out/);
  assert.equal(existsSync(join(f.target, XIAOHONGSHU)), false);
  const service = join(f.home, ".local/share/xiaohongshu-mcp/xiaohongshu-mcp");
  mkdirSync(dirname(service), { recursive: true });
  writeFileSync(service, "");
  const installed = f.run();
  success(installed);
  assert.doesNotMatch(installed.stdout, /xiaohongshu tools left out/);
  assert.equal(readlinkSync(join(f.target, XIAOHONGSHU)), join(f.source, XIAOHONGSHU));
});

// The pre-image of every hunk, which the patch applies to with offsets like the real file.
function unpatchedStatusline() {
  const patch = readFileSync(join(config, "patches/statusline-today-cost.patch"), "utf8");
  return patch.split("\n").filter((line) => /^[ -](?!-- )/.test(line)).map((line) => line.slice(1)).join("\n") + "\n";
}

test("statusline fix is applied once to the installed package and a changed upstream is reported", (t) => {
  const f = fixture(t);
  const first = f.run();
  success(first);
  assert.match(first.stdout, /Not installed yet/);
  const file = join(f.target, "npm/node_modules/@reedchan/statusline/extensions/statusline/index.ts");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, unpatchedStatusline());
  const patched = f.run();
  success(patched);
  assert.match(patched.stdout, /Patched:/);
  assert.match(readFileSync(file, "utf8"), /entry\.message\.usage/);
  const again = f.run();
  success(again);
  assert.match(again.stdout, /Already patched:/);
  writeFileSync(file, "export {}\n");
  const changed = f.run();
  success(changed);
  assert.match(changed.stderr, /no longer applies/);
  assert.equal(readFileSync(file, "utf8"), "export {}\n");
});

test("merge preserves local state and nested settings, replaces shared arrays", (t) => {
  const f = fixture(t);
  mkdirSync(f.target);
  const original = JSON.stringify({
    deviceId: "local-device", lastChangelogVersion: "local-version", httpProxy: "http://localhost:7890",
    theme: "dark", compaction: { enabled: false, reserveTokens: 12345 }, packages: ["local-package"],
  });
  writeFileSync(f.settings, original);
  // Explicitly remove runtime keys from the fixture, including when testing legacy dotfiles.
  const shared = JSON.parse(readFileSync(join(f.source, "settings.json")));
  delete shared.deviceId;
  delete shared.lastChangelogVersion;
  writeFileSync(join(f.source, "settings.json"), JSON.stringify(shared));
  success(f.run());
  assert.equal(f.read().deviceId, "local-device");
  assert.equal(f.read().lastChangelogVersion, "local-version");
  assert.equal(f.read().httpProxy, "http://localhost:7890");
  assert.equal(f.read().theme, shared.theme);
  assert.deepEqual(f.read().compaction, { enabled: true, reserveTokens: 12345 });
  assert.deepEqual(f.read().packages, shared.packages);
  assert.equal(readFileSync(`${f.settings}.before-dotfiles.bak`, "utf8"), original);
  success(f.run());
  assert.equal(readFileSync(`${f.settings}.before-dotfiles.bak`, "utf8"), original);
});

test("search settings keep machine-only keys and migrate a legacy symlink", (t) => {
  const f = fixture(t);
  mkdirSync(f.target);
  const search = join(f.target, "web-search.json");
  const original = JSON.stringify({ ssrf: { allowRanges: ["10.0.0.0/8"] }, githubClone: { clonePath: "/local/cache" } });
  writeFileSync(search, original);
  success(f.run());
  const shared = JSON.parse(readFileSync(join(f.source, "web-search.json")));
  assert.deepEqual(JSON.parse(readFileSync(search, "utf8")), { ...shared, githubClone: { clonePath: "/local/cache" } });
  assert.equal(readFileSync(`${search}.before-dotfiles.bak`, "utf8"), original);
  assert.equal(statSync(search).mode & 0o777, 0o600);
  const g = fixture(t);
  mkdirSync(g.target);
  const legacy = join(g.target, "web-search.json");
  symlinkSync(join(g.source, "web-search.json"), legacy);
  success(g.run());
  assert.ok(lstatSync(legacy).isFile());
  assert.deepEqual(JSON.parse(readFileSync(legacy, "utf8")), shared);
});

test("model overrides keep this machine's own endpoints and provider settings", (t) => {
  const f = fixture(t);
  mkdirSync(f.target);
  const models = join(f.target, "models.json");
  const ollama = { baseUrl: "http://localhost:11434/v1", api: "openai-completions", apiKey: "ollama", models: [{ id: "qwen2.5-coder:7b" }] };
  writeFileSync(models, JSON.stringify({ providers: { ollama, openai: { baseUrl: "https://proxy.example.com/v1" } } }));
  success(f.run());
  const shared = JSON.parse(readFileSync(join(f.source, "models.json")));
  assert.deepEqual(JSON.parse(readFileSync(models, "utf8")), {
    providers: { ollama, openai: { baseUrl: "https://proxy.example.com/v1", ...shared.providers.openai } },
  });
  assert.equal(statSync(models).mode & 0o777, 0o600);
});

test("legacy settings symlink is migrated without writing to the repository", (t) => {
  const f = fixture(t);
  mkdirSync(f.target);
  const original = readFileSync(join(f.source, "settings.json"), "utf8");
  symlinkSync(join(f.source, "settings.json"), f.settings);
  success(f.run());
  assert.ok(lstatSync(f.settings).isFile());
  assert.equal(readFileSync(join(f.source, "settings.json"), "utf8"), original);
  assert.equal(readFileSync(`${f.settings}.before-dotfiles.bak`, "utf8"), original);
});

test("conflicting resource is left untouched before settings are changed", (t) => {
  const f = fixture(t);
  mkdirSync(f.target);
  writeFileSync(join(f.target, "AGENTS.md"), "local instructions");
  assert.notEqual(f.run().status, 0);
  assert.equal(existsSync(f.settings), false);
  assert.equal(readFileSync(join(f.target, "AGENTS.md"), "utf8"), "local instructions");
  assert.equal(existsSync(join(f.target, "web-search.json")), false);
});

test("existing extension files and a non-directory extensions path are left untouched", (t) => {
  const f = fixture(t);
  mkdirSync(join(f.target, "extensions"), { recursive: true });
  writeFileSync(join(f.target, "extensions/base-prompt.ts"), "local extension");
  assert.notEqual(f.run().status, 0);
  assert.equal(existsSync(f.settings), false);
  assert.equal(readFileSync(join(f.target, "extensions/base-prompt.ts"), "utf8"), "local extension");
  rmSync(join(f.target, "extensions"), { recursive: true });
  writeFileSync(join(f.target, "extensions"), "not a directory");
  assert.notEqual(f.run().status, 0);
  assert.equal(existsSync(f.settings), false);
  assert.equal(existsSync(join(f.target, "AGENTS.md")), false);
});

test("a non-directory skills path is left untouched before settings are changed", (t) => {
  const f = fixture(t);
  mkdirSync(f.target);
  writeFileSync(join(f.target, "skills"), "not a directory");
  assert.notEqual(f.run().status, 0);
  assert.equal(existsSync(f.settings), false);
  assert.equal(readFileSync(join(f.target, "skills"), "utf8"), "not a directory");
  rmSync(join(f.target, "skills"));
  mkdirSync(join(f.target, "skills"));
  writeFileSync(join(f.target, "skills/external-agents"), "not a directory");
  assert.notEqual(f.run().status, 0);
  assert.equal(existsSync(f.settings), false);
});

test("foreign and dangling settings symlinks are refused", (t) => {
  const f = fixture(t);
  mkdirSync(f.target);
  const other = join(f.target, "other.json");
  writeFileSync(other, "{}");
  symlinkSync(other, f.settings);
  assert.notEqual(f.run().status, 0);
  assert.equal(readFileSync(other, "utf8"), "{}");
  rmSync(other);
  assert.notEqual(f.run().status, 0);
  assert.ok(lstatSync(f.settings).isSymbolicLink());
});

test("invalid JSON and non-object settings cause no resource changes", (t) => {
  const f = fixture(t);
  mkdirSync(f.target);
  for (const content of ["invalid", "null", "[]"]) {
    writeFileSync(f.settings, content);
    assert.notEqual(f.run().status, 0);
    assert.equal(readFileSync(f.settings, "utf8"), content);
    assert.equal(existsSync(join(f.target, "AGENTS.md")), false);
  }
  // A bad second file stops the run before the first one is written.
  rmSync(f.settings);
  writeFileSync(join(f.target, "web-search.json"), "invalid");
  assert.notEqual(f.run().status, 0);
  assert.equal(existsSync(f.settings), false);
  assert.equal(readFileSync(join(f.target, "web-search.json"), "utf8"), "invalid");
});

test("missing source and settings directory are refused", (t) => {
  const f = fixture(t);
  mkdirSync(f.settings, { recursive: true });
  assert.notEqual(f.run().status, 0);
  rmSync(f.settings, { recursive: true });
  rmSync(join(f.source, "web-search.json"));
  assert.notEqual(f.run().status, 0);
  assert.equal(existsSync(f.settings), false);
});

test("deployment into source directory is refused without changing source", (t) => {
  const f = fixture(t);
  const original = readFileSync(join(f.source, "settings.json"), "utf8");
  assert.notEqual(f.run(f.source).status, 0);
  assert.equal(readFileSync(join(f.source, "settings.json"), "utf8"), original);
});
