import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { register } from "node:module";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";
import { pathToFileURL } from "node:url";

// The extension imports Pi's packages at runtime; inside Pi they come from the
// installed release, so resolve them from there for the test as well.
const install = join(homedir(), ".pi/agent/install");
const release = join(install, "releases", readFileSync(join(install, "current-version"), "utf8").trim());
register(`data:text/javascript,${encodeURIComponent(`
const parentURL = ${JSON.stringify(pathToFileURL(join(release, "resolve.js")).href)};
export function resolve(specifier, context, next) {
  const pi = specifier.startsWith("@earendil-works/") || specifier === "typebox" || specifier.startsWith("typebox/");
  return next(specifier, pi ? { ...context, parentURL } : context);
}`)}`);
const ext = await import("./extensions/xiaohongshu.ts");

const base = mkdtempSync(join(tmpdir(), "xiaohongshu-test-"));
after(() => rmSync(base, { recursive: true, force: true }));

// 0x6b079264 seconds is 2026-11-26 local time in Asia/Shanghai; the tests run in that zone.
process.env.TZ = "Asia/Shanghai";
const ID = "6b079264000000002b019bf5";
const TOKEN = "ABqh_4pQHvl4CWY-2mGPAQ7K42SaiHbpdm_vYivfCS6NM=";
const URL = `https://www.xiaohongshu.com/explore/${ID}?xsec_token=${TOKEN}`;
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 "), Buffer.alloc(8)]);

const feed = (id, title, extra = {}) => ({
  xsecToken: "tok", id, modelType: "note",
  noteCard: { type: "normal", displayTitle: title, user: { userId: "u1", nickname: "作者甲", avatar: "https://avatar" },
    interactInfo: { liked: false, likedCount: "1.2万", commentCount: "17", collectedCount: "120", sharedCount: "85" },
    cover: { urlDefault: "http://cover" }, ...extra },
});
const NOTE = {
  noteId: ID, xsecToken: TOKEN, title: "上海2027年度医保缴费开始了", type: "normal", time: 1795662044000, ipLocation: "上海",
  desc: "缴费详见p3\n\t\n#随申办[话题]# #医保[话题]#", user: { userId: "u1", nickname: "随申办", avatar: "https://avatar" },
  interactInfo: { likedCount: "109", commentCount: "17", collectedCount: "120", sharedCount: "" },
  imageList: [1, 2, 3].map((n) => ({ width: 1080, height: 1440, urlDefault: `http://img/${n}`, urlPre: `http://pre/${n}` })),
};
const COMMENTS = { hasMore: false, cursor: "c", list: [
  { id: "c1", content: "为什么不能续保", likeCount: "5", createTime: 1795916133000, ipLocation: "上海", userInfo: { nickname: "Donjon", avatar: "" },
    subCommentCount: "9", showTags: [], subComments: [
      { content: "+1", likeCount: "0", ipLocation: "上海", userInfo: { nickname: "momo" }, showTags: [] },
      { content: "可以的", likeCount: "3", ipLocation: "上海", userInfo: { nickname: "随申办" }, showTags: ["is_author"] }] },
  ...Array.from({ length: 11 }, (_, i) => ({ id: `x${i}`, content: `评论${i}`, likeCount: "0", createTime: 1795916133000, userInfo: { nickname: `用户${i}` } })),
] };

