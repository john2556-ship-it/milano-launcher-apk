/* Milano Watcher — dịch vụ chạy nền trên TV Samsung, giúp Milano Launcher hoạt động như màn hình chính:
   - Bật TV (khởi động hoặc thức dậy từ chế độ chờ): mở Milano.
   - Thoát khỏi một app (bấm Home / Back ra màn hình Samsung): mở lại Milano.
   - Bấm Back ở màn hình Milano: tạm nghỉ (để xem TV / màn hình Samsung) cho tới khi Milano mở lại hoặc tắt-mở TV.
   Cách làm học theo AeroTizen (MIT, github.com/helalaou/AeroTizen): hỏi trạng thái app qua API
   có sẵn của TV ở 127.0.0.1:8001 và nhận tin từ launcher qua 127.0.0.1:47791. */
var http = require("http");
var url = require("url");

var SELF = "MilanoLnch.MilanoLauncher";
var SAMSUNG_HOME = "com.samsung.tv.csfs";
var PORT = 47791;
var TICK_MS = 700;

var st = {
  watched: null, watchAt: 0, seen: false, watchedHiddenSince: 0, watchedRan: false, stoppedSince: 0,
  selfVisible: null, hiddenSince: 0, leaving: false, lastLaunch: 0, apps: [], power: "on",
  busy: false, last: "", startedAt: Date.now()
};
var server = null, timer = null, powerTimer = null;

function get(path, cb) {
  var finished = false;
  var t = setTimeout(function () { fin(null); }, 1500);
  function fin(v) { if (finished) return; finished = true; clearTimeout(t); cb(v); }
  try {
    var req = http.get({ host: "127.0.0.1", port: 8001, path: path }, function (res) {
      var body = "";
      res.on("data", function (c) { body += c; });
      res.on("end", function () { try { fin(JSON.parse(body)); } catch (e) { fin(null); } });
      res.on("error", function () { fin(null); });
    });
    req.on("error", function () { fin(null); });
  } catch (e) { fin(null); }
}
function status(id, cb) {
  get("/api/v2/applications/" + encodeURIComponent(id), function (v) {
    cb(v && typeof v.running === "boolean" ? v : null);
  });
}

function launchSelf(why) {
  if (st.leaving || st.power !== "on") return;
  if (Date.now() - st.lastLaunch < 2500) return;
  st.lastLaunch = Date.now();
  st.watched = null; st.seen = false; st.watchedRan = false;
  st.last = "launch: " + why;
  try { tizen.application.launch(SELF, function () {}, function () {}); } catch (e) {}
}

// Có app nào khác (trong danh sách app của TV) đang hiện trên màn hình không
function visibleOther(cb) {
  var ids = st.apps.filter(function (x) { return x !== SELF; }).slice(0, 60);
  var left = ids.length, found = null;
  if (!left) return cb(null);
  ids.forEach(function (id) {
    status(id, function (v) {
      if (v && v.visible && !found) found = id;
      if (--left === 0) cb(found);
    });
  });
}

function tick() {
  if (st.busy) return;
  st.busy = true;
  var done = function () { st.busy = false; };
  status(SELF, function (me) {
    if (!me) return done();
    var now = Date.now();
    if (me.visible) {
      st.selfVisible = true; st.hiddenSince = 0; st.leaving = false;
      if (now - st.watchAt > 10000) { st.watched = null; st.seen = false; st.watchedRan = false; }
      return done();
    }
    if (st.selfVisible !== false) st.hiddenSince = now;
    st.selfVisible = false;
    if (st.leaving || st.power !== "on" || now - st.startedAt < 4000) return done();

    // Đang theo dõi app vừa mở từ Milano
    if (st.watched) {
      var id = st.watched;
      return status(id, function (w) {
        if (st.watched !== id) return done();
        if (!w) { if (Date.now() - st.watchAt > 15000) st.watched = null; return done(); }
        if (w.visible) { st.seen = true; st.watchedHiddenSince = 0; st.watchedRan = true; }
        else if (st.seen) {
          // App từng hiện rồi bị che (bấm Home trong app, hoặc thoát app)
          if (!st.watchedHiddenSince) st.watchedHiddenSince = Date.now();
          if (Date.now() - st.watchedHiddenSince >= 1500) return homeOrOther(id, done);
        } else if (w.running) { st.watchedRan = true; st.stoppedSince = 0; }
        else if (st.watchedRan) {
          if (!st.stoppedSince) st.stoppedSince = Date.now();
          if (Date.now() - st.stoppedSince >= 1500) { st.watched = null; }
        } else if (Date.now() - st.watchAt > 15000) st.watched = null;   // app không mở được
        done();
      });
    }
    if (now - st.hiddenSince < 800) return done();
    homeOrOther(null, done);
  });
}

