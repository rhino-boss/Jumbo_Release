"""把 Jumbo_demo（Demo）＋ Jumbo_release（入口站＋content 資料）合併成一個可放進 Claude Artifact 的站。

輸出：Jumbo_release/artifact/site/（每次重建，先清空）
    index.html、all.html、assets/      入口站（app.js 改成讀站內相對路徑＋ GitHub API 快照）
    content/                          資料（同 Jumbo_release/content）
    demo/                             Demo（同 Jumbo_demo，Versions/ 只留 version_manifest.js）

用法：python -B tools/build_artifact.py
只取兩個倉庫 git 有追蹤的檔（HEAD 內容＝線上內容）。
Artifact 不能連 GitHub API（CSP 擋外部 fetch），所以把入口站要打的 API 回應先算好放 assets/snapshot.js，
由它攔截 fetch；Pages 靜態檔改成站內相對路徑直接讀。
"""
import json, os, posixpath, re, shutil, subprocess, sys
from datetime import datetime
from urllib.parse import quote, unquote

HERE = os.path.dirname(os.path.abspath(__file__))
RELEASE = os.path.dirname(HERE)
DEMO = os.path.join(os.path.dirname(RELEASE), "Jumbo_demo")
OUT = os.path.join(RELEASE, "artifact", "site")
OUT_B = os.path.join(RELEASE, "artifact", "site_b")

# Artifact 一個版本最多 512 檔：圖多的 Demo 放第二個 Artifact（site_b），入口站「開始遊玩」連過去。
# 第二個 Artifact 的網址用環境變數 OMNI_B_URL 傳入（先發佈 site_b 取得網址，再重建）。
B_GAMES = ["H027_宙斯 2500", "H028_雷神爆金", "H041_超級寶石 1000", "H045_幸運鑽石"]
B_URL = os.environ.get("OMNI_B_URL", "")
BIN_EXT = (".png", ".webp", ".svg", ".jpg", ".jpeg", ".gif")

API = "https://api.github.com/repos/rhino-boss/"
SLOTS = "content/專案開發/Slots"
DEMO_PAGES = "https://rhino-boss.github.io/Jumbo_Demo/"


def git(repo, *args):
    return subprocess.run(["git", "-c", "core.quotepath=false", *args], cwd=repo,
                          capture_output=True, check=True).stdout


def ls_tree(repo):
    """[(path, type, sha)]，含資料夾（-t）。"""
    out = []
    for line in git(repo, "ls-tree", "-r", "-t", "-z", "HEAD").decode("utf-8").split("\0"):
        if not line:
            continue
        meta, path = line.split("\t", 1)
        _, typ, sha = meta.split()
        out.append((path, typ, sha))
    return out


_cat = {}
def show(repo, path):
    """git cat-file --batch 常駐行程取 HEAD 內容（逐檔 git show 太慢）。"""
    p = _cat.get(repo)
    if p is None:
        p = _cat[repo] = subprocess.Popen(["git", "cat-file", "--batch"], cwd=repo,
                                          stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    p.stdin.write(("HEAD:" + path + "\n").encode("utf-8"))
    p.stdin.flush()
    head = p.stdout.readline().split()
    if len(head) < 3 or head[1] == b"missing":
        raise SystemExit("取不到 " + path)
    data = p.stdout.read(int(head[2]))
    p.stdout.read(1)
    return data


def write(rel, data, out=None):
    p = os.path.join(out or OUT, *rel.split("/"))
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "wb") as f:
        f.write(data)


def demo_keep(path):
    if "/" not in path:
        return False                       # 根目錄空白頁、README、.nojekyll
    if path.startswith("遊戲庫/克隆遊戲/"):
        return False                       # 克隆遊戲用他廠真實遊戲名稱，不放進 Artifact
    if "/Versions/" in path:
        return path.endswith("/Versions/version_manifest.js") or path.endswith("/Versions/version_manifest.json")
    if "/ThunderBoost/" in path:
        return False                       # H028 原始切圖，Demo 沒用到
    return True


def game_root(path):
    parts = path.split("/")
    return "/".join(parts[:3]) if parts[0] == "遊戲庫" else parts[0]