test("dates come from the note ID, links keep the token, topic tags read cleanly", () => {
  assert.equal(ext.idDate(ID), "2026-11-26");
  assert.equal(ext.idDate("ffffffff0000000000000000"), undefined); // in the future
  assert.equal(ext.idDate("not-an-id"), undefined);
  assert.equal(ext.noteUrl(ID, TOKEN), URL);
  assert.deepEqual(ext.parseNoteUrl(`${URL}&xsec_source=pc_search`), { id: ID, token: TOKEN });
  assert.deepEqual(ext.parseNoteUrl(`https://www.xiaohongshu.com/user/profile/657cfbc4000000001902e3b7/${ID}?xsec_token=${encodeURIComponent(TOKEN)}`),
    { id: ID, token: TOKEN });
  assert.match(ext.parseNoteUrl(`https://www.xiaohongshu.com/explore/${ID}`).error, /xsec_token/);
  assert.match(ext.parseNoteUrl("http://xhslink.com/a/abc").error, /短链接/);
  assert.match(ext.parseNoteUrl("笔记").error, /不是一个链接/);
  assert.equal(ext.cleanDesc(NOTE.desc), "缴费详见p3\n\n#随申办 #医保");
});

test("images are recognized by their bytes", () => {
  assert.equal(ext.imageType(WEBP), "image/webp");
  assert.equal(ext.imageType(Buffer.from([0xff, 0xd8, 0xff])), "image/jpeg");
  assert.equal(ext.imageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])), "image/png");
  assert.equal(ext.imageType(Buffer.from("GIF89a")), "image/gif");
  assert.equal(ext.imageType(Buffer.from("....ftypheic")), undefined);
});

test("a search lists each note on one line with its link; avatars and IDs of people stay out", () => {
  const text = ext.formatSearch("医保", { sort: "最新", time: "一周内" }, { feeds: [
    feed(ID, "上海医保"), feed("6b17920a000000000d039b46", " ", { type: "video", video: { capa: { duration: 95 } } }),
    { id: "x", modelType: "hot_query" }] });
  assert.equal(text, [
    "小红书搜索「医保」（按最新，一周内）：2 篇，日期按笔记 ID 推算。",
    "1. 上海医保 · 作者甲 · 2026-11-26 · 图文 · 赞 1.2万 评 17 藏 120",
    `   https://www.xiaohongshu.com/explore/${ID}?xsec_token=tok`,
    "2. （无标题） · 作者甲 · 2026-12-08 · 视频 1:35 · 赞 1.2万 评 17 藏 120",
    "   https://www.xiaohongshu.com/explore/6b17920a000000000d039b46?xsec_token=tok",
  ].join("\n"));
  assert.equal(ext.formatSearch("医保", {}, { feeds: [] }), "小红书搜索「医保」：没有结果。");
});

test("a note gives its body, counts, image count and comments with replies", () => {
  const text = ext.formatNote(NOTE, COMMENTS, 2);
  assert.equal(text, [
    "上海2027年度医保缴费开始了",
    "作者 随申办 · 发布 2026-11-26 11:00 · IP 上海 · 图文 3 张图 · 赞 109 评 17 藏 120",
    URL,
    "",
    "缴费详见p3",
    "",
    "#随申办 #医保",
    "",
    "图片共 3 张。要看哪几张，用 images 参数给序号（如 [1,3]）。",
    "",
    "评论（显示 2 条，共 17 条）：",
    "1. Donjon（上海） · 2026-11-29 · 赞 5 · 9 条回复：为什么不能续保",
    "   ↳ momo（上海） · 赞 0：+1",
    "   ↳ 随申办（作者，上海） · 赞 3：可以的",
    "2. 用户0 · 2026-11-29 · 赞 0：评论0",
  ].join("\n"));
  assert.match(ext.formatNote(NOTE, COMMENTS, 0), /评论共 17 条，这次没取。$/);
  assert.match(ext.formatNote(NOTE, { list: [] }, 10), /评论：没有取到（笔记显示共 17 条）。$/);
  const video = ext.formatNote({ ...NOTE, type: "video", time: 0, imageList: [NOTE.imageList[0]],
    video: { capa: { duration: 155 }, subtitles: { zh: [] } } }, COMMENTS, 0);
  assert.match(video, /发布 2026-11-26（按 ID 推算） · IP 上海 · 视频 2:35，有字幕（这个工具读不了视频内容）/);
  assert.match(video, /封面共 1 张/);
});

