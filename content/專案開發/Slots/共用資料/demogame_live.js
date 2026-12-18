/* ============================================================
   正式遊玩模式（2026-12-18 使用者）
   網址帶 ?mode=live 時由 demogame_common.js 載入，把 Demo 變成「像真的上線平台」：
   · 只能玩最新版：版本、Config、彩金組別、卡片設定都鎖住隱藏
   · 沒有除錯工具：Set RNG／腳本、Dev 模式、Simulation、Reset、餘額旁「＋」都拿掉
   · 沒有錢：錢包從 0 開始，要自己按「入金」；錢包存在這台電腦的瀏覽器（所有遊戲共用同一個錢包）
   · 餘額不足不能轉
   · OP Jackpot 共滾：GRAND／MAJOR 彩金池跟 AI 玩家共用（本機 AI 玩家程式 http://127.0.0.1:8130），被拿到就回起始值重滾；
     服務沒開時照常玩，彩金池只在本頁累積
   ============================================================ */
(function () {
  if (window.__dgLive) return; window.__dgLive = true;
  const JP_API = "http://127.0.0.1:8130/jackpot";
  const WALLET = "omniplay-live-wallet", DEPOSIT = "omniplay-live-deposit";
  const $ = (id) => document.getElementById(id);
  const num = (t) => { const v = parseFloat(String(t || "").replace(/[^0-9.\-]/g, "")); return isFinite(v) ? v : NaN; };
  const money = (v) => Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const zh = () => !/^en/i.test(($("languageSelect") || {}).value || "zh");
  const getWallet = () => { const v = parseFloat(localStorage.getItem(WALLET)); return isFinite(v) ? v : 0; };
  const setWallet = (v) => { try { localStorage.setItem(WALLET, String(Math.round(v * 100) / 100)); } catch (_) {} };
  const gameName = () => (document.title || "").replace(/\s*[-—|].*$/, "").trim();

  /* ---------- 1. 隱藏除錯與設定 ---------- */
  const css = document.createElement("style");
  css.textContent = `
    body.dg-live #set-rng-panel, body.dg-live .set-rng-zone, body.dg-live #batch-simulation, body.dg-live #resetBtn,
    body.dg-live #demogameAddCreditBtn, body.dg-live #dg-dev-skin, body.dg-live .dg-live-hide { display: none !important; }
    /* 上方狀態列（2026-12-18 重新設計：深色玻璃條，左＝LIVE＋版本、中＝錢包膠囊＋入金、右＝彩金狀態＋切 Demo） */
    /* 固定在視窗最上方、整個寬度；body 往下推一條的高度，不跟遊戲版面搶位置 */
    body.dg-live { padding-top: var(--dg-live-h, 56px) !important; }
    #dg-live-bar { position: fixed; top: 0; left: 0; right: 0; z-index: 9999; display: flex; align-items: center; justify-content: center; gap: 14px; flex-wrap: wrap; padding: 8px 16px; box-sizing: border-box;
      background: rgba(13, 17, 22, .92); backdrop-filter: blur(8px); border-bottom: 1px solid rgba(255, 255, 255, .08); box-shadow: 0 4px 18px rgba(0, 0, 0, .35);
      color: #e8edf2; font: 600 13px/1.4 "Segoe UI", "Microsoft JhengHei", system-ui, sans-serif; }
    #dg-live-bar .tag { display: inline-flex; align-items: center; gap: 6px; background: rgba(31, 212, 135, .14); color: #3be59a; border: 1px solid rgba(31, 212, 135, .45);
      border-radius: 999px; padding: 3px 11px 3px 9px; font-weight: 800; letter-spacing: .08em; font-size: 12px; }
    #dg-live-bar .tag::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #1fd487; box-shadow: 0 0 0 0 rgba(31, 212, 135, .7); animation: dgLivePulse 1.6s infinite; }
    @keyframes dgLivePulse { 70% { box-shadow: 0 0 0 7px rgba(31, 212, 135, 0); } 100% { box-shadow: 0 0 0 0 rgba(31, 212, 135, 0); } }
    #dg-live-bar .ver { color: #8b98a5; font-weight: 600; font-size: 11.5px; background: rgba(255, 255, 255, .06); border-radius: 6px; padding: 2px 7px; }
    #dg-live-bar .purse { display: inline-flex; align-items: center; gap: 0; margin: 0 8px; background: rgba(255, 255, 255, .05); border: 1px solid rgba(240, 180, 41, .35); border-radius: 999px; padding: 2px 2px 2px 14px; }
    #dg-live-bar .wallet { color: #aab4be; font-weight: 600; font-size: 12px; margin-right: 10px; }
    #dg-live-bar .wallet b { color: #ffd66b; font-size: 17px; font-weight: 800; margin-left: 6px; font-variant-numeric: tabular-nums; }
    #dg-live-bar button { font: inherit; border: 0; border-radius: 999px; padding: 6px 16px; cursor: pointer; background: linear-gradient(160deg, #ffd25e, #e89a10); color: #2a1a00; font-weight: 800; }
    #dg-live-bar button:hover { filter: brightness(1.08); }
    #dg-live-bar .jp { display: inline-flex; align-items: center; gap: 6px; color: #aab4be; font-weight: 600; font-size: 12px; }
    #dg-live-bar .jp::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #1fd487; }
    #dg-live-bar .jp.off { color: #ffb36b; } #dg-live-bar .jp.off::before { background: #ff8a3d; }
    #dg-live-bar a { color: #3be59a; text-decoration: none; border: 1px solid rgba(31, 212, 135, .5); border-radius: 999px; padding: 5px 14px; font-weight: 700; }
    #dg-live-bar a:hover { background: rgba(31, 212, 135, .12); }
    @media (max-width: 720px) { #dg-live-bar { gap: 6px; padding: 6px 8px; flex-wrap: nowrap; } #dg-live-bar .jp, #dg-live-bar .ver { display: none; } #dg-live-bar .purse { margin: 0; padding-left: 10px; } #dg-live-bar .wallet { margin-right: 6px; } #dg-live-bar .wallet b { font-size: 15px; } #dg-live-bar button { padding: 5px 11px; } #dg-live-bar a { padding: 4px 10px; } #dg-live-bar .tag { padding: 2px 8px 2px 7px; } }
    #dg-live-toast { position: fixed; left: 50%; top: 70px; transform: translateX(-50%); z-index: 200; background: rgba(20, 10, 10, .92); color: #ffd6d6;
      border: 1px solid #ff7a7a; border-radius: 10px; padding: 10px 18px; font: 600 14px "Segoe UI", system-ui, sans-serif; display: none; }`;
  document.head.appendChild(css);
  const HIDE_IDS = ["versionSelect", "demogameConfigSelect", "configSelect", "cardProfileSelect", "cardRangeSelect", "demogameJpGroupSelect", "scriptSelect", "rngInput", "devSkinInput"];
  function hideControls() {
    document.body.classList.add("dg-live");
    const off = (el) => { if (el && el.style.getPropertyValue("display") !== "none") el.style.setProperty("display", "none", "important"); };   // 共用 CSS 有 !important，用行內樣式蓋過
    HIDE_IDS.forEach((id) => { const el = $(id); if (el) off(el.closest("label") || el); });
    off($("demogameJpGroupLabel"));
    off($("demogameReportBtn"));   // 設定彈窗裡的「報告」
    // 除錯模式：關掉並隱藏（共用模組預設會勾上，這裡持續取消；2026-12-18 使用者「正式沒有除錯模式」）
    document.querySelectorAll("#debugModeInput, #debugInput, #symbolIdInput, #showSymbolIdInput").forEach((d) => {
      if (d.checked) { d.checked = false; d.dispatchEvent(new Event("change", { bubbles: true })); }
      off(d.closest("label") || d);
    });
    document.querySelectorAll(".dg-debug-title").forEach((h) => off(h.closest("section, .control-zone") || h));   // 右側 Debug（上一局／下一局）
    const mb = $("messageBar"); if (mb && /debug mode/i.test(mb.textContent)) mb.textContent = "";
    // 設定彈窗：開關全被藏掉的群組整段收掉，下一段的分隔線也拿掉（2026-12-18 使用者「這裡沒東西就不要顯示」）
    document.querySelectorAll(".setting-toggle-group, .setting-control-group").forEach((g) => {
      const empty = [...g.children].every((c) => getComputedStyle(c).display === "none");
      if (empty) { off(g); const nx = g.nextElementSibling; if (nx && g === g.parentNode.firstElementChild) { nx.style.setProperty("border-top", "0", "important"); nx.style.setProperty("padding-top", "0", "important"); } }
    });
  }
  // 版本：固定最新（四碼最大）
  function lockLatest() {
    const sel = $("versionSelect"); if (!sel || !sel.options.length) return;
    const v = (o) => (String(o.textContent).match(/\d+(\.\d+){3}/) || ["0.0.0.0"])[0].split(".").map(Number);
    let best = 0;
    [...sel.options].forEach((o, i) => { const a = v(o), b = v(sel.options[best]); for (let k = 0; k < 4; k++) { if (a[k] !== b[k]) { if (a[k] > b[k]) best = i; break; } } });
    if (sel.selectedIndex !== best) { sel.selectedIndex = best; sel.dispatchEvent(new Event("change", { bubbles: true })); }
    sel.disabled = true;
    const ver = document.querySelector("#dg-live-bar .ver"); if (ver) ver.textContent = (zh() ? "最新版 " : "Latest ") + (String(sel.options[best].textContent).match(/\d+(\.\d+){3}/) || [""])[0];
  }

  /* ---------- 2. 錢包 ---------- */
  let synced = false;
  function balanceNow() { return num(($("balanceValue") || {}).textContent); }
  function syncWallet() {
    if (synced) return true;
    const cur = balanceNow();
    if (typeof window.demogameAddCredit !== "function" || !isFinite(cur)) return false;
    const delta = getWallet() - cur;
    if (Math.abs(delta) > 0.001) window.demogameAddCredit(delta);
    synced = true;
    // 之後餘額怎麼變都存回錢包（等動畫跑完的最終值）
    let t = 0;
    lastBal = balanceNow();
    new MutationObserver(() => {
      const b0 = balanceNow(); if (isFinite(b0)) { if (b0 < lastBal) paid += lastBal - b0; lastBal = b0; }   // 餘額往下＝扣押注
      clearTimeout(t); t = setTimeout(() => { const b = balanceNow(); if (isFinite(b)) { setWallet(b); paintWallet(); } }, 400); })
      .observe($("balanceValue"), { childList: true, characterData: true, subtree: true });
    paintWallet();
    return true;
  }
  /* ---------- 2b. 回報給 AI 玩家程式：使用者本人＝玩家 000000「c」（2026-12-18） ---------- */
  const ME_API = "http://127.0.0.1:8130/me/";
  let lastBal = NaN, paid = 0, hooked = false;
  const code = () => { let p = location.pathname; try { p = decodeURIComponent(p); } catch (_) {} return (p.match(/\/(H\d{3})[_ ]/) || [])[1] || ""; };
  const mePost = (u, o) => fetch(ME_API + u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) }).catch(() => {});
  // 錢包以本機服務的 000000 餘額為準（不同網域的 localStorage 各自獨立；2026-12-18 使用者「我的錢沒有同步到網頁上」）
  // 服務連不上時才用 localStorage 當離線備援。載入時、切回這個分頁時各拉一次；轉輪中（有未結算的押注）不動
  let meBusy = false;
  function pullMe() {
    if (meBusy) return; meBusy = true;
    fetch(ME_API, { cache: "no-store" }).then((r) => r.json()).then((d) => {
      const srv = Number(d && d.balance); if (!isFinite(srv)) return;
      if (!synced) { setWallet(srv); return; }
      if (paid > 0) return;
      const cur = balanceNow(); if (!isFinite(cur)) return;
      const delta = Math.round((srv - cur) * 100) / 100;
      if (Math.abs(delta) > 0.001 && typeof window.demogameAddCredit === "function") window.demogameAddCredit(delta);
      lastBal = balanceNow(); setWallet(srv); paintWallet();
    }).catch(() => {}).finally(() => { meBusy = false; });
  }
  pullMe();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") pullMe(); });
  function hookRecord() {   // 每局結束遊戲會呼叫 demogameHistory.record({bg, fg})（以底注計的倍數）
    const h = window.demogameHistory; if (hooked || !h || typeof h.record !== "function") return;
    hooked = true; const orig = h.record;
    h.record = function (o) {
      const r = orig.apply(this, arguments);
      try {
        const bet = num(($("betValue") || {}).textContent), win = ((Number(o && o.bg) || 0) + (Number(o && o.fg) || 0)) * bet, cost = paid || bet;
        paid = 0;
        if (bet > 0) setTimeout(() => mePost("spin", { code: code(), bet, cost, win, bal: getWallet() }), 900);
      } catch (_) {}
      return r;
    };
  }
  function paintWallet() { const w = document.querySelector("#dg-live-bar .wallet b"); if (w) w.textContent = money(getWallet()); }
  function deposit() {
    const s = prompt(zh() ? "入金金額（元）" : "Deposit amount", "1000");
    const n = num(s);
    if (!(n > 0) || n > 1e8) return;
    if (!syncWallet()) return;
    window.demogameAddCredit(n);
    setTimeout(() => { lastBal = balanceNow(); mePost("deposit", { amount: n, bal: lastBal }); }, 500);
    try { localStorage.setItem(DEPOSIT, String((parseFloat(localStorage.getItem(DEPOSIT)) || 0) + n)); } catch (_) {}
    setTimeout(() => { const b = balanceNow(); if (isFinite(b)) setWallet(b); paintWallet(); }, 600);
  }
  // 餘額不足擋 Spin（押注取畫面上的押注值；EB／BF 實付較高時由遊戲本身再判斷）
  function toast(msg) { let t = $("dg-live-toast"); if (!t) { t = document.createElement("div"); t.id = "dg-live-toast"; document.body.appendChild(t); } t.textContent = msg; t.style.display = "block"; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = "none"), 2200); }
  function broke() {
    const b = balanceNow(), bet = num(($("betValue") || {}).textContent);
    return isFinite(b) && (b <= 0 || (isFinite(bet) && b < bet));
  }
  function guard(e) {
    if (!broke()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    toast(zh() ? "餘額不足，請先入金" : "Insufficient balance — please deposit");
  }
  window.addEventListener("click", (e) => { if (e.target && e.target.closest && e.target.closest("#spinBtn, #autoBtn, .buy-feature-btn, [data-buy]")) guard(e); }, true);
  window.addEventListener("keydown", (e) => { if (e.code === "Space" && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || "")) guard(e); }, true);

  /* ---------- 3. 共滾彩金池 ---------- */
  let jpOk = false, jpBusy = false;
  const JP = () => window.demogameJackpot;
  function paintJp() { const el = document.querySelector("#dg-live-bar .jp"); if (!el) return; el.classList.toggle("off", !jpOk); el.textContent = jpOk ? (zh() ? "彩金全平台共滾中" : "Shared jackpot live") : (zh() ? "彩金服務未連線（只在本頁累積）" : "Jackpot service offline"); }
  function applyPool(pool) {
    const J = JP(); if (!J || !Array.isArray(pool) || jpBusy) return;
    J.state.pool[0] = +pool[0]; J.state.pool[1] = +pool[1];
    window.dispatchEvent(new Event("dg-jp-refresh"));
  }
  const post = (url, body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
  function pullPool() {
    return fetch(JP_API, { cache: "no-store" }).then((r) => r.json()).then((d) => { jpOk = true; applyPool(d.pool); paintJp(); return d; })
      .catch(() => { jpOk = false; paintJp(); });
  }
  function hookJackpot() {
    const J = JP(); if (!J || J.__live) return !!(J && J.__live);
    J.__live = true;
    J.setSeed([500000, 100000]);   // 彩金組別固定 01（第 28 組 500,000／100,000）
    const accrue0 = J.accrue, settle0 = J.settle;
    J.accrue = function (opts) {
      accrue0.call(J, opts);
      const w = +(opts && opts.wager) || 0;
      if (jpOk && w > 0) post(JP_API + "/accrue", { wager: w }).then((d) => applyPool(d.pool)).catch(() => {});
    };
    J.settle = async function (opts) {
      if (jpOk) await pullPool();
      jpBusy = true;
      const before = J.state.hits.slice();
      let prize = 0;
      try { prize = await settle0.call(J, opts); } finally { jpBusy = false; }
      const k = J.state.hits.findIndex((h, i) => h > before[i]);
      if (k >= 0 && jpOk) post(JP_API + "/win", { k, prize, who: zh() ? "你（網頁）" : "You (web)", game: gameName() }).then((d) => applyPool(d.pool)).catch(() => {});
      return prize;
    };
    pullPool(); setInterval(pullPool, 3000);
    return true;
  }

  /* ---------- 4. 上方狀態列 ---------- */
  function bar() {
    if ($("dg-live-bar")) return;
    const demo = location.href.replace(/([?&])mode=live&?/, "$1").replace(/[?&]$/, "");
    const b = document.createElement("div"); b.id = "dg-live-bar";
    b.innerHTML = `<span class="tag">${zh() ? "正式遊玩" : "LIVE"}</span><span class="ver"></span>
      <span class="purse"><span class="wallet">${zh() ? "錢包" : "Wallet"}<b>0.00</b></span><button type="button">＋ ${zh() ? "入金" : "Deposit"}</button></span>
      <span class="jp"></span><a href="${demo}">${zh() ? "Demo 模式" : "Demo mode"}</a>`;
    b.querySelector("button").addEventListener("click", deposit);
    document.body.insertBefore(b, document.body.firstChild);
    // body 往下推的高度＝狀態列實際高度（換行時也對）
    const fit = () => document.documentElement.style.setProperty("--dg-live-h", (b.offsetHeight + 8) + "px");
    fit(); if (window.ResizeObserver) new ResizeObserver(() => { fit(); underBar(); }).observe(b); else window.addEventListener("resize", fit);
    // 桌機：共用模組把手機框 #m2 固定（m2-fixed）在視窗上下置中、只看視窗高度，會被狀態列蓋到 →
    // 每次它排完版（改 style）就把手機框移到狀態列下方，空間不夠時再等比縮小；頁尾更新資訊跟著移（2026-12-18 使用者「還是被蓋住了」）
    const underBar = () => {
      const m = $("m2"); if (!m || !m.classList.contains("m2-fixed")) return;
      const H = b.offsetHeight + 8, h = m.offsetHeight, note = document.querySelector(".footer-note"), nh = note ? note.offsetHeight + 10 : 0;
      const cur = +((m.style.transform || "").match(/scale\(([\d.]+)\)/) || [0, 1])[1];
      const sc = Math.max(0.3, Math.min(cur, (window.innerHeight - H - 8 - nh) / h));
      const top = Math.round(H + Math.max(4, (window.innerHeight - H - h * sc - nh) / 2));
      const tf = sc < 1 ? `scale(${+sc.toFixed(4)})` : "none";
      if (m.style.top === top + "px" && m.style.transform === tf) return;   // 已經對了就不動（避免跟觀察者互相觸發）
      m.style.top = top + "px"; m.style.transform = tf;
      if (note) { note.style.top = (top + h * sc + 10) + "px"; note.style.width = (m.offsetWidth * sc) + "px"; }
    };
    const watch = () => { const m = $("m2"); if (!m) return setTimeout(watch, 500); new MutationObserver(underBar).observe(m, { attributes: true, attributeFilter: ["style", "class"] }); underBar(); };
    watch(); window.addEventListener("resize", () => setTimeout(underBar, 50));
    paintWallet(); paintJp();
  }

  /* ---------- 啟動：遊戲與共用模組都是陸續建好的，前 15 秒反覆套用 ---------- */
  let n = 0;
  function boot() {
    if (!document.body) return;
    bar(); hideControls(); lockLatest(); syncWallet(); hookJackpot(); hookRecord();
  }
  const iv = setInterval(() => { boot(); if (++n > 30) clearInterval(iv); }, 500);
  document.addEventListener("DOMContentLoaded", boot);
  window.addEventListener("load", boot);
  // 共用模組之後重建設定列時再隱藏一次
  let q = false;
  new MutationObserver(() => { if (q || !document.body) return; q = true; requestAnimationFrame(() => { q = false; hideControls(); }); }).observe(document.documentElement, { childList: true, subtree: true });
})();