def prune_twins(files, read):
    """有同名 .webp 的 .png，若該遊戲的程式（＋共用 js）沒寫到這個 .png 檔名就不放（Demo 只讀 webp）。"""
    fs = set(files)
    text = {}
    common = read("共用資料/demogame_common.js").decode("utf-8", "ignore")
    for f in files:
        if f.endswith((".html", ".js", ".css")):
            text[game_root(f)] = text.get(game_root(f), "") + read(f).decode("utf-8", "ignore")
    out = []
    for f in files:
        if f.endswith(".png") and f[:-4] + ".webp" in fs:
            name = f.rsplit("/", 1)[1]
            if name not in text.get(game_root(f), "") and name not in common:
                continue
        out.append(f)
    return out


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)

    demo_tree = ls_tree(DEMO)
    rel_tree = ls_tree(RELEASE)
    demo_files = [p for p, t, _ in demo_tree if t == "blob" and demo_keep(p)]
    # 克隆遊戲（他廠真實遊戲名稱）整個排除：Demo、資料、目錄樹都不放
    CLONE = "遊戲庫/克隆遊戲"
    demo_tree = [e for e in demo_tree if not e[0].startswith(CLONE)]
    rel_tree = [e for e in rel_tree if not e[0].startswith(SLOTS + "/" + CLONE)]
    content_files = [p for p, t, _ in rel_tree if t == "blob" and p.startswith("content/")]
    demo_files = prune_twins(demo_files, lambda f: show(DEMO, f))
    if os.path.isdir(OUT_B):
        shutil.rmtree(OUT_B)
    def in_b(p):
        return p.split("/")[0] in B_GAMES

    # 有數值報告的遊戲資料夾（相對 Slots）→ 報告路徑
    reports = {}
    for p in content_files:
        m = re.match(re.escape(SLOTS) + r"/(.+)/report\.html$", p)
        if m:
            reports[m.group(1)] = p

    # ---- demo/ ----
    report_re = re.compile(rb'window\.DEMOGAME_REPORT_URL\s*=\s*"";')
    for p in demo_files:
        data = show(DEMO, p)
        if p.endswith("/index.html"):
            folder = p[:-len("/index.html")]
            if folder in reports:
                rel = posixpath.relpath(reports[folder], "demo/" + folder)
                data = report_re.sub(('window.DEMOGAME_REPORT_URL = "' + quote(rel) + '";').encode(), data)
        if in_b(p) or p.startswith("共用資料/"):
            write("demo/" + p, data, OUT_B)
        if not (in_b(p) and p.lower().endswith(BIN_EXT)):
            write("demo/" + p, data)

    # ---- content/ ----
    back_re = re.compile(rb'href="' + re.escape(DEMO_PAGES.encode()) + rb'([^"]*)/"')
    for p in content_files:
        data = show(RELEASE, p)
        if p.endswith(".html"):
            base = posixpath.dirname(p)
            def fix(m):
                folder = unquote(m.group(1).decode())
                return ('href="' + quote(posixpath.relpath("demo/" + folder + "/index.html", base)) + '"').encode()
            data = back_re.sub(fix, data)
        write(p, data)
        if p.startswith(SLOTS + "/") and p.endswith("/report.html") and p[len(SLOTS) + 1:].split("/")[0] in B_GAMES:
            write(p, data, OUT_B)

    # ---- assets/ ----
    for p, t, _ in rel_tree:
        if t == "blob" and p.startswith("assets/"):
            data = show(RELEASE, p)
            if p == "assets/app.js":
                data = patch_app(data.decode("utf-8")).encode("utf-8")
            write(p, data)

    # ---- 入口頁 ----
    for name in ("index.html", "all.html"):
        s = show(RELEASE, name).decode("utf-8")
        s = re.sub(r'all\.html\?cat=([a-z]+)', r'all.html#\1', s)
        s = s.replace('String(location.search || "")', '("?cat=" + location.hash.slice(1))')
        s = s.replace('<script src="assets/catalog.js', '<script src="assets/snapshot.js"></script>\n<script src="assets/catalog.js', 1)
        if name == "index.html" and 'name="claude:search"' not in s:
            s = re.sub(r'(</title>)', r'\1\n<meta name="claude:search" content="Omniplay slot game hub: a card portal listing playable slot game demos, development specs, math reports and competitor analyses. Search by game name or code, open a game info menu, or start a demo in the browser. Light layout with a navy header and colored category cards.">', s, count=1)
        write(name, s.encode("utf-8"))

    # ---- GitHub API 快照 ----
    snap = {}
    def tree_json(entries):
        return {"truncated": False, "tree": [{"path": p, "type": t, "sha": s} for p, t, s in entries]}

    snap[API + "Jumbo_Demo/git/trees/main"] = tree_json(
        [(p, t, s) for p, t, s in demo_tree if t == "tree" or demo_keep(p)])

    def sub_tree(prefix):
        n = len(prefix) + 1
        return tree_json([(p[n:], t, s) for p, t, s in rel_tree if p.startswith(prefix + "/")])
    snap[API + "Jumbo_Release/git/trees/main:" + SLOTS] = sub_tree(SLOTS)
    snap[API + "Jumbo_Release/git/trees/main:content/專案開發/對外文件"] = sub_tree("content/專案開發/對外文件")

    def contents(prefix):
        n = len(prefix) + 1
        return [{"name": p[n:], "type": "file" if t == "blob" else "dir", "sha": s}
                for p, t, s in rel_tree if p.startswith(prefix + "/") and "/" not in p[n:]]
    for d in ("content/其他任務/競品分析", "content/專案開發/專案需知"):
        snap[API + "Jumbo_Release/contents/" + d] = contents(d)

    # 資料夾最後 commit 日期（入口站 fetchCommitDate 用；key＝commits:<path>）
    for p, t, _ in rel_tree:
        if t == "tree" and re.match(re.escape(SLOTS) + r"/(?:[A-Za-z0-9]+_[^/]+|遊戲庫/(?:遊戲發想|克隆遊戲)/[^/]+)$", p):
            iso = git(RELEASE, "log", "-1", "--format=%cI", "--", p).decode().strip()
            if iso:
                snap["commits:" + p] = [{"commit": {"committer": {"date": iso}}}]

    stamp = datetime.now().strftime("%Y-%m-%d %H:%M")
    js = ("/* build_artifact.py 產生（" + stamp + "）：GitHub API 回應快照，Artifact 內攔截 fetch 用 */\n"
          "window.OMNI_SNAPSHOT = " + json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + ";\n"
          + SHIM)
    ext = {}
    if B_URL:
        for g in B_GAMES:
            ext[g] = B_URL + "#" + g.split("_")[0].lower()
    js += "window.OMNI_EXTERNAL = " + json.dumps(ext, ensure_ascii=False) + ";\n"
    write("assets/snapshot.js", js.encode("utf-8"))

    routes = {g.split("_")[0].lower(): "demo/" + quote(g) + "/index.html" for g in B_GAMES}
    links = "".join('<li><a href="%s">%s</a></li>' % (routes[g.split("_")[0].lower()], g.replace("_", " ")) for g in B_GAMES)
    router = ROUTER.replace("__ROUTES__", json.dumps(routes)).replace("__LINKS__", links)
    write("index.html", router.encode("utf-8"), OUT_B)

    total = sum(len(fs) for _, _, fs in os.walk(OUT))
    size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs)
    print(f"demo {len(demo_files)}、content {len(content_files)}；共 {total} 檔、{size/1e6:.1f} MB → {OUT}")
    tb = sum(len(fs) for _, _, fs in os.walk(OUT_B))
    sb = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT_B) for f in fs)
    print(f"site_b 共 {tb} 檔、{sb/1e6:.1f} MB → {OUT_B}" + ("" if B_URL else "（未設 OMNI_B_URL，入口站仍連站內 Demo）"))


