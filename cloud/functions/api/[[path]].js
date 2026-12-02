// Milano Karaoke trên Cloudflare (dùng cho TV Samsung / Tizen).
// Cùng giao thức với máy chủ trong app Android (KaraokeServer.java):
//   GET  /api/info?t=PHÒNG       GET /api/poll?t=PHÒNG&role=tv|remote&since=N
//   GET  /api/search?t=PHÒNG&q=… POST /api/cmd?t=PHÒNG  {type:…}
// Dữ liệu mỗi phòng lưu trong D1 (binding tên DB), 1 dòng / phòng.

const D1 = "CHÀO MỪNG BẠN", D2 = "ĐẾN VỚI PHÒNG KARAOKE", D3 = "Cùng Hát Cho Nhau Nghe";
const VID = /^[\w-]{11}$/;
const YT_LINK = /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const ROOM = /^[\w-]{8,40}$/;
const MAX_EVENTS = 60;

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
});
const clip = (s, n) => { s = (s == null ? "" : String(s)).trim(); return s.length > n ? s.slice(0, n) : s; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function fresh() {
  return { seq: 1, events: [], s: {
    current: null, queue: [], history: [], singers: [],
    brand1: D1, brand2: D2, brand3: D3, introOnStart2: false, introStyle: "video",
    overlayText2: true, introVer: 1, customIntro: false, customIntroMB: 0, volume: 80, paused: false,
  } };
}

let schemaReady = false;
async function schema(db) {
  if (schemaReady) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, seq INTEGER NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL)").run();
  schemaReady = true;
}
async function load(db, room) {
  const r = await db.prepare("SELECT seq, data FROM rooms WHERE id = ?").bind(room).first();
  if (!r) return { row: null, d: fresh() };
  const d = JSON.parse(r.data); d.seq = r.seq;
  return { row: r, d };
}
async function seqOf(db, room) {
  const r = await db.prepare("SELECT seq FROM rooms WHERE id = ?").bind(room).first();
  return r ? r.seq : 0;
}
// Đọc - sửa - ghi; hai điện thoại bấm cùng lúc thì thử lại (không mất lệnh)
async function mutate(db, room, fn) {
  for (let i = 0; i < 20; i++) {
    const { row, d } = await load(db, room);
    const before = d.seq;
    const out = await fn(d);
    if (d.seq === before) return out;                        // không đổi gì
    const data = JSON.stringify({ events: d.events, s: d.s });
    let res;
    if (!row) res = await db.prepare("INSERT OR IGNORE INTO rooms (id, seq, data, updated) VALUES (?, ?, ?, ?)").bind(room, d.seq, data, Date.now()).run();
    else res = await db.prepare("UPDATE rooms SET seq = ?, data = ?, updated = ? WHERE id = ? AND seq = ?").bind(d.seq, data, Date.now(), room, before).run();
    if (res.meta && res.meta.changes > 0) return out;
    await sleep(30 + Math.random() * (60 + i * 40));
  }
  throw new Error("busy");
}

// ---- giống KaraokeServer.java ----
function changed(d) { d.seq++; }
function event(d, role, msg) {
  d.seq++;
  d.events.push({ q: d.seq, r: role || null, m: msg });
  while (d.events.length > MAX_EVENTS) d.events.shift();
}
const toast = (d, msg) => event(d, null, { type: "toast", msg });
function rememberSinger(s, name) {
  if (!name || name.toLowerCase() === "khách") return;
  if (s.singers.some(x => x.toLowerCase() === name.toLowerCase())) return;
  s.singers.push(name);
  while (s.singers.length > 40) s.singers.shift();
}
function advance(d) {
  const s = d.s;
  if (s.current) { s.current.sungAt = Date.now(); s.history.unshift(s.current); s.history.length = Math.min(s.history.length, 60); }
  s.current = s.queue.length ? s.queue.shift() : null;
  s.paused = false;
  changed(d);
}
function addItem(d, it, next) {
  if (!it) return;
  const s = d.s;
  rememberSinger(s, it.singer);
  if (next) s.queue.unshift(it); else s.queue.push(it);
  toast(d, "🎤 Đã thêm: " + it.title + (it.singer ? " — " + it.singer : ""));
  if (!s.current) advance(d); else changed(d);
}
function makeItem(v, singer) {
  if (!v || !VID.test(v.videoId || "")) return null;
  const id = v.videoId, title = clip(v.title, 200);
  return { id: crypto.randomUUID(), videoId: id, title: title || "YouTube · " + id, channel: clip(v.channel, 80),
    duration: clip(v.duration, 12), thumb: "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg", singer: clip(singer, 30), addedAt: Date.now() };
}
function parseYouTube(url) {
  const s = clip(url, 400);
  if (VID.test(s)) return s;
  const m = YT_LINK.exec(s);
  return m ? m[1] : null;
}
async function oembed(id) {
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=" + id, { headers: { "User-Agent": UA } });
    return r.ok ? await r.json() : null;
  } catch (_) { return null; }
}

