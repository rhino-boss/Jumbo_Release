/* ============================================================
   Omniplay — 手動收錄清單
   ------------------------------------------------------------
   首頁分四區，其中兩區是自動掃描 rhino-boss/Jumbo、不用寫在這裡：

     Demogame  ← Slots/<代號_名稱>/index.html
     競品分析   ← 競品分析/report_*.html

   另兩區沒有自動掃描，項目全部寫在下面：

     其他報告   cat: "report"    機制說明、專題報告、各專案數值報告（專案根目錄 report.html）
     常用連結   cat: "links"     常用的內外部網頁

   欄位：
     title   必填  卡片標題
     url     必填  站內相對路徑或完整外部網址（https://...）
     cat     必填  "demo" | "analysis" | "report" | "links"
     game    選填  小標籤，用來分群，例 "Drive"、"Sheets"、"H016"、"PG"
     desc    選填  一行說明
     date    選填  "YYYY-MM-DD"。有日期的排前面（新到舊）；
                   沒日期的維持在這個檔案裡的順序
     tags    選填  字串陣列（目前卡片上不顯示，但可被搜尋）
     kind    選填  卡片左上角標籤文字，不填就顯示分類名（例：其他報告裡的數值報告填 "數值報告"）

   首頁每區只顯示前 4 筆，所以放在最前面的會是預設看到的那幾筆。
   要看全部請點該區的「完整頁 →」。

   demo / analysis 也可以手動加，用來掛「不在那兩個位置」的網頁；
   網址若與自動掃描到的相同會自動去重（以手動的為準）。
   ============================================================ */