// ---------------------------------------------------------------- gate

test("the gate lets two requests run at once across processes and spaces their starts", async () => {
  const dir = join(base, "gate-1");
  // Two gates on one directory behave like two Pi processes.
  const gates = [ext.gate(dir, 2, [40, 60], Math.random, 5), ext.gate(dir, 2, [40, 60], Math.random, 5)];
  let running = 0, most = 0;
  const starts = [];
  const job = async () => {
    starts.push(Date.now());
    most = Math.max(most, ++running);
    await new Promise((resolve) => setTimeout(resolve, 80));
    running--;
  };
  await Promise.all(Array.from({ length: 6 }, (_, i) => gates[i % 2](job)));
  assert.equal(most, 2);
  starts.sort((a, b) => a - b);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= 35, `starts ${starts[i] - starts[i - 1]} ms apart`);
  assert.equal(existsSync(join(dir, "slot-0")) || existsSync(join(dir, "slot-1")) || existsSync(join(dir, "start-0")), false);
});

test("a slot left by a process that is gone is taken over; waiting stops on abort", async () => {
  const dir = join(base, "gate-2");
  const gone = spawnSync("true").pid;
  const run = ext.gate(dir, 1, [0, 0], Math.random, 5);
  await run(async () => {}); // creates the directory
  writeFileSync(join(dir, "slot-0"), String(gone));
  assert.equal(await run(async () => "ran"), "ran");

  writeFileSync(join(dir, "slot-0"), String(process.pid)); // held by a live process
  const controller = new AbortController();
  const waiting = run(async () => "should not run", controller.signal);
  setTimeout(() => controller.abort(), 30);
  await assert.rejects(waiting, /已中断/);
  rmSync(join(dir, "slot-0"));
});

// ---------------------------------------------------------------- tools

/** A fake service: `reply` maps a request to [status, body]; every request is recorded. */
async function service(reply) {
  const requests = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => body += chunk);
    req.on("end", async () => {
      const request = { path: req.url, body: JSON.parse(body) };
      requests.push(request);
      const [status, payload] = await reply(request);
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(payload));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  after(() => server.close());
  return { base: `http://127.0.0.1:${server.address().port}`, requests };
}

const ok = (data) => [200, { success: true, data, message: "ok" }];

function load(base, { fetch = async () => new Response(WEBP), model = { id: "vision", input: ["text", "image"] } } = {}) {
  const tools = new Map();
  const handlers = new Map();
  const fetched = [];
  const loadouts = []; // every pi.setActiveTools call
  let active = ["read", "bash"];
  ext.xiaohongshu({ base, gate: (job) => job(), fetch: async (url, init) => { fetched.push(url); return fetch(url, init); } })({
    registerTool: (tool) => tools.set(tool.name, tool), on: (event, handler) => handlers.set(event, handler),
    getActiveTools: () => [...active], setActiveTools: (names) => { active = [...names]; loadouts.push(active); },
  });
  const ctx = { model };
  const run = (name, params, signal) => tools.get(name).execute("call", params, signal, undefined, ctx);
  const fire = (event, fields = {}) => handlers.get(event)({ type: event, ...fields }, ctx);
  return { tools, run, fire, fetched, ctx, loadouts };
}

const text = (result) => result.content.filter((part) => part.type === "text").map((part) => part.text).join("\n");

