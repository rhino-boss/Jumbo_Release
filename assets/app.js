/* ============================================================
   Omniplay — 共用資料載入與卡片渲染（index.html 與 all.html）

   2026-12-08：rhino-boss/Jumbo 改私人，公開檔由 tools/sync_content.py 從 工作區 複製到本 repo content/（路徑同 工作區）。
   2026-12-09：Jumbo_Demo 併回本 repo，Demo 與 game_rule／report 同在 content/專案開發/Slots/<遊戲>/。
   Demogame 清單取自 Slots 子樹：
     Demogame  ← Slots/<代號_名稱>/
     遊戲發想   ← Slots/遊戲庫/遊戲發想/<遊戲名>/（沒有 Game ID 的發想中遊戲）
     克隆遊戲   ← 只在私人版：assets/private_games.js（tools/sync_games.py 產生；2026-12-29 使用者：不上公開站）
     （2026-12-01：Jumbo 把 Slots/其他/其他遊戲 搬到 Slots/遊戲庫、Slots/其他 改名 Slots/共用資料）
     競品分析   ← 競品分析/report_*.html
     其他報告／常用連結 ← catalog.js（手動）

   GitHub API 只用 2 次（未登入限每小時 60 次，且依對外 IP 計算，
   辦公室共用一個 IP 時是全辦公室一起分）：
     /git/trees/main:Slots?recursive=1   1 次  一次取回整棵 Slots 子樹
     /contents/競品分析                   1 次  列出競品報告
   其餘（game_rule.md、修改紀錄.md、version_manifest.js、
   競品分析的 README.md）都是同源的 Pages 靜態檔，不吃額度。
   額度用完時的降級行為見 loadGames 的 catch。
   ============================================================ */
