"""把 工作區（rhino-boss/Jumbo，私人）裡要公開的檔，複製到本 repo 的 content/（只複製，不動工作區）：

  Demo＋資料 → AI 工作區\\Jumbo_release\\content\\（rhino-boss/Jumbo_Release，路徑同 工作區）
  2026-12-09 起 Jumbo_Demo 併回本 repo：Demo 放 content/專案開發/Slots/<遊戲>/，與 report.html 同資料夾，
  Demo 網址 rhino-boss.github.io/Jumbo_Release/content/專案開發/Slots/<遊戲>/。

用法：
    python -B tools/sync_content.py            # 試跑：列出新增／更新／刪除
    python -B tools/sync_content.py --apply    # 實際同步

規則：
- 只複製白名單比對到、且在 工作區 git 有追蹤的檔；content/ 裡不在白名單的檔會刪掉（鏡像）。
- Demo 的 index.html 複製時把 DEMOGAME_REPORT_URL 清空（公開 Demo 不從 Report 按鈕連到入口站）。
- 數學模型 xlsx、PARsheet、Source（美術除外）、Record、simulator.py、個人筆記、輔助工具 一律不公開。
要多公開什麼，改 DEMO_RULES／DATA_RULES。

入口站程式（2026-12-09 起）：原稿在 工作區\專案開發\文件總覽（私人版，多顯示開發規範與機制研究），
本 repo 的 index.html、assets/*、content/專案開發/Slots/all.html 都從那裡複製，不要在這邊直接改：
- 標 <!--private 的行（載入 private_docs.js）整行拿掉；private_docs.js 與 docs/ 不複製
- index.html 的「完整頁」連結 docs/all.html?cat= 改成 content/專案開發/Slots/all.html?cat=
- 完整頁 文件總覽/docs/all.html → content/專案開發/Slots/all.html（<base> 由 ../ 改成 ../../../）
"""
import json
import os, re, shutil, subprocess, sys, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
RELEASE = os.path.dirname(HERE)
SRC = r"C:\Users\rhinshen\Mine\個人工作區\工作區"
SLOTS = "專案開發/Slots/"
DEST = os.path.join(RELEASE, "content")
KEEP = {"專案開發/Slots/all.html"}   # 入口站完整頁（由 sync_portal 從 文件總覽 複製），鏡像時不刪
PORTAL = os.path.join(SRC, "專案開發", "對外文件", "宏羲工作的地方")   # 入口站原稿（2026-12-24 使用者：原 專案開發/文件總覽；發佈副本在 \\192.168.139.6\Simulate\宏羲工作的地方）
PORTAL_SKIP = {"private_docs.js", "private_games.js"}

# 遊戲資料夾（相對 Slots）：頂層 代號_名稱、遊戲庫/遊戲發想/<名>；克隆遊戲不公開，只放內網大廳（2026-12-29 使用者）
G = r"(?:[A-Za-z0-9]+_[^/]+|遊戲庫/遊戲發想/[^/]+)"
IMG = r"\.(?:webp|png|jpg|jpeg|gif|svg)"

# Demo 會載入的檔（路徑相對 專案開發/Slots/）
DEMO_RULES = [re.compile("^" + p + "$") for p in [
    G + r"/index\.html",
    G + r"/config[^/]*\.js",
    G + r"/其他/game_help\.md",
    G + r"/Versions/version_manifest\.js(?:on)?",
    G + r"/Versions/[^/]+/index\.html",
    G + r"/Versions/[^/]+/config[^/]*\.js",
    G + r"/Versions/[^/]+/(?:其他/)?game_help\.md",
    G + r"/Versions/[^/]+/Source/Image/.+" + IMG,
    G + r"/Source/Dev/[^/]+(?:" + IMG + r"|\.json)",
    G + r"/Source/Image/.+" + IMG,
    r"共用資料/demogame_common\.(?:js|css)",
    r"共用資料/demogame_live\.js",   # 正式遊玩模式（?mode=live，2026-12-18）
    r"共用資料/遊戲資源/[^/]+" + IMG,
]]

# 入口站的資料（路徑相對 工作區）
# 規範類（專案需知）、機制類（System）不公開，只放私人版 專案開發/文件總覽（2026-12-09 使用者）
DATA_RULES = [re.compile("^" + p + "$") for p in [
    SLOTS + G + r"/game_rule[^/]*\.md",
    SLOTS + G + r"/report\.html",
    SLOTS + G + r"/修改紀錄\.md",
    SLOTS + G + r"/其他/數值報告[^/]*\.html",
    r"專案開發/對外文件/(?!261230_)\d{6}_[^/]+/[^/_][^/]*\.html",   # 261230 共用資料夾調整含內網路徑，不公開（2026-12-31）
      # 只收 YYMMDD_主題；宏羲工作的地方（入口站原稿）不公開
    r"專案開發/進度追蹤/遊戲上線總表\.html",
    r"其他任務/競品分析/(?:_?README\.md|索引\.html|report_[^/]+\.html|遊戲數據_[^/]+\.html)",
    r"其他任務/261028_三款遊戲數值分析/熱門遊戲數值分析\.html",
]]

REPORT_RE = re.compile(rb"window\.DEMOGAME_REPORT_URL\s*=\s*[^;\n]+;")


def tracked():
    out = subprocess.run(["git", "-c", "core.quotepath=false", "ls-files", "-z"], cwd=SRC,
                         capture_output=True, check=True).stdout.decode("utf-8")
    return [p for p in out.split("\0") if p and os.path.isfile(os.path.join(SRC, p))]


