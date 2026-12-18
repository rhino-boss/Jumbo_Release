/* ============================================================
   上線情境模擬（2026-12-18 使用者）
   ------------------------------------------------------------
   100 名虛擬玩家在「已上線」遊戲（assets/live_games.js，只有最新版）上玩，
   每人有上線時段、喜好遊戲、每次玩多久、幾天回來一次、押注大小、資金、職業、性別、角色設定。
   · 每局輸贏從該遊戲 Record 報表的倍率分布抽樣（tools/build_live_games.py 產生）
   · 行為：贏錢／連贏 → 心情上升 → 加注、玩更久、隔天回來；快沒錢 → 降注；錢很多 → 考慮加注或減注；
           錢輸光 → 當次下線（部分人幾天後再儲值回來，其他人流失）
   · 即時：平台 OPEN 開張後，玩家照自己的時段上線一把一把玩，資料隨時間慢慢累積（不補開張前的歷史）
   · 全部由固定種子決定：同一時刻任何人打開看到的都是同一個世界（瀏覽器端重算，不另存檔）；
     「現在」之後的局數不顯示，正在進行中的那段就是大廳的「● N 在玩」
   · 逐把紀錄：時間、玩家、遊戲、押注模式、押注額、實付、贏分、餘額，可在 #sim 查詢、匯出 CSV
   對外 API：window.LiveSim = { ready(cb), isLive(code), online(code), totalOnline(), mount(el) }
   ============================================================ */
