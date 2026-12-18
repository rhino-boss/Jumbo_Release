/* ============================================================
   已上線頁（?cat=games#live）下方的排行榜區塊（2026-12-18 使用者，樣式參考 Stake 的投注列表）
   ------------------------------------------------------------
   分頁：最大贏分榜（前 10）／最大倍數榜（前 10）／我的最佳紀錄（倍數榜）／留言區
   資料來源：
     · 贏分榜、倍數榜：上線情境模擬的 window.LIVE_STATE（assets/live_sim.js 每 5 秒重載）
         有 S.排行 = { 贏分: [row…], 倍數: [row…] } 就用它（row 格式同 S.最近）；
         沒有時退回「S.今日.大獎 ＋ S.最近」合併後自己排（只涵蓋今天倍數前 10 與最近 300 把）
     · 我的最佳紀錄：自己在這台瀏覽器玩 Demo 的單局最高倍數，Demo 共用檔寫在 localStorage.dgMyBest
         （[{ x, code, name, t }]，最多 10 筆）
     · 留言區：S.留言 = [{ 時間, id, 姓名, code, 遊戲, 星等(1–5), 內容 }]（AI 玩家寫的評論；還沒有時顯示空狀態）
   本檔自己掛載、自己帶樣式，不改 lobby.js／lobby.css／live_sim.js。
   ============================================================ */