ROUTER = """<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Omniplay Demo 2</title>
<meta name="claude:search" content="Second part of the Omniplay slot game hub: opens the playable browser demos of four larger slot games. Pick a game from the short list, or arrive from the hub's play button and go straight into the demo.">
<style>:root{color-scheme:light dark}body{margin:0;font:16px/1.6 system-ui,sans-serif;padding:32px max(5vw,16px)}h1{font-size:28px;margin:0 0 12px}a{display:inline-block;padding:10px 0}</style>
</head><body><h1>Omniplay Demo 2</h1><p>入口站「開始遊玩」會直接開對應遊戲；也可從下面選：</p><ul>__LINKS__</ul>
<script>{const R=__ROUTES__;const go=()=>{const k=location.hash.slice(1).toLowerCase();if(R[k])location.replace(R[k])};go();addEventListener("hashchange",go)}</script>
</body></html>
"""


SHIM = r"""(function () {
  var S = window.OMNI_SNAPSHOT || {}, real = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (u, o) {
    var url = String(u && u.url ? u.url : u);
    if (url.indexOf("https://api.github.com/") === 0) {
      var k = url.split("?")[0], cm = url.match(/\/commits\?path=([^&]+)/);
      try { k = cm ? "commits:" + decodeURIComponent(cm[1]) : decodeURIComponent(k); } catch (e) {}
      var hit = Object.prototype.hasOwnProperty.call(S, k);
      return Promise.resolve(new Response(hit ? JSON.stringify(S[k]) : "[]",
        { status: hit ? 200 : 404, headers: { "Content-Type": "application/json" } }));
    }
    return real(u, o);
  };
})();
"""


def patch_app(s):
    reps = [
        ('var PAGES_BASE = "https://" + OWNER + ".github.io/" + REPO;', 'var PAGES_BASE = ".";'),
        ('var BLOB_BASE = "https://github.com/" + OWNER + "/" + REPO + "/blob/main";', 'var BLOB_BASE = ".";'),
        ('var DEMO_PAGES = "https://" + OWNER + ".github.io/" + DEMO_REPO;', 'var DEMO_PAGES = "demo";'),
        ('playUrl: demoBase + "/",', 'playUrl: (window.OMNI_EXTERNAL || {})[folder] || demoBase + "/index.html",'),
        ('fetch(g.playUrl + "index.html",', 'fetch(g.playUrl,'),
    ]
    for a, b in reps:
        if a not in s:
            sys.exit("app.js 找不到要改的字串：" + a)
        s = s.replace(a, b)
    return s


if __name__ == "__main__":
    main()