test("the tools start inactive and join the loadout once a user message names Xiaohongshu or last30days", () => {
  const { tools, fire, loadouts } = load("http://unused");
  for (const tool of tools.values()) assert.equal(tool.defaultActive, false);
  fire("before_agent_start", { messageType: "user", prompt: "上海医保怎么交" });
  fire("before_agent_start", { messageType: "custom", message: { content: "小红书" } });
  assert.deepEqual(loadouts, []);
  fire("before_agent_start", { messageType: "user", prompt: "去小红书上看看大家怎么说" });
  assert.deepEqual(loadouts, [["read", "bash", "xiaohongshu_search", "xiaohongshu_note"]]);
  fire("before_agent_start", { messageType: "user", prompt: "小红书第二篇的图呢" }); // already active
  assert.equal(loadouts.length, 1);
  for (const prompt of ["用 last30days 调研：上海医保", "https://www.xiaohongshu.com/explore/x", "XHS 上有吗", "红书"]) {
    assert.match(prompt, ext.NAMED);
  }
  for (const prompt of ["xhs2026.png 打不开", "小红莓"]) assert.doesNotMatch(prompt, ext.NAMED);
});

test("search sends filters only when they differ from the defaults", async () => {
  const fake = await service(() => ok({ feeds: [feed(ID, "上海医保")], count: 1 }));
  const { tools, run } = load(fake.base);
  assert.deepEqual([...tools.keys()], ["xiaohongshu_search", "xiaohongshu_note"]);
  await run("xiaohongshu_search", { keyword: "医保" });
  await run("xiaohongshu_search", { keyword: "医保", sort: "最新", note_type: "图文", time: "一周内" });
  await run("xiaohongshu_search", { keyword: "医保", sort: "综合", note_type: "不限", time: "不限" });
  assert.deepEqual(fake.requests, [
    { path: "/api/v1/feeds/search", body: { keyword: "医保" } },
    { path: "/api/v1/feeds/search", body: { keyword: "医保", filters: { sort_by: "最新", note_type: "图文", publish_time: "一周内" } } },
    { path: "/api/v1/feeds/search", body: { keyword: "医保" } },
  ]);
});

test("more than ten comments asks the service to scroll for them", async () => {
  const fake = await service(() => ok({ feed_id: ID, data: { note: NOTE, comments: COMMENTS } }));
  const { run } = load(fake.base);
  const first = await run("xiaohongshu_note", { url: URL });
  assert.match(text(first), /评论（显示 10 条，共 17 条）/);
  await run("xiaohongshu_note", { url: URL, comments: 30 });
  assert.deepEqual(fake.requests.map((request) => request.body), [
    { feed_id: ID, xsec_token: TOKEN },
    { feed_id: ID, xsec_token: TOKEN, load_all_comments: true, comment_config: { max_comment_items: 30 } },
  ]);
  await assert.rejects(run("xiaohongshu_note", { url: `https://www.xiaohongshu.com/explore/${ID}` }), /xsec_token/);
  assert.equal(fake.requests.length, 2);
});

test("images come back on request, and a note already read is not fetched again for them", async () => {
  const fake = await service(() => ok({ feed_id: ID, data: { note: NOTE, comments: COMMENTS } }));
  const failing = async (url) => url.endsWith("/2") ? new Response("no", { status: 403 }) : new Response(WEBP);
  const { run, fetched } = load(fake.base, { fetch: failing });
  const both = await run("xiaohongshu_note", { url: URL, images: [1] });
  assert.deepEqual(both.content.map((part) => part.type), ["text", "text", "text", "image"]);
  assert.match(text(both), /^上海2027年度医保缴费开始了/);
  assert.equal(both.content[3].mimeType, "image/webp");
  assert.equal(both.content[3].data, WEBP.toString("base64"));
  assert.deepEqual(fetched, ["https://img/1"]);

  const only = await run("xiaohongshu_note", { url: URL, images: [2, 3, 3, 7] });
  assert.equal(fake.requests.length, 1);
  assert.equal(text(only), "「上海2027年度医保缴费开始了」的图片（共 3 张）；没有第 7 张：\n第 2 张没取到：HTTP 403\n第 3 张");
  assert.equal(only.content.filter((part) => part.type === "image").length, 1);
});