(function () {
  if (!/[?&]cat=games(&|$)/.test(location.search || "")) return;
  var LS = window.LiveSim, TAB = "win", box = null, last = "";
  var TABS = [["win", "最大贏分榜"], ["mult", "最大倍數榜"], ["mine", "我的最佳紀錄"], ["msg", "留言區"]];

  var css =
    '#lb-board{margin-top:44px}' +
    '#lb-board .bd-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}' +
    '#lb-board .bd-tabs{display:inline-flex;gap:4px;padding:5px;border-radius:999px;background:#0c0f13;max-width:100%;overflow-x:auto;scrollbar-width:none}' +
    '#lb-board .bd-tabs::-webkit-scrollbar{display:none}' +
    '#lb-board .bd-tabs button{flex:0 0 auto;border:0;background:none;padding:10px 20px;border-radius:999px;font-weight:700;font-size:14px;color:var(--lb-fg);white-space:nowrap}' +
    '#lb-board .bd-tabs button:hover{background:rgba(255,255,255,.05)}' +
    '#lb-board .bd-tabs button.on{background:#2f3a44}' +
    '#lb-board .bd-note{margin-left:auto;font-size:12px;color:var(--lb-sub)}' +
    '#lb-board td.m{color:var(--lb-sub);white-space:nowrap}' +
    '#lb-board small.cost{display:block;font-size:11px;color:var(--lb-sub);opacity:.75}' +
    '#lb-board .bd-jp{display:inline-block;margin-right:8px;padding:1px 8px;border-radius:999px;font-size:11.5px;font-weight:800;background:rgba(240,180,41,.18);color:#ffd25e;border:1px solid rgba(240,180,41,.55);vertical-align:1px}' +
    '#lb-board tr.jp td{background:rgba(240,180,41,.05)}' +
    '#lb-board table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}' +
    // 排行榜欄寬重新分配（2026-12-18 使用者「間隔重新拉」）：遊戲不再獨佔 40%，各欄平均，贏分多留給彩金標籤
    '#lb-board table.rk{table-layout:fixed}#lb-board col.c-no{width:56px}#lb-board col.c-g{width:19%}#lb-board col.c-p{width:13%}#lb-board col.c-m{width:14%}#lb-board col.c-b{width:13%}#lb-board col.c-x{width:12%}' +
    '#lb-board table.rk td{overflow:hidden;text-overflow:ellipsis}' +
    '#lb-board th{background:#0c0f13;color:var(--lb-sub);font-weight:600;text-align:left;padding:14px 16px;white-space:nowrap}' +
    '#lb-board th:first-child{border-radius:10px 0 0 10px}#lb-board th:last-child{border-radius:0 10px 10px 0}' +
    '#lb-board td{padding:14px 16px;border-bottom:1px solid var(--lb-line);white-space:nowrap}' +
    '#lb-board tr:last-child td{border-bottom:0}' +
    '#lb-board .r{text-align:right}' +
    '#lb-board .no{width:1%;color:var(--lb-sub);font-weight:700}' +
    '#lb-board tr.t1 .no,#lb-board tr.t2 .no,#lb-board tr.t3 .no{font-size:17px}' +
    '#lb-board .g{font-weight:700;overflow:hidden;text-overflow:ellipsis}' +
    '#lb-board .g small{font-weight:400;color:var(--lb-sub);margin-left:6px}' +
    '#lb-board .x{color:var(--lb-sub);font-variant-numeric:tabular-nums}' +
    '#lb-board .w{color:#1fd487;font-weight:700;font-variant-numeric:tabular-nums}' +
    '#lb-board .tm{color:var(--lb-sub);font-variant-numeric:tabular-nums}' +
    '#lb-board .bd-empty{margin-top:16px;padding:44px 16px;border-radius:10px;background:#0c0f13;text-align:center;color:var(--lb-sub);font-size:14px;line-height:1.8}' +
    '#lb-board .bd-msgs{list-style:none;margin:16px 0 0;padding:0}' +
    '#lb-board .bd-msgs li{display:flex;gap:14px;align-items:flex-start;padding:14px 16px;border-bottom:1px solid var(--lb-line)}' +
    '#lb-board .bd-th{flex:0 0 52px;width:52px;height:52px;border-radius:10px;object-fit:cover;background:#2a323b;box-shadow:0 0 0 1px rgba(255,255,255,.08)}' +
    '#lb-board .bd-th.ph{display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;color:#fff;background:linear-gradient(150deg,#3a4652,#222a32)}' +
    '#lb-board .bd-mb{flex:1;min-width:0}' +
    '#lb-board .bd-msgs li:last-child{border-bottom:0}' +
    '#lb-board .bd-more{display:block;margin:14px auto 0;padding:9px 22px;border:1px solid var(--lb-line);border-radius:999px;background:#1b2128;color:var(--lb-fg);font:inherit;font-size:13px;font-weight:600;cursor:pointer}#lb-board .bd-more:hover{background:#2a323b}' +
    '#lb-board .bd-msgs .h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--lb-sub)}' +
    '#lb-board .bd-msgs .h b{color:var(--lb-fg);font-size:14px}' +
    '#lb-board .bd-msgs .h .gm{padding:2px 9px;border-radius:999px;background:#2a323b;color:var(--lb-fg);font-size:12px}' +
    '#lb-board .bd-msgs .h .st{color:#f5b942;letter-spacing:1px}' +
    '#lb-board .bd-msgs .h time{margin-left:auto}' +
    '#lb-board .bd-msgs p{margin:6px 0 0;line-height:1.7;white-space:normal}' +
    '@media (max-width:640px){#lb-board .bd-tabs button{padding:9px 14px;font-size:13px}#lb-board th,#lb-board td{padding:12px 8px;font-size:13px}#lb-board .bd-note{margin-left:0}#lb-board .hide-s{display:none}#lb-board table.rk{table-layout:auto}#lb-board table.rk colgroup{display:none}}';

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(x) { return (Math.round((+x || 0) * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function xs(x) { return (+x || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "×"; }
  function state() { return LS && LS._state ? LS._state() : (window.LIVE_STATE || null); }
  // row＝時間,ID,姓名,code,遊戲,版本,模式,押注,實付,贏分,倍數,餘額[,彩金]
  // 倍數一律用「基礎押注」算（贏分 ÷ 押注額，不是 ÷ 實付；2026-12-18 使用者），購買免費遊戲／額外押注的倍數才跟一般押注同基準
  function R(r) { var bet = +r[7], win = +r[9]; return { t: r[0], id: r[1], name: r[2], code: r[3], game: r[4], mode: r[6], bet: bet, cost: +r[8], win: win, x: bet > 0 ? win / bet : +r[10], jp: String(r[12] == null ? "" : r[12]).trim() + (/^\d{3}(\.\d+)?$/.test(r[13]) ? "," + r[13] : ""), hasJp: r.length > 12 }; }   // r[13]：舊資料千分位逗號被切開的尾巴，接回去
  // 這一把有沒有中彩金：row 第 13 欄（AI 程式寫）；沒有時用 彩金池.最近中獎／最近Link中獎 比對（同玩家、同遊戲、時間差 ≤ 10 秒）
  function jpOf(S, o) {
    if (o.jp || o.hasJp) { var m = String(o.jp).replace(/,/g, "").match(/^(\S+)\s+([\d.]+)$/); return m ? m[1] : String(o.jp).split(/\s+/)[0]; }   // 只顯示彩金名稱，不顯示金額（2026-12-18 使用者）   // "MINI 1000" → "MINI 1,000.00"   // 有第 13 欄就以它為準（贏分不含彩金；彩金另加到餘額）
    var J = S.彩金池; if (!J) return "";
    var t = Date.parse(String(o.t).replace(" ", "T")), hit = (J.最近中獎 || []).concat(J.最近Link中獎 || []).filter(function (h) {
      return h.id === o.id && (!h.遊戲 || h.遊戲 === o.game) && Math.abs(Date.parse(String(h.時間).replace(" ", "T")) - t) <= 10e3;
    })[0];
    return hit ? String(hit.彩金) : "";
  }
  function medal(i) { return i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1; }

  function rows(S, kind) {
    var given = S.排行 && S.排行[kind === "win" ? "贏分" : "倍數"], seen = {}, out;
    if (given && given.length) out = given.concat(kind === "mult" && S.排行.贏分 || []).map(R);   // 倍數改用基礎押注算後，贏分榜裡的購買免費遊戲也可能進倍數榜
    else out = ((S.今日 && S.今日.大獎) || []).concat(S.最近 || []).map(R);
    out = out.filter(function (r) { var k = r.t + "|" + r.id + "|" + r.win; if (!(r.win > 0) || seen[k]) return false; seen[k] = 1; return true; });
    out.sort(kind === "win" ? function (a, b) { return b.win - a.win || b.x - a.x; } : function (a, b) { return b.x - a.x || b.win - a.win; });
    return { list: out.slice(0, 10), full: !!(given && given.length) };
  }
  function avatar(S, id) { var p = (S.玩家 || []).filter(function (x) { return x.id === id; })[0]; return p ? (p.性別 === "男" ? "👨 " : "👩 ") : ""; }

  function htmlRank(kind) {
    var S = state();
    if (!S) return ['<div class="bd-empty">讀不到上線情境模擬的資料（AI 玩家程式沒在跑，或這個網址看不到）。</div>', ""];
    var r = rows(S, kind);
    if (!r.list.length) return ['<div class="bd-empty">還沒有人中獎</div>', ""];
    return ['<table class="rk"><colgroup><col class="c-no"><col class="c-g"><col class="c-p"><col class="c-m hide-s"><col class="c-b hide-s"><col class="c-x"><col></colgroup><thead><tr><th class="no">#</th><th>遊戲</th><th>玩家</th><th class="hide-s">押注模式</th><th class="r hide-s">押注</th><th class="r">倍數</th><th class="r">贏分</th></tr></thead><tbody>' +
      r.list.map(function (o, i) {
        var jp = jpOf(S, o);
        return '<tr class="t' + (i + 1) + (jp ? ' jp' : '') + '"><td class="no">' + medal(i) + '</td><td class="g" title="' + esc(o.game + "・" + o.mode + "・" + o.t) + '">' + esc(o.game) + '</td>' +
          '<td>' + avatar(S, o.id) + esc(o.name) + '</td><td class="m hide-s">' + esc(o.mode) + '</td><td class="r x hide-s">' + money(o.bet) + (o.cost !== o.bet ? '<small class="cost">實付 ' + money(o.cost) + '</small>' : '') + '</td><td class="r x">' + xs(o.x) + '</td>' +
          '<td class="r w">' + (jp ? '<span class="bd-jp" title="這把中了彩金">🏆 ' + esc(jp) + '</span>' : '') + money(o.win) + '</td></tr>';
      }).join("") + '</tbody></table>',
      r.full ? "AI 玩家・開張至今" : "AI 玩家・今日／最近 " + (S.最近 || []).length + " 把"];
  }
  function htmlMine() {
    var list = []; try { list = JSON.parse(localStorage.getItem("dgMyBest") || "[]"); } catch (e) {}
    if (!Array.isArray(list) || !list.length) return ['<div class="bd-empty">還沒有紀錄<br>點上面任一款遊戲的「開始遊玩」玩幾把，這裡會記下你單局的最高倍數（前 10 筆）。</div>', ""];
    list.sort(function (a, b) { return b.x - a.x; });
    return ['<table><thead><tr><th class="no">#</th><th>遊戲</th><th class="hide-s">時間</th><th class="r">倍數</th></tr></thead><tbody>' +
      list.slice(0, 10).map(function (o, i) {
        return '<tr class="t' + (i + 1) + '"><td class="no">' + medal(i) + '</td><td class="g">' + esc(o.name || o.code) + (o.code && o.name ? '<small>' + esc(o.code) + '</small>' : '') + '</td>' +
          '<td class="tm hide-s">' + esc(o.t || "") + '</td><td class="r w">' + xs(o.x) + '</td></tr>';
      }).join("") + '</tbody></table>', "你在這台瀏覽器玩 Demo 的紀錄"];
  }
  /* 遊戲方形縮圖（2026-12-18 使用者「最前面要有遊戲的圖 方形的」）：借大廳卡片已載入的封面（…/H026.png），沒有封面的用遊戲名首字色塊 */
  function coverOf(code) {
    var imgs = document.querySelectorAll("#lobby img.art, .lb-poster img.art");
    for (var i = 0; i < imgs.length; i++) { var src = imgs[i].getAttribute("src") || ""; if (code && src.indexOf("/" + code + ".png") >= 0) return src; }
    return "";
  }
  function thumb(code, name) {
    var c = coverOf(code);
    return c ? '<img class="bd-th" src="' + esc(c) + '" alt="" loading="lazy">' : '<span class="bd-th ph">' + esc(String(name || code || "?").charAt(0)) + '</span>';
  }
  var MSG_N = 20;   // 留言區一次顯示 20 則，按「顯示更多」再加 20（2026-12-18 使用者）
  function htmlMsg() {
    var S = state(), list = (S && S.留言) || [];
    if (!list.length) return ['<div class="bd-empty">還沒有留言<br>AI 玩家玩過遊戲後寫的評論會出現在這裡。</div>', ""];
    return ['<ul class="bd-msgs">' + list.slice().reverse().slice(0, MSG_N).map(function (m) {
      var st = Math.max(0, Math.min(5, Math.round(+m.星等 || 0)));
      return '<li>' + thumb(m.code, m.遊戲) + '<div class="bd-mb"><div class="h"><b>' + avatar(S, m.id) + esc(m.姓名) + '</b>' + (m.遊戲 ? '<span class="gm">' + esc(m.遊戲) + '</span>' : '') +
        (st ? '<span class="st" title="' + st + ' 顆星">' + "★".repeat(st) + '<span style="opacity:.25">' + "★".repeat(5 - st) + '</span></span>' : '') +
        '<time>' + esc(String(m.時間 || "").slice(5, 16).replace("-", "/")) + '</time></div><p>' + esc(m.內容) + '</p></div></li>';
    }).join("") + '</ul>' + (list.length > MSG_N ? '<button type="button" class="bd-more" data-more="1">顯示更多（還有 ' + (list.length - MSG_N) + ' 則）</button>' : ''), "AI 玩家的評論・共 " + list.length + " 則"];
  }

  function draw(force) {
    if (!box || !box.offsetParent) return;
    var r = TAB === "win" ? htmlRank("win") : TAB === "mult" ? htmlRank("mult") : TAB === "mine" ? htmlMine() : htmlMsg();
    var sig = TAB + "\n" + r[0] + r[1];
    if (!force && sig === last) return;   // 資料沒變就不重畫（每 5 秒才不會閃）
    last = sig;
    [].forEach.call(box.querySelectorAll(".bd-tabs button"), function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === TAB); });
    box.querySelector(".bd-note").textContent = r[1];
    box.querySelector(".bd-body").innerHTML = r[0];
  }
  function sync() {
    var cat = document.getElementById("lb-cat"); if (!cat) return;
    if (!box) {
      var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
      box = document.createElement("section"); box.id = "lb-board";
      box.innerHTML = '<div class="bd-head"><nav class="bd-tabs">' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join("") +
        '</nav><span class="bd-note"></span></div><div class="bd-body"></div>';
      box.addEventListener("click", function (e) {
        var mo = e.target.closest && e.target.closest("button[data-more]"); if (mo) { MSG_N += 20; draw(true); return; }
        var b = e.target.closest && e.target.closest("button[data-tab]"); if (!b) return;
        TAB = b.getAttribute("data-tab"); MSG_N = 20; draw(true);
      });
      cat.appendChild(box);
    }
    box.style.display = location.hash === "#live" ? "" : "none";
    draw(true);
  }
  window.addEventListener("hashchange", function () { setTimeout(sync, 0); });
  document.addEventListener("livesim", function () { draw(false); });
  window.addEventListener("storage", function (e) { if (e.key === "dgMyBest") draw(false); });
  window.addEventListener("pageshow", function () { draw(false); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync); else sync();
})();
