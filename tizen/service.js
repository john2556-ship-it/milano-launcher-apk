/*
 * Milano Watcher — dịch vụ nền giúp Milano Launcher làm màn hình chính trên TV Samsung:
 *   - TV khởi động / thức dậy từ chế độ chờ: đưa Milano lên (thử vài lần vì Smart Hub hoặc app cuối có thể lên sau).
 *   - Thoát app đã mở (tắt hẳn, hoặc khuất quá 1,2 giây như Netflix): quay về Milano.
 *   - Bấm Back ở màn hình Milano: tạm nghỉ, không kéo Milano lên, cho tới khi mở lại Milano hoặc TV tắt-bật.
 * Launcher gửi tin cho dịch vụ bằng app-control data (apps / launched / leave / home). Dịch vụ hỏi TV qua
 * REST API của chính TV: http://127.0.0.1:8001/api/v2/applications/<id> và /api/v2/ (trạng thái nguồn).
 * Xem trạng thái để gỡ lỗi: http://<IP TV>:8702/status
 *
 * Phỏng theo dịch vụ nền của "Nhà Mình" (github.com/meocong/prj-tv-samsung), giấy phép MIT:
 *   MIT License — Copyright (c) 2026 Nguyễn Trọng Hoàng Việt
 *   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 *   documentation files (the "Software"), to deal in the Software without restriction, including without limitation
 *   the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
 *   to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above
 *   copyright notice and this permission notice shall be included in all copies or substantial portions of the
 *   Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
 */
var http = require('http');
var HOME = 'MilanoLnch.MilanoLauncher';
var POLL_MS = 300;
var HIDDEN_MS = 1200;                 // app khuất lâu hơn chừng này = đã thoát (Back trên Netflix chỉ ẩn app)
var GIVE_UP_MS = 30 * 60 * 1000;      // app không bao giờ hiện (mở lỗi): thôi canh
var RESTARTS = /^xvvl3S1/, RESTART_MS = 10000;   // TizenBrew / TizenTube tự khởi động lại khi Host PC IP = 127.0.0.1

var watched = null;    // {ids, since, seenRunning, hiddenSince, goneSince, others}
var known = [];        // mã các app trên TV (launcher gửi sang)
var leaving = false;   // bấm Back ở Milano: tạm nghỉ
var timer = null, started = Date.now(), log = [];
function note(what) { log.push(new Date().toTimeString().slice(0, 8) + ' ' + what); if (log.length > 40) log.shift(); }

var fs = null;
try { fs = require('fs'); } catch (e) {}
function tvUptimeS() {
  try { return Math.round(parseFloat(String(fs.readFileSync('/proc/uptime')).split(' ')[0])); } catch (e) { return null; }
}

function getJson(path, timeout, cb) {
  var done = false;
  function finish(v) { if (!done) { done = true; cb(v); } }
  try {
    var req = http.get({ host: '127.0.0.1', port: 8001, path: path, timeout: timeout }, function (res) {
      var body = '';
      res.on('data', function (d) { body += d; });
      res.on('end', function () { try { finish(JSON.parse(body)); } catch (e) { finish(null); } });
    });
    req.on('error', function () { finish(null); });
    req.on('timeout', function () { try { req.abort(); } catch (e) {} finish(null); });
  } catch (e) { finish(null); }
}
function status(id, cb) {
  getJson('/api/v2/applications/' + encodeURIComponent(id), 2500, function (j) { cb(j && j.id ? j : null); });
}
function appState(ids, cb) {
  var i = 0;
  (function next() { if (i >= ids.length) return cb(null); status(ids[i++], function (s) { if (s) cb(s); else next(); }); })();
}
function anyVisible(ids, cb) {
  var left = ids.length, found = false;
  if (!left) return cb(false);
  ids.forEach(function (id) { status(id, function (s) { if (s && s.visible) found = true; if (--left === 0) cb(found); }); });
}
function launchHome(why) {
  if (leaving) return;
  note('mở Milano: ' + why);
  try { tizen.application.launch(HOME, function () {}, function () { note('không mở được Milano'); }); } catch (e) {}
}
function goHome(others) {
  status(HOME, function (me) {
    if (me && me.visible) return;
    anyVisible(others || [], function (busy) {
      if (busy) return note('có app khác đang hiện: không can thiệp');
      launchHome('đã thoát app');
    });
  });
}

// ---- Không canh app nào: vài giây xem có app nào (mở từ thanh Apps của Samsung) đang hiện không ----
var GUARD_MIN = 3000, GUARD_MAX = 12000, guardEvery = GUARD_MIN, guardAt = 0, guardBusy = false;
function guard() {
  if (guardBusy || !known.length || Date.now() - guardAt < guardEvery) return;
  guardAt = Date.now(); guardBusy = true;
  status(HOME, function (me) {
    if (me && me.visible) { guardEvery = GUARD_MIN; guardBusy = false; return; }
    var i = 0;
    (function next() {
      if (watched) { guardBusy = false; return; }
      if (i >= known.length) { guardEvery = Math.min(GUARD_MAX, guardEvery * 2); guardBusy = false; return; }
      var id = known[i++];
      status(id, function (s) {
        if (!s || !s.visible) return next();
        watched = { ids: [id], since: Date.now(), seenRunning: true, others: known.filter(function (x) { return x !== id; }) };
        guardEvery = GUARD_MIN; guardBusy = false;
        note('canh ' + (s.name || id) + ' (mở từ ngoài Milano)');
      });
    })();
  });
}

