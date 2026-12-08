/**
 * 小红书: `xiaohongshu_search` and `xiaohongshu_note` read Xiaohongshu through the REST API of the local
 * xiaohongshu-mcp service (127.0.0.1:18060, with its own QR login; see README). link.sh links this file only
 * where the service is installed.
 *
 * The tools start inactive, so other chats do not carry their definitions: a user message that names
 * Xiaohongshu (or last30days, which may search it) activates them before its first request, and Pi keeps
 * them in that session's loadout from then on, across resume.
 *
 * Every request makes the service open a browser on the user's account, so the requests of all Pi
 * processes pass one gate kept in files: at most two at a time, starts 1–3 s apart. Results keep what a
 * reader needs; a note's images come back only when the model asks for them by number. How much one user
 * message may use is only suggested: past the limits, results remind the model to ask the user. Three
 * failures in a row, or a service that is not running, stop requests until the next user message. Only the
 * search and note endpoints are called: nothing is posted, liked or commented.
 */
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import { StringEnum } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

export const BUDGET = { search: 8, note: 15 };
const MAX_IMAGES = 9;
const MAX_COMMENTS = 50;
const STOP_AFTER = 3;
const CACHE_MS = 10 * 60_000;
const STALE_MS = 10 * 60_000;
const SEARCH_MS = 90_000;
const NOTE_MS = 150_000;
const SORTS = ["综合", "最新", "最多点赞", "最多评论", "最多收藏"];
const TYPES = ["不限", "视频", "图文"];
const TIMES = ["不限", "一天内", "一周内", "半年内"];
const TOOLS = ["xiaohongshu_search", "xiaohongshu_note"];
/** A user message that names Xiaohongshu, pastes one of its links, or starts last30days. */
export const NAMED = /小红书|红书|xiaohongshu|xhslink|rednote|\bxhs\b|last30days/i;

export interface Options {
  base: string;
  gate: <T>(job: () => Promise<T>, signal?: AbortSignal) => Promise<T>;
  fetch: typeof fetch;
}

// ---------------------------------------------------------------- gate

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error("已中断"));
    const stop = () => {
      clearTimeout(timer);
      reject(new Error("已中断"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal?.addEventListener("abort", stop, { once: true });
  });
}

/** A lock file is stale when its process is gone, or it is older than any request can take. */
function stale(file: string): boolean {
  try {
    if (Date.now() - statSync(file).mtimeMs > STALE_MS) return true;
    process.kill(Number(readFileSync(file, "utf8")), 0);
    return false;
  } catch (error) {
    return (error as { code?: string }).code === "ESRCH";
  }
}

/**
 * A semaphore every process shares through files in `dir`: `slot-N` is held by a pid, `start-0` is held while
 * a request waits out the gap after the previous start, whose time is in `last`.
 */
export function gate(dir: string, slots: number, gap: [number, number], random = Math.random, poll = 400) {
  const take = async (name: string, count: number, signal?: AbortSignal): Promise<() => void> => {
    mkdirSync(dir, { recursive: true });
    for (;;) {
      for (let i = 0; i < count; i++) {
        const file = join(dir, `${name}-${i}`);
        try {
          writeFileSync(file, String(process.pid), { flag: "wx" });
          return () => rmSync(file, { force: true });
        } catch (error) {
          if ((error as { code?: string }).code !== "EEXIST") throw error;
          if (stale(file)) rmSync(file, { force: true });
        }
      }
      await sleep(poll * (0.5 + random()), signal);
    }
  };
  return async <T>(job: () => Promise<T>, signal?: AbortSignal): Promise<T> => {
    const release = await take("slot", slots, signal);
    try {
      const done = await take("start", 1, signal);
      try {
        let last = 0;
        try {
          last = Number(readFileSync(join(dir, "last"), "utf8")) || 0;
        } catch {}
        const wait = last + gap[0] + random() * (gap[1] - gap[0]) - Date.now();
        if (wait > 0) await sleep(wait, signal);
        writeFileSync(join(dir, "last"), String(Date.now()));
      } finally {
        done();
      }
      return await job();
    } finally {
      release();
    }
  };
}

