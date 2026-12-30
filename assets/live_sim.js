/* ============================================================
   上線情境模擬（2026-12-18 使用者）— 顯示端
   ------------------------------------------------------------
   資料來源：tools/ai_players.js（10 名真的 AI 玩家，本機 claude CLI 在關鍵時刻決策，每把真的隨機抽倍數）
   每 5 秒寫 docs/遊戲區/上線情境模擬/live_state.js（window.LIVE_STATE）；本檔每 5 秒用 script 標籤（加 ?t=）重新載入。
   完整逐把：docs/遊戲區/上線情境模擬/逐把紀錄/YYYY-MM-DD.csv；思考：思考紀錄/*.jsonl；入金：入金紀錄.csv
   版面：分頁 總覽／遊戲／玩家／逐把紀錄（一次只看一種資訊）
   「已上線」名單仍以 assets/live_games.js 為準（沒有 live_state 時也能分類）
   對外 API（lobby.js 用）：window.LiveSim = { ready(cb), isLive(code), online(code), totalOnline(), mount(el) }
   ============================================================ */
window.LiveSim = (function () {
  var GAMES = window.LIVE_GAMES || {};
  var SRC = (window.PRIVATE_DOCS ? "docs/遊戲區/上線情境模擬/" : "docs/遊戲區/") + "live_state.js";   // 私人版在子資料夾（2026-12-24 使用者），公開站網址不變；   // 相對 <base>（文件總覽/）
  var S = null, readyCbs = [], isReady = false, mountEl = null, loading = false;

  function api() { return {
    ready: function (cb) { if (isReady) cb(); else readyCbs.push(cb); },
    isLive: function (code) { return !!GAMES[code]; },
    online: function (code) { return GAMES[code] ? ((S && S.在線 && S.在線.各遊戲[code]) || 0) : null; },
    totalOnline: function () { return (S && S.在線 && S.在線.總數) || 0; },
    mount: mount,
    _state: function () { return S; }
  }; }

  /* ---------- 載入 ---------- */
  function load() {
    if (loading) return; loading = true;
    var old = document.getElementById("ls-state-js"), sc = document.createElement("script");
    function done() {
      loading = false; if (old) old.remove();
      if (window.LIVE_STATE) S = window.LIVE_STATE;
      if (!isReady) { isReady = true; readyCbs.forEach(function (f) { f(); }); readyCbs = []; }
      document.dispatchEvent(new CustomEvent("livesim"));
      if (mountEl && mountEl.offsetParent) render();
    }
    if (old) old.removeAttribute("id");
    sc.id = "ls-state-js"; sc.onload = done; sc.onerror = done;
    sc.src = SRC + "?t=" + Date.now();
    document.head.appendChild(sc);
  }

  /* ---------- 小工具 ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(x) { return (Math.round((+x || 0) * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 }); }
  function signed(x) { return (x > 0 ? "+" : "") + money(x); }
  function pct(a, b) { return b ? (a / b * 100).toFixed(2) + "%" : "—"; }
  function kpi(t, v, sub) { return '<div class="ls-kpi"><span>' + t + '</span><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
  function avatar(p) { return p.性別 === "男" ? "👨" : "👩"; }
  function gname(code) { var g = (S.遊戲 || []).filter(function (x) { return x.code === code; })[0]; return g ? g.name : code; }
  function moodTxt(m) { return m >= 75 ? "😄 很嗨" : m >= 60 ? "🙂 不錯" : m >= 45 ? "😐 普通" : m >= 30 ? "😕 有點悶" : "😣 很差"; }
  function favTxt(f) {
    return Object.keys(f || {}).sort(function (a, b) { return f[b] - f[a]; }).map(function (c) { return gname(c) + " " + "★".repeat(Math.max(1, Math.min(5, Math.round(f[c])))); }).join("、") || "—";
  }
  // 最近 row＝時間,ID,姓名,code,遊戲,版本,模式,押注,實付,贏分,倍數,餘額
  function R(r) { return { t: r[0], id: r[1], name: r[2], code: r[3], game: r[4], ver: r[5], mode: r[6], bet: +r[7], cost: +r[8], win: +r[9], x: +r[10], bal: +r[11] }; }
  function pstatus(p) {
    if (p.思考中) return ["on", "🤔 思考中…"];
    if (p.在玩) return ["on", "在玩 " + p.在玩];
    if (!p.統計 || !p.統計.spins) return ["wait", "還沒來過"];
    if (p.餘額 < 1) return ["broke", "輸光了，等收入"];
    return ["off", "離線"];
  }

  /* ---------- 版面 ---------- */
  var TAB = "ov", F = { id: "", code: "", mode: "", minx: 0 }, lastSeen = "";
  var TABS = [["ov", "📊 總覽"], ["game", "🎰 遊戲"], ["player", "👥 玩家"], ["rec", "📜 逐把紀錄"]];
  function mount(el) { mountEl = el; if (el) { lastSeen = ""; render(); } }
  function render() {
    if (!mountEl) return;
    if (!mountEl.querySelector("#ls-body")) {
      mountEl.innerHTML =
        '<div class="ls-head"><h1 class="lb-ttl">📈 上線情境模擬</h1><span class="ls-clock" id="ls-clock"></span></div>' +
        '<p class="ls-desc">' + ((S && S.玩家 || []).length || "") + ' 位 AI 玩家各有自己的角色、資金、收入與喜好，在「已上線」遊戲（最新版）一把一把真的玩；開場、每 20～30 把、中大獎、連輸、快沒錢時由 AI 自己決定加注、換遊戲或下線。畫面每 5 秒更新。</p>' +
        '<nav class="ls-tabs">' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join("") + '</nav>' +
        '<div id="ls-body"></div>';
      mountEl.querySelector(".ls-tabs").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-tab]"); if (!b) return;
        TAB = b.getAttribute("data-tab"); if (TAB === "rec") F = { id: "", code: "", mode: "", minx: 0 };
        mountEl.querySelector("#ls-body").innerHTML = ""; lastSeen = ""; render();
      });
    }
    var clk = mountEl.querySelector("#ls-clock");
    if (!S) { clk.className = "ls-clock off"; clk.innerHTML = "尚無資料"; }
    else if (S.暫停) { clk.className = "ls-clock off"; var U = S.用量 || {}, wk = U.週上限 != null && U.week != null && U.week >= U.週上限; clk.innerHTML = "⏸ 暫停中（Claude " + (wk ? "本週用量 " + U.week + "% ≥ " + U.週上限 : "本次用量 " + (U.session != null ? U.session : "?") + "% ≥ " + (U.上限 || 60)) + "%）"; }   // 本週上限另計（2026-12-21 使用者：週用量 40% 暫停）
    else if (S.限流) { clk.className = "ls-clock off"; clk.innerHTML = "⚠ 限流中：Claude 用量超過 " + S.限流.上限 + "%，只放行 " + S.限流.放行人數 + " 人"; }
    else { clk.className = "ls-clock"; clk.innerHTML = '<i class="dot"></i><b>即時 ' + esc(String(S.更新時間).slice(11, 19)) + '</b>'; }
    [].forEach.call(mountEl.querySelectorAll(".ls-tabs button"), function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === TAB); });
    var body = mountEl.querySelector("#ls-body"); CH = {};
    if (!S) { body.innerHTML = '<div class="ls-empty" style="margin-top:16px">讀不到 ' + SRC + '：AI 玩家程式（tools/ai_players.js）沒在跑，或這個網址看不到私人資料。</div>'; return; }
    if (TAB === "rec") { body.removeAttribute("data-t"); renderRecTab(body); return; }
    if (TAB === "ov") { body.removeAttribute("data-t"); body.innerHTML = htmlOverview(); return; }
    // 遊戲／玩家分頁：搜尋框常駐（每 5 秒只重畫下方清單，打字不會被打斷）
    if (!body.querySelector("#ls-q") || body.getAttribute("data-t") !== TAB) {
      body.setAttribute("data-t", TAB);
      body.innerHTML = '<div class="ls-sbar"><input id="ls-q" type="search" autocomplete="off" placeholder="' + (TAB === "game" ? "🔍 搜尋遊戲名稱或代號（例：錢來襲、H014）" : "🔍 搜尋玩家編號、名稱、角色或職業（例：000000、c）") + '"></div><div id="ls-list"></div>';
      var qi = body.querySelector("#ls-q"); qi.value = Q[TAB] || "";
      qi.addEventListener("input", function () { Q[TAB] = this.value; CH = {}; body.querySelector("#ls-list").innerHTML = TAB === "game" ? htmlGames() : htmlPlayers(); });
    }
    body.querySelector("#ls-list").innerHTML = TAB === "game" ? htmlGames() : htmlPlayers();
  }
  var Q = { game: "", player: "" };
  function qhit(q, fields) { q = String(q || "").trim().toLowerCase(); if (!q) return true; return fields.some(function (f) { return String(f == null ? "" : f).toLowerCase().indexOf(q) >= 0; }); }
  function isMe(p) { return !!p && (p.本人 === true || p.id === "000000"); }   // 使用者本人（正式遊玩模式），編號 000000、名稱 c

  /* 統計期間＝過去 7 天（2026-12-18 使用者：統一用過去一週，不寫「今日」）
     優先用 AI 程式寫的 S.近7日（同 S.今日 結構）；暫無時退回 S.今日，再退回「最近 300 把」中 7 天內的部分 */
  function PER() { return S.近7日 || S.今日 || null; }
  function tsOf(t) { return Date.parse(String(t).replace(" ", "T") + "+08:00"); }
  function inPeriod(t) { var P = S.近7日; return tsOf(t) >= (P && P.起 ? tsOf(P.起) : tsOf(S.更新時間) - 7 * 86400e3); }   // 起點以 AI 程式的 近7日.起 為準
  function todayAgg() {
    var T = PER();
    if (T && T.各遊戲) return { 押注: T.押注 || 0, 派彩: T.派彩 || 0, 轉數: T.轉數 || 0, 人數: T.人數 || 0, 中位數: T.轉數中位數, 留存: T.留存, 各遊戲: T.各遊戲, full: true };
    var d = String(S.更新時間).slice(0, 10), out = { 押注: 0, 派彩: 0, 轉數: 0, 人數: 0, 各遊戲: {}, full: false }, ids = {}, gids = {};
    (S.最近 || []).map(R).forEach(function (r) {
      if (!inPeriod(r.t)) return;
      var g = out.各遊戲[r.code] || (out.各遊戲[r.code] = { 押注: 0, 派彩: 0, 轉數: 0, 人數: 0 }), k = r.code + "|" + r.id;
      out.押注 += r.cost; out.派彩 += r.win; out.轉數++; g.押注 += r.cost; g.派彩 += r.win; g.轉數++;
      if (!ids[r.id]) { ids[r.id] = 1; out.人數++; }
      if (!gids[k]) { gids[k] = 1; g.人數++; }
    });
    return out;
  }
  function aiUse() {
    var u = S.AI用量; if (!u) return "";
    return '｜今天 AI 呼叫 ' + (u.次數 || 0).toLocaleString() + ' 次、' + (u.token || 0).toLocaleString() + ' token、US$' + (+u.費用USD || 0).toFixed(2);
  }
  function stars(v) { var n = Math.max(0, Math.min(5, Math.round(v))); return '<span class="ls-star">' + "★".repeat(n) + '<s>' + "★".repeat(5 - n) + '</s></span>'; }
  function netCls(x) { return x > 0 ? "pos" : x < 0 ? "neg" : ""; }
  /* 次日留存率（2026-12-21 使用者）：某天有玩的人隔天也回來玩的比例，AI 程式算好放在 近7日.留存 {回訪, 基數} */
  function retTxt(r) { return r && r.基數 ? (r.回訪 / r.基數 * 100).toFixed(1) + "%" : "—"; }
  function todayKpis(a) {
    var nw = a.押注 - a.派彩;
    return kpi("總押注", money(a.押注)) +
      kpi("DAU", a.人數 + ' <em>人</em>') +
      kpi("總轉數", a.轉數.toLocaleString() + ' <em>轉</em>') +
      kpi("轉數中位數", (a.中位數 != null ? (+a.中位數).toLocaleString() : "—") + ' <em>轉／人</em>', "每位玩家的轉數取中位數") +   // 2026-12-18 使用者
      kpi("次日留存率", retTxt(a.留存), a.留存 && a.留存.基數 ? "隔天回來 " + a.留存.回訪 + " / " + a.留存.基數 + " 人次" : "隔天有回來玩的比例") +
      kpi("RTP", pct(a.派彩, a.押注)) +
      kpi("Net Win", '<span class="' + netCls(nw) + '">' + signed(nw) + '</span>', "平台獲利＝押注 − 派彩");
  }
  function totals() {
    var t = { n: 0, w: 0, p: 0, big: 0 };
    (S.玩家 || []).forEach(function (p) { var s = p.統計 || {}; t.n += s.spins || 0; t.w += s.wager || 0; t.p += s.paid || 0; t.big += s.bigWins || 0; });
    return t;
  }
  function feedLine(r) {
    return '<li><time>' + esc(r.t.slice(11, 19)) + '</time><span class="who" data-id="' + esc(r.id) + '">' + esc(r.name) + '</span><span class="g">' + esc(r.game) + '</span>' +
      '<span class="r">押 ' + money(r.cost) + '</span><span class="r ' + (r.win > r.cost ? "pos" : r.win > 0 ? "" : "zero") + '">' + (r.win > 0 ? "贏 " + money(r.win) : "沒中") + '</span>' +
      '<span class="r x">' + (r.win > 0 ? r.x.toFixed(1) + "x" : "") + '</span></li>';
  }
  function actTxt(t) {
    var a = { play: "上線玩", skip: "這次不上線", continue: "繼續玩", change: "調整", leave: "下線", quit: "永久離開" }[t.動作] || t.動作;
    return a + (t.遊戲 ? "・" + t.遊戲 : "") + (t.押注 ? "・押 " + t.押注 : "");
  }
  function thinkLine(t) {
    return '<li class="th"><div class="th-h"><time>' + esc(String(t.時間).slice(11, 16)) + '</time><b data-id="' + esc(t.id) + '">' + esc(t.姓名) + '</b><span class="th-why">' + esc(t.觸發) + '</span>' +
      '<span class="th-act">' + esc(actTxt(t)) + '</span>' + (t.參考榜單 ? '<span class="th-bd" title="看到排行榜，而且影響了這次決定">🏆 受榜單影響</span>' : t.看了榜單 ? '<span class="th-bd seen" title="看到排行榜，但沒受影響">👀 看了榜單</span>' : '') + '</div><p>「' + esc(t.想法) + '」</p>' +
      (t.榜單想法 ? '<p class="th-bdn">🏆 ' + esc(t.榜單想法) + '</p>' : '') + '</li>';   // 參考榜單／榜單想法：AI 程式寫（2026-12-18）
  }

  /* ---- 總覽 ---- */
  function htmlOverview() {
    var a = todayAgg(), t = totals();
    var h = '<div class="ls-kpis k5">' + todayKpis(a) + '</div>' +
      '<p class="ls-note">上方數字皆為過去 7 天｜現在在線 ' + (S.在線.總數 || 0) + ' / ' + (S.玩家 || []).length + ' 人｜開張至今 ' + t.n.toLocaleString() + ' 轉、RTP ' + pct(t.p, t.w) + (S.用量 && S.用量.session != null ? '｜Claude 用量 本次 ' + S.用量.session + '%' + (S.用量.week != null ? '、本週 ' + S.用量.week + '%' : '') + (S.用量.上限 > 100 && S.用量.週上限 > 100 ? '（不限用量）' : '（本次 ' + ((S.用量 && S.用量.上限) || 60) + '%' + (S.用量.週上限 != null ? '、本週 ' + S.用量.週上限 + '%' : '') + ' 以上' + ((S.用量 && S.用量.超過放行) ? '只放行 ' + S.用量.超過放行 + ' 人' : '暫停') + '）') : '') + aiUse()   /* 公開站的 live_state 沒有用量欄位（原 session 拿掉）→ 整段不顯示 */ + (a.full ? '' : '｜數字暫以最近 ' + (S.最近 || []).length + ' 把計') + '</p>';
    h += htmlJackpot() + htmlWagerPie(a);   // 分遊戲 RTP 走勢圖拿掉（2026-12-21 使用者）
    var feed = (S.最近 || []).slice(-10).reverse().map(R), d = String(S.更新時間).slice(0, 10);
    var P = PER(), big = (P && P.大獎 ? P.大獎 : S.最近 || []).map(R).filter(function (r) { return inPeriod(r.t) && r.win > 0; }).sort(function (a, b) { return b.x - a.x || b.win - a.win; }).slice(0, 10);
    h += '<div class="ls-2col"><section><h2 class="ls-h">🏆 最大獎 <small>過去 7 天，依倍數排序</small></h2>' + (big.length ? '<ul class="ls-feed">' + big.map(feedLine).join("") + '</ul>' : '<div class="ls-empty">這段期間還沒有人中獎</div>') + '</section>' +
      '<section><h2 class="ls-h">⏱ 最新 10 把</h2>' + (feed.length ? '<ul class="ls-feed">' + feed.map(feedLine).join("") + '</ul>' : '<div class="ls-empty">還沒有人玩</div>') + '</section></div>';
    h += htmlGameRank(a);
    return h;
  }
  /* 所有遊戲排行（2026-12-21 使用者）：放總覽最下面，欄位同上方 KPI，依總轉數排序 */
  function htmlGameRank(a) {
    var rows = (S.遊戲 || []).map(function (g) { return { g: g, b: a.各遊戲[g.code] || { 押注: 0, 派彩: 0, 轉數: 0, 人數: 0 } }; })
      .sort(function (x, y) { return y.b.轉數 - x.b.轉數 || y.b.押注 - x.b.押注; });
    return '<section><h2 class="ls-h">🎰 所有遊戲排行 <small>過去 7 天，依總轉數排序</small></h2><div class="ls-tw"><table class="ls-t"><thead><tr><th class="r">#</th><th>遊戲</th><th class="r">總押注</th><th class="r">DAU</th><th class="r">總轉數</th><th class="r">轉數中位數</th><th class="r">次日留存率</th><th class="r">RTP</th><th class="r">Net Win</th></tr></thead><tbody>' +
      rows.map(function (o, i) {
        var b = o.b, nw = b.押注 - b.派彩;
        return '<tr><td class="r">' + (i + 1) + '</td><td>' + esc(o.g.name) + '<small>' + esc(o.g.code) + '</small></td><td class="r">' + money(b.押注) + '</td><td class="r">' + (b.人數 || 0) + '</td><td class="r">' + (b.轉數 || 0).toLocaleString() + '</td><td class="r">' + (b.轉數中位數 != null ? (+b.轉數中位數).toLocaleString() : "—") + '</td><td class="r">' + retTxt(b.留存) + '</td><td class="r">' + pct(b.派彩, b.押注) + '</td><td class="r ' + netCls(nw) + '">' + signed(nw) + '</td></tr>';
      }).join("") +
      '<tr class="tot"><td></td><td>合計</td><td class="r">' + money(a.押注) + '</td><td class="r">' + (a.人數 || 0) + '</td><td class="r">' + (a.轉數 || 0).toLocaleString() + '</td><td class="r">' + (a.中位數 != null ? (+a.中位數).toLocaleString() : "—") + '</td><td class="r">' + retTxt(a.留存) + '</td><td class="r">' + pct(a.派彩, a.押注) + '</td><td class="r ' + netCls(a.押注 - a.派彩) + '">' + signed(a.押注 - a.派彩) + '</td></tr></tbody></table></div></section>';
  }

  /* ---- 遊戲 ---- */
  function htmlGames() {
    var a = todayAgg();
    return '<div class="ls-kpis k5">' + todayKpis(a) + '</div>' +
      '<p class="ls-hint">數字皆為過去 7 天。點卡片看這款遊戲的押注分布、評論與逐把紀錄；Net Win＝平台獲利（押注 − 派彩）。</p><div class="ls-gcards">' +
      (S.遊戲 || []).filter(function (g) { return qhit(Q.game, [g.name, g.code]); }).map(function (g) {
        var b = a.各遊戲[g.code] || { 押注: 0, 派彩: 0, 轉數: 0, 人數: 0 }, on = S.在線.各遊戲[g.code] || 0, nw = b.押注 - b.派彩;
        function c(k, v, cls) { return '<div><span>' + k + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</b></div>'; }
        return '<div class="ls-gc" data-code="' + esc(g.code) + '"><div class="ls-gc-h"><b>' + esc(g.name) + '</b><small>' + esc(g.code) + '・v' + esc(g.ver) + '</small>' +
          '<span class="ls-on ' + (on ? "" : "z") + '">' + (on ? '<i class="dot"></i>' : '') + on + ' 人在玩</span></div>' +
          (g.評分 ? '<div class="ls-gc-modes"><em>' + stars(g.評分.平均) + ' ' + (+g.評分.平均).toFixed(1) + '（' + g.評分.則數 + ' 則評論）</em></div>' : '<div class="ls-gc-modes"></div>') +
          '<div class="ls-gc-grid g5">' + c("押注", money(b.押注)) + c("人數", b.人數) + c("轉數", b.轉數.toLocaleString()) + c("RTP", pct(b.派彩, b.押注)) + c("Net Win", signed(nw), netCls(nw)) + '</div></div>';
      }).join("") + '</div>' + (Q.game.trim() && !(S.遊戲 || []).some(function (g) { return qhit(Q.game, [g.name, g.code]); }) ? '<div class="ls-empty">找不到符合「' + esc(Q.game) + '」的遊戲</div>' : '') + htmlComments();
  }
  function htmlComments(code) {
    var cs = (S.最近評論 || []).filter(function (c) { return !code || c.game === code; }).slice(-10).reverse();   // 最多 10 則（2026-12-18 使用者）
    return '<h2 class="ls-h">💬 玩家評論 <small>' + (code ? '這款遊戲的評論' : 'AI 玩家依心情不定期留下的評價') + '（最近 10 則）</small></h2>' +
      (cs.length ? '<ul class="ls-feed ls-think">' + cs.map(function (c) {
        return '<li class="th"><div class="th-h"><time>' + esc(String(c.時間).slice(11, 16)) + '</time><b data-id="' + esc(c.id) + '">' + esc(c.姓名) + '</b><span class="th-why">' + esc(c.角色 || "") + '</span>' +
          '<span class="th-act">' + esc(c.遊戲) + ' ' + stars(+c.星等 || 0) + '</span></div><p>「' + esc(c.評論) + '」</p></li>';
      }).join("") + '</ul>' : '<div class="ls-empty">' + (code ? '這款遊戲還沒有評論' : '還沒有評論') + '</div>');
  }

  /* ---- 玩家 ---- */
  function pcard(p) {
    var s = pstatus(p), st = p.統計 || {}, net = (st.paid || 0) - (st.wager || 0);
    var notes = p.筆記 || [], note = notes[notes.length - 1];
    return '<div class="ls-pc ' + s[0] + (isMe(p) ? ' me' : '') + '" data-id="' + esc(p.id) + '"><div class="ls-pc-top"><span class="av">' + avatar(p) + '</span><div><b>' + esc(p.姓名) + '</b><small>' + esc(p.id) + '・' + p.年齡 + ' 歲・' + esc(p.職業) + '</small></div><span class="tag">' + esc(p.角色) + '</span></div>' +
      '<div class="ls-pc-st">' + esc(s[1]) + '</div>' +
      '<div class="ls-pc-row"><span>餘額</span><b>' + money(p.餘額) + '</b></div>' +
      '<div class="ls-pc-row"><span>每把押</span><b>' + money(p.押注) + '</b></div>' +
      '<div class="ls-pc-row"><span>累計輸贏</span><b class="' + (st.spins ? (net >= 0 ? "pos" : "neg") : "") + '">' + (st.spins ? signed(net) : "—") + '</b></div>' +
      '<div class="ls-pc-row"><span>心情</span><b>' + moodTxt(p.心情) + '</b></div>' +
      (note ? '<p class="ls-pc-note">💭 ' + esc(String(note).replace(/^\d\d-\d\d \d\d:\d\d /, "")) + '</p>' : '') + '</div>';
  }
  /* ---- RTP 走勢（累計 RTP 對 第 n 轉）：總覽＝分遊戲、玩家資料＝單一玩家 ----
     資料：優先 走勢＝[[第幾轉, 累計押注, 累計派彩], ...]（AI 程式寫：玩家[].走勢、遊戲[].走勢）；
     沒有時暫用「最近 300 把」內的紀錄從頭累計。
     配色（dataviz 預設深色 8 色，依遊戲固定順序，不隨排名變）：第 9、10 款沿用第 1、2 色但改虛線（複合編碼），另有圖例＋線尾名稱＋tooltip */
  var SLOT = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];
  function fromTrend(t) { return (t || []).map(function (a) { return [+a[0], a[1] ? a[2] / a[1] : null]; }).filter(function (a) { return a[1] != null; }); }
  function fromRows(rows) { var w = 0, pd = 0, out = []; rows.forEach(function (r, i) { w += r.cost; pd += r.win; if (w > 0) out.push([i + 1, pd / w]); }); return out; }
  function playerSeries(p) { return p.走勢 && p.走勢.length ? fromTrend(p.走勢) : fromRows((S.最近 || []).map(R).filter(function (r) { return r.id === p.id; })); }
  function gameSeries(g) { return g.走勢 && g.走勢.length ? fromTrend(g.走勢) : fromRows((S.最近 || []).map(R).filter(function (r) { return r.code === g.code; })); }
  var YMAX = 2;   // y 軸 0～200%，超出的點貼頂（前幾轉 RTP 會非常跳）
  var CH = {}, chartSeq = 0, chartFocus = "";
  // list: [{id, name, s:[[n, rtp]], color, dash}]
  // unit＝"time" 時 x 是時間（ms），x 範圍用 range=[起, 迄]，刻度顯示 HH:MM
  function rtpChart(list, focusId, unit, range) {
    var W = 820, H = 250, L = 44, Rt = 16, T = 12, B = 30, xmax = 1, xmin = Infinity;
    list.forEach(function (o) { if (o.s.length) { xmax = Math.max(xmax, o.s[o.s.length - 1][0]); xmin = Math.min(xmin, o.s[0][0]); } });
    if (range) { xmin = range[0]; xmax = range[1]; }
    if (!isFinite(xmin) || xmin >= xmax) xmin = 0;
    function X(v) { return L + (v - xmin) / (xmax - xmin) * (W - L - Rt); }
    function Y(v) { return T + (1 - Math.max(0, Math.min(v, YMAX)) / YMAX) * (H - T - B); }
    var g = "";
    [0, 0.5, 1, 1.5, 2].forEach(function (t) { g += '<line class="gl" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + Y(t) + '" y2="' + Y(t) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + (t * 100) + '%</text>'; });
    g += '<line class="ref" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + Y(1) + '" y2="' + Y(1) + '"/>';
    for (var k = 0, lastX = null; k <= 4; k++) { var xv = Math.round(xmin + (xmax - xmin) * k / 4); if (xv === lastX) continue; lastX = xv; g += '<text class="ax" x="' + X(xv) + '" y="' + (H - 10) + '" text-anchor="' + (k === 4 ? "end" : k === 0 ? "start" : "middle") + '">' + (unit === "time" ? hmOf(xv) : unit === "date" ? dayLbl(xv) : xv.toLocaleString()) + '</text>'; }
    var lines = "";
    list.slice().sort(function (a, b) { return (a.id === focusId) - (b.id === focusId); }).forEach(function (o) {
      if (!o.s.length) return;
      var d = o.s.map(function (a, i) { return (i ? "L" : "M") + X(a[0]).toFixed(1) + "," + Y(a[1]).toFixed(1); }).join("");
      var dim = focusId && o.id !== focusId, last = o.s[o.s.length - 1];
      lines += '<path class="ln' + (dim ? " dim" : "") + '" style="stroke:' + o.color + (o.dash ? ';stroke-dasharray:6 4' : '') + '" d="' + d + '"/>';
      if (!dim) lines += '<circle class="end" style="fill:' + o.color + '" cx="' + X(last[0]) + '" cy="' + Y(last[1]) + '" r="4"/>';
    });
    var cid = "c" + (++chartSeq); CH[cid] = { L: L, Rt: Rt, W: W, xmin: xmin, xmax: xmax, list: list, unit: unit };
    return '<div class="ls-chart" data-cid="' + cid + '"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="累計 RTP 走勢">' + g + lines +
      '<line class="xh" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" style="display:none"/><rect class="hit" x="' + L + '" y="' + T + '" width="' + (W - L - Rt) + '" height="' + (H - T - B) + '"/></svg><div class="ls-tip" style="display:none"></div></div>';
  }
  function legend(list, focusId) {
    if (list.length < 2) return "";
    return '<div class="ls-leg v">' + list.map(function (o) {
      return '<button type="button" class="' + (focusId === o.id ? "on" : "") + '" data-focus="' + esc(o.id) + '"><i style="background:' + (o.dash ? 'repeating-linear-gradient(90deg,' + o.color + ' 0 5px,transparent 5px 8px)' : o.color) + '"></i>' + esc(o.name) + '</button>';
    }).join("") + '</div>';
  }
  function rtpAt(s, n) { var v = null; for (var i = 0; i < s.length && s[i][0] <= n; i++) v = s[i][1]; return v; }
  document.addEventListener("mousemove", function (e) {
    var box = e.target.closest && e.target.closest(".ls-chart"); if (!box) return;
    var m = CH[box.getAttribute("data-cid")]; if (!m) return;
    var svg = box.querySelector("svg"), rc = svg.getBoundingClientRect(), fx = (e.clientX - rc.left) / rc.width * m.W, xh = svg.querySelector(".xh"), tip = box.querySelector(".ls-tip");
    if (fx < m.L || fx > m.W - m.Rt) { xh.style.display = tip.style.display = "none"; return; }
    var n = Math.round(m.xmin + (fx - m.L) / (m.W - m.L - m.Rt) * (m.xmax - m.xmin));
    var rows = m.list.map(function (o) { return [o, rtpAt(o.s, n)]; }).filter(function (r) { return r[1] != null; }).sort(function (a, b) { return b[1] - a[1]; });
    xh.setAttribute("x1", fx); xh.setAttribute("x2", fx); xh.style.display = "";
    tip.innerHTML = '<b>' + (m.unit === "time" ? hmOf(n) : m.unit === "date" ? dayLbl(n) : '第 ' + n.toLocaleString() + ' ' + m.unit) + '</b>' + (rows.length ? rows.map(function (r) { return '<div><span><i style="background:' + r[0].color + '"></i>' + esc(r[0].name) + '</span><em>' + (r[1] * 100).toFixed(1) + '%</em></div>'; }).join("") : '<div><span>此處無資料</span></div>');
    tip.style.display = ""; var px = e.clientX - box.getBoundingClientRect().left;
    tip.style.left = (px > box.clientWidth / 2 ? px - tip.offsetWidth - 12 : px + 12) + "px";
  });
  document.addEventListener("mouseout", function (e) {
    var box = e.target.closest && e.target.closest(".ls-chart"); if (!box || box.contains(e.relatedTarget)) return;
    box.querySelector(".xh").style.display = box.querySelector(".ls-tip").style.display = "none";
  });
  /* 分遊戲 RTP 走勢（2026-12-18 使用者）：每天一點，x＝日期，y＝當天 RTP（當天派彩 ÷ 當天押注）
     資料：優先 遊戲[].每日＝[["YYYY-MM-DD", 押注, 派彩, 轉數], ...]（AI 程式寫，最近 30 天）；沒有時只用 今日.各遊戲 當成今天一點 */
  var DAY0 = 0;
  function hmOf(ts) { return fmtTs(ts).slice(11, 16); }
  function fmtTs(ts) { return new Date(ts + 8 * 3600e3).toISOString().slice(0, 19).replace("T", " "); }
  function dayLbl(i) { return fmtTs(DAY0 + i * 86400e3).slice(5, 10).replace("-", "/"); }
  function gameDays(g) {
    if (g.每日) return g.每日.map(function (a) { return [String(a[0]).slice(0, 10), +a[1], +a[2], +a[3]]; });
    var b = S.今日 && S.今日.各遊戲 && S.今日.各遊戲[g.code];
    return b && b.押注 ? [[String(S.今日.日期 || S.更新時間).slice(0, 10), b.押注, b.派彩, b.轉數]] : [];
  }
  function htmlGameTrend() {
    var today = String(S.更新時間).slice(0, 10), t1 = tsOf(today + " 00:00"), first = t1;
    var raw = (S.遊戲 || []).map(function (g, i) { var d = gameDays(g); d.forEach(function (a) { first = Math.min(first, tsOf(a[0] + " 00:00")); }); return { g: g, i: i, d: d }; });
    first = Math.max(first, t1 - 29 * 86400e3); DAY0 = first;                 // 最多 30 天
    var nd = Math.round((t1 - first) / 86400e3);
    var list = raw.map(function (o) {
      var n = 0, s = o.d.filter(function (a) { return tsOf(a[0] + " 00:00") >= first && a[1] > 0; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; })
        .map(function (a) { n += a[3]; return [Math.round((tsOf(a[0] + " 00:00") - first) / 86400e3), a[2] / a[1]]; });
      return { id: o.g.code, name: o.g.name, s: s, n: n, color: SLOT[o.i % 8], dash: o.i >= 8 };
    }).filter(function (o) { return o.s.length; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 10);   // 只列轉數前 10 款
    var partial = (S.遊戲 || []).some(function (g) { return !g.每日; });
    return '<h2 class="ls-h">📈 分遊戲 RTP 走勢 <small>每天一點，橫軸＝日期，縱軸＝當天 RTP，虛線＝回本 100%，只列轉數前 10 名' + (partial ? '（目前只有今天）' : '') + '；點圖例可凸顯單款</small></h2>' +
      (list.length ? '<div class="ls-chartrow">' + rtpChart(list, chartFocus, "date", nd ? [0, nd] : [-1, 1]) + legend(list, chartFocus) + '</div>' : '<div class="ls-empty">還沒有人玩</div>');
  }


  /* ---- 圓餅（甜甜圈）：最多 7 片＋「其他」灰色；顏色跟遊戲走（第 9、10 款＝斜線紋，同走勢圖的虛線） ---- */
  function gameColor(code) { var i = (S.遊戲 || []).map(function (g) { return g.code; }).indexOf(code); return { color: SLOT[(i < 0 ? 0 : i) % 8], stripe: i >= 8 }; }
  var pieSeq = 0;
  function pieChart(items, fmt, mini) {   // mini＝只畫甜甜圈、不附表（顏色標在旁邊的明細表）
    items = items.filter(function (o) { return o.value > 0; }).sort(function (a, b) { return b.value - a.value; });
    if (items.length > 8) { var rest = items.slice(7).reduce(function (a, o) { return a + o.value; }, 0); items = items.slice(0, 7).concat([{ name: "其他", value: rest, color: "#6b7783" }]); }
    var tot = items.reduce(function (a, o) { return a + o.value; }, 0); if (!tot) return '<div class="ls-empty">這段期間還沒有押注</div>';
    var R0 = 80, R1 = 50, C = 90, a0 = -Math.PI / 2, defs = "", segs = "", pid = "pz" + (++pieSeq);
    items.forEach(function (o, k) {
      var frac = o.value / tot, a1 = a0 + frac * Math.PI * 2, fill = o.color;
      if (o.stripe) { defs += '<pattern id="' + pid + k + '" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="' + o.color + '"/><rect width="2.5" height="6" fill="#1b2128" fill-opacity=".55"/></pattern>'; fill = "url(#" + pid + k + ")"; }
      var tip = '<title>' + esc(o.name) + '：' + (frac * 100).toFixed(1) + '%（' + fmt(o.value) + '）</title>';
      if (frac >= 0.9999) segs += '<circle cx="' + C + '" cy="' + C + '" r="' + ((R0 + R1) / 2) + '" fill="none" stroke="' + fill + '" stroke-width="' + (R0 - R1) + '">' + tip + '</circle>';
      else {
        var big = a1 - a0 > Math.PI ? 1 : 0, p = function (r, a) { return (C + r * Math.cos(a)).toFixed(2) + "," + (C + r * Math.sin(a)).toFixed(2); };
        segs += '<path class="sl" d="M' + p(R0, a0) + 'A' + R0 + ',' + R0 + ' 0 ' + big + ' 1 ' + p(R0, a1) + 'L' + p(R1, a1) + 'A' + R1 + ',' + R1 + ' 0 ' + big + ' 0 ' + p(R1, a0) + 'Z" fill="' + fill + '">' + tip + '</path>';
      }
      a0 = a1;
    });
    var sw = function (o) { return o.stripe ? 'repeating-linear-gradient(45deg,' + o.color + ' 0 3px,#556 3px 5px)' : o.color; };
    if (mini) return '<div class="ls-pie mini"><svg viewBox="0 0 180 180" role="img" aria-label="占比圓餅圖"><defs>' + defs + '</defs>' + segs + '</svg></div>';
    return '<div class="ls-pie"><svg viewBox="0 0 180 180" role="img" aria-label="占比圓餅圖"><defs>' + defs + '</defs>' + segs + '</svg>' +
      '<table class="ls-t ls-pt"><thead><tr><th>項目</th><th class="r">占比</th><th class="r">數值</th></tr></thead><tbody>' + items.map(function (o) {
        return '<tr><td><i style="background:' + sw(o) + '"></i>' + esc(o.name) + '</td><td class="r">' + (o.value / tot * 100).toFixed(1) + '%</td><td class="r">' + fmt(o.value) + '</td></tr>';
      }).join("") + '</tbody></table></div>';
  }
  function htmlWagerPie(a) {
    var items = (S.遊戲 || []).map(function (g) { var b = a.各遊戲[g.code] || {}, c = gameColor(g.code); return { name: g.name, value: b.押注 || 0, color: c.color, stripe: c.stripe }; });
    return '<section><h2 class="ls-h">🥧 押注占比 <small>過去 7 天，各遊戲占全平台押注</small></h2>' + pieChart(items, money) + '</section>';
  }

  /* ---- 遊戲詳細（逐把紀錄頁選了遊戲時）：各押注模式／押注額的 占比、總轉數、總押注 ----
     資料：優先 S.近7日（暫時 S.今日）.各遊戲[code].模式／押注額＝{名稱或押注額: {押注, 派彩, 轉數}}（AI 程式寫）；沒有時用最近 300 把 */
  function gameBreak(code) {
    var P = PER(), b = (P && P.各遊戲 && P.各遊戲[code]) || {};
    if (b.模式 && b.押注額) return { 模式: b.模式, 押注額: b.押注額, full: true };
    var d = String(S.更新時間).slice(0, 10), out = { 模式: {}, 押注額: {}, full: false };
    (S.最近 || []).map(R).forEach(function (r) {
      if (r.code !== code || !inPeriod(r.t)) return;
      [["模式", r.mode], ["押注額", r.bet]].forEach(function (kv) { var x = out[kv[0]][kv[1]] || (out[kv[0]][kv[1]] = { 押注: 0, 派彩: 0, 轉數: 0 }); x.押注 += r.cost; x.派彩 += r.win; x.轉數++; });
    });
    return out;
  }
  function breakTable(title, obj, sortNum) {
    var ks = Object.keys(obj); if (!ks.length) return '<section><h3 class="ls-h3">' + title + '</h3><div class="ls-empty">這段期間還沒有人玩</div></section>';
    ks.sort(sortNum ? function (a, b) { return +a - +b; } : function (a, b) { return obj[b].押注 - obj[a].押注; });
    var tw = ks.reduce(function (s, k) { return s + obj[k].押注; }, 0), tn = ks.reduce(function (s, k) { return s + obj[k].轉數; }, 0);
    var pie = pieChart(ks.map(function (k, i) { return { name: sortNum ? "押 " + money(+k) : k, value: obj[k].押注, color: SLOT[i % 8] }; }), money, true);
    var col = {}; ks.forEach(function (k, i) { col[k] = SLOT[i % 8]; });
    return '<section><h3 class="ls-h3">' + title + '</h3>' + pie + '<div class="ls-tw" style="margin-top:10px"><table class="ls-t"><thead><tr><th>' + (sortNum ? "每把押注" : "押注模式") + '</th><th class="r">押注占比</th><th class="r">轉數占比</th><th class="r">總轉數</th><th class="r">總押注</th><th class="r">RTP</th></tr></thead><tbody>' +
      ks.map(function (k) {
        var x = obj[k], sh = tw ? x.押注 / tw : 0;
        return '<tr><td class="ls-pt"><i style="background:' + col[k] + '"></i><b>' + esc(sortNum ? money(+k) : k) + '</b></td><td class="r">' + (sh * 100).toFixed(1) + '%</td><td class="r">' + (tn ? (x.轉數 / tn * 100).toFixed(1) + "%" : "—") + '</td>' +
          '<td class="r">' + x.轉數.toLocaleString() + '</td><td class="r">' + money(x.押注) + '</td><td class="r">' + pct(x.派彩, x.押注) + '</td></tr>';
      }).join("") + '<tr class="tot"><td>合計</td><td class="r">100%</td><td class="r">100%</td><td class="r">' + tn.toLocaleString() + '</td><td class="r">' + money(tw) + '</td><td class="r"></td></tr></tbody></table></div></section>';
  }
  function htmlGameProfile(code) {
    var g = (S.遊戲 || []).filter(function (x) { return x.code === code; })[0]; if (!g) return "";
    var a = todayAgg(), b = a.各遊戲[code] || { 押注: 0, 派彩: 0, 轉數: 0, 人數: 0 }, nw = b.押注 - b.派彩, br = gameBreak(code), on = S.在線.各遊戲[code] || 0;
    return '<div class="ls-prof"><div class="ls-gc-h"><b style="font-size:18px">' + esc(g.name) + '</b><small>' + esc(g.code) + '・v' + esc(g.ver) + '・報表 RTP ' + (g.rtp[0] * 100).toFixed(2) + '%</small><span class="ls-on ' + (on ? "" : "z") + '">' + (on ? '<i class="dot"></i>' : '') + on + ' 人在玩</span></div>' +
      // 跟總覽同一排 6 格、同樣式（2026-12-18 使用者「這裡也要有中位數，對齊總覽」）；中位數＝近7日.各遊戲[code].轉數中位數（AI 程式寫）
      '<div class="ls-kpis k5">' + todayKpis({ 押注: b.押注 || 0, 派彩: b.派彩 || 0, 轉數: b.轉數 || 0, 人數: b.人數 || 0, 中位數: b.人數 ? b.轉數中位數 : null, 留存: b.留存 }) + '</div>' +   /* 沒人玩時 AI 程式給 0 → 顯示「—」 */
      '<div class="ls-2col">' + breakTable("🎛 各押注模式", br.模式, false) + breakTable("💰 各押注額", br.押注額, true) + '</div>' +
      (br.full ? '' : '<p class="ls-note">各押注模式／押注額暫以最近 ' + (S.最近 || []).length + ' 把計</p>') + htmlComments(code) + '</div>';
  }

  /* ---- 彩金池（OP Jackpot，AI 玩家與正式遊玩模式共滾；被拿走回起始值） ---- */
  function htmlJackpot() {
    var J = S.彩金池; if (!J) return "";
    var st = J.起始 || [], hit = J.最近Link中獎 ? J.最近Link中獎.slice(0, 5)   // AI 程式另存的 Link 彩金（GRAND／MAJOR），新到舊；取前 5 筆
      : (J.最近中獎 || []).filter(function (x) { return /^(GRAND|MAJOR)$/i.test(String(x.彩金)); }).slice(-5).reverse();
    function pool(k, v, s0, cls) { return '<div class="ls-jp ' + cls + '"><span>' + k + '</span><b>' + money(v) + '</b><small>起始 ' + money(s0) + '</small></div>'; }
    return '<div class="ls-jps">' + pool("💎 GRAND", J.GRAND, st[0], "g") + pool("🔷 MAJOR", J.MAJOR, st[1], "m") +
      '<div class="ls-jph"><span>最近中 Link 彩金</span>' + (hit.length ? hit.map(function (x) {
        return '<div><time>' + esc(String(x.時間).slice(5, 16).replace("-", "/")) + '</time><b data-id="' + esc(x.id) + '">' + esc(x.玩家) + '</b><em>' + esc(x.遊戲) + '</em><i>' + esc(x.彩金) + ' ' + money(x.金額) + '</i></div>';
      }).join("") : '<div class="none">還沒有人中過</div>') + '</div></div>';
  }

  function htmlLeft() {
    var q = (S.已離開 || []).slice().reverse().filter(function (p) { return qhit(Q.player, [p.id, p.姓名, p.角色, p.職業]); }); if (!q.length) return "";
    return '<h2 class="ls-h">👋 已離開 <small>AI 自己決定不再回來的玩家；人數不足時會自動補新人</small></h2><div class="ls-cards">' + q.map(function (p) {
      var st = p.統計 || {}, net = (st.paid || 0) - (st.wager || 0);
      return '<div class="ls-pc gone"><div class="ls-pc-top"><span class="av">' + avatar(p) + '</span><div><b>' + esc(p.姓名) + '</b><small>' + esc(p.id) + '・' + esc(p.職業) + '</small></div><span class="tag">' + esc(p.角色) + '</span></div>' +
        '<div class="ls-pc-st">' + esc(String(p.加入 || "").slice(5, 16)) + ' 加入 → ' + esc(String(p.離開 || "").slice(5, 16)) + ' 離開</div>' +
        '<div class="ls-pc-row"><span>初始資金</span><b>' + money(p.初始資金) + '</b></div>' +
        '<div class="ls-pc-row"><span>累計輸贏</span><b class="' + (st.spins ? (net >= 0 ? "pos" : "neg") : "") + '">' + (st.spins ? signed(net) : "—") + '</b></div>' +
        '<div class="ls-pc-row"><span>玩了</span><b>' + (st.spins || 0).toLocaleString() + ' 把</b></div>' +
        (p.原因 ? '<p class="ls-pc-note">💭 ' + esc(p.原因) + '</p>' : '') + '</div>';
    }).join("") + '</div>';
  }
  function htmlPlayers() {
    var ps = (S.玩家 || []).slice(), cnt = { on: 0, off: 0, wait: 0, broke: 0 };
    ps.forEach(function (p) { cnt[pstatus(p)[0]]++; });
    var ord = { on: 0, off: 1, broke: 2, wait: 3 };
    ps.sort(function (a, b) { return isMe(b) - isMe(a) || ord[pstatus(a)[0]] - ord[pstatus(b)[0]] || (a.id < b.id ? -1 : 1); });   // 本人（000000）排最前
    var shown = ps.filter(function (p) { return qhit(Q.player, [p.id, p.姓名, p.角色, p.職業]); });
    return '<div class="ls-chips"><span class="on">🟢 在玩 ' + cnt.on + '</span><span>⚪ 離線 ' + cnt.off + '</span><span>💸 輸光 ' + cnt.broke + '</span><span>⏳ 還沒來過 ' + cnt.wait + '</span>' + ((S.已離開 || []).length ? '<span>👋 已離開 ' + S.已離開.length + '</span>' : '') + '</div>' +
      '<p class="ls-hint">點卡片看這位玩家的設定、想法、RTP 走勢與逐把紀錄。</p>' + (shown.length ? '<div class="ls-cards">' + shown.map(pcard).join("") + '</div>' : '<div class="ls-empty">找不到符合「' + esc(Q.player) + '」的玩家</div>') + htmlLeft();
  }

  /* ---- 逐把紀錄 ---- */
  function renderRecTab(body) {
    if (!body.querySelector("#ls-rec")) {
      body.innerHTML = '<div id="ls-prof"></div><div class="ls-f">' +
        '<select id="ls-p"><option value="">全部玩家</option>' + (S.玩家 || []).map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.id + " " + p.姓名) + '</option>'; }).join("") + '</select>' +
        '<select id="ls-g"><option value="">全部遊戲</option>' + (S.遊戲 || []).map(function (g) { return '<option value="' + esc(g.code) + '">' + esc(g.name) + '</option>'; }).join("") + '</select>' +
        '<select id="ls-m"></select>' +
        '<select id="ls-x"><option value="0">全部結果</option><option value="1">有贏（≥ 1 倍）</option><option value="10">≥ 10 倍</option><option value="50">≥ 50 倍</option><option value="100">≥ 100 倍</option></select>' +
        '<button id="ls-csv" type="button">⬇ 匯出 CSV</button></div><div id="ls-rec"></div>';
      ["p", "g", "m", "x"].forEach(function (k) { body.querySelector("#ls-" + k).addEventListener("change", function () { if (k === "g") modeOpts(body, this.value, ""); readF(); lastSeen = ""; renderRec(); }); });
      modeOpts(body, F.code, F.mode);
      body.querySelector("#ls-csv").addEventListener("click", function () {
        var head = "時間,玩家ID,玩家,遊戲代號,遊戲,版本,押注模式,押注額,實付金額,贏分,倍數,餘額\n";
        var txt = "\ufeff" + head + filtered().map(function (r) { return [r.t, r.id, r.name, r.code, r.game, r.ver, r.mode, r.bet, r.cost, r.win, r.x.toFixed(2), r.bal].join(","); }).join("\n");
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
        a.download = "上線情境模擬_最近紀錄_" + String(S.更新時間).slice(0, 10) + ".csv"; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      });
      var v = { p: F.id, g: F.code, m: F.mode, x: String(F.minx) };
      ["p", "g", "m", "x"].forEach(function (k) { body.querySelector("#ls-" + k).value = v[k]; });
    }
    renderRec();
  }
  // 押注模式下拉：選了遊戲只列該遊戲有的模式；全部遊戲＝所有遊戲模式的聯集（照遊戲裡出現的順序）
  function modeOpts(body, code, keep) {
    var ms = [];
    (S.遊戲 || []).forEach(function (g) { if (!code || g.code === code) g.modes.forEach(function (m) { if (ms.indexOf(m) < 0) ms.push(m); }); });
    var sel = body.querySelector("#ls-m");
    sel.innerHTML = '<option value="">全部押注模式</option>' + ms.map(function (m) { return '<option>' + esc(m) + '</option>'; }).join("");
    sel.value = ms.indexOf(keep) >= 0 ? keep : "";
  }
  function readF() { var q = function (k) { return mountEl.querySelector("#ls-" + k).value; }; F = { id: q("p"), code: q("g"), mode: q("m"), minx: +q("x") }; }
  function filtered() {
    return (S.最近 || []).map(R).filter(function (r) {
      return (!F.id || r.id === F.id) && (!F.code || r.code === F.code) && (!F.mode || r.mode === F.mode) && (!F.minx || r.x >= F.minx);
    });
  }
  function htmlProfile(id) {
    var p = (S.玩家 || []).filter(function (x) { return x.id === id; })[0]; if (!p) return "";
    var s = pstatus(p), st = p.統計 || {}, net = (st.paid || 0) - (st.wager || 0);
    function kv(k, v) { return '<div><span>' + k + '</span><b>' + v + '</b></div>'; }
    var th = (S.最近思考 || []).filter(function (t) { return t.id === id; }).slice(-5).reverse();
    var notes = (p.筆記 || []).slice(-5).reverse();
    return '<div class="ls-prof"><div class="ls-pc-top"><span class="av big">' + avatar(p) + '</span><div><b>' + esc(p.姓名) + '</b><small>ID ' + esc(p.id) + '・' + esc(p.性別) + '・' + p.年齡 + ' 歲・' + esc(p.職業) + '</small></div><span class="tag">' + esc(p.角色) + '</span><span class="ls-pst ' + s[0] + '">' + esc(s[1]) + '</span></div>' +
      '<p class="ls-pdesc">' + esc(p.說明) + '</p><div class="ls-kv">' +
      kv("上線時段", esc(p.上線時段)) + kv("定期收入", esc(p.收入)) + kv("初始資金", money(p.初始資金)) + kv("目前餘額", money(p.餘額)) +
      kv("每把押", money(p.押注)) + kv("心情", moodTxt(p.心情) + " <small>" + p.心情 + "</small>") + kv("喜好", esc(favTxt(p.喜好))) +
      kv("累計輸贏", '<span class="' + (st.spins ? (net >= 0 ? "pos" : "neg") : "") + '">' + (st.spins ? signed(net) : "—") + '</span>') +
      kv("玩了", (st.spins || 0).toLocaleString() + " 把・" + (st.sessions || 0) + " 次") + kv("最大一把", money(st.maxWin) + "・大獎 " + (st.bigWins || 0) + " 次") +
      '</div>' +
      (st.spins ? '<h3 class="ls-h3">📈 RTP 走勢' + (p.走勢 ? '' : ' <small>（最近 ' + (S.最近 || []).length + ' 把範圍）</small>') + '</h3>' + rtpChart([{ id: p.id, name: p.姓名, s: playerSeries(p), color: SLOT[0] }], "", "把") : '') +
      (th.length || notes.length ? '<h3 class="ls-h3">💭 最近想法</h3><ul class="ls-feed ls-think">' +
        (th.length ? th.map(thinkLine).join("") : notes.map(function (n) { return '<li class="th"><p>「' + esc(String(n).replace(/^\d\d-\d\d \d\d:\d\d /, "")) + '」</p></li>'; }).join("")) + '</ul>' : '') +
      '</div>';
  }
  function renderRec() {
    var prof = mountEl.querySelector("#ls-prof"); if (prof) prof.innerHTML = F.id ? htmlProfile(F.id) : F.code ? htmlGameProfile(F.code) : "";
    var rows = filtered(), w = 0, p = 0;
    rows.forEach(function (r) { w += r.cost; p += r.win; });
    var show = rows.slice(-50).reverse();   // 表格最多 50 筆（2026-12-18 使用者）；摘要與匯出 CSV 仍算全部符合的
    mountEl.querySelector("#ls-rec").innerHTML =
      '<div class="ls-sum">最近 ' + (S.最近 || []).length + ' 把中符合 <b>' + rows.length + '</b> 把｜押 ' + money(w) + '｜贏回 ' + money(p) + '｜RTP ' + pct(p, w) + (rows.length > 50 ? '｜下表只列最新 50 把' : '') + '｜完整紀錄在 <code>docs/遊戲區/逐把紀錄/</code></div>' +
      '<div class="ls-tw"><table class="ls-t"><thead><tr><th>時間</th><th>玩家</th><th>遊戲</th><th>押注模式</th><th class="r">押注</th><th class="r">贏分</th><th class="r">倍數</th><th class="r">餘額</th></tr></thead><tbody>' +
      (show.map(function (r) {
        var cls = (r.x >= 50 ? "big " : "") + (lastSeen && r.t > lastSeen ? "new" : "");
        var bet = money(r.cost) + (r.cost !== r.bet ? '<small>（基本 ' + money(r.bet) + '）</small>' : '');
        return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(r.t.slice(5).replace("-", "/")) + '</td><td class="pl" data-id="' + esc(r.id) + '">' + esc(r.name) + ' <span class="mono">' + esc(r.id) + '</span></td><td>' + esc(r.game) + '</td><td>' + esc(r.mode) + '</td>' +
          '<td class="r">' + bet + '</td><td class="r ' + (r.win > r.cost ? "pos" : r.win > 0 ? "" : "zero") + '">' + (r.win > 0 ? money(r.win) : "—") + '</td><td class="r">' + (r.win > 0 ? r.x.toFixed(2) + "x" : "") + '</td><td class="r">' + money(r.bal) + '</td></tr>';
      }).join("") || '<tr><td colspan="8" class="ls-none">還沒有符合的紀錄（玩家上線後會一把一把出現）</td></tr>') + '</tbody></table></div>';
    if (rows.length) lastSeen = rows[rows.length - 1].t;
  }
  function gotoRec(f) {
    if (!mountEl) return;
    F = f; TAB = "rec"; lastSeen = "";
    mountEl.querySelector("#ls-body").innerHTML = ""; render(); window.scrollTo(0, 0);
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest) return;
    var fb = e.target.closest("#lb-sim [data-focus]");
    if (fb) { var id = fb.getAttribute("data-focus"); chartFocus = chartFocus === id ? "" : id; render(); return; }
    var pc = e.target.closest("#lb-sim [data-id]"), gc = e.target.closest("#lb-sim .ls-gc");
    if (pc && pc.tagName !== "OPTION") gotoRec({ id: pc.getAttribute("data-id"), code: "", mode: "", minx: 0 });
    else if (gc) gotoRec({ id: "", code: gc.getAttribute("data-code"), mode: "", minx: 0 });
  });

  /* ---------- 啟動：只有遊戲總覽需要，之後每 5 秒重新載入 ---------- */
  if (!/[?&]cat=games(&|$)/.test((window.location && location.search) || "")) return api();
  load(); setInterval(load, 5000);
  return api();
})();