// ---- Nguồn: TV ngủ rồi bật lại ----
var POWER_MS = 1500, powerAt = 0, power = 'on', selfDebug = false;
function checkPower() {
  if (Date.now() - powerAt < POWER_MS) return;
  powerAt = Date.now();
  getJson('/api/v2/', 1500, function (j) {
    var d = (j && j.device) || null;
    if (!d) return;
    selfDebug = d.developerMode === '1' && (d.developerIP === '127.0.0.1' || d.developerIP === '1.0.0.127');
    var state = d.PowerState || null;
    if (!state || state === power) return;
    note('nguồn: ' + power + ' -> ' + state);
    var goingOff = power === 'on';
    power = state; watched = null; leaving = false;
    if (!goingOff) return bringHome('TV vừa bật');
    status(HOME, function (me) { if (!me || !me.visible) launchHome('TV sắp tắt'); });   // lần bật sau thấy Milano ngay
  });
}

// Ngay sau khi TV bật: đưa Milano lên, kiểm tra lại vài lần (Smart Hub / app cuối có thể lên sau)
var wakeAt = 0;
var WAKE_TRIES = [1500, 4000, 8000, 12000, 16000, 20000];
var BOOT_TRIES = [3000, 8000, 15000, 25000, 40000, 55000], BOOT_S = 180, WAKE_LAUNCHES = 3;
function bringHome(why, tries) {
  var at = wakeAt = Date.now(), launches = 0;
  tries = tries || WAKE_TRIES;
  tries.forEach(function (ms) {
    setTimeout(function () {
      if (power !== 'on' || wakeAt !== at || leaving) return;
      status(HOME, function (me) {
        if (wakeAt !== at) return;
        if (!(me && me.visible) && launches < WAKE_LAUNCHES) { launches++; launchHome(why); }
      });
    }, ms);
  });
}

var lastTick = Date.now();
function tick() {
  var now = Date.now();
  if (now - lastTick > 3000) {          // dịch vụ vừa bị hệ thống tạm dừng: bỏ các bộ đếm cũ
    note('bị tạm dừng ' + Math.round((now - lastTick) / 1000) + ' giây');
    if (watched) { watched.hiddenSince = 0; watched.goneSince = 0; }
    wakeAt = 0;
  }
  lastTick = now;
  checkPower();
  if (leaving || power !== 'on') return;
  if (!watched) return guard();
  if (Date.now() - watched.since > GIVE_UP_MS && !watched.seenRunning) { watched = null; return; }
  appState(watched.ids, function (s) {
    if (!watched || !s) return;
    if (s.visible) { watched.seenRunning = true; watched.hiddenSince = 0; watched.goneSince = 0; return; }
    if (s.running && !watched.seenRunning) return;            // đang mở
    var others = watched.others;
    if (!s.running && watched.seenRunning) {                  // đã chạy rồi tắt: người dùng vừa thoát
      if (selfDebug && watched.ids.some(function (id) { return RESTARTS.test(id); })) {
        if (!watched.goneSince) { watched.goneSince = Date.now(); return; }
        if (Date.now() - watched.goneSince < RESTART_MS) return;
      }
      watched = null;
      return goHome(others);
    }
    if (s.running && watched.seenRunning) {                   // còn chạy nhưng bị che
      if (!watched.hiddenSince) watched.hiddenSince = Date.now();
      else if (Date.now() - watched.hiddenSince >= HIDDEN_MS) { watched = null; goHome(others); }
    }
  });
}

// Tin launcher gửi kèm khi khởi động dịch vụ
function readRequest() {
  try {
    var req = tizen.application.getCurrentApplication().getRequestedAppControl();
    var data = (req && req.appControl && req.appControl.data) || [];
    data.forEach(function (d) {
      var v = d.value || [];
      if (d.key === 'apps') known = v.filter(function (id) { return id && id !== HOME; });
      else if (d.key === 'launched' && v.length) {
        wakeAt = 0; leaving = false;
        watched = { ids: v.filter(Boolean), since: Date.now(), seenRunning: false,
          others: known.filter(function (x) { return v.indexOf(x) < 0; }) };
        note('mở từ Milano: ' + v.join(','));
      } else if (d.key === 'leave') { leaving = true; watched = null; wakeAt = 0; note('Back ở Milano: tạm nghỉ'); }
      else if (d.key === 'home') { leaving = false; watched = null; }
    });
    return data.length;
  } catch (e) { return 0; }
}

try {
  var server = http.createServer(function (req, res) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ since: new Date(started).toString(), power: power, leaving: leaving,
      watching: watched ? watched.ids : null, knownApps: known.length, tvUptimeS: tvUptimeS(), log: log }, null, 1));
  });
  server.on('error', function () {});
  server.listen((typeof process !== 'undefined' && process.env && +process.env.MILANO_PORT) || 8702);
} catch (e) {}

module.exports.onStart = function () {
  var up = tvUptimeS();
  note('dịch vụ bắt đầu (TV đã chạy ' + up + ' giây)');
  var sent = readRequest();
  if (!sent && up !== null && up < BOOT_S) bringHome('TV vừa khởi động', BOOT_TRIES);
  if (!timer) timer = setInterval(tick, POLL_MS);
};
module.exports.onRequest = function () {
  readRequest();
  if (!timer) timer = setInterval(tick, POLL_MS);
};
module.exports.onExit = function () { if (timer) clearInterval(timer); timer = null; };