async function handle(d, m, env) {
  const s = d.s, type = m.type || "";
  const tvCmd = cmd => event(d, "tv", { type: "cmd", cmd });
  switch (type) {
    case "add": addItem(d, makeItem(m.item, m.singer), !!m.next); break;
    case "addLink": {
      const id = parseYouTube(m.url);
      if (!id) return { error: "⚠️ Link YouTube không hợp lệ" };
      const v = { videoId: id, title: clip(m.title, 200) };
      if (!v.title) { const meta = await oembed(id); if (meta) { v.title = meta.title; v.channel = meta.author_name; } }
      addItem(d, makeItem(v, m.singer), !!m.next);
      break;
    }
    case "readd": {
      const h = s.history.find(x => x.id === m.id);
      if (h) {
        const c = Object.assign({}, h, { id: crypto.randomUUID(), addedAt: Date.now() });
        delete c.sungAt;
        const sg = clip(m.singer, 30); if (sg) c.singer = sg;
        addItem(d, c, false);
      }
      break;
    }
    case "remove": s.queue = s.queue.filter(x => x.id !== m.id); changed(d); break;
    case "move": {
      const i = s.queue.findIndex(x => x.id === m.id);
      if (i >= 0) {
        const it = s.queue.splice(i, 1)[0];
        const to = m.dir === "top" ? 0 : m.dir === "up" ? Math.max(0, i - 1) : Math.min(s.queue.length, i + 1);
        s.queue.splice(to, 0, it); changed(d);
      }
      break;
    }
    case "clear": s.queue = []; changed(d); break;
    case "skip": advance(d); break;
    case "ended": case "error":
      if (s.current && s.current.id === m.id) {
        if (type === "error") toast(d, "⚠️ Bài này không phát được trên TV, chuyển bài tiếp");
        advance(d);
      }
      break;
    case "restart": {
      const sg = clip(m.singer, 30);
      if (s.current && sg && sg !== s.current.singer) { s.current.singer = sg; rememberSinger(s, sg); toast(d, "🎤 " + sg + " hát lại từ đầu"); }
      tvCmd("restart");
      break;
    }
    case "toggle": tvCmd("toggle"); break;
    case "setBrand":
      s.brand1 = clip(m.brand1, 24); s.brand2 = clip(m.brand2, 24);
      if ("brand3" in m) s.brand3 = clip(m.brand3, 40);
      if (!s.brand1 && !s.brand2 && !s.brand3) { s.brand1 = D1; s.brand2 = D2; s.brand3 = D3; }
      changed(d); tvCmd("intro");
      break;
    case "setOverlay": s.overlayText2 = !!m.on; changed(d); break;
    case "resetIntroVideo": s.introVer = Date.now(); s.overlayText2 = true; changed(d); tvCmd("intro"); break;
    case "setIntroStyle": s.introStyle = m.style === "effects" ? "effects" : "video"; changed(d); tvCmd("intro"); break;
    case "setIntroOnStart": s.introOnStart2 = m.on !== false; changed(d); break;
    case "replayIntro": tvCmd("intro"); break;
    case "addSinger": rememberSinger(s, clip(m.name, 30)); changed(d); break;
    case "removeSinger": { const n = clip(m.name, 30); s.singers = s.singers.filter(x => x !== n); changed(d); break; }
    case "volume":
      s.volume = Math.max(0, Math.min(100, s.volume + (parseInt(m.delta, 10) || 0)));
      event(d, "tv", { type: "cmd", cmd: "volume", value: s.volume }); changed(d);
      break;
    case "status":
      if ("paused" in m && !!m.paused !== s.paused) { s.paused = !!m.paused; changed(d); }
      break;
    case "tvSearch": {
      const q = clip(m.q, 120);
      if (!q) break;
      let res;
      try { res = { type: "tvSearch", q, results: await search(q, m.k !== false, env) }; }
      catch (_) { res = { type: "tvSearch", q, results: [], error: true }; }
      event(d, "tv", res);
      break;
    }
    case "tvSearchClose": event(d, "tv", { type: "tvSearchClose" }); break;
  }
  return null;
}