test("a model that cannot see images gets the note without them", async () => {
  const fake = await service(() => ok({ feed_id: ID, data: { note: NOTE, comments: COMMENTS } }));
  const { run, fetched } = load(fake.base, { model: { id: "deepseek", input: ["text"] } });
  const result = await run("xiaohongshu_note", { url: URL, images: [1] });
  assert.match(text(result), /当前模型 deepseek 看不了图片/);
  assert.deepEqual(fetched, []);
  assert.equal(result.content.some((part) => part.type === "image"), false);
});

test("three failures in a row stop requests until the user writes again; gone notes do not count", async () => {
  let answer = [500, { error: "获取Feed详情失败", code: "GET_FEED_DETAIL_FAILED", details: "笔记不可访问: 笔记不存在" }];
  const fake = await service(() => answer);
  const { run, fire } = load(fake.base);
  for (let i = 0; i < 3; i++) await assert.rejects(run("xiaohongshu_note", { url: URL }), /笔记不可访问/);
  answer = [500, { error: "搜索Feeds失败", code: "SEARCH_FEEDS_FAILED", details: "等待搜索结果失败" }];
  await assert.rejects(run("xiaohongshu_search", { keyword: "a" }), /等待搜索结果失败$/);
  await assert.rejects(run("xiaohongshu_search", { keyword: "a" }), /等待搜索结果失败$/);
  await assert.rejects(run("xiaohongshu_search", { keyword: "a" }), /已连续失败 3 次（可能是登录过期或被风控），这一轮不再请求/);
  const sent = fake.requests.length;
  await assert.rejects(run("xiaohongshu_search", { keyword: "a" }), /^Error: 小红书请求已连续失败 3 次（可能是登录过期或被风控），这一轮不再请求/);
  assert.equal(fake.requests.length, sent);

  fire("before_agent_start", { messageType: "user", prompt: "继续" });
  answer = ok({ feeds: [] });
  assert.equal(text(await run("xiaohongshu_search", { keyword: "a" })), "小红书搜索「a」：没有结果。");
});

test("a service that is not running stops requests at once", async () => {
  const closed = createServer();
  await new Promise((resolve) => closed.listen(0, "127.0.0.1", resolve));
  const port = closed.address().port;
  await new Promise((resolve) => closed.close(resolve));
  const { run } = load(`http://127.0.0.1:${port}`);
  await assert.rejects(run("xiaohongshu_search", { keyword: "a" }), /没在运行/);
  await assert.rejects(run("xiaohongshu_note", { url: URL }), /^Error: 小红书服务没在运行（127.0.0.1:18060 连不上），这一轮不再请求/);
});

test("past the suggested amount the results remind the model to ask the user", async () => {
  const fake = await service(() => ok({ feeds: [feed(ID, "上海医保")] }));
  const { run, fire } = load(fake.base);
  for (let i = 1; i < ext.BUDGET.search; i++) assert.doesNotMatch(text(await run("xiaohongshu_search", { keyword: `k${i}` })), /先问用户/);
  assert.match(text(await run("xiaohongshu_search", { keyword: "k8" })), /这一轮已搜 8 次，建议上限 8；还要更多先问用户。/);
  fire("before_agent_start", { messageType: "user", prompt: "继续" });
  assert.doesNotMatch(text(await run("xiaohongshu_search", { keyword: "k9" })), /先问用户/);
});

test("aborting a request in flight reports it as stopped, not as a failure", async () => {
  const fake = await service(() => new Promise((resolve) => setTimeout(() => resolve(ok({ feeds: [] })), 300)));
  const { run } = load(fake.base);
  const controller = new AbortController();
  const pending = run("xiaohongshu_search", { keyword: "a" }, controller.signal);
  setTimeout(() => controller.abort(), 50);
  await assert.rejects(pending, /^Error: 已中断$/);
  for (let i = 0; i < 3; i++) assert.equal(text(await run("xiaohongshu_search", { keyword: "a" })), "小红书搜索「a」：没有结果。");
});
