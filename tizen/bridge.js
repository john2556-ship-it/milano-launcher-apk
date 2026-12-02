/* Milano Launcher trên TV Samsung (Tizen): giả lập cầu nối MilanoApp của app Android
   bằng API của Tizen, để cùng một trang launcher chạy được trên cả hai loại TV. */
(function () {
  if (!window.tizen) return;                       // xem trên máy tính: bỏ qua
  window.MILANO_TIZEN = true;
  var CLOUD = "https://milano-karaoke.pages.dev";  // trang Karaoke trên Cloudflare Pages
  try { CLOUD = localStorage.getItem("mlKaraokeCloud") || CLOUD; } catch (e) {}

  var me = "";
  try { me = tizen.application.getCurrentApplication().appInfo.id; } catch (e) {}

  // Phím trên remote Samsung cần đăng ký mới nhận được
  ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop", "MediaFastForward", "MediaRewind",
   "MediaTrackNext", "MediaTrackPrevious", "ColorF0Red", "ColorF1Green", "ColorF2Yellow", "ColorF3Blue"]
    .forEach(function (k) { try { tizen.tvinputdevice.registerKey(k); } catch (e) {} });

  // Danh sách app đã cài trên TV
  // Gửi tin cho dịch vụ nền Milano Watcher (tự mở lại Milano như màn hình chính); đồng thời khởi động nó nếu chưa chạy
  function watcher(key, values) {
    try {
      var data = [new tizen.ApplicationControlData(key, values || ["1"])];
      if (apps.length) data.push(new tizen.ApplicationControlData("apps", apps.map(function (a) { return a.pkg; })));
      tizen.application.launchAppControl(
        new tizen.ApplicationControl("http://tizen.org/appcontrol/operation/service", null, null, null, data),
        "MilanoLnch.Watcher", function () {}, function () {});
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) watcher("home"); });

  var apps = [], appsReady = false;
  function loadApps() {
    try {
      tizen.application.getAppsInfo(function (list) {
        apps = list.filter(function (a) { return a.show !== false && a.id !== me && a.name; })
          .map(function (a) { return { name: a.name, pkg: a.id }; })
          .sort(function (a, b) { return a.name.localeCompare(b.name); });
        watcher("home");
        appsReady = true;
        try { window.dispatchEvent(new Event("milano-apps")); } catch (e) {}
      }, function () {});
    } catch (e) {}
  }
  loadApps();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) loadApps(); });

  // App Android quen thuộc -> mã app trên TV Samsung
  var MAP = {
    "com.google.android.youtube.tv": ["111299001912"],
    "com.netflix.ninja": ["3201907018807", "11101200001"],
    "com.amazon.amazonvideo.livingroom": ["3201910019365", "3201512006785"],
    "com.disney.disneyplus": ["3201901017640"],
    "com.spotify.tv.android": ["3201606009684"],
    "com.plexapp.android": ["3201512006963"],
    "com.hulu.livingroomplus": ["3201601007625"],
    "com.apple.atve.androidtv.appletv": ["3201807016597"]
  };
  var norm = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  var SKIP = { com: 1, android: 1, google: 1, tv: 1, app: 1, apps: 1, androidtv: 1, livingroom: 1, ninja: 1, www: 1, mobile: 1 };

  function candidates(pkg, name) {
    var ids = [], add = function (id) { if (id && ids.indexOf(id) < 0) ids.push(id); };
    apps.forEach(function (a) { if (a.pkg === pkg) add(a.pkg); });            // đã là mã app Samsung
    // Thẻ YouTube: ưu tiên TizenTube (YouTube không quảng cáo) nếu TV đã cài, rồi tới TizenBrew
    if (pkg === "com.google.android.youtube.tv" || /tizentube|smarttube/i.test(pkg + " " + name) || norm(name) === "youtube") {
      apps.forEach(function (a) { if (/^AMaiqYt/.test(a.pkg)) add(a.pkg); });          // YouTube Andre Maiqui (chặn quảng cáo)
      apps.forEach(function (a) { if (/tizentube/i.test(a.name)) add(a.pkg); });
      apps.forEach(function (a) { if (/tizenbrew/i.test(a.name)) add(a.pkg); });
    }
    (MAP[pkg] || []).forEach(add);
    var n = norm(name);
    if (n) {
      apps.forEach(function (a) { if (norm(a.name) === n) add(a.pkg); });
      apps.forEach(function (a) { var x = norm(a.name); if (x && x.indexOf(n) >= 0) add(a.pkg); });
    }
    if (!n) String(pkg || "").split(/[.\-_]/).forEach(function (w) {
      w = norm(w); if (w.length < 4 || SKIP[w]) return;
      apps.forEach(function (a) { if (norm(a.name).indexOf(w) >= 0) add(a.pkg); });
    });
    if (!ids.length && /^[\w.]+$/.test(pkg || "") && !/^com\./.test(pkg)) add(pkg);
    return ids;
  }

  var toastEl;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.style.cssText = "position:fixed;left:50%;bottom:6%;transform:translateX(-50%);z-index:99999;background:rgba(20,20,28,.92);color:#fff;font:600 26px sans-serif;padding:16px 30px;border-radius:14px;transition:opacity .3s;opacity:0;pointer-events:none";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg; toastEl.style.opacity = 1;
    clearTimeout(toastEl._t); toastEl._t = setTimeout(function () { toastEl.style.opacity = 0; }, 4000);
  }

  function launchFirst(ids, label) {
    if (!ids.length) { toast("Không tìm thấy " + (label || "app") + " trên TV Samsung này"); return; }
    try {
      tizen.application.launch(ids[0], function () { watcher("launched", [ids[0]]); },
        function () { launchFirst(ids.slice(1), label); });
    } catch (e) { launchFirst(ids.slice(1), label); }
  }
  function openNamed(pkg, name) { launchFirst(candidates(pkg, name), name || pkg); return true; }

  function room() {
    var r = "";
    try { r = localStorage.getItem("mlKaraokeRoom") || ""; } catch (e) {}
    if (!/^[\w-]{8,40}$/.test(r)) {
      r = "";
      var c = "abcdefghijkmnpqrstuvwxyz23456789";
      for (var i = 0; i < 16; i++) r += c.charAt(Math.floor(Math.random() * c.length));
      try { localStorage.setItem("mlKaraokeRoom", r); } catch (e) {}
    }
    return r;
  }

  function speak(t, lang) {
    try {
      if (!window.speechSynthesis) return;
      var u = new SpeechSynthesisUtterance(t); u.lang = lang || "vi-VN";
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) {}
  }

  window.MilanoApp = {
    openApp: function (pkg) { return openNamed(pkg, ""); },
    openAppNamed: openNamed,
    hasApp: function (pkg, name) {
      return candidates(pkg, name).some(function (id) { return apps.some(function (a) { return a.pkg === id; }); });
    },
    appsReady: function () { return appsReady; },
    getApps: function () { return JSON.stringify(apps); },
    openIntent: function (link) {
      var m = /package=([\w.]+)/.exec(link || "");
      if (m) return openNamed(m[1], "");
      return false;
    },
    openAssistant: function () { return false; },
    speak: speak,
    stopSpeak: function () { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} },
    karaokeUrl: function () { return CLOUD + "/tv?t=" + room(); },
    version: function () { return "tizen-1.0"; },
    reload: function () { location.reload(); }
  };

  // Trình duyệt TV Samsung đời 2020 (Chromium 69) chưa hiểu "gap" trong flexbox: thêm khoảng cách bằng margin
  var needGap = null;
  function hasFlexGap() {
    var t = document.createElement("div");
    t.style.cssText = "display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden";
    t.appendChild(document.createElement("div")); t.appendChild(document.createElement("div"));
    document.body.appendChild(t);
    var ok = t.scrollHeight === 1; t.parentNode.removeChild(t);
    return ok;
  }
  function flexGapFix() {
    if (needGap === null) needGap = !hasFlexGap();
    if (!needGap) return;
    var els = document.querySelectorAll("*");
    for (var i = 0; i < els.length; i++) {
      var el = els[i], cs = getComputedStyle(el);
      if (cs.display.indexOf("flex") < 0) continue;
      var rg = parseFloat(cs.rowGap) || 0, cg = parseFloat(cs.columnGap) || 0;
      if (!rg && !cg) continue;
      var col = cs.flexDirection.indexOf("column") === 0, kids = el.children, first = true;
      for (var k = 0; k < kids.length; k++) {
        var c = kids[k];
        if (getComputedStyle(c).position === "absolute" || c.style.display === "none") continue;
        if (!first) { if (col) c.style.marginTop = rg + "px"; else c.style.marginLeft = cg + "px"; }
        first = false;
      }
    }
  }
  window.addEventListener("load", function () {
    setTimeout(function () {
      flexGapFix();
      if (!needGap) return;
      var gapTimer;   // khi trang vẽ lại (đổi bảng, thêm thẻ) thì chỉnh lại, tối đa 1 lần / 1,5 giây
      new MutationObserver(function () { if (!gapTimer) gapTimer = setTimeout(function () { gapTimer = null; flexGapFix(); }, 1500); })
        .observe(document.body, { childList: true, subtree: true });
    }, 300);
  });

  // Back ở màn hình chính của launcher: tạm tắt tự mở lại, ẩn app để xem TV / màn hình Samsung
  window.addEventListener("keydown", function (e) {
    if (e.keyCode === 10009 && !e.defaultPrevented) {
      watcher("leave");
      setTimeout(function () { try { tizen.application.getCurrentApplication().hide(); } catch (x) {} }, 150);
    }
  });
})();