// Milano đang bị che: nếu là màn hình Samsung thì mở lại Milano, nếu là app khác thì theo dõi app đó
function homeOrOther(prev, done) {
  visibleOther(function (other) {
    if (other && other !== prev) {
      st.watched = other; st.seen = true; st.watchedRan = true; st.watchAt = Date.now(); st.watchedHiddenSince = 0;
      st.last = "follow: " + other;
      return done();
    }
    status(SAMSUNG_HOME, function (h) {
      // Biết chắc màn hình Samsung đang hiện, hoặc TV không cho biết: không thấy app nào khác thì mở Milano
      if (!h || h.visible || !other) launchSelf(prev ? "left " + prev : "covered");
      done();
    });
  });
}

function loadApps() {
  try {
    tizen.application.getAppsInfo(function (list) {
      var ids = list.filter(function (a) { return a.show !== false; }).map(function (a) { return a.id; });
      if (ids.length) st.apps = ids;
    }, function () {});
  } catch (e) {}
}

// Bật TV từ chế độ chờ: mở Milano
function checkPower() {
  get("/api/v2/", function (info) {
    var p = info && info.device && info.device.PowerState;
    if (!p) return;
    if (p === "on" && st.power !== "on") {
      st.power = "on"; st.leaving = false; st.lastLaunch = 0;
      setTimeout(function () { claim("wake"); }, 1500);
    } else if (p !== "on") st.power = p;
  });
}

// Mở Milano nếu chưa hiện và không có app nào khác đang dùng (không cắt ngang phim đang xem)
function claim(why) {
  status(SELF, function (me) {
    if (me && me.visible) return;
    visibleOther(function (other) { if (!other) { st.lastLaunch = 0; launchSelf(why); } });
  });
}

function reply(res, obj) {
  res.writeHead(200, { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(obj));
}

module.exports.onStart = function () {
  if (server) return;
  server = http.createServer(function (req, res) {
    var u = url.parse(req.url || "", true), p = u.pathname, q = u.query;
    if (p === "/watch" && typeof q.id === "string") {
      st.watched = q.id || null; st.seen = false; st.watchedRan = false; st.watchedHiddenSince = 0;
      st.stoppedSince = 0; st.watchAt = Date.now(); st.leaving = false;
    } else if (p === "/apps" && typeof q.ids === "string") {
      st.apps = q.ids.split(",").filter(Boolean);
    } else if (p === "/leave") {
      st.leaving = true; st.watched = null;
    } else if (p === "/home") {
      st.leaving = false; st.watched = null; st.seen = false;
    }
    reply(res, { ok: true, watched: st.watched, leaving: st.leaving, power: st.power, last: st.last, apps: st.apps.length });
  });
  server.listen(PORT, "127.0.0.1");
  loadApps(); setInterval(loadApps, 60000);
  timer = setInterval(tick, TICK_MS);
  powerTimer = setInterval(checkPower, 4000);
  // Mới bật TV: mở Milano
  setTimeout(function () { claim("boot"); }, 5000);
};
module.exports.onRequest = function () {};
module.exports.onExit = function () {
  clearInterval(timer); clearInterval(powerTimer);
  try { server && server.close(); } catch (e) {}
  server = null;
};