// ---------------------------------------------------------------- service

/** A failure the service reported; `status` is its HTTP status. */
export class ServiceError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

/** POST to the service with node:http, which skips the proxy Pi sets up for fetch. Resolves to `data`. */
export function post(base: string, path: string, body: unknown, timeout: number, signal?: AbortSignal): Promise<any> {
  return new Promise((resolve, reject) => {
    const payload = Buffer.from(JSON.stringify(body));
    const req = request(`${base}${path}`, {
      method: "POST", signal, timeout,
      headers: { "content-type": "application/json", "content-length": payload.length },
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("error", reject);
      res.on("end", () => {
        let reply: any;
        try {
          reply = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {}
        if (res.statusCode === 200 && reply?.success) return resolve(reply.data);
        const message = [reply?.error, typeof reply?.details === "string" ? reply.details : ""].filter(Boolean).join("：");
        reject(new ServiceError(message || `HTTP ${res.statusCode}`, res.statusCode));
      });
    });
    req.on("timeout", () => req.destroy(new ServiceError(`${timeout / 1000} 秒没有返回`)));
    req.on("error", reject);
    req.end(payload);
  });
}

// ---------------------------------------------------------------- text

const day = new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit" });
const minute = new Intl.DateTimeFormat("sv-SE", {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

/** A note ID starts with its publish time: 8 hex digits of Unix seconds. */
export function idDate(id: string): string | undefined {
  if (!/^[0-9a-f]{24}$/i.test(id)) return undefined;
  const ms = parseInt(id.slice(0, 8), 16) * 1000;
  return ms > Date.UTC(2013, 0) && ms < Date.now() + 86_400_000 ? day.format(ms) : undefined;
}

export function noteUrl(id: string, token?: string): string {
  return `https://www.xiaohongshu.com/explore/${id}${token ? `?xsec_token=${token}` : ""}`;
}

/** The note ID and xsec_token in a Xiaohongshu link, or why they are missing. */
export function parseNoteUrl(input: string): { id: string; token: string } | { error: string } {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return { error: "这不是一个链接" };
  }
  if (!/(^|\.)xiaohongshu\.com$/.test(url.hostname)) return { error: "只认 xiaohongshu.com 的笔记链接，短链接（xhslink.com）要先在浏览器里打开换成完整链接" };
  const id = url.pathname.split("/").filter((part) => /^[0-9a-f]{24}$/i.test(part)).at(-1);
  const raw = /[?&]xsec_token=([^&#]+)/.exec(url.search)?.[1];
  if (!id) return { error: "链接里没有笔记 ID" };
  if (!raw) return { error: "链接里没有 xsec_token；先用 xiaohongshu_search 搜到这篇笔记，用结果里的链接" };
  return { id, token: decodeURIComponent(raw) };
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function counts(info: any, shares = false): string {
  if (!info) return "";
  const parts = [["赞", info.likedCount], ["评", info.commentCount], ["藏", info.collectedCount], ...(shares ? [["转", info.sharedCount]] : [])];
  return parts.filter(([, value]) => value !== undefined && value !== "").map(([label, value]) => `${label} ${value}`).join(" ");
}

export function describeFilters(filters: { sort?: string; type?: string; time?: string }): string {
  const parts = [filters.sort && filters.sort !== "综合" ? `按${filters.sort}` : "", filters.type && filters.type !== "不限" ? `只看${filters.type}` : "",
    filters.time && filters.time !== "不限" ? filters.time : ""].filter(Boolean);
  return parts.length ? `（${parts.join("，")}）` : "";
}

export function formatSearch(keyword: string, filters: { sort?: string; type?: string; time?: string }, data: any): string {
  const feeds = (Array.isArray(data?.feeds) ? data.feeds : [])
    .filter((feed: any) => feed?.id && feed.noteCard && (feed.modelType ?? "note") === "note");
  const head = `小红书搜索「${keyword}」${describeFilters(filters)}`;
  if (!feeds.length) return `${head}：没有结果。`;
  const lines = feeds.map((feed: any, i: number) => {
    const card = feed.noteCard;
    const duration = card.video?.capa?.duration;
    const kind = card.type === "video" ? `视频${duration ? ` ${clock(duration)}` : ""}` : "图文";
    const parts = [String(card.displayTitle ?? "").trim() || "（无标题）", card.user?.nickname, idDate(feed.id), kind, counts(card.interactInfo)];
    return `${i + 1}. ${parts.filter(Boolean).join(" · ")}\n   ${noteUrl(feed.id, feed.xsecToken)}`;
  });
  return `${head}：${feeds.length} 篇，日期按笔记 ID 推算。\n${lines.join("\n")}`;
}

/** Topic tags come as `#话题[话题]#`; blank lines carry stray tabs. */
export function cleanDesc(desc: string): string {
  return desc.replace(/#([^#\n[]+)\[话题\]#/g, "#$1").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function who(user: any, location?: string, tags: string[] = []): string {
  const notes = [tags.includes("is_author") ? "作者" : "", location ?? ""].filter(Boolean);
  return `${user?.nickname || "匿名"}${notes.length ? `（${notes.join("，")}）` : ""}`;
}

export function formatNote(note: any, comments: any, limit: number): string {
  const images = Array.isArray(note.imageList) ? note.imageList.length : 0;
  const video = note.type === "video";
  const duration = note.video?.capa?.duration;
  const kind = video
    ? `视频${duration ? ` ${clock(duration)}` : ""}${note.video?.subtitles ? "，有字幕" : ""}（这个工具读不了视频内容）`
    : `图文 ${images} 张图`;
  const meta = [`作者 ${note.user?.nickname || "未知"}`, note.time ? `发布 ${minute.format(note.time)}` : idDate(note.noteId) ? `发布 ${idDate(note.noteId)}（按 ID 推算）` : "",
    note.ipLocation ? `IP ${note.ipLocation}` : "", kind, counts(note.interactInfo, true)];
  const out = [String(note.title ?? "").trim() || "（无标题）", meta.filter(Boolean).join(" · "), noteUrl(note.noteId, note.xsecToken)];
  const desc = cleanDesc(String(note.desc ?? ""));
  if (desc) out.push("", desc);
  if (images) out.push("", `${video ? "封面" : "图片"}共 ${images} 张。要看哪几张，用 images 参数给序号（如 [1,3]）。`);
  const total = note.interactInfo?.commentCount;
  const list = (Array.isArray(comments?.list) ? comments.list : []).slice(0, limit);
  if (!limit) {
    if (total && total !== "0") out.push("", `评论共 ${total} 条，这次没取。`);
  } else if (!list.length) {
    out.push("", `评论：没有取到${total ? `（笔记显示共 ${total} 条）` : ""}。`);
  } else {
    out.push("", `评论（显示 ${list.length} 条${total ? `，共 ${total} 条` : ""}）：`);
    list.forEach((comment: any, i: number) => {
      const replies = Number(comment.subCommentCount) || 0;
      const head = [who(comment.userInfo, comment.ipLocation, comment.showTags ?? []), comment.createTime ? day.format(comment.createTime) : "",
        `赞 ${comment.likeCount || 0}`, replies ? `${replies} 条回复` : ""].filter(Boolean).join(" · ");
      out.push(`${i + 1}. ${head}：${String(comment.content ?? "").trim()}`);
      for (const reply of (Array.isArray(comment.subComments) ? comment.subComments : []).slice(0, 3)) {
        out.push(`   ↳ ${who(reply.userInfo, reply.ipLocation, reply.showTags ?? [])} · 赞 ${reply.likeCount || 0}：${String(reply.content ?? "").trim()}`);
      }
    });
  }
  return out.join("\n");
}

/** jpeg, png, webp and gif are what every vision model accepts. */
export function imageType(bytes: Uint8Array): string | undefined {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(0, 4) === "GIF8") return "image/gif";
  return undefined;
}

// ---------------------------------------------------------------- tools

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };

export function xiaohongshu(options: Options) {
  return (pi: ExtensionAPI): void => {
    let used = { search: 0, note: 0 };
    let failures = 0;
    let stopped: string | undefined; // why requests stopped for the rest of this user message
    const notes = new Map<string, { note: any; at: number }>();
    const reset = () => {
      used = { search: 0, note: 0 };
      failures = 0;
      stopped = undefined;
    };
    pi.on("before_agent_start", (event) => {
      if (event.messageType !== "user") return;
      reset();
      if (!NAMED.test(event.prompt ?? "")) return;
      const active = pi.getActiveTools();
      if (!TOOLS.every((name) => active.includes(name))) pi.setActiveTools([...new Set([...active, ...TOOLS])]);
    });
    pi.on("session_start", () => {
      reset();
      notes.clear();
    });

    /** One service request through the gate, with the failure count kept. */
    const call = async (kind: "search" | "note", path: string, body: unknown, timeout: number, signal: AbortSignal | undefined, onUpdate: any) => {
      if (stopped) throw new Error(`${stopped}，这一轮不再请求。把情况告诉用户，等用户决定；不要绕过这两个工具去调服务。`);
      onUpdate?.({ content: [{ type: "text", text: "排队中…" }], details: undefined });
      try {
        const data = await options.gate(() => {
          used[kind]++;
          onUpdate?.({ content: [{ type: "text", text: "请求中…" }], details: undefined });
          return post(options.base, path, body, timeout, signal);
        }, signal);
        failures = 0;
        return data;
      } catch (error) {
        if (signal?.aborted) throw new Error("已中断");
        const code = (error as { code?: string }).code;
        if (code === "ECONNREFUSED") {
          stopped = "小红书服务没在运行（127.0.0.1:18060 连不上）";
          throw new Error(`${stopped}。告诉用户，不要自己启动服务或重试。`);
        }
        const status = (error as ServiceError).status;
        const message = (error as Error).message;
        // Wrong input and notes that are gone say nothing about the account.
        if (status !== 400 && !message.includes("笔记不可访问") && ++failures >= STOP_AFTER) {
          stopped = `小红书请求已连续失败 ${failures} 次（可能是登录过期或被风控）`;
        }
        throw new Error(`小红书服务出错：${message}${stopped ? `\n${stopped}，这一轮不再请求；把情况告诉用户。` : ""}`);
      }
    };

    const reminder = (kind: "search" | "note") => used[kind] < BUDGET[kind] ? ""
      : `\n\n（这一轮已${kind === "search" ? "搜" : "读"} ${used[kind]} ${kind === "search" ? "次" : "篇"}，建议上限 ${BUDGET[kind]}；还要更多先问用户。）`;

    pi.registerTool({
      name: "xiaohongshu_search",
      label: "小红书搜索",
      description: "在小红书站内搜笔记，返回约 20 篇：标题、作者、发布日期、类型、赞/评/藏和链接。用户要求查小红书时才用"
        + "（last30days 按它的规则搜小红书也算）。几个关键词可以在同一条回复里一起调用，会自动排队。"
        + `用户每条消息大约搜 ${BUDGET.search} 次、读 ${BUDGET.note} 篇为宜，要更多先问用户。不要用 bash、curl 或脚本直接调本机的小红书服务。`,
      defaultActive: false,
      parameters: Type.Object({
        keyword: Type.String({ description: "搜索词，用中文" }),
        sort: Type.Optional(StringEnum(SORTS, { description: "默认综合" })),
        note_type: Type.Optional(StringEnum(TYPES, { description: "默认不限" })),
        time: Type.Optional(StringEnum(TIMES, { description: "发布时间，默认不限；没有“一个月内”" })),
      }),

      async execute(_toolCallId, params, signal, onUpdate) {
        const { keyword, sort, note_type: type, time } = params as { keyword: string; sort?: string; note_type?: string; time?: string };
        const filters = { ...(sort && sort !== "综合" ? { sort_by: sort } : {}), ...(type && type !== "不限" ? { note_type: type } : {}),
          ...(time && time !== "不限" ? { publish_time: time } : {}) };
        const data = await call("search", "/api/v1/feeds/search", { keyword, ...(Object.keys(filters).length ? { filters } : {}) }, SEARCH_MS, signal, onUpdate);
        return { content: [{ type: "text", text: formatSearch(keyword, { sort, type, time }, data) + reminder("search") }], details: undefined };
      },
    });

    pi.registerTool({
      name: "xiaohongshu_note",
      label: "小红书笔记",
      description: "读一篇小红书笔记：正文、发布时间、IP 属地、赞/评/藏/转、评论和图片张数。图片按需看：用 images 给序号取回图片直接看；"
        + "已经读过的笔记只要图片时不会重新读笔记。用户要求查小红书时才用。几篇可以在同一条回复里一起调用，会自动排队。",
      defaultActive: false,
      parameters: Type.Object({
        url: Type.String({ description: "带 xsec_token 的笔记链接，用 xiaohongshu_search 或 last30days 结果里的" }),
        comments: Type.Optional(Type.Integer({ minimum: 0, maximum: MAX_COMMENTS, description: "要几条评论，默认 10；超过 10 条要多等一会儿" })),
        images: Type.Optional(Type.Array(Type.Integer({ minimum: 1 }), { maxItems: MAX_IMAGES, description: `要看的图片序号，从 1 开始，一次最多 ${MAX_IMAGES} 张` })),
      }),

      async execute(_toolCallId, params, signal, onUpdate, ctx) {
        const { url, comments = 10, images = [] } = params as { url: string; comments?: number; images?: number[] };
        const parsed = parseNoteUrl(url);
        if ("error" in parsed) throw new Error(parsed.error);
        const content: Content[] = [];
        let cached = images.length ? notes.get(parsed.id) : undefined;
        if (cached && Date.now() - cached.at > CACHE_MS) cached = undefined;
        let note = cached?.note;
        if (!note) {
          const body = { feed_id: parsed.id, xsec_token: parsed.token,
            ...(comments > 10 ? { load_all_comments: true, comment_config: { max_comment_items: comments } } : {}) };
          const data = await call("note", "/api/v1/feeds/detail", body, NOTE_MS, signal, onUpdate);
          note = data?.data?.note;
          if (!note?.noteId) throw new Error("服务返回的笔记是空的");
          notes.set(parsed.id, { note, at: Date.now() });
          content.push({ type: "text", text: formatNote(note, data.data.comments, comments) + reminder("note") });
        }
        if (!images.length) return { content, details: undefined };

        const title = `「${String(note.title ?? "").trim() || "（无标题）"}」`;
        const list: any[] = Array.isArray(note.imageList) ? note.imageList : [];
        if (ctx.model && !ctx.model.input?.includes("image")) {
          content.push({ type: "text", text: `当前模型 ${ctx.model.id} 看不了图片，没有取图。需要看图就请用户换一个能看图的模型。` });
          return { content, details: undefined };
        }
        const wanted = [...new Set(images)];
        const missing = wanted.filter((n) => n > list.length);
        content.push({ type: "text", text: `${title}的图片（共 ${list.length} 张）${missing.length ? `；没有第 ${missing.join("、")} 张` : ""}：` });
        const fetched = await Promise.all(wanted.filter((n) => n <= list.length).map(async (n) => {
          const source = String(list[n - 1]?.urlDefault || list[n - 1]?.urlPre || "").replace(/^http:/, "https:");
          try {
            if (!source) throw new Error("没有图片地址");
            const response = await options.fetch(source, { signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(30_000)]) });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const bytes = new Uint8Array(await response.arrayBuffer());
            const mimeType = imageType(bytes);
            if (!mimeType) throw new Error("格式不支持");
            return [{ type: "text", text: `第 ${n} 张` }, { type: "image", data: Buffer.from(bytes).toString("base64"), mimeType }] as Content[];
          } catch (error) {
            if (signal?.aborted) throw new Error("已中断");
            return [{ type: "text", text: `第 ${n} 张没取到：${(error as Error).message}` }] as Content[];
          }
        }));
        content.push(...fetched.flat());
        return { content, details: undefined };
      },
    });
  };
}

export default xiaohongshu({
  base: "http://127.0.0.1:18060",
  gate: gate(join(homedir(), ".cache", "pi-xiaohongshu"), 2, [1000, 3000]),
  fetch: (input, init) => fetch(input, init),
});