window.CATALOG = [
  /* ---- 其他報告：數值報告（各專案根目錄 report.html；規則見 專案需知/開發流程.md §5.9）---- */
  {
    title: "亡靈派對", kind: "數值報告",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/Slots/H032_亡靈派對/report.html",
    cat: "report", game: "H032",
    desc: "Calavera Party vs FC DJ Boom Boom：基本指標、存活模擬、金框與累積倍數、連消、框數分布、倍率線型",
    date: "2026-11-11"
  },
  {
    title: "雷神爆金", kind: "數值報告",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/Slots/H028_雷神爆金/report.html",
    cat: "report", game: "H028",
    desc: "Thunder Boost vs PG Lucky Neko：核心指標、倍率線型、連消、M1 倍數、BF 回收、得分區間",
    date: "2026-10-22"
  },
  {
    title: "超級寶石", kind: "數值報告",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/Slots/H020_超級寶石/report.html",
    cat: "report", game: "H020",
    desc: "Super Gems vs 前作 1.0.1.3（競品 JILI Fortune Gems）：倍率線型、符號消除、BF 回收、R4 倍數與重轉",
    date: "2026-10-22"
  },
  {
    title: "宙斯 2500", kind: "數值報告",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/Slots/H027_宙斯%202500/report.html",
    cat: "report", game: "H027",
    desc: "Zeus 2500 A／B vs Gates of Olympus 1000：核心指標、倍數球、倍率線型、連消、Cluster 占比",
    date: "2026-10-07"
  },
  {
    title: "幸運鑽石", kind: "數值報告",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/Slots/H045_幸運鑽石/report.html",
    cat: "report", game: "H045",
    desc: "Super Diamond vs Super Ace vs Lucky Ace：金框、倍率線型、連消、大鬼、WILD 倍數",
    date: "2026-10-07"
  },
  {
    title: "錢來襲", kind: "數值報告",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/Slots/H014_錢來襲/report.html",
    cat: "report", game: "H014",
    desc: "錢來襲 vs JILI Money Coming：R4 特色轉輪、RESPIN、幸運轉盤、獎項結構",
    date: "2026-10-06"
  },

  /* ---- 其他報告：機制說明／專題 ---- */
  {
    title: "遊戲上線總表", kind: "進度追蹤",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/進度追蹤/遊戲上線總表.html",
    cat: "report",
    desc: "中辦／北辦／Landbase 全部遊戲：即將上線（倒數）、已上線、未排定；Game ID、ParSheet ID、致敬對象、獨家（Notion 每天 09:00 更新）",
    date: "2026-12-02"
  },
  {
    title: "熱門遊戲數值分析", kind: "競品分析", tag: "其他",   // 2026-12-07 使用者：算競品分析，標籤寫「其他」
    url: "https://rhino-boss.github.io/Jumbo/其他任務/261028_三款遊戲數值分析/熱門遊戲數值分析.html",
    cat: "report", game: "H026",
    desc: "彩罐熱舞 1000 vs Acewin 三款熱門遊戲：核心指標、單局分級、乾旱期、門檻機率、BF 離場分布、倍率線型",
    date: "2026-10-29"
  },
  {
    title: "動態調性 (正式報告)",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/System/機制_動態調性/機制說明_動態調性.html",
    cat: "report",
    desc: "玩家覺得枯燥時換同 RTP、不同調性的數學：換表時機、線上離場數據、換上的數學；另含卡片系統、Mini game 彩金",
    date: "2026-11-27"
  },
  {
    title: "老手救援 C3 (正式報告)",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/System/機制_老手救援/老手救援%20C-2/機制報告_老手救援.html",
    cat: "report",
    desc: "階段一（當日 40–400 轉）：這次目標、倍數留存數據、機制與模擬結果、套利檢查",
    date: "2026-10-05"
  },
  {
    title: "老手救援 C3",
    url: "https://rhino-boss.github.io/Jumbo/專案開發/System/機制_老手救援/機制說明_老手救援.html",
    cat: "report",
    desc: "頁內切換三個版本：C 版雙池、C-2 初版、C-2 分階段（現行 c2-1.5）",
    date: "2026-09-29"
  },

  /* ---- 常用連結（順序即顯示順序，首頁只顯示前 4 個） ----
     TODO: 6ek7 要放在這一區的第一個，等網址補上後插在「線上遊戲資源」前面：
     { title: "6ek7", url: "https://…", cat: "links", game: "…", desc: "…" },
  */
  {
    title: "線上遊戲資源", star: true, group: "查資料", use: "已上線遊戲的素材",
    url: "https://docs.google.com/spreadsheets/d/1DbJQoP7Wz7lEs2Osxj96YUGMs8lyrXZbwfnLEivAhKE/edit?gid=0#gid=0",
    cat: "links", game: "Sheets",
    desc: "已上線遊戲的資源清單"
  },
  {
    title: "專案資料夾", group: "檔案放哪", use: "各專案雲端檔案",
    url: "https://drive.google.com/drive/u/0/folders/16zZoKJYt_Hz1srm1ZHNgSKucDp6LE4vg",
    cat: "links", game: "Drive",
    desc: "各專案的雲端資料"
  },
  {
    title: "送驗資料夾", star: true, group: "檔案放哪", use: "送驗文件與報告",
    url: "https://drive.google.com/drive/folders/0ABrNenAbZUCkUk9PVA",
    cat: "links", game: "Drive",
    desc: "送驗文件與報告"
  },
  {
    title: "測試環境 — Dev", star: true, group: "每天會用", use: "開發中版本",
    url: "https://ghdev.jigaming.com.tw/login",
    cat: "links", game: "測試",
    desc: "開發測試站"
  },
  {
    title: "測試環境 — Club", star: true, group: "每天會用", use: "給外部看的版本",
    url: "https://jiclub.jigaming777.com/login",
    cat: "links", game: "測試",
    desc: "Club 測試站"
  },
  {
    title: "遊戲代號一覽", star: true, group: "查資料", use: "Game ID 對照",
    url: "https://docs.google.com/spreadsheets/d/1q1AzYQMf86_P2C-N5iFOUD8neyumS4vH_u1odIZzPvg/edit?gid=0#gid=0",
    cat: "links", game: "Sheets",
    desc: "iGaming 遊戲代號與 Game ID 對照"
  },
  {
    title: "個人筆記", star: true, group: "檔案放哪", use: "自己的筆記、備忘",
    url: "https://docs.google.com/spreadsheets/d/1WcNH7Mu_IDXAhMvzMX-LHEzyiusUkgLV4I2O-vN6XcY/edit?gid=1289038844#gid=1289038844",
    cat: "links", game: "Sheets",
    desc: "個人筆記"
  },
  {
    title: "HR 系統", group: "每天會用", use: "請假、差勤",
    url: "https://hr.jumbogames.com.tw/portal/40/default.aspx",
    cat: "links", game: "HR",
    desc: "差勤、假單、人事作業"
  },
  {
    title: "JIRA — OP 看板", group: "每天會用", use: "排工作、追進度",
    url: "http://jira.jumbogames.com.tw:8080/secure/RapidBoard.jspa?rapidView=906&projectKey=OP&selectedIssue=OP-1568&quickFilter=1437",
    cat: "links", game: "JIRA",
    desc: "OP 專案的 Rapid Board"
  },
  {
    title: "Notion — 數學", group: "查資料", use: "Landbase 數學文件",
    url: "https://app.notion.com/p/Landbase-b4a57871c3e640098d5b78a16f223dd3?__dm_a=1",
    cat: "links", game: "Notion",
    desc: "Landbase 數學文件"
  },
  {
    title: "Notion — OP", star: true, group: "查資料", use: "OP 相關文件",
    url: "https://app.notion.com/p/285a24db19f180eab346f2a3f3dee4e7",
    cat: "links", game: "Notion",
    desc: "OP 相關文件"
  },
  {
    title: "規格書資料夾", group: "檔案放哪", use: "遊戲規格書",
    url: "https://drive.google.com/drive/folders/1vWFwLBNDmsd5-1wZWqLGIsNwqGasAqT1",
    cat: "links", game: "Drive",
    desc: "遊戲規格書"
  },
  {
    title: "數學權限", group: "查資料", use: "誰能看哪些數學",
    url: "https://docs.google.com/spreadsheets/d/1rTGeitrRYsX0qnCXfEDGYLvAYGjcEwavRm5h3MOmigg/edit?gid=0#gid=0",
    cat: "links", game: "Sheets",
    desc: "數學相關的權限對照表"
  },
];

