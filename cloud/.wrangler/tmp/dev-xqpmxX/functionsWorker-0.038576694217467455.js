var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/bundle-sbIZRa/strip-cf-connecting-ip-header.js
function stripCfConnectingIPHeader(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader.apply(null, argArray)
    ]);
  }
});

// .wrangler/tmp/pages-jWlO1z/functionsWorker-0.038576694217467455.mjs
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
function stripCfConnectingIPHeader2(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader2, "stripCfConnectingIPHeader");
__name2(stripCfConnectingIPHeader2, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader2.apply(null, argArray)
    ]);
  }
});
var D1 = "CH\xC0O M\u1EEANG B\u1EA0N";
var D2 = "\u0110\u1EBEN V\u1EDAI PH\xD2NG KARAOKE";
var D3 = "C\xF9ng H\xE1t Cho Nhau Nghe";
var VID = /^[\w-]{11}$/;
var YT_LINK = /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/;
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
var ROOM = /^[\w-]{8,40}$/;
var MAX_EVENTS = 60;
var json = /* @__PURE__ */ __name2((o, status = 200) => new Response(JSON.stringify(o), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" }
}), "json");
var clip = /* @__PURE__ */ __name2((s, n) => {
  s = (s == null ? "" : String(s)).trim();
  return s.length > n ? s.slice(0, n) : s;
}, "clip");
var sleep = /* @__PURE__ */ __name2((ms) => new Promise((r) => setTimeout(r, ms)), "sleep");
function fresh() {
  return { seq: 1, events: [], s: {
    current: null,
    queue: [],
    history: [],
    singers: [],
    brand1: D1,
    brand2: D2,
    brand3: D3,
    introOnStart2: false,
    introStyle: "video",
    overlayText2: true,
    introVer: 1,
    customIntro: false,
    customIntroMB: 0,
    volume: 80,
    paused: false
  } };
}
__name(fresh, "fresh");
__name2(fresh, "fresh");
var schemaReady = false;
async function schema(db) {
  if (schemaReady)
    return;
  await db.prepare("CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, seq INTEGER NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL)").run();
  schemaReady = true;
}
__name(schema, "schema");
__name2(schema, "schema");
async function load(db, room) {
  const r = await db.prepare("SELECT seq, data FROM rooms WHERE id = ?").bind(room).first();
  if (!r)
    return { row: null, d: fresh() };
  const d = JSON.parse(r.data);
  d.seq = r.seq;
  return { row: r, d };
}
__name(load, "load");
__name2(load, "load");
async function seqOf(db, room) {
  const r = await db.prepare("SELECT seq FROM rooms WHERE id = ?").bind(room).first();
  return r ? r.seq : 0;
}
__name(seqOf, "seqOf");
__name2(seqOf, "seqOf");
async function mutate(db, room, fn) {
  for (let i = 0; i < 20; i++) {
    const { row, d } = await load(db, room);
    const before = d.seq;
    const out = await fn(d);
    if (d.seq === before)
      return out;
    const data = JSON.stringify({ events: d.events, s: d.s });
    let res;
    if (!row)
      res = await db.prepare("INSERT OR IGNORE INTO rooms (id, seq, data, updated) VALUES (?, ?, ?, ?)").bind(room, d.seq, data, Date.now()).run();
    else
      res = await db.prepare("UPDATE rooms SET seq = ?, data = ?, updated = ? WHERE id = ? AND seq = ?").bind(d.seq, data, Date.now(), room, before).run();
    if (res.meta && res.meta.changes > 0)
      return out;
    await sleep(30 + Math.random() * (60 + i * 40));
  }
  throw new Error("busy");
}
__name(mutate, "mutate");
__name2(mutate, "mutate");
function changed(d) {
  d.seq++;
}
__name(changed, "changed");
__name2(changed, "changed");
function event(d, role, msg) {
  d.seq++;
  d.events.push({ q: d.seq, r: role || null, m: msg });
  while (d.events.length > MAX_EVENTS)
    d.events.shift();
}
__name(event, "event");
__name2(event, "event");
var toast = /* @__PURE__ */ __name2((d, msg) => event(d, null, { type: "toast", msg }), "toast");
function rememberSinger(s, name) {
  if (!name || name.toLowerCase() === "kh\xE1ch")
    return;
  if (s.singers.some((x) => x.toLowerCase() === name.toLowerCase()))
    return;
  s.singers.push(name);
  while (s.singers.length > 40)
    s.singers.shift();
}
__name(rememberSinger, "rememberSinger");
__name2(rememberSinger, "rememberSinger");
function advance(d) {
  const s = d.s;
  if (s.current) {
    s.current.sungAt = Date.now();
    s.history.unshift(s.current);
    s.history.length = Math.min(s.history.length, 60);
  }
  s.current = s.queue.length ? s.queue.shift() : null;
  s.paused = false;
  changed(d);
}
__name(advance, "advance");
__name2(advance, "advance");
function addItem(d, it, next) {
  if (!it)
    return;
  const s = d.s;
  rememberSinger(s, it.singer);
  if (next)
    s.queue.unshift(it);
  else
    s.queue.push(it);
  toast(d, "\u{1F3A4} \u0110\xE3 th\xEAm: " + it.title + (it.singer ? " \u2014 " + it.singer : ""));
  if (!s.current)
    advance(d);
  else
    changed(d);
}
__name(addItem, "addItem");
__name2(addItem, "addItem");
function makeItem(v, singer) {
  if (!v || !VID.test(v.videoId || ""))
    return null;
  const id = v.videoId, title = clip(v.title, 200);
  return {
    id: crypto.randomUUID(),
    videoId: id,
    title: title || "YouTube \xB7 " + id,
    channel: clip(v.channel, 80),
    duration: clip(v.duration, 12),
    thumb: "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg",
    singer: clip(singer, 30),
    addedAt: Date.now()
  };
}
__name(makeItem, "makeItem");
__name2(makeItem, "makeItem");
function parseYouTube(url) {
  const s = clip(url, 400);
  if (VID.test(s))
    return s;
  const m = YT_LINK.exec(s);
  return m ? m[1] : null;
}
__name(parseYouTube, "parseYouTube");
__name2(parseYouTube, "parseYouTube");
async function oembed(id) {
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=" + id, { headers: { "User-Agent": UA } });
    return r.ok ? await r.json() : null;
  } catch (_) {
    return null;
  }
}
__name(oembed, "oembed");
__name2(oembed, "oembed");
async function handle(d, m, env) {
  const s = d.s, type = m.type || "";
  const tvCmd = /* @__PURE__ */ __name2((cmd) => event(d, "tv", { type: "cmd", cmd }), "tvCmd");
  switch (type) {
    case "add":
      addItem(d, makeItem(m.item, m.singer), !!m.next);
      break;
    case "addLink": {
      const id = parseYouTube(m.url);
      if (!id)
        return { error: "\u26A0\uFE0F Link YouTube kh\xF4ng h\u1EE3p l\u1EC7" };
      const v = { videoId: id, title: clip(m.title, 200) };
      if (!v.title) {
        const meta = await oembed(id);
        if (meta) {
          v.title = meta.title;
          v.channel = meta.author_name;
        }
      }
      addItem(d, makeItem(v, m.singer), !!m.next);
      break;
    }
    case "readd": {
      const h = s.history.find((x) => x.id === m.id);
      if (h) {
        const c = Object.assign({}, h, { id: crypto.randomUUID(), addedAt: Date.now() });
        delete c.sungAt;
        const sg = clip(m.singer, 30);
        if (sg)
          c.singer = sg;
        addItem(d, c, false);
      }
      break;
    }
    case "remove":
      s.queue = s.queue.filter((x) => x.id !== m.id);
      changed(d);
      break;
    case "move": {
      const i = s.queue.findIndex((x) => x.id === m.id);
      if (i >= 0) {
        const it = s.queue.splice(i, 1)[0];
        const to = m.dir === "top" ? 0 : m.dir === "up" ? Math.max(0, i - 1) : Math.min(s.queue.length, i + 1);
        s.queue.splice(to, 0, it);
        changed(d);
      }
      break;
    }
    case "clear":
      s.queue = [];
      changed(d);
      break;
    case "skip":
      advance(d);
      break;
    case "ended":
    case "error":
      if (s.current && s.current.id === m.id) {
        if (type === "error")
          toast(d, "\u26A0\uFE0F B\xE0i n\xE0y kh\xF4ng ph\xE1t \u0111\u01B0\u1EE3c tr\xEAn TV, chuy\u1EC3n b\xE0i ti\u1EBFp");
        advance(d);
      }
      break;
    case "restart": {
      const sg = clip(m.singer, 30);
      if (s.current && sg && sg !== s.current.singer) {
        s.current.singer = sg;
        rememberSinger(s, sg);
        toast(d, "\u{1F3A4} " + sg + " h\xE1t l\u1EA1i t\u1EEB \u0111\u1EA7u");
      }
      tvCmd("restart");
      break;
    }
    case "toggle":
      tvCmd("toggle");
      break;
    case "setBrand":
      s.brand1 = clip(m.brand1, 24);
      s.brand2 = clip(m.brand2, 24);
      if ("brand3" in m)
        s.brand3 = clip(m.brand3, 40);
      if (!s.brand1 && !s.brand2 && !s.brand3) {
        s.brand1 = D1;
        s.brand2 = D2;
        s.brand3 = D3;
      }
      changed(d);
      tvCmd("intro");
      break;
    case "setOverlay":
      s.overlayText2 = !!m.on;
      changed(d);
      break;
    case "resetIntroVideo":
      s.introVer = Date.now();
      s.overlayText2 = true;
      changed(d);
      tvCmd("intro");
      break;
    case "setIntroStyle":
      s.introStyle = m.style === "effects" ? "effects" : "video";
      changed(d);
      tvCmd("intro");
      break;
    case "setIntroOnStart":
      s.introOnStart2 = m.on !== false;
      changed(d);
      break;
    case "replayIntro":
      tvCmd("intro");
      break;
    case "addSinger":
      rememberSinger(s, clip(m.name, 30));
      changed(d);
      break;
    case "removeSinger": {
      const n = clip(m.name, 30);
      s.singers = s.singers.filter((x) => x !== n);
      changed(d);
      break;
    }
    case "volume":
      s.volume = Math.max(0, Math.min(100, s.volume + (parseInt(m.delta, 10) || 0)));
      event(d, "tv", { type: "cmd", cmd: "volume", value: s.volume });
      changed(d);
      break;
    case "status":
      if ("paused" in m && !!m.paused !== s.paused) {
        s.paused = !!m.paused;
        changed(d);
      }
      break;
    case "tvSearch": {
      const q = clip(m.q, 120);
      if (!q)
        break;
      let res;
      try {
        res = { type: "tvSearch", q, results: await search(q, m.k !== false, env) };
      } catch (_) {
        res = { type: "tvSearch", q, results: [], error: true };
      }
      event(d, "tv", res);
      break;
    }
    case "tvSearchClose":
      event(d, "tv", { type: "tvSearchClose" });
      break;
  }
  return null;
}
__name(handle, "handle");
__name2(handle, "handle");
var cache = /* @__PURE__ */ new Map();
async function search(q, karaokeOnly, env) {
  let query = clip(q, 120);
  if (!query)
    return [];
  if (karaokeOnly && !/karaoke|beat|instrumental|kara/i.test(query))
    query += " karaoke";
  const key = query.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < 10 * 60 * 1e3)
    return hit.r;
  let res = [];
  try {
    const r = await fetch("https://www.youtube.com/results?hl=vi&gl=US&search_query=" + encodeURIComponent(query), {
      headers: { "User-Agent": UA, "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8", "Cookie": "CONSENT=YES+1; SOCS=CAI" }
    });
    res = parseResults(await r.text());
  } catch (_) {
  }
  if (!res.length && env.YT_KEY)
    res = await apiSearch(query, env.YT_KEY);
  if (res.length) {
    cache.set(key, { t: Date.now(), r: res });
    if (cache.size > 200)
      cache.delete(cache.keys().next().value);
  }
  return res;
}
__name(search, "search");
__name2(search, "search");
async function apiSearch(query, key) {
  try {
    const r = await fetch("https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=25&q=" + encodeURIComponent(query) + "&key=" + key);
    const j = await r.json();
    return (j.items || []).filter((x) => x.id && x.id.videoId).map((x) => ({
      videoId: x.id.videoId,
      title: x.snippet.title,
      channel: x.snippet.channelTitle,
      duration: "",
      thumb: "https://i.ytimg.com/vi/" + x.id.videoId + "/mqdefault.jpg"
    }));
  } catch (_) {
    return [];
  }
}
__name(apiSearch, "apiSearch");
__name2(apiSearch, "apiSearch");
function parseResults(html) {
  const i = html.indexOf("ytInitialData");
  if (i < 0)
    return [];
  const start = html.indexOf("{", i);
  const text = start < 0 ? null : extractObject(html, start);
  if (!text)
    return [];
  const found = [];
  (/* @__PURE__ */ __name2(/* @__PURE__ */ __name(function collect(o, depth) {
    if (depth > 40 || found.length >= 40 || !o || typeof o !== "object")
      return;
    if (Array.isArray(o)) {
      for (const x of o)
        collect(x, depth + 1);
      return;
    }
    if (o.videoRenderer) {
      found.push(o.videoRenderer);
      return;
    }
    for (const k in o)
      collect(o[k], depth + 1);
  }, "collect"), "collect"))(JSON.parse(text), 0);
  const txt = /* @__PURE__ */ __name2((t) => !t ? "" : t.simpleText || (t.runs || []).map((r) => r.text).join(""), "txt");
  const out = [];
  for (const v of found) {
    if (!VID.test(v.videoId || "") || !v.lengthText)
      continue;
    out.push({
      videoId: v.videoId,
      title: txt(v.title),
      channel: txt(v.ownerText),
      duration: txt(v.lengthText),
      thumb: "https://i.ytimg.com/vi/" + v.videoId + "/mqdefault.jpg"
    });
    if (out.length >= 25)
      break;
  }
  return out;
}
__name(parseResults, "parseResults");
__name2(parseResults, "parseResults");
function extractObject(s, start) {
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc)
        esc = false;
      else if (c === "\\")
        esc = true;
      else if (c === '"')
        inStr = false;
    } else if (c === '"')
      inStr = true;
    else if (c === "{")
      depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0)
        return s.slice(start, i + 1);
    }
  }
  return null;
}
__name(extractObject, "extractObject");
__name2(extractObject, "extractObject");
function stateOut(d) {
  return Object.assign({}, d.s);
}
__name(stateOut, "stateOut");
__name2(stateOut, "stateOut");
function eventsFor(d, since, role) {
  if (since < 0)
    return [];
  return d.events.filter((e) => e.q > since && (!e.r || e.r === role)).map((e) => e.m);
}
__name(eventsFor, "eventsFor");
__name2(eventsFor, "eventsFor");
async function onRequest(ctx) {
  const { request, env } = ctx;
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === "OPTIONS")
    return new Response(null, { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET,POST" } });
  if (!env.DB)
    return json({ error: "Ch\u01B0a g\u1EAFn D1 (t\xEAn DB) cho trang Pages n\xE0y" }, 501);
  const room = url.searchParams.get("t") || "";
  if (!ROOM.test(room))
    return json({ error: "token" }, 403);
  const db = env.DB;
  await schema(db);
  try {
    if (path === "/api/info") {
      return json({ name: "Milano Karaoke", cloud: true, remoteUrl: url.origin + "/?t=" + room });
    }
    if (path === "/api/poll") {
      const since = parseInt(url.searchParams.get("since"), 10);
      const role = url.searchParams.get("role") || "remote";
      if (since >= 0) {
        const end = Date.now() + 12e3;
        while (Date.now() < end) {
          const sq = await seqOf(db, room);
          if (sq > since || sq === 0 && since > 1)
            break;
          await sleep(600);
        }
      }
      const { d } = await load(db, room);
      return json({ seq: d.seq, state: stateOut(d), events: eventsFor(d, isNaN(since) ? -1 : since, role) });
    }
    if (path === "/api/search") {
      try {
        return json(await search(url.searchParams.get("q"), url.searchParams.get("k") === "1", env));
      } catch (_) {
        return json({ error: "search" }, 502);
      }
    }
    if (path === "/api/cmd" && request.method === "POST") {
      let m;
      try {
        m = await request.json();
      } catch (_) {
        return json({ error: "bad json" }, 400);
      }
      if (m.type === "tvSearch") {
        const q = clip(m.q, 120);
        if (!q)
          return json({ ok: true });
        await mutate(db, room, (d) => event(d, "tv", { type: "tvSearch", q, loading: true }));
        let res;
        try {
          res = { type: "tvSearch", q, results: await search(q, m.k !== false, env) };
        } catch (_) {
          res = { type: "tvSearch", q, results: [], error: true };
        }
        await mutate(db, room, (d) => event(d, "tv", res));
        return json({ ok: true });
      }
      if (m.type === "addLink" && !clip(m.title, 200)) {
        const id = parseYouTube(m.url);
        if (id) {
          const meta = await oembed(id);
          if (meta) {
            m.title = meta.title;
          }
        }
      }
      const reply = await mutate(db, room, (d) => handle(d, m, env));
      return json(reply || { ok: true });
    }
    if (path === "/api/intro-upload")
      return json({ error: "B\u1EA3n TV Samsung ch\u01B0a h\u1ED7 tr\u1EE3 g\u1EEDi video intro" }, 501);
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
  return new Response("404", { status: 404 });
}
__name(onRequest, "onRequest");
__name2(onRequest, "onRequest");
var routes = [
  {
    routePath: "/api/:path*",
    mountPath: "/api",
    method: "",
    middlewares: [],
    modules: [onRequest]
  }
];
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult) {
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: mountMatchResult.path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: () => {
            isFailOpen = true;
          }
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
var drainBody = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = /* @__PURE__ */ __name(class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
}, "__Facade_ScheduledController__");
__name2(__Facade_ScheduledController__, "__Facade_ScheduledController__");
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError2(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-sbIZRa/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = middleware_loader_entry_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-sbIZRa/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
__name(__Facade_ScheduledController__2, "__Facade_ScheduledController__");
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=functionsWorker-0.038576694217467455.js.map