// ---- Tìm bài trên YouTube (đọc ytInitialData của trang kết quả) ----
const cache = new Map();
async function search(q, karaokeOnly, env) {
  let query = clip(q, 120);
  if (!query) return [];
  if (karaokeOnly && !/karaoke|beat|instrumental|kara/i.test(query)) query += " karaoke";
  const key = query.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < 10 * 60 * 1000) return hit.r;
  let res = [];
  try {
    const r = await fetch("https://www.youtube.com/results?hl=vi&gl=US&search_query=" + encodeURIComponent(query), {
      headers: { "User-Agent": UA, "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8", "Cookie": "CONSENT=YES+1; SOCS=CAI" },
    });
    res = parseResults(await r.text());
  } catch (_) { }
  if (!res.length && env.YT_KEY) res = await apiSearch(query, env.YT_KEY);   // dự phòng: YouTube Data API (nếu có key)
  if (res.length) { cache.set(key, { t: Date.now(), r: res }); if (cache.size > 200) cache.delete(cache.keys().next().value); }
  return res;
}
async function apiSearch(query, key) {
  try {
    const r = await fetch("https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=25&q=" + encodeURIComponent(query) + "&key=" + key);
    const j = await r.json();
    return (j.items || []).filter(x => x.id && x.id.videoId).map(x => ({
      videoId: x.id.videoId, title: x.snippet.title, channel: x.snippet.channelTitle, duration: "",
      thumb: "https://i.ytimg.com/vi/" + x.id.videoId + "/mqdefault.jpg",
    }));
  } catch (_) { return []; }
}
function parseResults(html) {
  const i = html.indexOf("ytInitialData");
  if (i < 0) return [];
  const start = html.indexOf("{", i);
  const text = start < 0 ? null : extractObject(html, start);
  if (!text) return [];
  const found = [];
  (function collect(o, depth) {
    if (depth > 40 || found.length >= 40 || !o || typeof o !== "object") return;
    if (Array.isArray(o)) { for (const x of o) collect(x, depth + 1); return; }
    if (o.videoRenderer) { found.push(o.videoRenderer); return; }
    for (const k in o) collect(o[k], depth + 1);
  })(JSON.parse(text), 0);
  const txt = t => !t ? "" : t.simpleText || (t.runs || []).map(r => r.text).join("");
  const out = [];
  for (const v of found) {
    if (!VID.test(v.videoId || "") || !v.lengthText) continue;
    out.push({ videoId: v.videoId, title: txt(v.title), channel: txt(v.ownerText), duration: txt(v.lengthText),
      thumb: "https://i.ytimg.com/vi/" + v.videoId + "/mqdefault.jpg" });
    if (out.length >= 25) break;
  }
  return out;
}
function extractObject(s, start) {
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; }
    else if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) return s.slice(start, i + 1); }
  }
  return null;
}

function stateOut(d) { return Object.assign({}, d.s); }
function eventsFor(d, since, role) {
  if (since < 0) return [];
  return d.events.filter(e => e.q > since && (!e.r || e.r === role)).map(e => e.m);
}

export async function onRequest(ctx) {
  const { request, env } = ctx;
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === "OPTIONS") return new Response(null, { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET,POST" } });
  if (!env.DB) return json({ error: "Chưa gắn D1 (tên DB) cho trang Pages này" }, 501);
  const room = url.searchParams.get("t") || "";
  if (!ROOM.test(room)) return json({ error: "token" }, 403);
  const db = env.DB;
  await schema(db);
  try {
    if (path === "/api/info") {
      return json({ name: "Milano Karaoke", cloud: true, remoteUrl: url.origin + "/?t=" + room });
    }
    if (path === "/api/poll") {
      const since = parseInt(url.searchParams.get("since"), 10);
      const role = url.searchParams.get("role") || "remote";
      // Chờ tối đa ~12 giây cho tới khi có thay đổi (đỡ tốn lượt gọi)
      if (since >= 0) {
        const end = Date.now() + 12000;
        while (Date.now() < end) {
          const sq = await seqOf(db, room);
          if (sq > since || (sq === 0 && since > 1)) break;
          await sleep(600);
        }
      }
      const { d } = await load(db, room);
      return json({ seq: d.seq, state: stateOut(d), events: eventsFor(d, isNaN(since) ? -1 : since, role) });
    }
    if (path === "/api/search") {
      try { return json(await search(url.searchParams.get("q"), url.searchParams.get("k") === "1", env)); }
      catch (_) { return json({ error: "search" }, 502); }
    }
    if (path === "/api/cmd" && request.method === "POST") {
      let m;
      try { m = await request.json(); } catch (_) { return json({ error: "bad json" }, 400); }
      // Tìm YouTube trước (chậm), rồi mới ghi vào phòng
      if (m.type === "tvSearch") {
        const q = clip(m.q, 120);
        if (!q) return json({ ok: true });
        await mutate(db, room, d => event(d, "tv", { type: "tvSearch", q, loading: true }));
        let res;
        try { res = { type: "tvSearch", q, results: await search(q, m.k !== false, env) }; }
        catch (_) { res = { type: "tvSearch", q, results: [], error: true }; }
        await mutate(db, room, d => event(d, "tv", res));
        return json({ ok: true });
      }
      if (m.type === "addLink" && !clip(m.title, 200)) {
        const id = parseYouTube(m.url);
        if (id) { const meta = await oembed(id); if (meta) { m.title = meta.title; } }
      }
      const reply = await mutate(db, room, d => handle(d, m, env));
      return json(reply || { ok: true });
    }
    if (path === "/api/intro-upload") return json({ error: "Bản TV Samsung chưa hỗ trợ gửi video intro" }, 501);
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
  return new Response("404", { status: 404 });
}
