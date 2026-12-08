"""把 工作區（rhino-boss/Jumbo，私人）裡「入口站要公開的檔」同步到本 repo 的 content/。

用法：
    python -B tools/sync_content.py            # 只列出會新增／更新／刪除的檔（不動檔案）
    python -B tools/sync_content.py --apply    # 實際同步

規則：
- 只複製下方白名單比對到、且在 工作區 git 有追蹤的檔；content/ 底下不在白名單的檔會刪掉（鏡像）。
- 路徑維持跟 工作區 相同（content/專案開發/Slots/...），Demo 裡的相對路徑（../共用資料/demogame_common.js）照樣能用。
- 數學模型 xlsx、PARsheet、Source（Dev 美術除外）、Record、simulator.py、個人筆記、輔助工具 一律不公開。
要多公開什麼，改 RULES 就好。
"""
import os, re, shutil, subprocess, sys, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(os.path.dirname(HERE), "content")
SRC = r"C:\Users\rhinshen\Mine\個人工作區\工作區"

# 遊戲資料夾：Slots 頂層 代號_名稱、遊戲庫/遊戲發想/<名>、遊戲庫/克隆遊戲/<名>
G = r"專案開發/Slots/(?:[A-Za-z0-9]+_[^/]+|遊戲庫/(?:遊戲發想|克隆遊戲)/[^/]+)"
RULES = [re.compile("^" + p + "$") for p in [
    # Demo 本體
    G + r"/index\.html",
    G + r"/config[^/]*\.js",
    G + r"/game_rule[^/]*\.md",
    G + r"/report\.html",
    G + r"/修改紀錄\.md",
    G + r"/其他/game_help\.md",
    G + r"/其他/數值報告[^/]*\.html",
    # 版本選單（舊版 Demo＋config）
    G + r"/Versions/version_manifest\.js(?:on)?",
    G + r"/Versions/[^/]+/index\.html",
    G + r"/Versions/[^/]+/config[^/]*\.js",
    G + r"/Versions/[^/]+/(?:其他/)?game_help\.md",
    G + r"/Versions/[^/]+/game_rule[^/]*\.md",
    G + r"/Versions/[^/]+/Source/Image/.+\.(?:webp|png|jpg|jpeg|gif|svg)",
    # Demo 美術（符號圖、Dev 模式素材）
    G + r"/Source/Dev/[^/]+\.(?:webp|png|jpg|jpeg|gif|svg|json)",
    G + r"/Source/Image/.+\.(?:webp|png|jpg|jpeg|gif|svg)",
    # Demo 共用檔、封面圖
    r"專案開發/Slots/共用資料/demogame_common\.(?:js|css)",
    r"專案開發/Slots/共用資料/遊戲資源/[^/]+\.(?:png|jpg|jpeg|webp|svg)",
    # 規範網頁版（md 原稿不公開）
    r"專案開發/專案需知/[^/_][^/]*\.html",
    r"專案開發/專案需知/_updated\.json",
    r"專案開發/對外文件/[^/]+/[^/_][^/]*\.html",
    # 入口站「其他報告」連結
    r"專案開發/進度追蹤/遊戲上線總表\.html",
    r"專案開發/System/機制_動態調性/機制說明_動態調性\.html",
    r"專案開發/System/機制_老手救援/機制說明_老手救援\.html",
    r"專案開發/System/機制_老手救援/[^/]+/機制報告_老手救援\.html",
    r"專案開發/System/機制_老手救援/[^/]+/assets/[^/]+\.(?:png|jpg|svg|webp)",
    # 競品分析
    r"其他任務/競品分析/(?:README\.md|索引\.html|report_[^/]+\.html|遊戲數據_[^/]+\.html)",
    r"其他任務/261028_三款遊戲數值分析/熱門遊戲數值分析\.html",
]]


def tracked():
    out = subprocess.run(["git", "-c", "core.quotepath=false", "ls-files", "-z"], cwd=SRC,
                         capture_output=True, check=True).stdout.decode("utf-8")
    return [p for p in out.split("\0") if p]


def digest(path):
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    apply = "--apply" in sys.argv
    want = sorted(p for p in tracked() if any(r.match(p) for r in RULES)
                  and os.path.isfile(os.path.join(SRC, p)))
    want_set = set(want)
    add = upd = 0
    for rel in want:
        s = os.path.join(SRC, rel)
        d = os.path.join(DEST, rel)
        if not os.path.exists(d):
            add += 1
            act = "新增"
        elif digest(s) != digest(d):
            upd += 1
            act = "更新"
        else:
            continue
        print(f"{act}  {rel}")
        if apply:
            os.makedirs(os.path.dirname(d), exist_ok=True)
            shutil.copy2(s, d)
    rm = 0
    if os.path.isdir(DEST):
        for dp, dns, fns in os.walk(DEST, topdown=False):
            for fn in fns:
                rel = os.path.relpath(os.path.join(dp, fn), DEST).replace("\\", "/")
                if rel not in want_set:
                    rm += 1
                    print(f"刪除  {rel}")
                    if apply:
                        os.remove(os.path.join(dp, fn))
            if apply and dp != DEST and not os.listdir(dp):
                os.rmdir(dp)
    print(f"\n公開檔 {len(want)} 個；新增 {add}、更新 {upd}、刪除 {rm}" + ("" if apply else "（試跑，未動檔案；加 --apply 才會同步）"))


if __name__ == "__main__":
    main()
