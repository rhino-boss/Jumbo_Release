/* ============================================================
   遊戲總覽大廳（docs/all.html?cat=games）— 2026-12-18 使用者指定版面
   ------------------------------------------------------------
   · 上方主打：進行中的遊戲（catalog.js 的 IN_PROGRESS）輪播
   · 五個分類橫列：已上線／進行中／遊戲發想／克隆遊戲（這四類不重複）／全部遊戲（2026-12-18 使用者：原「進行中＋正式專案」改成「已上線＋進行中」）
   · 點分類標題 → 分類頁（#live／#dev／#idea／#clone／#all），該類遊戲全部列出，可搜尋、篩玩法、排序
   · 上線情境模擬（assets/live_sim.js）：已上線卡片顯示「● N 在玩」，#sim 為玩家與逐把紀錄頁
   · 卡片：整張圖滿版＋標題＋遊戲商（一律 OMNIPLAY），下方漸層取圖片自己的色系
   資料沿用 app.js 的 Omni.loadGames()；樣式在 lobby.css（只在 body.lobby 生效）
   ============================================================ */
(function () {
  if (!/[?&]cat=games(&|$)/.test(location.search || "")) return;
  window.OMNI_LOBBY = true;   // all.html 的共用程式看到這個就不跑原本的清單
  var esc = Omni.esc;
  /* 2026-12-18 使用者：分類改「已上線」（01 最新版已驗證、虛擬玩家只玩這些，名單在 live_games.js）／「進行中」（其餘正式專案）；
     主打輪播仍是 catalog.js 的 IN_PROGRESS */
  var LS = window.LiveSim;
  function isLive(g) { return !!(LS && g.id && LS.isLive(g.id)); }
  function isHot(g) { return g.inProgress; }
  var CATS = [
    { k: "live", t: "🚀 已上線", f: function (g) { return isLive(g); } },
    { k: "dev", t: "🔧 進行中", f: function (g) { return !g.idea && !g.clone && !isLive(g); } },
    { k: "idea", t: "💡 遊戲發想", f: function (g) { return g.idea; } },
    { k: "clone", t: "🧬 克隆遊戲", f: function (g) { return g.clone; } },
    { k: "all", t: "🎮 全部遊戲", f: function () { return true; } }
  ];
  var TINT = ["#c8261b", "#d9801a", "#8a2fc4", "#1f7fd1", "#c4257e", "#1f9a5a", "#b8891a"];
  var BRIGHT = ["#ff9a6b,#c8261b", "#7fd0ff,#1f5fd1", "#d79bff,#6a1fc4", "#8be8b5,#1f7a4a", "#ffb1d6,#c4257e", "#ffe08a,#c9781a"];
  var games = [], loading = true, catKey = "", cur = 0, timer = 0;
  /* 平台標籤（2026-12-18 使用者，樣式同 Stake 頂部標籤列）：CCC＝自家遊戲（目前這套大廳）；
     WEIIII 之後接入其他平台的遊戲（模擬），還沒接前顯示占位。新增平台只要在這裡加一筆 */
  var PLATS = [
    { k: "ccc", t: "CCC", ico: "🪅" },
    { k: "weiiii", t: "WEIIII", ico: "💎", soon: true }
  ];
  var plat = "ccc";
  try { plat = localStorage.getItem("lobby-plat") || "ccc"; } catch (e) {}
  if (!PLATS.some(function (p) { return p.k === plat; })) plat = "ccc";
  // all.html 有 <base href="../">，只寫「#hot」的連結會被解成上一層資料夾（點分類標題跳到資料夾列表）→ 站內錨點一律用本頁完整網址
  var SELF = location.href.split("#")[0];

  document.body.classList.add("lobby");
  document.title = "遊戲總覽 — Omniplay";
  var root = document.createElement("div"); root.id = "lobby";
  root.innerHTML =
    '<div class="lb-view" id="lb-home">' +
      '<div class="lb-hero" id="lb-hero"></div>' +
      '<label class="lb-search">🔍<input id="lb-q" type="search" placeholder="搜尋遊戲名稱、代號、玩法、版本…" autocomplete="off"><kbd>Ctrl + K</kbd></label>' +
      '<div class="lb-notes" id="lb-notes" hidden></div>' +
      '<div class="lb-tabs" id="lb-tabs">' + PLATS.map(function (p) {
        return '<button type="button" data-plat="' + p.k + '"><span class="ico">' + p.ico + '</span>' + esc(p.t) + '</button>';
      }).join("") + '</div>' +
      '<div id="lb-rails"></div>' +
    '</div>' +
    '<div class="lb-view" id="lb-cat">' +
      '<a class="lb-back" href="' + esc(SELF) + '#">‹ 遊戲總覽</a>' +
      '<h1 class="lb-ttl" id="lb-ttl"></h1>' +
      '<label class="lb-search">🔍<input id="lb-cq" type="search" placeholder="搜尋遊戲名稱、代號、玩法、版本…" autocomplete="off"><kbd>Ctrl + K</kbd></label>' +
      '<div class="lb-bar">⏷ 篩選' +
        '<select id="lb-mech"><option value="">玩法：全部</option><option>Lines</option><option>Ways</option><option>Pay Anywhere</option><option>Cluster Pay</option><option>其他</option></select>' +
        '<span class="sp">⇅ 排序</span>' +
        '<select id="lb-sort"><option value="date">調性日期（新→舊）</option><option value="launch">上線時間</option><option value="id">遊戲代號</option><option value="name">名稱</option></select>' +
      '</div>' +
      '<div class="lb-grid" id="lb-grid"></div>' +
    '</div>' +
    '<div class="lb-view" id="lb-simv"><a class="lb-back" href="' + esc(SELF) + '#">‹ 遊戲總覽</a><div id="lb-sim"></div></div>';
  var nav = document.querySelector("nav");
  nav.parentNode.insertBefore(root, nav.nextSibling);
  var crumb = document.getElementById("crumb"); if (crumb) crumb.textContent = "遊戲總覽";
  var $ = function (id) { return document.getElementById(id); };

  function kindOf(g) {
    var p = g.play || "";
    return /Ways/i.test(p) ? "Ways" : /Lines/i.test(p) ? "Lines" : /Anywhere/i.test(p) ? "Pay Anywhere" : /Cluster/i.test(p) ? "Cluster Pay" : "其他";
  }
  function dateOf(g) {
    var ts = g.sortDate || g.updated;
    return ts ? new Date(ts + 8 * 3600 * 1000).toISOString().slice(5, 10) : "";
  }
  function launchOf(g) { var L = window.LAUNCH_DATES || {}; return g.idea ? "" : (L[g.id] || L[g.name] || ""); }
  function hay(g) { return [g.id, g.name, g.play, g.version, g.kind].join(" ").toLowerCase(); }
  function phOf(g) { return g.iconSrc ? '<img src="' + esc(g.iconSrc) + '" alt="">' : esc(g.icon || "🎰"); }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

  function liveUrl(u) {   // 加 mode=live（放在 # 前面；已有 query 用 &）
    var i = u.indexOf("#"), base = i < 0 ? u : u.slice(0, i), hs = i < 0 ? "" : u.slice(i);
    return base + (base.indexOf("?") < 0 ? "?" : "&") + "mode=live" + hs;
  }
  function card(g) {
    var h = hash(g.folder || g.name), href = g.href || g.playUrl;
    // 卡片滑過去（觸控是點一下）出現的按鈕（2026-12-18 使用者），由上到下：
    //   顏色（2026-12-18 使用者）：開始遊玩＝藍、Demo 模式＝綠
    //   ▶ 開始遊玩＝正式遊玩模式（只有已上線遊戲；Demo 網址加 mode=live，demogame_common.js 會載入 demogame_live.js）
    //   Demo 模式＝原本的遊玩連結（所有有 Demo 的遊戲）；📊 數據報告＝有數值報告才顯示
    var rep = (g.docs || []).filter(function (d) { return /數值報告/.test(d.label); })[0];
    return '<div class="lb-card">' +
      '<div class="lb-poster"' + (g.coverUrl ? '' : ' style="background:linear-gradient(170deg,' + BRIGHT[h % BRIGHT.length] + ')"') + '>' +
        (g.coverUrl ? '<img class="art" crossorigin="anonymous" decoding="async" draggable="false" src="' + esc(g.coverUrl) + '" alt="">' : '<div class="ph">' + phOf(g) + '</div>') +
        '<div class="cap"' + (g.coverUrl ? '' : ' style="--tint:' + TINT[h % TINT.length] + '"') + '><div class="nm">' + esc(g.name) + '</div><div class="vd">OMNIPLAY</div></div>' +
        '<div class="hover">' +
          (g.hasDemo && isLive(g) ? '<a class="live" href="' + esc(liveUrl(href)) + '">▶ 開始遊玩</a>' : '') +
          (g.hasDemo ? '<a class="demo" href="' + esc(href) + '">' + (isLive(g) ? "Demo 模式" : "▶ Demo 模式") + '</a>' : '<span class="off">製作中</span>') +
          (rep ? '<a class="rep" href="' + esc(rep.url) + '">📊 數據報告</a>' : '') +
        '</div>' +
      '</div>' +
      // 已上線：像 Stake 一樣顯示「● N 在玩」（上線情境模擬的虛擬玩家，每 5 秒更新）；其他遊戲照舊顯示更新日期
      (isLive(g)
        ? '<div class="lb-meta"><i></i><b data-live="' + esc(g.id) + '">' + (LS.online(g.id) || 0) + '</b> 在玩</div>'
        : '<div class="lb-meta">' + (dateOf(g) ? '<i class="d"></i><b>' + dateOf(g) + '</b> 更新' : '&nbsp;') + (g.version ? '<span class="ver">　' + esc(g.version) + '</span>' : '') + '</div>') +
    '</div>';
  }
  function skel(n) { var s = ""; while (n--) s += '<div class="lb-card"><div class="lb-skel"></div><div class="lb-meta">&nbsp;</div></div>'; return s; }

  /* 有圖的卡片：下方漸層用圖片自己的色系（取圖片下半部、偏鮮豔像素的加權平均色） */
  var tintCache = {};
  function tint(img) {
    var key = img.getAttribute("src"), cap = img.parentElement.querySelector(".cap");
    if (!cap) return;
    if (!tintCache[key]) {
      try {
        var c = document.createElement("canvas"); c.width = 24; c.height = 24; var x = c.getContext("2d");
        x.drawImage(img, 0, img.naturalHeight * 0.45, img.naturalWidth, img.naturalHeight * 0.55, 0, 0, 24, 24);
        var d = x.getImageData(0, 0, 24, 24).data, r = 0, g = 0, b = 0, w = 0;
        for (var i = 0; i < d.length; i += 4) {
          var k = (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255 + 0.05;
          r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k;
        }
        r /= w; g /= w; b /= w;
        var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2 / 255;
        var sat = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255)), h = 0;
        if (mx !== mn) { h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h = (h * 60 + 360) % 360; }
        tintCache[key] = "hsl(" + h.toFixed(0) + " " + Math.min(85, Math.max(55, sat * 130)).toFixed(0) + "% " + Math.min(42, Math.max(30, l * 80)).toFixed(0) + "%)";
      } catch (e) { tintCache[key] = "rgba(0,0,0,.7)"; }   // 取不到像素（跨網域沒開 CORS）就用深色
    }
    cap.style.setProperty("--tint", tintCache[key]);
  }
  root.addEventListener("load", function (e) { if (e.target.classList && e.target.classList.contains("art")) tint(e.target); }, true);
  // 圖片載入失敗（例：封面圖不允許跨網域讀取）→ 拿掉 crossorigin 再載一次，只是不取色
  root.addEventListener("error", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("art") && t.hasAttribute("crossorigin")) { t.removeAttribute("crossorigin"); t.src = t.getAttribute("src"); }
  }, true);

  /* 主打輪播 */
  function show(n) {
    var slides = root.querySelectorAll(".lb-slide"), dots = root.querySelectorAll(".lb-dots i");
    if (!slides.length) return;
    cur = (n + slides.length) % slides.length;
    for (var i = 0; i < slides.length; i++) { slides[i].classList.toggle("on", i === cur); if (dots[i]) dots[i].classList.toggle("on", i === cur); }
    clearInterval(timer);
    if (slides.length > 1) timer = setInterval(function () { show(cur + 1); }, 4500);
  }
  function drawHero() {
    var hot = games.filter(isHot);
    if (!hot.length) { $("lb-hero").innerHTML = ""; return; }
    $("lb-hero").innerHTML = hot.map(function (g, i) {
      var c = g.coverUrl ? esc(g.coverUrl) : "";
      return '<a class="lb-slide" href="' + esc(g.hasDemo ? (g.href || g.playUrl) : SELF + "#hot") + '"' +
        (c ? '' : ' style="--t:' + TINT[(hash(g.folder || g.name)) % TINT.length] + ';background:linear-gradient(180deg,var(--t),color-mix(in srgb,var(--t) 72%,#000))"') + '>' +
        (c ? '<div class="bg" style="background-image:url(\'' + c + '\')"></div><img class="side l" src="' + c + '" alt=""><img class="side r" src="' + c + '" alt="">'
           : '<span class="ph l">' + phOf(g) + '</span><span class="ph r">' + phOf(g) + '</span>') +
        '<div class="mid"><h2>' + esc(g.name) + '</h2><p>' + esc(g.play || "") + '</p></div></a>';
    }).join("") +
      (hot.length > 1 ? '<button class="nav p" data-s="-1" type="button">‹</button><button class="nav n" data-s="1" type="button">›</button>' +
        '<div class="lb-dots">' + hot.map(function (_, i) { return '<i data-i="' + i + '"></i>'; }).join("") + '</div>' : '');
    show(0);
  }

  /* 首頁：五個分類橫列；搜尋列有字時改成搜尋結果 */
  function drawHome() {
    var q = $("lb-q").value.trim().toLowerCase(), box = $("lb-rails");
    Array.prototype.forEach.call(root.querySelectorAll("#lb-tabs button"), function (b) { b.classList.toggle("on", b.getAttribute("data-plat") === plat); });
    var P = PLATS.filter(function (p) { return p.k === plat; })[0];
    if (P.soon) {
      box.innerHTML = '<div class="lb-soon"><div class="ico">' + P.ico + '</div><b>' + esc(P.t) + '</b><p>其他平台的遊戲（模擬）即將接入</p></div>';
      return;
    }
    if (loading && !games.length) {
      // 載入中：與載入後同一個結構（主打區＋五個分類橫列），卡片先放同尺寸的占位
      $("lb-hero").classList.add("loading");
      box.innerHTML = CATS.map(function (c, i) {
        return '<section class="lb-sec"><div class="lb-sec-h"><a href="' + esc(SELF) + '#' + c.k + '">' + c.t + '</a>' +
          '<div class="arrows"><button type="button">‹</button><button type="button">›</button></div></div><div class="lb-rail">' + skel(7) + '</div></section>';
      }).join("");
      return;
    }
    $("lb-hero").classList.remove("loading");
    $("lb-hero").style.display = q ? "none" : "";
    if (q) {
      var hit = games.filter(function (g) { return hay(g).indexOf(q) !== -1; });
      box.innerHTML = '<section class="lb-sec"><div class="lb-sec-h"><span class="n">搜尋結果 ' + hit.length + ' 款</span></div><div class="lb-grid">' +
        (hit.map(card).join("") || '<div class="lb-empty">沒有符合的遊戲</div>') + '</div></section>';
      return;
    }
    box.innerHTML = CATS.map(function (c) {
      var list = games.filter(c.f);
      if (!list.length) return "";
      return '<section class="lb-sec"><div class="lb-sec-h"><a href="' + esc(SELF) + '#' + c.k + '">' + c.t + '</a><span class="n">' + list.length + ' 款</span>' +
        // 已上線：分類標題右邊顯示目前在線人數（點了看上線情境模擬的玩家與逐把紀錄，2026-12-18 使用者）
        (c.k === "live" && LS ? '<a class="lb-on" href="' + esc(SELF) + '#sim" title="上線情境模擬：看玩家與逐把紀錄"><i></i><b data-live-total>' + LS.totalOnline() + '</b> 人在線</a>' : '') +
        '<div class="arrows"><button data-d="-1" type="button">‹</button><button data-d="1" type="button">›</button></div></div>' +
        '<div class="lb-rail">' + list.map(card).join("") + '</div></section>';
    }).join("");
  }

  /* 分類頁 */
  function drawCat() {
    var c = CATS.filter(function (x) { return x.k === catKey; })[0]; if (!c) return;
    if (loading && !games.length) { $("lb-ttl").innerHTML = c.t; $("lb-grid").innerHTML = skel(14); return; }
    var q = $("lb-cq").value.trim().toLowerCase(), m = $("lb-mech").value, s = $("lb-sort").value;
    var list = games.filter(c.f).filter(function (g) { return (!m || kindOf(g) === m) && (!q || hay(g).indexOf(q) !== -1); });
    if (s === "id") list.sort(function (a, b) { return (a.id || "~").localeCompare(b.id || "~") || a.name.localeCompare(b.name); });
    else if (s === "name") list.sort(function (a, b) { return a.name.localeCompare(b.name, "zh-Hant"); });
    else if (s === "launch") list.sort(function (a, b) { var x = launchOf(a), y = launchOf(b); if (!x !== !y) return x ? -1 : 1; return y.localeCompare(x); });
    else list.sort(function (a, b) { return (b.sortDate || 0) - (a.sortDate || 0) || (a.id || "").localeCompare(b.id || ""); });
    $("lb-ttl").innerHTML = c.t + '<small>' + list.length + ' 款</small>';
    $("lb-grid").innerHTML = list.map(card).join("") || '<div class="lb-empty">沒有符合的遊戲</div>';
  }
  function route() {
    catKey = (location.hash || "").slice(1);
    var on = CATS.some(function (c) { return c.k === catKey; }), sim = catKey === "sim" && !!LS;
    $("lb-home").classList.toggle("on", !on && !sim); $("lb-cat").classList.toggle("on", on); $("lb-simv").classList.toggle("on", sim);
    if (sim) { document.title = "上線情境模擬 — Omniplay"; LS.ready(function () { LS.mount($("lb-sim")); }); window.scrollTo(0, 0); return; }
    if (LS) LS.mount(null);
    document.title = "遊戲總覽 — Omniplay";
    if (on) { $("lb-cq").value = ""; $("lb-mech").value = ""; $("lb-sort").value = "date"; drawCat(); } else drawHome();
    window.scrollTo(0, 0);
  }
  function drawAll() {
    var box = $("lb-notes");
    if (Omni.notes.length) { box.hidden = false; box.innerHTML = Omni.notes.map(function (n) { return '<div>⚠ ' + esc(n) + '</div>'; }).join(""); } else box.hidden = true;
    drawHero(); route();
  }

  window.addEventListener("hashchange", route);
  // 橫列捲動中：整排加 .scrolling（CSS 關掉滑鼠經過的效果），停下 0.2 秒後才恢復（2026-12-18 使用者「滑動不用有滑鼠一上去的動畫」）
  root.addEventListener("scroll", function (e) {
    var r = e.target; if (!r.classList || !r.classList.contains("lb-rail")) return;
    if (!r._sc) r.classList.add("scrolling");
    clearTimeout(r._sc); r._sc = setTimeout(function () { r._sc = 0; r.classList.remove("scrolling"); }, 200);
  }, { capture: true, passive: true });
  // 在線人數更新：只改數字，不重畫卡片
  document.addEventListener("livesim", function () {
    Array.prototype.forEach.call(root.querySelectorAll("[data-live]"), function (b) { b.textContent = LS.online(b.getAttribute("data-live")) || 0; });
    Array.prototype.forEach.call(root.querySelectorAll("[data-live-total]"), function (b) { b.textContent = LS.totalOnline(); });
  });
  $("lb-q").addEventListener("input", drawHome);
  ["input", "change"].forEach(function (ev) { $("lb-cat").addEventListener(ev, drawCat); });
  root.addEventListener("click", function (e) {
    var t = e.target, a;
    if ((a = t.closest("#lb-tabs button"))) {
      plat = a.getAttribute("data-plat");
      try { localStorage.setItem("lobby-plat", plat); } catch (err) {}
      drawHome(); return;
    }
    if ((a = t.closest(".arrows button"))) { var r = a.closest(".lb-sec").querySelector(".lb-rail"); r.scrollBy({ left: +a.getAttribute("data-d") * r.clientWidth * 0.8, behavior: "smooth" }); return; }
    if ((a = t.closest(".lb-hero .nav"))) { e.preventDefault(); show(cur + +a.getAttribute("data-s")); return; }
    if ((a = t.closest(".lb-dots i"))) { e.preventDefault(); show(+a.getAttribute("data-i")); return; }
    // 觸控裝置沒有滑鼠懸停：點海報打開／收起那兩顆鈕
    var cardEl = t.closest(".lb-card");
    if (cardEl && !t.closest(".hover a")) {
      var was = cardEl.classList.contains("open");
      Array.prototype.forEach.call(root.querySelectorAll(".lb-card.open"), function (c) { c.classList.remove("open"); });
      if (!was) cardEl.classList.add("open");
    }
  });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); ($("lb-cat").classList.contains("on") ? $("lb-cq") : $("lb-q")).focus(); }
  });

  /* 載入加速（2026-12-18 使用者「載入速度很慢」）：掃遊戲清單要打一百多個請求、全部回來才有資料（約 4 秒），
     所以先用上次成功的清單（localStorage，24 小時內）立刻畫出來；新資料回來後內容有變才重畫，沒變就不動（不閃、不跳回最左邊） */
  function sig(list) { return JSON.stringify(list.map(function (g) { return [g.folder, g.name, g.coverUrl, g.icon, g.iconSrc, g.version, g.sortDate, g.updated, g.inProgress, g.hasDemo, g.href, g.play, (g.docs || []).length]; })); }
  var cached = Omni.cachedGameList && Omni.cachedGameList(), shown = "";
  if (cached && cached.length) { games = cached; loading = false; shown = sig(games); drawAll(); } else route();
  Omni.loadGames().then(function (g) {
    g = g || []; loading = false;
    var s = sig(g); games = g;
    if (s !== shown) { shown = s; drawAll(); }
  });
})();