window.LiveSim = (function () {
  var GAMES = window.LIVE_GAMES || {};
  var CODES = Object.keys(GAMES);
  /* 2026-12-18 使用者：要像真實平台一樣「一把一把」即時累積，不補過去的歷史資料 →
     平台開張時間 OPEN 之前的遊玩一律不算；之後玩家照自己的時段上線、每幾秒下一注，紀錄隨時間慢慢長出來 */
  var START = Date.UTC(2026, 11, 18) - 8 * 3600e3;  // 第 0 天＝2026-12-18 00:00（台北）
  var OPEN = Date.UTC(2026, 11, 18, 16, 0) - 8 * 3600e3;    // 開張：2026-12-18 16:00（台北）
  var DAY = 86400e3;
  var LADDER = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 30, 40, 60, 100, 200, 300, 600, 1000, 1500, 2000, 3000, 5000];
  var N_PLAYERS = 100;

  /* ---------- 亂數（固定種子） ---------- */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function uni(r, a, b) { return a + (b - a) * r(); }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function wpick(r, items, w) { var s = 0, i; for (i = 0; i < w.length; i++) s += w[i]; var x = r() * s; for (i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return items[i]; } return items[items.length - 1]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* ---------- 各遊戲各模式的抽樣表（累積機率＋二分搜尋） ---------- */
  function table(bins) {
    var c = [], v = [], s = 0;
    bins.forEach(function (b) { s += b[0]; c.push(s); v.push(b[1]); });
    return { c: c, v: v, s: s };
  }
  function draw(t, r) {
    var x = r() * t.s, lo = 0, hi = t.c.length - 1;
    while (lo < hi) { var m = (lo + hi) >> 1; if (t.c[m] < x) lo = m + 1; else hi = m; }
    return t.v[lo];
  }
  var G = CODES.map(function (code) {
    var g = GAMES[code];
    return {
      code: code, folder: g.folder, name: g.folder.replace(/^[A-Za-z0-9]+_/, ""),
      ver: g.latest || (g.modes[0] && g.modes[0].ver) || "",   // 顯示 01 最新版（報表版本若較舊，數學與最新版相同）
      modes: g.modes.map(function (m) {
        return { name: m.name, cost: m.cost, rtp: m.rtp, bf: m.name === "購買免費遊戲", eb: /額外/.test(m.name),
          bg: table(m.bg), pfg: m.pfg, fg: m.fg.length ? table(m.fg) : null };
      })
    };
  });
  function spinMult(md, r) {
    var x = draw(md.bg, r);
    if (md.pfg && md.fg && r() < md.pfg) x += draw(md.fg, r);
    return x;
  }

  /* ---------- 玩家角色 ---------- */
  var PERSONAS = [
    { k: "謹慎上班族", w: 18, jobs: ["工程師", "會計", "業務", "行政", "設計師", "客服"], hours: [[12.5, 1], [21, 3]], len: [30, 90], gap: [1, 2], bank: [2000, 8000], bet: [1, 5], aggr: 0.2, eb: 0.1, bf: 0.01, stop: 0.5, tp: 0.6, pace: [5, 8], rebuy: 0.85, desc: "下班才玩，設停損，贏一點就收" },
    { k: "夜貓玩家", w: 15, jobs: ["自由業", "酒保", "保全", "工程師", "直播主", "夜班作業員"], hours: [[0.5, 4]], len: [60, 240], gap: [1, 2], bank: [3000, 20000], bet: [2, 20], aggr: 0.5, eb: 0.3, bf: 0.05, stop: 0.8, tp: 1.5, pace: [4, 7], rebuy: 0.8, desc: "半夜上線，一玩就很久" },
    { k: "週末豪客", w: 8, jobs: ["老闆", "醫師", "律師", "房仲", "建築師"], hours: [[21.5, 3]], len: [90, 300], gap: [5, 8], bank: [50000, 300000], bet: [40, 400], aggr: 0.6, eb: 0.35, bf: 0.12, stop: 0.7, tp: 1.0, pace: [5, 8], rebuy: 0.8, desc: "一週來一兩次，押很大" },
    { k: "大學生小資", w: 16, jobs: ["學生", "打工族", "研究生"], hours: [[19, 8]], len: [40, 150], gap: [1, 4], bank: [300, 2000], bet: [1, 3], aggr: 0.55, eb: 0.2, bf: 0.01, stop: 0.9, tp: 2.0, pace: [3, 6], rebuy: 0.6, desc: "本金少，愛追特色，輸光就消失一陣子" },
    { k: "退休阿伯", w: 12, jobs: ["退休", "家管"], hours: [[10, 6]], len: [90, 240], gap: [1, 2], bank: [5000, 30000], bet: [3, 20], aggr: 0.15, eb: 0.05, bf: 0, stop: 0.5, tp: 0.5, pace: [7, 11], rebuy: 0.9, desc: "白天慢慢玩，押注穩定很少變" },
    { k: "追高賭徒", w: 12, jobs: ["業務", "司機", "廚師", "工地主任", "外送員"], hours: [[20, 5]], len: [60, 180], gap: [1, 3], bank: [5000, 40000], bet: [10, 100], aggr: 0.85, eb: 0.5, bf: 0.15, stop: 0.97, tp: 3.0, pace: [3, 5], rebuy: 0.75, desc: "贏了加注、輸了也想翻本，常玩到沒錢" },
    { k: "鯨魚大戶", w: 4, jobs: ["企業主", "投資人", "富二代"], hours: [[22.5, 4]], len: [90, 300], gap: [2, 4], bank: [500000, 3000000], bet: [300, 3000], aggr: 0.5, eb: 0.4, bf: 0.2, stop: 0.8, tp: 1.2, pace: [4, 7], rebuy: 0.9, desc: "資金雄厚，大額押注，常買免費遊戲" },
    { k: "白天自由業", w: 10, jobs: ["家管", "自由接案", "網拍賣家", "計程車司機", "攤販"], hours: [[10, 4], [15.5, 4]], len: [40, 120], gap: [1, 2], bank: [3000, 15000], bet: [2, 10], aggr: 0.35, eb: 0.15, bf: 0.03, stop: 0.6, tp: 0.8, pace: [5, 8], rebuy: 0.85, desc: "白天有空檔就上來玩" },
    { k: "午休小玩", w: 17, jobs: ["護理師", "老師", "公務員", "店員", "美髮師"], hours: [[12.5, 1], [22.5, 1.5]], len: [15, 40], gap: [1, 2], bank: [1000, 5000], bet: [1, 4], aggr: 0.25, eb: 0.1, bf: 0, stop: 0.4, tp: 0.4, pace: [4, 7], rebuy: 0.85, desc: "零碎時間玩幾分鐘" }
  ];
  var SUR = "陳林黃張李王吳劉蔡楊許鄭謝郭洪曾邱廖賴周徐蘇葉莊呂江何蕭羅高".split("");
  var GIVEN_M = "志明 建宏 俊傑 家豪 冠宇 承恩 宗翰 柏翰 子翔 彥廷 文雄 國華 信宏 偉誠 品睿 冠廷 嘉偉 明哲 振宇 天佑".split(" ");
  var GIVEN_F = "淑芬 美玲 雅婷 怡君 佳穎 欣怡 詩涵 宜蓁 婉婷 佩珊 惠如 秀英 筱涵 郁婷 心怡 品妤 靜宜 雅雯 曉雯 玉珍".split(" ");
  function ladderIdx(v) { var i = 0; while (i < LADDER.length - 1 && LADDER[i + 1] <= v) i++; return i; }
  function hourTxt(h) { h = ((h % 24) + 24) % 24; return (h < 10 ? "0" : "") + Math.floor(h) + ":" + (h % 1 >= 0.5 ? "30" : "00"); }

  var players = [];
  (function () {
    var r = rng(hash("omniplay-live-players-v1"));
    for (var i = 0; i < N_PLAYERS; i++) {
      var ps = wpick(r, PERSONAS, PERSONAS.map(function (p) { return p.w; }));
      var male = r() < (ps.k === "午休小玩" ? 0.35 : ps.k === "鯨魚大戶" || ps.k === "追高賭徒" ? 0.8 : 0.6);
      var nm = pick(r, SUR) + pick(r, male ? GIVEN_M : GIVEN_F);
      var slots = ps.hours.map(function (h) { return { c: h[0] + uni(r, -h[1] / 2, h[1] / 2), sp: Math.max(0.5, h[1] / 3) }; });
      // 喜好遊戲：2～3 款，第一款最常玩
      var pool = CODES.slice(), fav = [], nFav = 2 + (r() < 0.5 ? 1 : 0);
      while (fav.length < nFav && pool.length) fav.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      var bet = LADDER[ladderIdx(Math.exp(uni(r, Math.log(ps.bet[0]), Math.log(ps.bet[1] + 0.999))))];
      // 資金至少夠押 1000 把起始押注（太少一下就輸光，不像真實玩家）
      var bank = Math.max(bet * 1000, Math.round(Math.exp(uni(r, Math.log(ps.bank[0]), Math.log(ps.bank[1]))) / 100) * 100);
      players.push({
        id: i, name: nm, gender: male ? "男" : "女", job: pick(r, ps.jobs), persona: ps,
        slots: slots, fav: fav, bank: bank, baseBet: bet,
        len: [ps.len[0] * uni(r, 0.9, 1.4), ps.len[1] * uni(r, 0.9, 1.4)],
        twice: ps.hours.length > 1 ? 0.7 : 0.35,   // 同一天第二段上線的機率
        gap: ps.gap, aggr: clamp(ps.aggr + uni(r, -0.1, 0.1), 0, 1),
        hoursTxt: slots.map(function (s) { return hourTxt(s.c - s.sp) + "–" + hourTxt(s.c + s.sp); }).join("、")
      });
    }
  })();

  /* ---------- 模擬 ---------- */
  // 逐把紀錄（欄位分開存）：時間、玩家、遊戲、模式、押注額、實付、贏分、餘額
  var R = { ts: [], pid: [], gi: [], mi: [], bet: [], cost: [], win: [], bal: [] };
  var segs = [];          // 遊玩區段 {pid, gi, s, e}（換遊戲會切段），算在線人數
  var simDay = -1, readyCbs = [], isReady = false;

  function simulate(toDay) {
    R = { ts: [], pid: [], gi: [], mi: [], bet: [], cost: [], win: [], bal: [] };
    segs = [];
    var gIndex = {}; G.forEach(function (g, i) { gIndex[g.code] = i; });
    players.forEach(function (p) {
      var st = { bal: p.bank, bet: p.baseBet, mood: 0.5, next: (function (r) { return r() < 0.75 ? 0 : Math.floor(uni(r, 1, p.gap[1] + 1)); })(rng(hash("first" + p.id))),   // 開張當天多數人會來
        status: "離線", gone: false, spins: 0, wager: 0, paid: 0, deposits: p.bank, sessions: 0, lastSeen: 0, broke: 0, bigWin: 0 };
      p.st = st;
      for (var d = 0; d <= toDay; d++) {
        if (st.gone || d < st.next) continue;
        var r = rng(hash("p" + p.id + "d" + d));
        // 錢輸光後回來＝重新儲值
        if (st.bal < LADDER[0]) {
          st.bal = Math.round(p.bank * uni(r, 0.3, 1) / 100) * 100 || 100; st.deposits += st.bal;
        }
        var si = p.slots.length > 1 && r() < 0.3 ? 1 : 0, slot = p.slots[si];
        var t0 = START + d * DAY + (slot.c + uni(r, -slot.sp, slot.sp)) * 3600e3;
        if (t0 < OPEN) {   // 開張前不玩（不補歷史）；開張當天時段已過的人，4 成會在開張後 1 小時內陸續上線
          if (t0 > OPEN - DAY && r() < 0.4) t0 = OPEN + uni(r, 0.5, 60) * 60e3; else continue;
        }
        var res = session(p, st, r, t0, gIndex);
        st.sessions++;
        // 同一天第二段（例：午休＋晚上；夜貓隔幾小時再上）：玩得開心機率較高
        if (!res.broke && r() < p.twice * (0.6 + st.mood * 0.8)) {
          var s2 = p.slots[p.slots.length > 1 ? 1 - si : 0];
          var t1 = Math.max(res.end + 1800e3, START + d * DAY + (s2.c + (si === 0 && p.slots.length > 1 ? 0 : 3) + uni(r, -s2.sp, s2.sp)) * 3600e3);
          var res2 = session(p, st, r, t1, gIndex);
          st.sessions++;
          res = { broke: res2.broke, net: res.net + res2.net, start: res.start, big: res.big || res2.big, end: res2.end };
        }
        // 下次回來：好玩（贏錢／大獎）→ 隔天；輸很多 → 拉長；輸光 → 依角色決定會不會再儲值回來
        var g = Math.round(uni(r, p.gap[0], p.gap[1]));
        if (res.broke) {
          st.broke++;
          // 第一次輸光一定會再儲值回來；之後依角色決定（流失＝不再上線）
          if (st.broke === 1 || r() < p.persona.rebuy) st.next = d + Math.max(2, g + 1); else { st.gone = true; st.status = "流失"; }
        } else if (res.net > 0 || res.big) st.next = d + (r() < 0.8 ? 1 : g);
        else if (res.net < -0.5 * res.start) st.next = d + Math.ceil(g * 1.5);
        else st.next = d + Math.max(1, g);
        st.mood = 0.5 + (st.mood - 0.5) * 0.5;   // 隔天心情回到常態一半
      }
    });
    // 依時間排序的索引
    var n = R.ts.length, idx = new Array(n);
    for (var i = 0; i < n; i++) idx[i] = i;
    idx.sort(function (a, b) { return R.ts[a] - R.ts[b]; });
    R.order = idx;
  }

  function session(p, st, r, t, gIndex) {
    var ps = p.persona, start = st.bal, planMs = uni(r, p.len[0], p.len[1]) * 60e3, t0 = t;
    var fav = p.fav, gi = gIndex[fav[r() < 0.6 ? 0 : Math.floor(r() * fav.length)]];
    var g = G[gi], mi = 0, lossRun = 0, winRun = 0, big = false, k = 0, segStart = t;
    function chooseMode() {
      var opts = [0], w = [1];
      g.modes.forEach(function (m, i) {
        if (m.eb) { opts.push(i); w.push(ps.eb * (0.6 + st.mood)); }
        if (m.bf && st.bal > st.bet * m.cost * 15) { opts.push(i); w.push(ps.bf * (0.4 + st.mood * 1.2)); }
      });
      w[0] = Math.max(0.05, 1 - w.slice(1).reduce(function (a, b) { return a + b; }, 0));
      mi = wpick(r, opts, w);
    }
    function closeSeg(at) { segs.push({ pid: p.id, gi: gi, s: segStart, e: at }); segStart = at; }
    chooseMode();
    while (true) {
      t += uni(r, ps.pace[0], ps.pace[1]) * 1400 * (g.modes[mi].bf ? 3 : 1);
      var md = g.modes[mi], cost = st.bet * md.cost;
      if (st.bal < cost) {   // 付不起：先退回一般押注，再降注
        if (mi !== 0) { mi = 0; continue; }
        var li = ladderIdx(st.bet);
        while (li > 0 && LADDER[li] > st.bal) li--;
        if (LADDER[li] > st.bal) { closeSeg(t); st.status = "破產"; st.lastSeen = t; return { broke: true, net: st.bal - start, start: start, big: big, end: t }; }
        st.bet = LADDER[li]; continue;
      }
      var m = spinMult(md, r), win = Math.round(cost * m * 100) / 100;
      st.bal = Math.round((st.bal - cost + win) * 100) / 100;
      st.spins++; st.wager += cost; st.paid += win; k++;
      R.ts.push(t); R.pid.push(p.id); R.gi.push(gi); R.mi.push(mi); R.bet.push(st.bet); R.cost.push(cost); R.win.push(win); R.bal.push(st.bal);
      // 心情：贏錢、連贏、大獎上升；輸錢慢慢下降
      if (win > cost) { winRun++; lossRun = 0; st.mood += 0.02 + (winRun >= 3 ? 0.04 : 0); }
      else { lossRun++; winRun = 0; st.mood -= 0.004; }
      if (m >= 20) { st.mood += 0.15; big = true; st.bigWin++; }
      st.mood = clamp(st.mood, 0, 1);
      var li2 = ladderIdx(st.bet);
      // 覺得好玩（大獎或連贏、心情高）→ 加注
      if ((m >= 20 || winRun >= 3) && st.mood > 0.6 && r() < p.aggr * 0.6 && li2 < LADDER.length - 1 && st.bal > LADDER[li2 + 1] * (400 - 300 * p.aggr)) st.bet = LADDER[li2 + 1];   // 越敢衝的人，越不在乎餘額夠不夠
      // 快沒錢 → 可能降注
      else if (st.bal < cost * 25 && li2 > 0 && r() < 0.3) st.bet = LADDER[li2 - 1];
      // 錢很多 → 考慮加注或減注
      else if (k % 30 === 0 && st.bal > cost * 600) {
        var x = r();
        if (x < p.aggr * 0.35 && li2 < LADDER.length - 1) st.bet = LADDER[li2 + 1];
        else if (x > 1 - (1 - p.aggr) * 0.12 && li2 > 0 && st.bet > p.baseBet) st.bet = LADDER[li2 - 1];
      }
      // 連輸太久換一款喜好遊戲
      if (lossRun >= 40 && fav.length > 1 && r() < 0.3) {
        closeSeg(t);
        var cand = fav.filter(function (c) { return gIndex[c] !== gi; });
        gi = gIndex[pick(r, cand)]; g = G[gi]; lossRun = 0; chooseMode();
      } else if (k % 50 === 0) chooseMode();
      // 下線條件：時間到（心情好會多玩）、停損、達標收手
      var el = t - t0;
      if (el > planMs * (0.75 + st.mood * 0.6)) break;
      if (st.bal < start * (1 - ps.stop) && r() < 0.08 * (1 - p.aggr * 0.7)) break;
      if (st.bal > start * (1 + ps.tp) && r() < 0.03 * (1 - p.aggr)) break;
    }
    closeSeg(t); st.status = "離線"; st.lastSeen = t;
    return { broke: false, net: st.bal - start, start: start, big: big, end: t };
  }

  /* ---------- 時間 ---------- */
  function today() { return Math.floor((Date.now() - START) / DAY); }
  function ensure() {
    var d = today();
    if (d !== simDay) { simulate(Math.max(0, d)); simDay = d; }
  }
  var onlineCache = { at: 0, by: {}, total: 0, who: {} };
  function refreshOnline() {
    var now = Date.now(), by = {}, who = {};
    segs.forEach(function (s) { if (s.s <= now && now < s.e) { by[G[s.gi].code] = (by[G[s.gi].code] || 0) + 1; who[s.pid] = s.gi; } });
    onlineCache = { at: now, by: by, total: Object.keys(who).length, who: who };
  }
  function tick() {
    ensure(); refreshOnline();
    document.dispatchEvent(new CustomEvent("livesim"));
  }

  /* ---------- 紀錄查詢、匯出 ---------- */
  function fmtT(ts) { var d = new Date(ts + 8 * 3600e3); return d.toISOString().slice(0, 19).replace("T", " "); }
  function money(x) { return (Math.round(x * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 }); }
  function filtered(f) {
    var now = Date.now(), out = [], o = R.order;
    var d0 = f.date ? Date.parse(f.date + "T00:00:00+08:00") : 0, d1 = d0 ? d0 + DAY : 0;
    for (var j = 0; j < o.length; j++) {
      var i = o[j];
      if (R.ts[i] > now) break;
      if (f.pid !== "" && f.pid != null && R.pid[i] !== +f.pid) continue;
      if (f.gi !== "" && f.gi != null && R.gi[i] !== +f.gi) continue;
      if (f.mode && G[R.gi[i]].modes[R.mi[i]].name !== f.mode) continue;
      if (d0 && (R.ts[i] < d0 || R.ts[i] >= d1)) continue;
      if (f.minx && R.win[i] < R.cost[i] * f.minx) continue;
      out.push(i);
    }
    return out;
  }
  function csv(rows) {
    var head = "時間,玩家ID,玩家,遊戲,版本,押注模式,押注額,實付金額,贏分,倍數,餘額\n";
    return "﻿" + head + rows.map(function (i) {
      var g = G[R.gi[i]], p = players[R.pid[i]];
      return [fmtT(R.ts[i]), "P" + (p.id + 1), p.name, g.code + " " + g.name, g.ver, g.modes[R.mi[i]].name, R.bet[i], R.cost[i], R.win[i], (R.win[i] / R.cost[i]).toFixed(2), R.bal[i]].join(",");
    }).join("\n");
  }
  function download(name, text) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ---------- 模擬頁（大廳 #sim） ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var mountEl = null, F = { pid: "", gi: "", mode: "", date: "", minx: 0 };
  function stats(from) {
    var now = Date.now(), s = { n: 0, w: 0, p: 0, byG: {} };
    for (var j = R.order.length - 1; j >= 0; j--) {
      var i = R.order[j];
      if (R.ts[i] > now) continue;
      if (R.ts[i] < from) break;
      s.n++; s.w += R.cost[i]; s.p += R.win[i];
      var b = s.byG[R.gi[i]] || (s.byG[R.gi[i]] = { n: 0, w: 0, p: 0 }); b.n++; b.w += R.cost[i]; b.p += R.win[i];
    }
    return s;
  }
  function pstats() {   // 截至現在的玩家累計（今天未來的局數不算）
    var now = Date.now(), ps = players.map(function () { return { n: 0, w: 0, p: 0, bal: null, last: 0 }; });
    for (var j = 0; j < R.order.length; j++) {
      var i = R.order[j]; if (R.ts[i] > now) break;
      var x = ps[R.pid[i]]; x.n++; x.w += R.cost[i]; x.p += R.win[i]; x.bal = R.bal[i]; x.last = R.ts[i];
    }
    return ps;
  }
  function kpi(t, v, sub) { return '<div class="ls-kpi"><span>' + t + '</span><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
  function pct(a, b) { return b ? (a / b * 100).toFixed(2) + "%" : "—"; }

  var lastSeenTs = 0;
  function render() {
    if (!mountEl) return;
    if (!mountEl.querySelector("#ls-live")) {   // 固定的骨架只建一次（篩選條件不會被重設）
      mountEl.innerHTML =
        '<div id="ls-live"></div>' +
        '<h2 class="ls-h">逐把紀錄 <small>每 5 秒更新，新的局數會亮一下</small></h2>' +
        '<div class="ls-f">' +
          '<select id="ls-p"><option value="">全部玩家</option>' + players.map(function (p, i) { return '<option value="' + i + '">P' + (i + 1) + ' ' + esc(p.name) + '</option>'; }).join("") + '</select>' +
          '<select id="ls-g"><option value="">全部遊戲</option>' + G.map(function (g, i) { return '<option value="' + i + '">' + esc(g.code + " " + g.name) + '</option>'; }).join("") + '</select>' +
          '<select id="ls-m"><option value="">全部模式</option><option>一般押注</option><option>額外押注</option><option>額外押注 2</option><option>購買免費遊戲</option></select>' +
          '<input id="ls-d" type="date" min="2026-12-18">' +
          '<select id="ls-x"><option value="0">全部贏分</option><option value="1">贏分 ≥ 1x</option><option value="10">≥ 10x</option><option value="50">≥ 50x</option><option value="100">≥ 100x</option><option value="500">≥ 500x</option></select>' +
          '<button id="ls-csv" type="button">⬇ 匯出 CSV</button>' +
        '</div><div id="ls-rec"></div>';
      ["p", "g", "m", "d", "x"].forEach(function (k) {
        mountEl.querySelector("#ls-" + k).addEventListener("change", function () { readF(); renderRec(); });
      });
      mountEl.querySelector("#ls-csv").addEventListener("click", function () {
        download("上線情境模擬_逐把紀錄_" + fmtT(Date.now()).slice(0, 10) + ".csv", csv(filtered(F)));
      });
    }
    ["p", "g", "m", "d", "x"].forEach(function (k) { mountEl.querySelector("#ls-" + k).value = { p: F.pid, g: F.gi, m: F.mode, d: F.date, x: String(F.minx) }[k]; });
    renderLive(); renderRec();
  }
  function readF() {
    F = { pid: mountEl.querySelector("#ls-p").value, gi: mountEl.querySelector("#ls-g").value, mode: mountEl.querySelector("#ls-m").value, date: mountEl.querySelector("#ls-d").value, minx: +mountEl.querySelector("#ls-x").value };
  }
  function renderLive() {
    var now = Date.now(), d0 = START + today() * DAY, td = stats(d0), all = stats(OPEN), ps = pstats();
    var broke = ps.filter(function (x, i) { return x.bal != null && x.bal < LADDER[0] && !(i in onlineCache.who); }).length;
    var html =
      '<h1 class="lb-ttl">📈 上線情境模擬<small>100 名虛擬玩家｜只玩已上線遊戲最新版｜' + fmtT(now).slice(0, 19) + '</small></h1>' +
      '<p class="ls-desc">平台 ' + fmtT(OPEN).slice(0, 16) + ' 開張，玩家照自己的上線時段一把一把即時玩（不補過去資料）。每局輸贏從各遊戲 Record 報表（Card-On 正式驗證）的倍率分布抽樣；玩家會依輸贏調整押注、遊玩時間與回訪頻率。</p>' +
      '<div class="ls-kpis">' +
        kpi("現在在線", '<i class="dot"></i>' + onlineCache.total + " 人") +
        kpi("今日局數", td.n.toLocaleString()) +
        kpi("今日押注", money(td.w)) + kpi("今日派彩", money(td.p)) +
        kpi("今日 RTP", pct(td.p, td.w)) +
        kpi("開張至今 RTP", pct(all.p, all.w), all.n.toLocaleString() + " 局") +
        kpi("目前沒錢", broke + " 人") +
      '</div>' +
      '<h2 class="ls-h">遊戲</h2><div class="ls-tw"><table class="ls-t"><thead><tr><th>遊戲</th><th>版本</th><th>模式</th><th class="r">在線</th><th class="r">今日局數</th><th class="r">今日 RTP</th><th class="r">累計局數</th><th class="r">累計 RTP</th><th class="r">報表 RTP</th></tr></thead><tbody>' +
      G.map(function (g, i) {
        var a = all.byG[i] || { n: 0, w: 0, p: 0 }, b = td.byG[i] || { n: 0, w: 0, p: 0 };
        return '<tr data-gi="' + i + '"><td><b>' + esc(g.code + " " + g.name) + '</b></td><td>' + esc(g.ver) + '</td><td>' + esc(g.modes.map(function (m) { return m.name; }).join("／")) + '</td>' +
          '<td class="r">' + (onlineCache.by[g.code] || 0) + '</td><td class="r">' + b.n.toLocaleString() + '</td><td class="r">' + pct(b.p, b.w) + '</td>' +
          '<td class="r">' + a.n.toLocaleString() + '</td><td class="r">' + pct(a.p, a.w) + '</td><td class="r">' + esc(g.modes.map(function (m) { return (m.rtp * 100).toFixed(2) + "%"; }).join("／")) + '</td></tr>';
      }).join("") + '</tbody></table></div>' +
      '<h2 class="ls-h">玩家 <small>點一列看該玩家的逐把紀錄</small></h2><div class="ls-tw ls-scroll"><table class="ls-t"><thead><tr><th>玩家</th><th>性別</th><th>職業</th><th>角色設定</th><th>上線時段</th><th>喜好遊戲</th><th class="r">起始押注</th><th class="r">初始資金</th><th class="r">回訪(天)</th><th>狀態</th><th class="r">局數</th><th class="r">目前餘額</th><th class="r">淨輸贏</th></tr></thead><tbody>' +
      players.map(function (p, i) {
        var x = ps[i], on = i in onlineCache.who, net = x.p - x.w;
        var status = on ? '<span class="on">● 在玩 ' + esc(G[onlineCache.who[i]].name) + '</span>' : x.n === 0 ? "尚未上線" : (p.st.gone && p.st.lastSeen <= now) ? "流失" : x.bal < LADDER[0] ? "沒錢" : "離線";
        return '<tr class="pr" data-pid="' + i + '"><td><b>P' + (i + 1) + ' ' + esc(p.name) + '</b></td><td>' + p.gender + '</td><td>' + esc(p.job) + '</td><td title="' + esc(p.persona.desc) + '">' + esc(p.persona.k) + '</td>' +
          '<td>' + esc(p.hoursTxt) + '</td><td>' + esc(p.fav.map(function (c) { return GAMES[c].folder.replace(/^[A-Za-z0-9]+_/, ""); }).join("、")) + '</td>' +
          '<td class="r">' + p.baseBet + '</td><td class="r">' + money(p.bank) + '</td><td class="r">' + p.gap[0] + '–' + p.gap[1] + '</td><td>' + status + '</td>' +
          '<td class="r">' + x.n.toLocaleString() + '</td><td class="r">' + (x.bal == null ? money(p.bank) : money(x.bal)) + '</td><td class="r ' + (net >= 0 ? "pos" : "neg") + '">' + (x.n ? money(net) : "—") + '</td></tr>';
      }).join("") + '</tbody></table></div>';
    var live = mountEl.querySelector("#ls-live"), keep = live.querySelector(".ls-scroll"), sc = keep ? keep.scrollTop : 0;
    live.innerHTML = html;
    var nk = live.querySelector(".ls-scroll"); if (nk) nk.scrollTop = sc;
  }
  function renderRec() {
    var rows = filtered(F), show = rows.slice(-300).reverse(), w = 0, p = 0;
    rows.forEach(function (i) { w += R.cost[i]; p += R.win[i]; });
    mountEl.querySelector("#ls-rec").innerHTML =
      '<div class="ls-sum">符合 ' + rows.length.toLocaleString() + ' 局｜押注 ' + money(w) + '｜派彩 ' + money(p) + '｜RTP ' + pct(p, w) + (rows.length > 300 ? '｜下表只列最新 300 局，完整請匯出 CSV' : '') + '</div>' +
      '<div class="ls-tw"><table class="ls-t"><thead><tr><th>下注時間</th><th>玩家</th><th>遊戲</th><th>押注模式</th><th class="r">押注額</th><th class="r">實付</th><th class="r">贏分</th><th class="r">倍數</th><th class="r">餘額</th></tr></thead><tbody>' +
      (show.map(function (i) {
        var g = G[R.gi[i]], x = R.win[i] / R.cost[i];
        var cls = (x >= 50 ? "big " : "") + (lastSeenTs && R.ts[i] > lastSeenTs ? "new" : "");
        return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + fmtT(R.ts[i]) + '</td><td>P' + (R.pid[i] + 1) + ' ' + esc(players[R.pid[i]].name) + '</td><td>' + esc(g.name) + '</td><td>' + esc(g.modes[R.mi[i]].name) + '</td>' +
          '<td class="r">' + money(R.bet[i]) + '</td><td class="r">' + money(R.cost[i]) + '</td><td class="r ' + (R.win[i] > R.cost[i] ? "pos" : "") + '">' + money(R.win[i]) + '</td><td class="r">' + x.toFixed(2) + 'x</td><td class="r">' + money(R.bal[i]) + '</td></tr>';
      }).join("") || '<tr><td colspan="9" class="ls-none">' + (Date.now() < OPEN ? "平台尚未開張" : "還沒有符合的紀錄（玩家上線後會一把一把出現）") + '</td></tr>') + '</tbody></table></div>';
    if (rows.length) lastSeenTs = R.ts[rows[rows.length - 1]];
  }
  function mount(el) {
    mountEl = el;
    if (el) { lastSeenTs = 0; render(); }
  }
  document.addEventListener("click", function (e) {
    var tr = e.target.closest && e.target.closest("#lb-sim tr.pr");
    if (!tr) return;
    F = { pid: tr.getAttribute("data-pid"), gi: "", mode: "", date: "", minx: 0 };
    lastSeenTs = 0; render();
    var rec = document.getElementById("ls-rec"); if (rec) rec.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ---------- 啟動：模擬一次，之後每 5 秒更新（在線人數、新的局數） ---------- */
  if (!/[?&]cat=games(&|$)/.test((window.location && location.search) || "")) return api();   // 只有遊戲總覽需要
  setTimeout(function () {
    tick(); isReady = true;
    readyCbs.forEach(function (f) { f(); }); readyCbs = [];
    setInterval(function () { tick(); if (mountEl && mountEl.offsetParent) render(); }, 5000);
  }, 0);

  return api();
  function api() { return {
    ready: function (cb) { if (isReady) cb(); else readyCbs.push(cb); },
    isLive: function (code) { return !!GAMES[code]; },
    online: function (code) { return GAMES[code] ? (onlineCache.by[code] || 0) : null; },
    totalOnline: function () { return onlineCache.total; },
    mount: mount,
    _debug: function () { return { R: R, segs: segs, players: players, G: G, simulate: simulate, today: today, refresh: function () { ensure(); refreshOnline(); return onlineCache; } }; }
  }; }
})();
