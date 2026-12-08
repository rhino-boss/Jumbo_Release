"""把 工作區（rhino-boss/Jumbo，私人）裡要公開的檔，複製到兩個公開倉庫（只複製，不動工作區）：

  Demo  → AI 工作區\\Jumbo_demo\\          （rhino-boss/Jumbo_Demo，根目錄＝工作區 專案開發/Slots/）
  資料  → AI 工作區\\Jumbo_release\\content\\（rhino-boss/Jumbo_Release，路徑同 工作區）

用法：
    python -B tools/sync_content.py            # 試跑：列出新增／更新／刪除
    python -B tools/sync_content.py --apply    # 實際同步

規則：
- 只複製白名單比對到、且在 工作區 git 有追蹤的檔；目的地裡不在白名單的檔會刪掉（鏡像），
  Jumbo_demo 根目錄的 KEEP 檔（空白首頁等）除外。
- Demo 的 index.html 複製時把 DEMOGAME_REPORT_URL 清空（數值報告在 Release，不從公開 Demo 連過去）。
- 數學模型 xlsx、PARsheet、Source（美術除外）、Record、simulator.py、個人筆記、輔助工具 一律不公開。
要多公開什麼，改 DEMO_RULES／DATA_RULES。
"""
import os, re, shutil, subprocess, sys, hashlib
from urllib.parse import quote

HERE = os.path.dirname(os.path.abspath(__file__))
RELEASE = os.path.dirname(HERE)
SRC = r"C:\Users\rhinshen\Mine\個人工作區\工作區"
SLOTS = "專案開發/Slots/"
DEMO_DEST = os.path.join(os.path.dirname(RELEASE), "Jumbo_demo")
DATA_DEST = os.path.join(RELEASE, "content")
DEMO_KEEP = {"index.html", ".nojekyll", "README.md"}

# 遊戲資料夾（相對 Slots）：頂層 代號_名稱、遊戲庫/遊戲發想/<名>、遊戲庫/克隆遊戲/<名>
G = r"(?:[A-Za-z0-9]+_[^/]+|遊戲庫/(?:遊戲發想|克隆遊戲)/[^/]+)"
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
    r"共用資料/遊戲資源/[^/]+" + IMG,
]]

# 入口站的資料（路徑相對 工作區）
DATA_RULES = [re.compile("^" + p + "$") for p in [
    SLOTS + G + r"/game_rule[^/]*\.md",
    SLOTS + G + r"/report\.html",
    SLOTS + G + r"/修改紀錄\.md",
    SLOTS + G + r"/其他/數值報告[^/]*\.html",
    r"專案開發/專案需知/[^/_][^/]*\.html",
    r"專案開發/專案需知/_updated\.json",
    r"專案開發/對外文件/[^/]+/[^/_][^/]*\.html",
    r"專案開發/進度追蹤/遊戲上線總表\.html",
    r"專案開發/System/機制_動態調性/機制說明_動態調性\.html",
    r"專案開發/System/機制_老手救援/機制說明_老手救援\.html",
    r"專案開發/System/機制_老手救援/[^/]+/機制報告_老手救援\.html",
    r"專案開發/System/機制_老手救援/[^/]+/assets/[^/]+" + IMG,
    r"其他任務/競品分析/(?:README\.md|索引\.html|report_[^/]+\.html|遊戲數據_[^/]+\.html)",
    r"其他任務/261028_三款遊戲數值分析/熱門遊戲數值分析\.html",
]]

REPORT_RE = re.compile(rb"window\.DEMOGAME_REPORT_URL\s*=\s*[^;\n]+;")


def tracked():
    out = subprocess.run(["git", "-c", "core.quotepath=false", "ls-files", "-z"], cwd=SRC,
                         capture_output=True, check=True).stdout.decode("utf-8")
    return [p for p in out.split("\0") if p and os.path.isfile(os.path.join(SRC, p))]


def demo_bytes(src_rel):
    data = open(os.path.join(SRC, src_rel), "rb").read()
    if src_rel.endswith("/index.html"):
        data = REPORT_RE.sub(b'window.DEMOGAME_REPORT_URL = "";', data)
    return data


DEMO_PAGES = "https://rhino-boss.github.io/Jumbo_Demo/"


def data_bytes(src_rel):
    """報告的「← 返回 Demo」（./index.html）改指向 Jumbo_Demo 上的同款 Demo。"""
    data = open(os.path.join(SRC, src_rel), "rb").read()
    if src_rel.startswith(SLOTS) and src_rel.endswith(".html"):
        folder = src_rel[len(SLOTS):].rsplit("/", 1)[0]
        if folder.endswith("/其他"):
            folder = folder[:-len("/其他")]
        url = DEMO_PAGES + "/".join(quote(s) for s in folder.split("/")) + "/"
        data = re.sub(rb'href="\.{1,2}/index\.html"(\s+id="backLink")', b'href="' + url.encode() + rb'"\1', data)
    return data


def plan():
    """回傳 {目的地根: {目的地相對路徑: 來源相對路徑}}"""
    demo, data = {}, {}
    for p in tracked():
        if p.startswith(SLOTS):
            rel = p[len(SLOTS):]
            if any(r.match(rel) for r in DEMO_RULES):
                demo[rel] = p
        if any(r.match(p) for r in DATA_RULES):
            data[p] = p
    return {DEMO_DEST: demo, DATA_DEST: data}


def sync(dest, mapping, apply, keep=()):
    add = upd = rm = 0
    for rel, src in sorted(mapping.items()):
        new = demo_bytes(src) if dest == DEMO_DEST else data_bytes(src)
        d = os.path.join(dest, rel)
        if os.path.exists(d):
            if hashlib.sha1(open(d, "rb").read()).digest() == hashlib.sha1(new).digest():
                continue
            upd += 1; act = "更新"
        else:
            add += 1; act = "新增"
        print(f"{act}  {os.path.basename(dest)}/{rel}")
        if apply:
            os.makedirs(os.path.dirname(d), exist_ok=True)
            with open(d, "wb") as f:
                f.write(new)
            shutil.copystat(os.path.join(SRC, src), d)
    if os.path.isdir(dest):
        for dp, dns, fns in os.walk(dest, topdown=False):
            if ".git" in os.path.relpath(dp, dest).split(os.sep):
                continue
            for fn in fns:
                rel = os.path.relpath(os.path.join(dp, fn), dest).replace("\\", "/")
                if rel in mapping or rel in keep:
                    continue
                rm += 1
                print(f"刪除  {os.path.basename(dest)}/{rel}")
                if apply:
                    os.remove(os.path.join(dp, fn))
            if apply and dp != dest and not os.listdir(dp):
                os.rmdir(dp)
    print(f"[{os.path.basename(dest)}] 公開檔 {len(mapping)} 個；新增 {add}、更新 {upd}、刪除 {rm}")


def main():
    apply = "--apply" in sys.argv
    for dest, mapping in plan().items():
        sync(dest, mapping, apply, DEMO_KEEP if dest == DEMO_DEST else ())
    if not apply:
        print("（試跑，未動檔案；加 --apply 才會同步）")


if __name__ == "__main__":
    main()