def is_demo(p):
    return p.startswith(SLOTS) and any(r.match(p[len(SLOTS):]) for r in DEMO_RULES)


def plan():
    """回傳 {相對路徑（目的地＝來源）: 是否 Demo 檔}"""
    out = {}
    for p in tracked():
        if is_demo(p):
            out[p] = True
        elif any(r.match(p) for r in DATA_RULES):
            out[p] = False
    return out


def file_bytes(rel, demo):
    data = open(os.path.join(SRC, rel), "rb").read()
    if demo and rel.endswith("/index.html"):
        data = REPORT_RE.sub(b'window.DEMOGAME_REPORT_URL = "";', data)
    return data


def sync(mapping, apply):
    add = upd = rm = 0
    for rel, demo in sorted(mapping.items()):
        new = file_bytes(rel, demo)
        d = os.path.join(DEST, rel)
        if os.path.exists(d):
            if hashlib.sha1(open(d, "rb").read()).digest() == hashlib.sha1(new).digest():
                continue
            upd += 1; act = "更新"
        else:
            add += 1; act = "新增"
        print(f"{act}  content/{rel}")
        if apply:
            os.makedirs(os.path.dirname(d), exist_ok=True)
            with open(d, "wb") as f:
                f.write(new)
            shutil.copystat(os.path.join(SRC, rel), d)
    if os.path.isdir(DEST):
        for dp, dns, fns in os.walk(DEST, topdown=False):
            for fn in fns:
                rel = os.path.relpath(os.path.join(dp, fn), DEST).replace("\\", "/")
                if rel in mapping or rel in KEEP:
                    continue
                rm += 1
                print(f"刪除  content/{rel}")
                if apply:
                    os.remove(os.path.join(dp, fn))
            if apply and dp != DEST and not os.listdir(dp):
                os.rmdir(dp)
    n_demo = sum(mapping.values())
    print(f"[content] 公開檔 {len(mapping)} 個（Demo {n_demo}、資料 {len(mapping) - n_demo}）；新增 {add}、更新 {upd}、刪除 {rm}")


def portal_files():
    """{目的地（相對 RELEASE）: 內容}：入口站程式從 文件總覽 複製並轉成公開版"""
    def read(rel):
        return open(os.path.join(PORTAL, rel), encoding="utf-8").read()
    def strip_private(t):
        return "".join(l for l in t.splitlines(True) if "<!--private" not in l)
    out = {}
    idx = strip_private(read("index.html")).replace('"docs/all.html?cat=', '"content/專案開發/Slots/all.html?cat=')
    out["index.html"] = idx.encode("utf-8")
    al = strip_private(read("docs/all.html"))   # 私人版完整頁在 docs/all.html（<base href="../">），公開站放 content/專案開發/Slots/，<base> 改 ../../../（2026-12-10）
    assert '<base href="../">' in al, "all.html 缺 <base>"
    al = al.replace('<base href="../">', '<base href="../../../">', 1)
    out["content/專案開發/Slots/all.html"] = al.encode("utf-8")
    for fn in sorted(os.listdir(os.path.join(PORTAL, "assets"))):
        if fn not in PORTAL_SKIP and os.path.isfile(os.path.join(PORTAL, "assets", fn)):
            out["assets/" + fn] = open(os.path.join(PORTAL, "assets", fn), "rb").read()
    # 上線情境模擬（2026-12-18 使用者）：AI 玩家狀態快照＋逐把紀錄 CSV（網頁讀 docs/遊戲區/live_state.js，匯出讀 逐把紀錄/）
    gz = os.path.join(PORTAL, "docs", "遊戲區", "上線情境模擬")   # 2026-12-24：模擬資料收進子資料夾；公開站位置不變
    if os.path.isfile(os.path.join(gz, "live_state.js")):
        t = open(os.path.join(gz, "live_state.js"), encoding="utf-8").read().strip()
        st = json.loads(t[t.index("=") + 1:].rstrip(";"))
        for k in ("用量", "AI用量", "暫停"):   # Claude 用量與費用不公開
            st.pop(k, None)
        out["docs/遊戲區/live_state.js"] = ("window.LIVE_STATE=" + json.dumps(st, ensure_ascii=False, separators=(",", ":")) + ";\n").encode("utf-8")
    rec = os.path.join(gz, "逐把紀錄")
    if os.path.isdir(rec):
        for fn in sorted(os.listdir(rec)):
            if fn.endswith(".csv"):
                out["docs/遊戲區/逐把紀錄/" + fn] = open(os.path.join(rec, fn), "rb").read()
    return out


def sync_portal(apply):
    add = upd = 0
    for rel, new in portal_files().items():
        d = os.path.join(RELEASE, rel)
        if os.path.exists(d) and open(d, "rb").read() == new:
            continue
        if os.path.exists(d): upd += 1; act = "更新"
        else: add += 1; act = "新增"
        print(f"{act}  {rel}（入口站）")
        if apply:
            os.makedirs(os.path.dirname(d) or RELEASE, exist_ok=True)
            with open(d, "wb") as f:
                f.write(new)
    print(f"[入口站] 從 文件總覽 複製；新增 {add}、更新 {upd}")


def main():
    apply = "--apply" in sys.argv
    sync_portal(apply)
    sync(plan(), apply)
    if not apply:
        print("（試跑，未動檔案；加 --apply 才會同步）")


if __name__ == "__main__":
    main()