/* ---- 上線日（2026-12-07 使用者：完整頁加「上線時間」排序）----
   來源：工作區/專案開發/進度追蹤/遊戲上線總表.html 的 GAMES（中辦，Notion 上線日(菲)）；key＝代號 H0xx 或中文名。
   更新上線總表後要同步這裡。 */
window.LAUNCH_DATES = {"H013":"2025-10-15", "糖果狂歡 1000":"2025-10-15", "H014":"2025-10-15", "錢來襲":"2025-10-15", "H016":"2025-10-15", "幸運王牌":"2025-10-15", "黃金寶藏":"2025-11-14", "歐貝拳霸":"2025-11-14", "H020":"2025-12-15", "超級寶石":"2025-12-15", "財神麻將":"2025-12-15", "H019":"2025-12-31", "埃及秘寶":"2025-12-31", "H024":"2026-01-30", "超級寶石 輪盤版":"2026-01-30", "糖果轟炸 1000":"2026-02-06", "H015":"2026-03-20", "賞金列車":"2026-03-20", "糖爆宇宙":"2026-04-15", "決勝灌籃":"2026-05-14", "H040":"2026-05-29", "黃金射門":"2026-05-29", "H041":"2026-06-15", "超級寶石 1000":"2026-06-15", "多採多汁":"2026-07-17", "H026":"2026-07-31", "彩罐熱舞 1000":"2026-07-31", "奪寶魔怪":"2026-08-13", "H028":"2026-09-30", "雷神爆金":"2026-09-30", "招財貓 爆爆連線":"2026-10-15", "H027":"2026-10-29", "宙斯 2500":"2026-10-29", "H045":"2026-11-12", "幸運鑽石":"2026-11-12", "超級寶石1000 黃金版":"2026-12-07", "H032":"2027-01-28", "亡靈派對":"2027-01-28", "賞金列車2":"2027-02-25", "三隻小豬":"2027-03-15", "BP 英雄客製化遊戲":"2027-04-15", "H051":"2027-07-29", "彩罐熱舞 2":"2027-07-29"};

/* ---- 進行中的正式專案（2026-11-30 使用者）----
   首頁 Demogame 區排在最前面，其餘依「調性最後編輯日期」（各遊戲 index.html 的 DEMOGAME_LAST_TUNING）新到舊。
   清單跟 Claude Code 側邊欄「🚀 專案開發」群組裡名稱標 🔥 的 session 同步；更新時由 Claude 自己去看側邊欄。 */
window.IN_PROGRESS = ["H050", "H032", "H039"];