window.Omni = (function () {
  /* ── 來源路徑：Jumbo repo 若又改結構，只要改這幾行（SLOTS_PATH／ANALYSIS_PATH／下方 SPEC_PATH）──
     2026-09-08：repo 拿掉了 Project/ 這一層，
     Project/Slots → Slots、Project/競品分析 → 競品分析。 */
  var OWNER = "rhino-boss";
  var REPO = "Jumbo_Release";
  var CONTENT = "content/";                // 2026-12-08：同步進來的公開檔都在 content/ 底下
  var SLOTS_PATH = CONTENT + "專案開發/Slots";
  var ANALYSIS_PATH = CONTENT + "其他任務/競品分析";

  var PAGES_BASE = "https://" + OWNER + ".github.io/" + REPO;
  var API_BASE = "https://api.github.com/repos/" + OWNER + "/" + REPO;
  var BLOB_BASE = "https://github.com/" + OWNER + "/" + REPO + "/blob/main";

  // 路徑要逐段編碼（中文段落必須 encode，斜線不能被 encode）
  function encPath(p) {
    return p.split("/").map(encodeURIComponent).join("/");
  }
  var DEMO_PAGES = PAGES_BASE + "/" + encPath(SLOTS_PATH);   // Demo 與資料同一棵 Slots 樹
  var COVER_BASE = DEMO_PAGES + "/" + encPath("共用資料/遊戲資源");
  var ANALYSIS_API = API_BASE + "/contents/" + encPath(ANALYSIS_PATH);
  var ANALYSIS_BASE = PAGES_BASE + "/" + encPath(ANALYSIS_PATH);
  var SPEC_PATH = CONTENT + "專案開發/專案需知";     // 規範網頁版
  var SPEC_API = API_BASE + "/contents/" + encPath(SPEC_PATH);
  var SPEC_URL = PAGES_BASE + "/" + encPath(SPEC_PATH) + "/specification_igaming.html";   // Slot 遊戲共用的開發規範

  var CAT_LABEL = { demo: "正式專案", idea: "遊戲發想", analysis: "競品分析", spec: "專案須知", report: "其他", links: "常用連結" };

  var notes = [];

  /* ── 私人版（工作區/專案開發/文件總覽，2026-12-09 使用者）──
     assets/private_docs.js（tools/sync_docs.py 產生）只在私人版有；Jumbo_release 同步時不複製、script 行也拿掉。
     有它時：顯示開發規範區、報告多「設計討論」分頁，兩者都連 文件總覽/docs/ 的副本；
     catalog.js 的 content/… 相對網址（公開站路徑）改連公開站。 */
  var PRIV = window.PRIVATE_DOCS || null;
  var PRIVATE = !!PRIV;
  // 私人版網站根目錄（由 app.js 自己的網址推回），給 docs/ 連結用
  var SITE_ROOT = ((document.currentScript && document.currentScript.src) || "").replace(/assets\/app\.js.*$/, "");
  /* 遊戲連結的根目錄（2026-12-30 使用者：地端改完 Demo，從地端大廳點進去就要是最新的，不能等副本同步）：
     從本機原稿開（file:// 或 localhost，路徑在 對外文件/宏羲工作的地方/）→ 直接連 ../../Slots/ 的工作檔，改完立刻生效；
     其他地方（內網站的複本）→ 連 docs/遊戲區/ 的副本（tools/sync_games.py 複製）。 */
  var LOCAL_SRC = /^(file:|https?:\/\/(localhost|127\.0\.0\.1)[:\/])/.test(SITE_ROOT) &&
    /\/對外文件\/宏羲工作的地方\/$/.test((function () { try { return decodeURIComponent(SITE_ROOT); } catch (e) { return SITE_ROOT; } })());
  var GAME_ROOT = LOCAL_SRC ? SITE_ROOT + "../../Slots/" : SITE_ROOT + "docs/" + encodeURIComponent("遊戲區") + "/";
  // 私人版：公開站網址若在 docs/ 有副本（private_docs.js 的 map：來源路徑 → docs 路徑）就改連本機（2026-12-10 使用者）
  function localUrl(url) {
    if (!PRIVATE || !PRIV.map || !url) return url;
    var u = url.split("?")[0], pre = PAGES_BASE + "/" + CONTENT, rel;
    if (u.indexOf(pre) === 0) rel = u.slice(pre.length);
    else if (u.indexOf(CONTENT) === 0) rel = u.slice(CONTENT.length);
    else return url;
    try { rel = decodeURIComponent(rel); } catch (e) { return url; }
    var d = PRIV.map[rel];
    return d ? SITE_ROOT + "docs/" + encPath(d) : url;
  }
  if (PRIVATE) {
    window.CATALOG = window.CATALOG || [];
    window.CATALOG.forEach(function (c) {
      if (!c.url || !/^content\//.test(c.url)) return;
      var loc = localUrl(c.url);
      c.url = loc !== c.url ? loc : PAGES_BASE + "/" + c.url;
    });
    (PRIV.reports || []).forEach(function (r) {
      // 標籤由 sync_docs.py 給：數據分析_* 標「數據」、其餘標「正式」、額外單頁不標（2026-12-10 使用者）
      var tag = r.tag != null ? r.tag : /^數據分析_/.test(r.path.split("/").pop()) ? "數據" : "";
      window.CATALOG.push({ title: r.title, url: "docs/" + encPath(r.path), cat: "report", game: tag, tags: tag ? [tag] : [], desc: r.desc || "", date: r.date || "" });
    });
    var showPrivate = function () { document.querySelectorAll("[data-private]").forEach(function (el) { el.style.display = ""; }); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showPrivate); else showPrivate();
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function isExternal(u) { return /^https?:\/\//i.test(u || ""); }

  /* 未登入的 GitHub API 是每小時 60 次、且依「對外 IP」計算 —
     辦公室共用一個 IP 時很容易用完，所以把額度用盡單獨標成一種錯誤，
     才能給使用者看得懂的訊息，而不是一片空白。 */
  function fetchJson(url) {
    return fetch(url, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (res) {
        if (res.status === 403 || res.status === 429) {
          var e = new Error("GitHub API 額度用完（每小時 60 次，同一 IP 共用）");
          e.rateLimited = true;
          throw e;
        }
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      });
  }
  /* Pages 的 CDN 會把 README 快取約 10 分鐘，但 contents API 是即時的 ——
     剛推完的那幾分鐘，HTML 已經列出來、README 還是舊的，就會冒出「README 未列出」。
     掛一個每分鐘換一次的參數，讓 README 跟著檔案清單一起新。 */
  function bust() { return "?t=" + Math.floor(Date.now() / 60000); }
  function fetchText(url) {
    return fetch(url).then(function (r) { return r.ok ? r.text() : ""; })
      .catch(function () { return ""; });
  }

  /* ---------- 遊戲類型：統一成 Cluster Pay / Pay Anywhere / N Ways / N Lines ----------
     判定依序看 game_rule.md 的「遊戲類型」「中獎方式」，Ways / Lines 的數字取自
     「最小 / 最大 Ways」或中獎方式裡的線數；額外特色（Cascade 等）接在後面。
     邏輯與 Cworld/studio/demogame 的 normalizePlay 相同。                        */
  function normalizePlay(type, winWay, waysCell) {
    var all = type + " " + winWay + " " + waysCell;
    var fmt = function (n) { return Number(n).toLocaleString("en-US"); };

    var mech = "";
    if (/cluster/i.test(all)) {
      mech = "Cluster Pay";
    } else if (/count\s*anywhere|pay\s*anywhere|全盤面|整個盤面/i.test(all)) {
      mech = "Pay Anywhere";
    } else if (/megaways|ways|way\s*game/i.test(all)) {
      var nums = (waysCell.match(/[\d,]{3,}/g) || [])
        .map(function (s) { return Number(s.replace(/,/g, "")); }).filter(Boolean);
      if (nums.length >= 2) mech = fmt(Math.min.apply(null, nums)) + "–" + fmt(Math.max.apply(null, nums)) + " Ways";
      else if (nums.length === 1) mech = fmt(nums[0]) + " Ways";
      else mech = "Ways";
    } else {
      var ln = all.match(/(\d+)\s*(?:line|lines|線|條線)/i);
      if (ln) mech = ln[1] + " Lines";
    }
    if (!mech) return type ? (/op\s*jackpot/i.test(type) ? type : type + " / OP Jackpot") : "OP Jackpot";

    var extras = type.split(/\s*\/\s*|\s+[-–—]\s+/).map(function (s) { return s.trim(); })
      .filter(function (s) {
        return s && !/^video\s*slot$/i.test(s)
          && !/^cluster\s*pays?$/i.test(s)
          && !/^count\s*anywhere$/i.test(s)
          && !/^pay\s*anywhere$/i.test(s)
          && !/^[\d,\s–—-]*ways?$/i.test(s)
          && !/^[\d,\s–—-]*lines?$/i.test(s)
          && !/^[\d,–—-]+$/.test(s);
      });

    var seen = {};
    var parts = [mech].concat(extras).filter(function (s) {
      var k = s.toLowerCase().replace(/[\s,]/g, "");
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });
    // 所有遊戲都接 OP Jackpot：規則書沒寫的也補在最後
    if (!seen["opjackpot"]) parts.push("OP Jackpot");
    return parts.join(" / ");
  }

  function parseFolderName(name) {
    var m = name.match(/^([A-Za-z0-9]+)_(.+)$/);
    return m ? { id: m[1], name: m[2] } : { id: "", name: name };
  }

  /* game_rule.md 的表格列：| 遊戲類型 | Video Slot - 1,024 Ways / Cascade |
     另外抓「> 撰寫日期：2026-08-11」——
     沒有 修改紀錄.md 的遊戲就靠它當文件日期（見 fetchLogDate 上方說明）。 */
  function fetchPlay(gameBase, ruleName) {
    return fetchText(gameBase + "/" + encodeURIComponent(ruleName || "game_rule.md")).then(function (text) {
      if (!text) return { play: "", hasRule: false, docDate: 0 };
      var cell = function (label) {
        var m = text.match(new RegExp("\\|\\s*" + label + "\\s*\\|([^|\\n]*)\\|"));
        var v = m ? m[1].trim().replace(/^`|`$/g, "") : "";
        return (!v || v === "-") ? "" : v;
      };
      var d = text.match(/撰寫日期[：:]\s*(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      return {
        play: normalizePlay(cell("遊戲類型"), cell("中獎方式"), cell("最小 / 最大 Ways")),
        hasRule: true,
        docDate: d ? Date.UTC(+d[1], +d[2] - 1, +d[3]) : 0
      };
    });
  }

  // 版本號＝Versions/version_manifest.js 的 current，沒有就取 versions[] 裡最大的
  function cmpVersion(a, b) {
    var pa = a.split(".").map(Number), pb = b.split(".").map(Number);
    for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
      var d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  }
  function fetchVersion(gameBase) {
    return fetchText(gameBase + "/Versions/version_manifest.js").then(function (text) {
      if (!text) return "";
      var cur = text.match(/["']?current["']?\s*:\s*["']([\d.]+)["']/);
      if (cur) return cur[1];
      var all = [];
      var re = /["']?version["']?\s*:\s*["']([\d.]+)["']/g, m;
      while ((m = re.exec(text))) all.push(m[1]);
      return all.length ? all.sort(cmpVersion).pop() : "";
    });
  }

  var rateLimited = false;   // 一旦碰到額度上限就別再打，省下後續必然失敗的請求

  /* 文件日期＝這款遊戲的文件裡能找到的最新日期，取捨順序：
       1. 修改紀錄.md 最上面的「## YYYY-MM-DD」（真正的最後更新，但不是每款都有）
       2. game_rule.md 的「> 撰寫日期：YYYY-MM-DD」（每款都有，但只是初次撰寫日）
     兩者都是同源的 Pages 靜態檔，不吃 API 額度 —— 原本改用
     /commits?path=<資料夾> 拿 commit 時間雖然精準，但每款 1 次、
     未登入額度每小時 60 次又依對外 IP 計算，全辦公室共用時很容易用完。 */
  function parseLogDate(text) {
    if (!text || /^\s*</.test(text)) return 0;      // 404 頁會是 HTML
    var best = 0, re = /^##\s*(\d{4})-(\d{1,2})-(\d{1,2})/gm, m;
    while ((m = re.exec(text))) {
      var ts = Date.UTC(+m[1], +m[2] - 1, +m[3]);
      if (ts > best) best = ts;
    }
    return best;
  }
  function fetchLogDate(gameBase, hasLog) {
    if (!hasLog) return Promise.resolve(0);
    return fetchText(gameBase + "/" + encodeURIComponent("修改紀錄") + ".md")
      .then(parseLogDate);
  }

  /* 調性最後編輯日期＝Demo index.html 的 window.DEMOGAME_LAST_TUNING = "YYYY-MM-DD HH:MM"（台北時間）。
     2026-11-30 使用者：Demogame 依它排序（新增市場區域也算改了調性）。
     它寫在檔案最後幾十行，只抓結尾 24KB（同源 Pages 靜態檔，不吃 API 額度；伺服器不支援 Range 時就是整檔）。 */
  function parseTuning(text) {
    var m = String(text || "").match(/DEMOGAME_LAST_TUNING\s*=\s*["'](\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], (+m[4] || 0) - 8, +m[5] || 0) : 0;
  }
  function fetchTuning(gameBase, hasDemoPage) {
    if (!hasDemoPage) return Promise.resolve(0);
    var url = gameBase + "/index.html";
    var whole = function () {
      return fetch(url).then(function (r) { return r.ok ? r.text() : ""; }).then(parseTuning).catch(function () { return 0; });
    };
    // 「bytes=-N」不是 CORS 簡單請求，跨網域開（例如本機預覽）會被預檢擋掉 → 退回抓整檔
    return fetch(url, { headers: { Range: "bytes=-24576" } })
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (t) { var ts = parseTuning(t); return ts || whole(); })
      .catch(whole);
  }
  function inProgress(id) {
    return !!id && (window.IN_PROGRESS || []).indexOf(id) !== -1;
  }

  /* 文件裡沒寫日期時，退而求其次用「資料夾最後一次 commit 的日期」。
     每款只打一次 API，結果快取 24 小時（未登入額度是每小時 60 次）。 */
  var CDATE_KEY = "omniplay-commit-dates";
  var CDATE_TTL = 24 * 60 * 60 * 1000;
  var cdateCache = (function () {
    try {
      var c = JSON.parse(localStorage.getItem(CDATE_KEY) || "{}");
      return (Date.now() - (c.at || 0) < CDATE_TTL) ? (c.map || {}) : {};
    } catch (e) { return {}; }
  })();
  function saveCommitDates() {
    try { localStorage.setItem(CDATE_KEY, JSON.stringify({ at: Date.now(), map: cdateCache })); }
    catch (e) {}
  }
  function fetchCommitDate(folder) {
    if (folder in cdateCache) return Promise.resolve(cdateCache[folder]);
    var url = API_BASE + "/commits?path=" + encodeURIComponent(SLOTS_PATH + "/" + folder) +
              "&per_page=1";
    return fetch(url, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (arr) {
        var iso = arr && arr[0] && arr[0].commit && arr[0].commit.committer &&
                  arr[0].commit.committer.date;
        var ts = iso ? Date.parse(iso) || 0 : 0;
        cdateCache[folder] = ts;
        saveCommitDates();
        return ts;
      })
      .catch(function () { return 0; });
  }

  /* 最後一次成功掃到的遊戲清單。API 額度用完時拿它頂著，
     總比讓整個 Demogame 區變空白好。 */
  var LIST_KEY = "omniplay-games-v4";   // 2026-12-16 加 href（私人版連本機 Demo），換 key 丟掉舊快取
  var LIST_TTL = 24 * 60 * 60 * 1000;
  function saveGameList(games) {
    try { localStorage.setItem(LIST_KEY, JSON.stringify({ at: Date.now(), games: games })); }
    catch (e) {}
  }
  function cachedGameList() {
    try {
      var c = JSON.parse(localStorage.getItem(LIST_KEY) || "{}");
      if (!c.games || !c.games.length) return null;
      if (Date.now() - (c.at || 0) > LIST_TTL) return null;
      return c.games;
    } catch (e) { return null; }
  }

  /* ---------- Demogame ---------- */
  /* 直接用 <branch>:<path> 形式的 tree ref 一次取回整棵 Slots 子樹（1 次 API）。
     萬一這個寫法失效，退回「列出 SLOTS_PATH 的上一層拿 sha、再取 tree」的兩次呼叫。 */
  function fetchSlotsTree() {
    var ref = encodeURIComponent("main:" + SLOTS_PATH);
    return fetchJson(API_BASE + "/git/trees/" + ref + "?recursive=1")
      .catch(function (e) {
        if (e && e.rateLimited) throw e;
        var seg = SLOTS_PATH.split("/");
        var leaf = seg.pop();
        var parent = seg.length ? "/" + encPath(seg.join("/")) : "";
        return fetchJson(API_BASE + "/contents" + parent).then(function (list) {
          var slots = list.filter(function (i) { return i.type === "dir" && i.name === leaf; })[0];
          if (!slots) throw new Error("找不到 " + SLOTS_PATH + " 目錄");
          return fetchJson(API_BASE + "/git/trees/" + slots.sha + "?recursive=1");
        });
      });
  }

  function loadGames() {
    return fetchSlotsTree()
      .then(function (tree) {
        if (tree.truncated) notes.push("GitHub 目錄樹過大被截斷，Demogame 清單可能不完整");
        var nodes = tree.tree || [];

        /* 整棵樹已經在手上，所以 demo／版本檔／封面圖在不在都直接從樹判斷，
           不必先打再看 404 — 省下多餘請求，也不會在 console 留紅字。
           key 一律是「遊戲資料夾相對 Slots 的路徑」（發想遊戲帶 遊戲發想/ 前綴）。 */
        var hasDemo = {}, hasManifest = {}, hasCover = {}, hasLog = {}, numReport = {}, ruleFile = {};
        nodes.forEach(function (n) {
          var m = n.path.match(/^(.+)\/index\.html$/);
          if (m) { hasDemo[m[1]] = true; return; }
          m = n.path.match(/^(.+)\/Versions\/version_manifest\.js$/);
          if (m) { hasManifest[m[1]] = true; return; }
          m = n.path.match(/^(.+)\/修改紀錄\.md$/);
          if (m) { hasLog[m[1]] = true; return; }
          m = n.path.match(/^(.+)\/(game_rule[^/]*\.md)$/);
          if (m && !/\/Versions\//.test(m[1])) { if (!ruleFile[m[1]] || m[2] === "game_rule.md") ruleFile[m[1]] = m[2]; return; }
          // 數值報告：專案根目錄 report.html（2026-11-03 起的規範位置）優先；
          // 沒有才退回舊位置 其他/數值報告*.html（多份時取檔名排序最後的）。值存相對遊戲資料夾的路徑
          m = n.path.match(/^(.+)\/report\.html$/);
          if (m && !/\/Versions\//.test(m[1])) { numReport[m[1]] = "report.html"; return; }
          m = n.path.match(/^(.+)\/其他\/(數值報告[^/]*\.html)$/);
          if (m) { var old = "其他/" + m[2]; if (numReport[m[1]] !== "report.html" && (!numReport[m[1]] || old > numReport[m[1]])) numReport[m[1]] = old; return; }
          m = n.path.match(/遊戲資源\/([A-Za-z0-9]+)\.png$/);
          if (m) hasCover[m[1]] = true;
        });
        // 有封面圖但不想用（改顯示 emoji 佔位）的遊戲（2026-12-18 使用者：彩罐熱舞 收集版）
        ["H051"].forEach(function (id) { delete hasCover[id]; });

        /* 三種遊戲資料夾：
             頂層 代號_名稱               → 正式專案（有代號的一律算正式專案）
             遊戲庫/遊戲發想/<遊戲名>   → 沒有 Game ID＝發想中的遊戲
             遊戲庫/克隆遊戲/<遊戲名>   → 克隆遊戲（只在完整頁列） */
        var CODE_RE = /^[A-Za-z0-9]+_[^/]+$/;
        var IDEA_RE = /^遊戲庫\/遊戲發想\/[^/]+$/;
        var CLONE_RE = /^遊戲庫\/克隆遊戲\/[^/]+$/;
        // 不列在入口頁的遊戲資料夾（實驗分支、暫存副本等）
        var HIDE_FOLDERS = ["H045_超級鑽石_2"];
        var seenFolder = {};
        var folders = nodes.filter(function (n) {
          if (n.type !== "tree" || HIDE_FOLDERS.indexOf(n.path) !== -1 || seenFolder[n.path]) return false;
          seenFolder[n.path] = true;
          if (CODE_RE.test(n.path)) return true;
          // 遊戲發想／克隆遊戲：要有 Demo（index.html）或 game_rule 才算遊戲（2026-12-04：「提案」資料夾只有簡報，不列）
          return (IDEA_RE.test(n.path) || CLONE_RE.test(n.path)) && !!(hasDemo[n.path] || ruleFile[n.path]);
        }).map(function (n) { return n.path; });

        // 全部都是同源的 Pages 靜態檔，可以一次平行抓完，不吃 API 額度
        return Promise.all(folders.map(function (folder) {
          var gameBase = PAGES_BASE + "/" + encPath(SLOTS_PATH + "/" + folder);   // 資料（game_rule、修改紀錄、報告）
          var demoBase = DEMO_PAGES + "/" + encPath(folder);                       // Demo
          return Promise.all([
            ruleFile[folder] ? fetchPlay(gameBase, ruleFile[folder]) : Promise.resolve({ play: "", hasRule: false, docDate: 0 }),
            hasManifest[folder] ? fetchVersion(demoBase) : Promise.resolve(""),
            fetchLogDate(gameBase, hasLog[folder]),
            fetchTuning(demoBase, hasDemo[folder])
          ]);
        })).then(function (statics) {
          return folders.map(function (folder, i) {
            var idea = IDEA_RE.test(folder), clone = CLONE_RE.test(folder);
            // 發想／克隆遊戲的資料夾名就是遊戲名，沒有 Game ID
            var info = (idea || clone) ? { id: "", name: folder.split("/").pop() } : parseFolderName(folder);
            var kind = idea ? "遊戲發想" : clone ? "克隆遊戲" : "正式專案";
            var gameBase = PAGES_BASE + "/" + encPath(SLOTS_PATH + "/" + folder);
            var demoBase = DEMO_PAGES + "/" + encPath(folder);
            var rule = statics[i][0], version = statics[i][1], logDate = statics[i][2], tuned = statics[i][3];
            return {
              folder: folder, id: info.id, name: info.name,
              idea: idea, clone: clone, kind: kind,
              // 調性最後編輯日期（排序主鍵）；進行中的正式專案（catalog.js 的 IN_PROGRESS）排最前
              tuned: tuned, inProgress: !idea && !clone && inProgress(info.id),
              play: rule.play, version: version,
              // 修改紀錄的最新日期優先，沒有就退回 game_rule.md 的撰寫日期
              updated: logDate || rule.docDate || 0,
              dateFrom: logDate ? "修改紀錄" : (rule.docDate ? "撰寫日期" : ""),
              hasDemo: !!hasDemo[folder],
              playUrl: demoBase + "/",
              // 點擊連結：私人版（文件總覽）連 docs/遊戲區 的副本（tools/sync_games.py 從 Slots 複製，2026-12-24 使用者；原本直接連 ../Slots），公開站連 Pages
              href: PRIVATE ? GAME_ROOT + encPath(folder) + "/index.html" : demoBase + "/",
              coverUrl: hasCover[info.id]
                ? COVER_BASE + "/" + encodeURIComponent(info.id) + ".png" : "",
              ruleUrl: rule.hasRule
                ? BLOB_BASE + "/" + encPath(SLOTS_PATH + "/" + folder) + "/" + encodeURIComponent(ruleFile[folder] || "game_rule.md")
                : "",
              // 「遊戲資訊」選單：規範（git 上的 spec）／自己寫的 game_rule／數值報告，沒有的檔不列
              docs: [
                PRIVATE ? { label: "開發規範 (Spec)", url: SITE_ROOT + "docs/" + encPath("開發規範/開發") + "/specification_igaming.html" } : null,   // 規範只在私人版
                rule.hasRule ? { label: "Game Rule", url: BLOB_BASE + "/" + encPath(SLOTS_PATH + "/" + folder) + "/" + encodeURIComponent(ruleFile[folder] || "game_rule.md") } : null,
                numReport[folder] ? { label: "數值報告", url: localUrl(gameBase + "/" + encPath(numReport[folder])) } : null
              ].filter(Boolean)
            };
          });
        });
      })
      .then(function (games) {
        /* 沒有封面圖的遊戲：抓該遊戲網頁 index.html 的 favicon（SVG data URI 裡的 emoji）
           當佔位符號。只抓開頭 2KB（<link rel="icon"> 在 head 最前面），同源 Pages 靜態檔不吃 API 額度。 */
        var needIcon = games.filter(function (g) { return !g.coverUrl && g.hasDemo; });
        return Promise.all(needIcon.map(function (g) {
          return fetch(g.playUrl + "index.html", { headers: { Range: "bytes=0-2047" } })
            .then(function (r) { return r.ok ? r.text() : ""; })
            .then(function (head) {
              // data URI 裡常有單引號（xmlns='…'），所以要依外層引號配對，不能用 [^"']
              var href = head.match(/rel=["']icon["'][^>]*href="([^"]*)"/i) || head.match(/rel=["']icon["'][^>]*href='([^']*)'/i);
              if (!href) return;
              var svg = "";
              try { svg = decodeURIComponent(href[1]); } catch (e) { return; }
              var t = svg.match(/<text[^>]*>\s*([^<]+?)\s*<\/text>/);
              // 純 emoji 的 favicon 直接當文字放；手繪 SVG（例：Cubes）就整張 data URI 當圖
              if (t && !/<(path|rect|circle|polygon|g)\b/i.test(svg)) g.icon = t[1];
              else g.iconSrc = href[1].replace(/&amp;/g, "&");
            })
            .catch(function () {});
        })).then(function () { return games; });
      })
      .then(function (games) {
        // 文件裡沒日期的，改用資料夾最後 commit 日期補上
        var need = games.filter(function (g) { return !g.updated; });
        if (!need.length) return games;
        return Promise.all(need.map(function (g) {
          return fetchCommitDate(g.folder).then(function (ts) {
            if (ts) { g.updated = ts; g.dateFrom = "最後更新"; }
          });
        })).then(function () { return games; });
      })
      .then(function (games) {
        /* 排序（2026-11-30 使用者）：進行中的正式專案 ＞ 調性最後編輯日期新到舊；
           沒有調性日期的退回文件日期；都沒有的沉到最後 */
        games.forEach(function (g) { g.sortDate = g.tuned || g.updated || 0; });
        games.sort(function (a, b) {
          return (b.inProgress ? 1 : 0) - (a.inProgress ? 1 : 0)
            || (b.sortDate || 0) - (a.sortDate || 0) || a.id.localeCompare(b.id);
        });
        var undated = games.filter(function (g) { return !g.updated; });
        if (undated.length) {
          notes.push("這幾款查不到任何日期（文件與 commit 都沒有），排在最後：" +
                     undated.map(function (g) { return g.id || g.name; }).join("、"));
        }
        /* 2026-11-30 使用者：發想遊戲即使已有同名正式專案也照樣列出（取消 11-27「只顯示正式專案」），
           用卡片紫色外框區分（.gcard.idea） */
        saveGameList(games);
        return games;
      })
      .catch(function (err) {
        // 目錄都拿不到時，退回上次成功掃到的清單，不要整區變空白
        var stale = cachedGameList();
        if (stale) {
          notes.push(err.rateLimited
            ? "GitHub API 額度用完（每小時 60 次、同一 IP 共用），Demogame 顯示的是上次的清單"
            : "Demogame 掃描失敗（" + err.message + "），顯示上次的清單");
          return stale;
        }
        notes.push(err.rateLimited
          ? "GitHub API 額度用完（每小時 60 次、同一 IP 共用），稍後重新整理即可"
          : "Demogame 掃描失敗（" + err.message + "）");
        return [];
      });
  }

  /* 克隆遊戲（2026-12-29 使用者）：不上公開站，私人版改讀 assets/private_games.js，GitHub 掃到的一律略過 */
  function withClones(games) {
    var list = (games || []).filter(function (g) { return !g.clone; });
    if (PRIVATE) (window.PRIVATE_GAMES || []).forEach(function (c) {
      var ts = Date.parse(c.tuned) || 0, url = GAME_ROOT + encPath(c.folder) + "/index.html";
      list.push({ folder: c.folder, id: "", name: c.name, idea: false, clone: true, kind: "克隆遊戲", tuned: ts, updated: ts, sortDate: ts,
        dateFrom: "調性日期", inProgress: false, play: "", version: "", hasDemo: true, playUrl: url, href: url,
        coverUrl: "", iconSrc: c.icon, ruleUrl: "", docs: [] });
    });
    /* 本機遊戲清單（2026-12-29 使用者：新遊戲做好還沒上傳，地端大廳也要直接看得到）：
       private_games.js 的 PRIVATE_LOCAL_GAMES 是 tools/sync_games.py 掃本機 Slots 產生的。
       GitHub 清單裡沒有的遊戲（還沒上傳）補進來；已經有的，調性日期與版本以本機為準。 */
    if (PRIVATE) (window.PRIVATE_LOCAL_GAMES || []).forEach(function (c) {
      var ts = Date.parse(c.tuned) || 0;
      var hit = list.filter(function (g) { return g.folder === c.folder; })[0];
      if (hit) {
        if (ts && ts > (hit.tuned || 0)) { hit.tuned = ts; hit.sortDate = ts; }
        if (c.version) hit.version = c.version;
        // 圖示也以本機為準（2026-12-31 使用者：Demo 換了圖示，還沒上傳前大廳仍顯示線上舊圖示）
        if (c.icon && !hit.coverUrl) {
          var he = "";
          try { var ht = decodeURIComponent(c.icon).match(/<text[^>]*>\s*([^<]+?)\s*<\/text>/); if (ht) he = ht[1]; } catch (e) {}
          hit.icon = he; hit.iconSrc = he ? "" : c.icon;
        }
        return;
      }
      var idea = /^遊戲庫\/遊戲發想\//.test(c.folder);
      var info = idea ? { id: "", name: c.folder.split("/").pop() } : parseFolderName(c.folder);
      var base = GAME_ROOT + encPath(c.folder), url = base + "/index.html";
      var emoji = "";
      try { var t = decodeURIComponent(c.icon || "").match(/<text[^>]*>\s*([^<]+?)\s*<\/text>/); if (t) emoji = t[1]; } catch (e) {}
      list.push({ folder: c.folder, id: info.id, name: info.name, idea: idea, clone: false, kind: idea ? "遊戲發想" : "正式專案",
        tuned: ts, updated: ts, sortDate: ts, dateFrom: "調性日期", inProgress: !idea && inProgress(info.id),
        play: c.play || "", version: c.version || "", hasDemo: true, playUrl: url, href: url, localOnly: true,
        coverUrl: c.cover && info.id !== "H051" ? GAME_ROOT + encPath("共用資料/遊戲資源") + "/" + encodeURIComponent(info.id) + ".png" : "",
        icon: emoji, iconSrc: emoji ? "" : (c.icon || ""), ruleUrl: "",
        docs: [{ label: "開發規範 (Spec)", url: SITE_ROOT + "docs/" + encPath("開發規範/開發") + "/specification_igaming.html" }]
          .concat(c.report ? [{ label: "數值報告", url: base + "/report.html" }] : []) });
    });
    return list.sort(function (a, b) {
      return (b.inProgress ? 1 : 0) - (a.inProgress ? 1 : 0) || (b.sortDate || 0) - (a.sortDate || 0) || a.id.localeCompare(b.id);
    });
  }

  /* ---------- 競品分析：解析 競品分析/_README.md 的表格（2026-12-11 起 README.md 改名 _README.md）---------- */
  function parseAnalysisReadme(text) {
    var out = { byFile: {}, rtp: {}, official: {} };
    var lines = text.split(/\r?\n/);
    var cells = function (line) {
      return line.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|")
        .map(function (s) { return s.replace(/\*\*/g, "").trim(); });
    };
    var isRow = function (l) { return /^\s*\|/.test(l || ""); };

    for (var i = 0; i < lines.length; i++) {
      if (/^\s*\|\s*遊戲\s*\|/.test(lines[i])) {
        for (var j = i + 2; j < lines.length && isRow(lines[j]); j++) {
          var c = cells(lines[j]);
          var link = (c[5] || "").match(/\(([^)]+\.html)\)/);
          if (!link) continue;
          out.byFile[link[1]] = { name: c[0], vendor: c[1], spins: c[2], date: c[3] };
        }
      }
      if (/^\s*\|\s*指標\s*\|/.test(lines[i])) {
        var cols = cells(lines[i]).slice(1);
        for (var k = i + 2; k < lines.length && isRow(lines[k]); k++) {
          var r = cells(lines[k]);
          var label = r[0], vals = r.slice(1);
          if (label === "總 RTP") cols.forEach(function (g, n) { out.rtp[g] = vals[n]; });
          if (label === "官方 RTP") cols.forEach(function (g, n) { out.official[g] = vals[n]; });
        }
      }
    }
    return out;
  }

  function analysisDesc(info, meta) {
    var p = [], rtp = meta.rtp[info.name], off = meta.official[info.name];
    if (rtp && rtp !== "⏳") p.push("總 RTP " + rtp + (off && off !== "⏳" ? "／官方 " + off : ""));
    // README 的「資料來源與樣本」已含來源別（付費平台／試玩平台／平台資料）；
    // 一份報告混用多種來源時以「；」分隔，這裡拆成各自一行
    if (info.spins) {
      info.spins.split(/[;；]/).forEach(function (s) {
        s = s.trim(); if (s) p.push(s);
      });
    }
    return p.join("\n");   // .card p 以 white-space:pre-line 呈現
  }

  /* analysis／specs 也留一份上次成功的清單（24h），API 額度用完時頂著，
     不然整區會憑空消失（遊戲清單的 cachedGameList 同一招）。 */
  function saveList(key, list) {
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), list: list })); } catch (e) {}
  }
  function cachedList(key) {
    try {
      var c = JSON.parse(localStorage.getItem(key) || "{}");
      if (!c.list || !c.list.length) return null;
      if (Date.now() - (c.at || 0) > LIST_TTL) return null;
      return c.list;
    } catch (e) { return null; }
  }

  function loadAnalysis() {
    return Promise.all([fetchJson(ANALYSIS_API), fetchText(ANALYSIS_BASE + "/_README.md" + bust())])
      .then(function (res) {
        var meta = parseAnalysisReadme(res[1] || "");
        return res[0].filter(function (i) {
          return i.type === "file" && /^(?:report|遊戲數據)_.+\.html$/.test(i.name);
        }).map(function (f) {
          var info = meta.byFile[f.name] || {};
          if (!info.name) {
            info.name = f.name.replace(/^(?:report|遊戲數據)_/, "").replace(/\.html$/, "").replace(/_/g, " ");
            notes.push("README 未列出 " + info.name + "，卡片資訊從檔名推得");
          }
          return {
            title: info.name + " 競品分析",
            url: localUrl(ANALYSIS_BASE + "/" + encodeURIComponent(f.name)),
            cat: "analysis", game: info.vendor || "",
            desc: analysisDesc(info, meta), date: info.date || "",
            tags: info.vendor ? [info.vendor] : []
          };
        });
      })
      .then(function (list) { saveList("omniplay-analysis", list); return list; })
      .catch(function (err) {
        var stale = cachedList("omniplay-analysis");
        notes.push((err.rateLimited
          ? "GitHub API 額度用完（每小時 60 次、同一 IP 共用）"
          : "競品分析掃描失敗（" + err.message + "）") +
          (stale ? "，競品分析顯示的是上次的清單" : "，競品分析稍後重新整理即可"));
        return stale || [];
      });
  }

  /* ---------- 專案須知：只列 專案需知/ 裡編譯好的 *.html 完整規範
     （各 .md 是它的來源章節，由 其他/_build_html.py 合併成網頁版，不另外列） ---------- */
  // 顯示名稱；沒列到的檔案就用檔名（底線換空白）
  var SPEC_TITLE = { specification_igaming: "開發需知", specification_online: "PHP 開發規範", specification_casino: "開發規範 (Landbase轉製)", specification_sws: "SWS 開發規範", specification_mex: "MEX 開發規範", development_process: "開發流程", specification_oldhand_rescue: "老手救援 C2版 (詳細規格)", specification_newbie_rescue_d2: "新手救援 D2版 (詳細規格)", specification_dynamic_tone_v1: "動態調性 V1版 (詳細規格)", specification_big_bet: "大Bet 需求" };
  // 給其他人看的網頁：標籤改「對外文件」（另一種顏色）
  var SPEC_EXTERNAL = ["development_process", "specification_casino", "specification_oldhand_rescue", "specification_newbie_rescue_d2", "specification_dynamic_tone_v1", "specification_big_bet"];   // 2026-12-09 使用者：Casino 給外團隊看，放「對外」
  // 各區域規範（2026-12-09 使用者：拿掉產線欄，Online＋Casino 合併成 PHP，與 SWS／MEX 同列「區域」）
  var SPEC_LINE = ["specification_online", "specification_sws", "specification_mex"];
  var SPEC_DESC = { specification_oldhand_rescue: "給 SPS 實作的老手救援規格（網頁版）", specification_newbie_rescue_d2: "給 SPS 實作的新手救援 D2 規格（網頁版）", specification_dynamic_tone_v1: "給 SPS 實作的動態調性 V1 規格（網頁版）", specification_big_bet: "大Bet：改了什麼＋給 SPS／後端／其他產線的注意事項" };
  var SPEC_ORDER = ["specification_igaming", "specification_online", "specification_sws", "specification_mex", "development_process", "specification_casino", "specification_oldhand_rescue", "specification_newbie_rescue_d2", "specification_dynamic_tone_v1", "specification_big_bet"];
  function specItem(f, group) {
    var base = f.name.replace(/\.html?$/i, "");
    var rel = SPEC_PATH + "/" + (group ? group + "/" : "") + f.name;
    var order = SPEC_ORDER.indexOf(base);
    return {
      title: SPEC_TITLE[base] || base.replace(/_/g, " "),
      // 帶檔案 sha 當版號：內容一改網址就變，不會開到瀏覽器快取的舊頁（GitHub Pages 快取 10 分鐘）
      url: PAGES_BASE + "/" + encPath(rel) + (f.sha ? "?v=" + f.sha.slice(0, 8) : ""),
      cat: "spec", kind: SPEC_LINE.indexOf(base) >= 0 ? "產線須知" : SPEC_EXTERNAL.indexOf(base) >= 0 ? "對外文件" : "", game: (group || "").split("/").pop(),
      desc: SPEC_DESC[base] || "完整規範（網頁版）",
      date: "", tags: [(group || "Slot").split("/").pop()], _path: SPEC_PATH.split("/").pop() + "/" + (group ? group + "/" : "") + f.name,
      _order: order < 0 ? 99 : order
    };
  }
  /* 對外文件：EXTERNAL_PATH/<YYMMDD_主題>/*.html（由 _build_html.py 從同名 md 產生），一次 tree API 取回；
     列在「專案須知」、標「對外文件」，日期取資料夾開頭的 YYMMDD，新的排前面 */
  var EXTERNAL_PATH = CONTENT + "專案開發/對外文件";
  // 2026-12-24 使用者：「其他」最上面放最新的，面試小抄不再置頂（12-08 起原本常駐最前）；要置頂的檔名寫進這裡
  var EXTERNAL_PIN = [];
  // 對外文件單頁的分類（沒列的標「對外」）：12-10 面試小抄＝筆記；12-24 會議整理＝會議記錄
  var EXTERNAL_KIND = { "面試小抄": "筆記", "RASIC 與會議節奏": "會議記錄" };
  function loadExternalDocs() {
    var ref = encodeURIComponent("main:" + EXTERNAL_PATH);
    return fetchJson(API_BASE + "/git/trees/" + ref + "?recursive=1").then(function (tree) {
      return (tree.tree || []).filter(function (n) {
        return n.type === "blob" && /^[^\/]+\/[^\/_][^\/]*\.html?$/i.test(n.path) && !SPEC_TITLE[n.path.split("/").pop().replace(/\.html?$/i, "")];   // 2026-12-22：已列「對外」欄的規格不重複
      }).map(function (n) {
        var folder = n.path.split("/")[0], name = n.path.split("/")[1];
        var m = /^(\d{2})(\d{2})(\d{2})_/.exec(folder);
        var d = m ? "20" + m[1] + "-" + m[2] + "-" + m[3] : "";
        var kind = EXTERNAL_KIND[name.replace(/\.html?$/i, "")] || "對外";
        return {
          title: name.replace(/\.html?$/i, "").replace(/_/g, " "),
          url: localUrl(PAGES_BASE + "/" + encPath(EXTERNAL_PATH + "/" + n.path) + "?v=" + n.sha.slice(0, 8)),
          // 2026-11-11 使用者：對外文件資料夾裡的單頁標「其他」（與規範類的「對外文件」分開）
          cat: "spec", kind: kind, tag: kind, game: "", desc: "對外文件（網頁版）", _path: EXTERNAL_PATH.split("/").pop() + "/" + n.path,
          pinned: EXTERNAL_PIN.indexOf(name.replace(/\.html?$/i, "")) >= 0,
          date: d, tags: [kind], _order: 100 - (m ? +("" + m[1] + m[2] + m[3]) / 1e6 : 0)
        };
      });
    }).catch(function (e) { if (e && e.rateLimited) throw e; return []; });
  }
  function loadSpecs() {
    // 私人版：規範列 文件總覽/docs/ 的副本（清單在 private_docs.js），對外文件照舊掃公開站
    if (PRIVATE) return loadExternalDocs().catch(function () { return []; }).then(function (ext) {
      var out = (PRIV.specs || []).map(function (d) {
        var it = specItem({ name: d.path.split("/").pop() }, "");
        it.url = "docs/" + encPath(d.path) + (d.v ? "?v=" + d.v : "");
        if (d.title) it.title = d.title;
        if (d.kind) it.kind = d.kind;   // 例：System 的詳細規格放「對外」欄
        it.date = d.date || ""; it._path = d.path; it.tags = [d.tag || d.path.split("/").slice(-2, -1)[0] || "Slot"];
        return it;
      }).concat(ext);
      out.sort(function (a, b) { return a._order - b._order || a.title.localeCompare(b.title); });
      return out;
    });
    // 公開版不放規範類（2026-12-09 使用者）：只列對外文件
    if (!PRIVATE) return loadExternalDocs().catch(function () { return []; });
    return fetchJson(SPEC_API).then(function (top) {
      var files = top.filter(function (i) {
        return i.type === "file" && /\.html?$/i.test(i.name) && !/^_/.test(i.name);
      }).map(function (f) { return specItem(f, ""); });
      // 入口在最外層，各站在 開發規範/產線|區域/<x>/、開發流程/：子資料夾往下掃三層；「其他」放的是建置腳本，不列
      function scanDir(path, depth) {
        return fetchJson(SPEC_API + "/" + path.split("/").map(encodeURIComponent).join("/")).then(function (list) {
          var here = list.filter(function (i) {
            return i.type === "file" && /\.html?$/i.test(i.name) && !/^_/.test(i.name);
          }).map(function (f) { return specItem(f, path); });
          if (depth <= 1) return here;
          return Promise.all(list.filter(function (i) { return i.type === "dir"; })
            .map(function (d) { return scanDir(path + "/" + d.name, depth - 1); }))
            .then(function (deeper) { return here.concat.apply(here, deeper); });
        }).catch(function () { return []; });
      }
      var subs = top.filter(function (i) { return i.type === "dir" && i.name !== "其他"; });
      // 最後更新日：_build_html.py 寫的 專案需知/其他/_updated.json（{"專案需知/x.html": {date}}），走 Pages 不耗 API 額度
      var updated = fetchText(PAGES_BASE + "/" + encPath(SPEC_PATH + "/其他/_updated.json") + bust())
        .then(function (t) { try { return JSON.parse(t || "{}"); } catch (e) { return {}; } });
      return Promise.all(subs.map(function (d) { return scanDir(d.name, 3); }).concat([loadExternalDocs(), updated])).then(function (groups) {
        var upd = groups.pop();
        var out = files.concat.apply(files, groups);
        out.forEach(function (it) { if (upd[it._path]) it.date = upd[it._path].date; });
        out.sort(function (a, b) { return a._order - b._order || a.title.localeCompare(b.title); });
        saveList("omniplay-specs", out);
        return out;
      });
    }).catch(function (err) {
      var stale = cachedList("omniplay-specs");
      notes.push((err.rateLimited
        ? "GitHub API 額度用完（每小時 60 次、同一 IP 共用）"
        : "專案須知掃描失敗（" + err.message + "）") +
        (stale ? "，專案須知顯示的是上次的清單" : "，專案須知稍後重新整理即可"));
      return stale || [];
    });
  }

  /* ---------- 卡片渲染 ---------- */
  // 圖1 的遊戲卡
  // 2026-11-30 使用者：NEW 緞帶拿掉（isNew 參數保留但不再使用）；
  // 遊戲發想卡跟其他卡長一樣，只在右上角用原本 NEW 那條緞帶寫「發想中」
  function gameCard(g, isNew) {
    var rep = (g.docs || []).filter(function (d) { return /數值報告/.test(d.label); })[0];
    return '<div class="gcard' + (g.idea ? ' idea' : '') + '">' +
      (g.idea ? '<div class="ribbon"><span>發想中</span></div>' : '') +
      '<div class="gcover">' +
        // 沒有封面圖的遊戲放佔位符號：優先用該遊戲網頁的 favicon emoji，抓不到才用 🎰
        (g.coverUrl
          ? '<img src="' + esc(g.coverUrl) + '" alt="" loading="lazy">'
          : g.iconSrc
            ? '<span class="ph"><img class="ph-img" src="' + esc(g.iconSrc) + '" alt=""></span>'
            : '<span class="ph">' + esc(g.icon || '🎰') + '</span>') +
        (g.hasDemo ? '' : '<div class="no-demo">尚無 Demo</div>') +
      '</div>' +
      '<div class="gbody">' +
        '<div class="gtitle">' + esc(g.name) +
          (g.version ? '<span class="ver">' + esc(g.version) + '</span>' : '') +
        '</div>' +
        '<div class="gdesc">' + esc(g.play || '—') + '</div>' +
      '</div>' +
      '<div class="gfoot">' +
        // 2026-12-18 使用者：卡片只留「數值報告」和「開始遊玩」兩顆鈕（原本是「遊戲資訊」下拉：Spec／Game Rule／數值報告）
        (rep
          ? '<a class="btn btn-info" href="' + esc(rep.url) + '">數值報告 <span class="ico">📊</span></a>'
          : '<div class="btn disabled">無報告</div>') +
        (g.hasDemo
          ? '<a class="btn btn-play" href="' + esc(g.href || g.playUrl) + '">開始遊玩 <span class="ico">🎮</span></a>'
          : '<div class="btn disabled">製作中</div>') +
      '</div>' +
    '</div>';
  }

  /* 載入中的骨架卡：結構、間距與真卡片相同，所以高度一樣，
     資料回來替換時版面不會跳。n 張；isGame 用遊戲卡的形狀。 */
  function skeletonCards(n, isGame, opts) {
    opts = opts || {};
    var lines = opts.lines || 2;              // 一般卡說明文字的行數（決定高度）
    var withDate = opts.date !== false;       // 一般卡是否有日期列
    var one = isGame
      ? '<div class="gcard skel" aria-hidden="true">' +
          '<div class="gcover"></div>' +
          '<div class="gbody"><div class="gtitle"><span class="skel-bar"></span></div>' +
          '<div class="gdesc"><span class="skel-bar"></span></div></div>' +
          '<div class="gfoot"><div class="btn">　</div><div class="btn">　</div></div>' +
        '</div>'
      : '<div class="card skel" aria-hidden="true">' +
          '<div class="card-top"><span class="badge skel-bar"></span></div>' +
          '<h2><span class="skel-bar"></span></h2>' +
          '<p><span class="skel-bar" style="height:' + (19 * lines) + 'px"></span></p>' +
          (withDate ? '<div class="card-date"><span class="skel-bar"></span></div>' : '') +
        '</div>';
    var out = "";
    for (var i = 0; i < n; i++) out += one;
    return out;
  }
  function skeletonRows(n) {
    var out = "";
    for (var i = 0; i < n; i++) out += '<div class="row skel" aria-hidden="true"><span class="skel-bar"></span></div>';
    return out;
  }

  // 圖4 的一般卡；標題開頭已是代號時不重複顯示
  // 卡片／列表上的分類標籤：開發規範、報告的文件顯示首頁的欄名／分頁名（開發、區域、對外、數值報告、競品分析、設計討論）
  function labelOf(it) {
    if (it._group || it._tab) return groupLabel(it._group || it._tab);
    return it.kind || CAT_LABEL[it.cat] || it.cat;
  }
  /* 廠商標籤的短名稱（2026-12-23 使用者）：Jumbo／Omniplay→OP、FA CHAI→FC、5G xxx→5G、JILI→JL；
     競品分析裡掛自家遊戲代號（H026…）的一律顯示 OP。只改顯示文字，資料（排序、搜尋）不動 */
  var SHORT_TAG = { "JUMBO": "OP", "OMNIPLAY": "OP", "FA CHAI": "FC", "JILI": "JL" };
  function shortTag(t, it) {
    var k = String(t || "").trim().toUpperCase();
    if (/^5G(\s|$)/.test(k)) return "5G";
    if (SHORT_TAG[k]) return SHORT_TAG[k];
    if (it && /^H\d{3}$/.test(k) && (it.cat === "analysis" || it._tab === "analysis" || it.kind === "競品分析")) return "OP";
    return t;
  }
  /* 常用連結的圖示方塊（首頁與完整頁共用；2026-12-23）：[標題關鍵字, 圖示, 底色]，對不到的用標籤（catalog.js 的 game 欄），再對不到用 🔗 */
  var LINK_ICON = [
    [/JIRA/i, "📋", "#1e4f8f"], [/Dev/, "🎰", "#5a3f9a"], [/Club/, "🎲", "#5a3f9a"], [/HR/, "👤", "#17605e"],
    [/代號/, "🔢", "#1f6b45"], [/線上遊戲/, "🌐", "#4a4f57"], [/權限/, "🔑", "#1f6b45"], [/Notion/i, "📝", "#3a3f47"],
    [/專案資料夾/, "📁", "#7a5a14"], [/送驗/, "📑", "#7a5a14"], [/規格書/, "📘", "#7a5a14"], [/筆記/, "✏️", "#1f6b45"], [/GitLab/i, "🦊", "#a8431a"]];
  var TAG_ICON = { Sheets: ["📗", "#1f6b45"], Drive: ["📁", "#7a5a14"], "測試": ["🎰", "#5a3f9a"], HR: ["👤", "#17605e"], JIRA: ["📋", "#1e4f8f"], Notion: ["📝", "#3a3f47"] };
  function linkIcon(l) {
    for (var i = 0; i < LINK_ICON.length; i++) if (LINK_ICON[i][0].test(l.title || "")) return [LINK_ICON[i][1], LINK_ICON[i][2]];
    return TAG_ICON[l.game] || ["🔗", "#2a323b"];
  }
  function linkTile(l) {
    var ic = linkIcon(l);
    return '<a href="' + esc(l.url) + '"' + (l.desc ? ' title="' + esc(l.desc) + '"' : '') + '>' +
      '<span class="ic" style="--c:' + ic[1] + '">' + ic[0] + '</span>' + esc(l.title) + '</a>';
  }
  /* 膠囊分頁的滑動底色（2026-12-23 使用者「點選頁籤要有動畫」）：分頁每次都是整組重畫，
     所以記住上一次選中的位置，重畫後放一塊底色從舊位置滑到新位置。首頁報告區與完整頁篩選共用 */
  function tabPos(box) {
    var on = box.querySelector("button.on");
    return on && on.offsetWidth ? { l: on.offsetLeft, t: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight } : null;
  }
  function putInd(i, p) { i.style.left = p.l + "px"; i.style.top = p.t + "px"; i.style.width = p.w + "px"; i.style.height = p.h + "px"; }
  function slideTabs(box) {
    var to = tabPos(box);
    if (!to) return;   // 分頁沒顯示（例：窄畫面改用下拉）就不處理
    var from = box._ind || to, i = document.createElement("i");
    i.className = "ind"; putInd(i, from);
    box.classList.add("sl"); box.insertBefore(i, box.firstChild);
    if (from.l !== to.l || from.t !== to.t || from.w !== to.w) { void i.offsetWidth; putInd(i, to); }
    box._ind = to;
  }
  window.addEventListener("resize", function () {   // 視窗寬度變了位置會跑掉，直接對齊、不滑動
    Array.prototype.forEach.call(document.querySelectorAll(".hm-tabs.sl"), function (box) {
      var i = box.querySelector(".ind"), p = tabPos(box);
      if (!i || !p) return;
      i.style.transition = "none"; putInd(i, p); box._ind = p; void i.offsetWidth; i.style.transition = "";
    });
  });
  function listCard(it) {
    var ext = isExternal(it.url);
    var showGid = it.game && String(it.title || "").indexOf(it.game) !== 0;
    // data-kind 給 CSS 按標籤上色（例：其他報告裡的「數值報告」用玫瑰色，與琥珀色的其他報告區分）
    var kindAttr = it.kind ? ' data-kind="' + esc(it.kind) + '"' : '';
    return '<a class="card ' + esc(it.cat) + '"' + kindAttr + ' href="' + esc(it.url) + '"' +
           (ext ? '' : '') + '>' +
      '<div class="card-top">' +
        '<span class="badge ' + esc(it.cat) + '"' + kindAttr + '>' + esc(labelOf(it)) + '</span>' +
        (showGid ? '<span class="gid">' + esc(shortTag(it.game, it)) + '</span>' : '') +
        (ext ? '<span class="ext">外部連結 ↗</span>' : '') +
      '</div>' +
      '<h2>' + esc(it.title) + '</h2>' +
      (it.desc ? '<p>' + esc(it.desc) + '</p>' : '') +
      // 報告類才有日期（競品分析取 README 的「報告日期」、其他報告取 catalog.js 的 date）
      (it.date ? '<div class="card-date">更新 ' + esc(it.date) + '</div>' : '') +
    '</a>';
  }

  /* 常用連結的標籤一律顯示，沒填就當「其他」。
     不像其他分類會因為「標題開頭已含該標籤」而省略 —— 這一區的標籤是用來
     分群配色的，每列都要有才看得出群組（"HR 系統"、"測試環境 — Club"
     這種標題開頭剛好等於標籤，原本會被省略掉）。
     data-tag 給 CSS 上色用；catalog.js 填了沒對應顏色的標籤會落到預設灰。 */
  function linkTag(l) {
    return String((l && l.game) || "其他");
  }
  function tagSpan(cls, name) {
    return '<span class="' + cls + '" data-tag="' + esc(name) + '">' + esc(name) + '</span>';
  }

  // 常用連結那種一列一個的連結卡
  function linkCard(l) {
    return '<a class="link-card' + (l.star ? ' star' : '') + '" href="' + esc(l.url) + '"' +
           (l.desc ? ' title="' + esc(l.desc) + '"' : '') + '>' +
      tagSpan("lk-tag", linkTag(l)) +
      '<span class="lk-name">' + esc(l.title) + '</span>' +
      '<span class="arrow">→</span>' +
    '</a>';
  }

  // 清單模式：一列一筆，左側色條標分類
  function rowItem(it) {
    var ext = isExternal(it.url);
    var tag;
    if (it.cat === "links") {
      tag = tagSpan("r-tag", linkTag(it));
    } else {
      // 其他分類維持原本規則：標題開頭已是那個代號就不重複顯示
      var showGid = it.game && String(it.title || "").indexOf(it.game) !== 0;
      // 報告的第二標籤配色跟首頁分頁一樣（數值報告玫瑰、競品分析藍、設計討論米；2026-12-10 使用者）
      var tone = { numeric: "rose", analysis: "blue", research: "beige" }[it._tab];
      tag = showGid ? tagSpan("r-tag" + (tone ? " tone-" + tone : ""), shortTag(it.game, it)) : "";
    }
    // 合併頁（_showKind）清單列開頭放分類／標籤 badge，混在一起才認得出來
    var kindBadge = it._showKind
      ? '<span class="badge ' + esc(it.cat) + '"' + (it.kind ? ' data-kind="' + esc(it.kind) + '"' : '') + '>' +
          esc(labelOf(it)) + '</span>'
      : '';
    return '<a class="row ' + esc(it.cat) + '"' + (it.kind ? ' data-kind="' + esc(it.kind) + '"' : '') +
           ' href="' + esc(it.url) + '"' +
           (ext ? '' : '') + '>' +
      kindBadge + tag +
      '<span class="r-title">' + esc(it.title) + '</span>' +
      // 清單列是單行加省略號，卡片的換行在這裡改成可見的分隔符
      (it.desc ? '<span class="r-desc">' + esc(String(it.desc).replace(/\n+/g, '　／　')) + '</span>' : '') +
      (it.date ? '<span class="r-meta">' + esc(it.date) + '</span>' : '') +
    '</a>';
  }

  // 遊戲轉成圖4 那種卡的資料形狀
  function gameAsItem(g) {
    return {
      title: (g.id ? g.id + " " + g.name : g.name), url: g.href || g.playUrl, cat: g.idea ? "idea" : "demo", kind: g.kind,
      promoted: !!g.promoted,
      // 完整頁的「調性日期」排序用：調性最後編輯日期（台北時間），沒有就退回文件日期
      game: g.id, desc: g.play,
      // 上線時間排序用：catalog.js 的 LAUNCH_DATES（代號優先，其次中文名）
      launch: g.idea ? "" : ((window.LAUNCH_DATES || {})[g.id] || (window.LAUNCH_DATES || {})[g.name] || ""),   // 遊戲發想不算
      date: (g.sortDate || g.updated) ? new Date((g.sortDate || g.updated) + 8 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ") : "",
      tags: g.version ? [g.version] : []
    };
  }

  function haystackOf(o) {
    return [o.title, o.name, o.id, o.game, o.desc, o.play, o.version, o.date,
            CAT_LABEL[o.cat], (o.tags || []).join(" ")].join(" ").toLowerCase();
  }

  /* ---------- 遊戲資訊選單 ----------
     按鈕上的 data-docs 是該遊戲實際有的文件清單；點按鈕在卡片內彈出選單，
     點外面／再點一次／Esc 關閉。同分頁開啟，看完可按上一頁回來。 */
  function closeDocMenu() {
    var open = document.querySelector(".doc-menu");
    if (open) open.parentNode.removeChild(open);
    document.querySelectorAll(".doc-btn[data-open]").forEach(function (b) { b.removeAttribute("data-open"); });
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest(".doc-btn");
    var reopen = btn && btn.getAttribute("data-open") === "1";
    closeDocMenu();
    if (!btn || reopen) return;
    var docs = [];
    try { docs = JSON.parse(btn.getAttribute("data-docs") || "[]"); } catch (err) { docs = []; }
    if (!docs.length) return;
    var menu = document.createElement("div");
    menu.className = "doc-menu";
    menu.innerHTML = docs.map(function (d) {
      return '<a href="' + esc(d.url) + '">' + esc(d.label) + '</a>';
    }).join("");
    btn.setAttribute("data-open", "1");
    btn.parentNode.appendChild(menu);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDocMenu(); });

  /* ---------- 文件分類（2026-12-07 使用者）：首頁與完整頁共用同一套，內容一定一致 ----------
     開發規範：開發（開發需知、開發流程）／區域（PHP、SWS、MEX）／對外（給外部看的規格：PHP (Casino)、老手救援 C2版）；2026-12-09 拿掉產線欄
     報告：數值報告（kind＝數值報告）／競品分析（自動掃描）／設計討論（其餘 catalog report；2026-12-10 由機制研究改名）
     其他：上面都對不到的（例：對外文件資料夾的 2027 年遊戲） */
  var SPEC_GROUPS = [
    { key: "dev", label: "開發", sub: "先看這裡" },
    { key: "region", label: "區域", sub: "PHP・SWS・MEX" },
    { key: "external", label: "對外", sub: "給外部的規格" }
  ];
  var REGIONS = [{ name: "PHP", re: /specification_online/i }, { name: "SWS", re: /specification_sws/i }, { name: "MEX", re: /specification_mex/i }];
  var REPORT_TABS = [{ key: "numeric", label: "數值報告" }, { key: "analysis", label: "競品分析" }]
    .concat(PRIVATE ? [{ key: "research", label: "設計討論" }] : []);   // 2026-12-09 使用者：機制研究分頁與其報告從網頁拿掉
  function specGroupOf(it) {
    var u = it.url || "";
    if (/specification_igaming|development_process/i.test(u) || it.kind === "進度追蹤") return "dev";
    if (REGIONS.some(function (r) { return r.re.test(u); })) return "region";
    if (it.kind === "對外文件") return "external";
    return "";
  }
  function reportTabOf(it) {
    if (it.cat === "analysis" || it.kind === "競品分析") return "analysis";
    return it.kind === "數值報告" ? "numeric" : "research";
  }
  /* specs＝loadSpecs()、reports＝catalog.js 的 cat:"report"、analysis＝loadAnalysis()
     回傳 { spec: [...], report: [...], other: [...] }；每筆帶 _group（開發規範的欄）或 _tab（報告分頁） */
  function classifyDocs(specs, reports, analysis) {
    var out = { spec: [], report: [], other: [] };
    specs.concat(reports.filter(function (r) { return r.kind === "進度追蹤"; })).forEach(function (it) {
      var g = specGroupOf(it);
      if (g) { it._group = g; out.spec.push(it); } else out.other.push(it);
    });
    reports.filter(function (r) { return r.kind !== "進度追蹤"; }).concat(analysis).forEach(function (it) {
      it._tab = reportTabOf(it);
      if (it._tab !== "research" || PRIVATE) out.report.push(it);   // 設計討論只在私人版
    });
    // 2026-12-17 使用者：「對外」欄最新的排最上面（日期新到舊，其餘欄維持原順序）
    var ext = out.spec.filter(function (it) { return it._group === "external"; })
      .sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
    out.spec = out.spec.filter(function (it) { return it._group !== "external"; }).concat(ext);
    return out;
  }
  function groupLabel(key) {
    var all = SPEC_GROUPS.concat(REPORT_TABS);
    for (var i = 0; i < all.length; i++) if (all[i].key === key) return all[i].label;
    return "";
  }

  /* 橫向軌道（Demogame、開發規範、常用連結）用滑鼠按住左右拖曳（2026-12-09 使用者）；觸控板／觸控本來就能滑 */
  (function () {
    var SEL = ".rail, .spec-cols, .lgroups, .lb-rail, .hm-rail";   // .lb-rail＝遊戲總覽大廳的橫列（2026-12-18）
    var drag = null;
    document.addEventListener("dragstart", function (e) {   // 連結、圖片的原生拖曳會吃掉滑鼠事件
      if (e.target.closest && e.target.closest(SEL)) e.preventDefault();
    });
    document.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      var el = e.target.closest && e.target.closest(SEL);
      if (!el || el.scrollWidth <= el.clientWidth + 1) return;
      drag = { el: el, x: e.clientX, left: el.scrollLeft, moved: false };
    });
    document.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 6) return;
      if (!drag.moved) { drag.moved = true; drag.el.classList.add("dragging"); }
      drag.el.scrollLeft = drag.left - dx;
    });
    function end() {
      if (!drag) return;
      var d = drag; drag = null;
      if (!d.moved) return;
      d.el.classList.remove("dragging");
      // 放開時就近吸附到卡片邊；拖曳放開不算點擊
      var block = function (ev) { ev.preventDefault(); ev.stopPropagation(); };
      d.el.addEventListener("click", block, true);
      setTimeout(function () { d.el.removeEventListener("click", block, true); }, 0);
    }
    document.addEventListener("pointerup", end);
    document.addEventListener("pointercancel", end);
  })();

  return {
    PRIVATE: PRIVATE,
    SPEC_GROUPS: SPEC_GROUPS,
    REGIONS: REGIONS,
    REPORT_TABS: REPORT_TABS,
    classifyDocs: classifyDocs,
    groupLabel: groupLabel,
    CAT_LABEL: CAT_LABEL,
    notes: notes,
    esc: esc,
    loadGames: function () { return loadGames().then(withClones); },
    shortTag: shortTag,
    linkTile: linkTile,
    slideTabs: slideTabs,
    cachedGameList: function () { var c = cachedGameList(); return c ? withClones(c) : c; },   // 上次成功的遊戲清單（大廳先用它立刻畫出來，再等新資料）
    loadAnalysis: loadAnalysis,
    loadSpecs: loadSpecs,
    gameCard: gameCard,
    skeletonCards: skeletonCards,
    skeletonRows: skeletonRows,
    listCard: listCard,
    linkCard: linkCard,
    rowItem: rowItem,
    gameAsItem: gameAsItem,
    haystackOf: haystackOf
  };
})();
