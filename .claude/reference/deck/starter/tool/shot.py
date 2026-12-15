# Takes pictures of the dashboard, report or deck in a hidden browser, into a temporary folder outside the project; prints each path.
# Run from the folder: python tool/shot.py [<tab id or slide ids> ...] [--dev] [--full <slide id>]
#   A dashboard: one PNG per tab (or the tabs named), the whole page, the filters at their start. A report: the whole page (each
#   tab when it has tabs). A deck: contact sheet pages, six slides a page (or only the slides named); --full <slide id>: one slide
#   at full size. --dev: the dev-mode view (labels and marks showing), served from source.
# A report or deck is pictured from its built file, a dashboard from its built page: older than a source, it says so and stops.
# Starts its own server and hidden browser (windows off-screen) and stops both before it ends, even after a failure.
import argparse
import base64
import html
import subprocess
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import core  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass

KIND = core.KIND
SOURCES = ("sections", "slides", "analysis", "theme", "commentary", "tool", "dashboard.json", "report.json", "deck.json",
           "package.json", "vite.config.js")

PAGE_DRAWN = """(() => {
  if (document.querySelector('.page-error')) return 'error: ' + document.querySelector('.page-error').textContent;
  const tab = document.querySelector('[data-tab-panel]');
  if (!tab) return 'busy';
  if ([...tab.querySelectorAll('section[data-section]')].some((s) => s.dataset.state === 'loading')) return 'busy';
  if ([...tab.querySelectorAll('[data-kind="chart"]')].some((c) => !c.hasAttribute('data-drawn') && !c.hasAttribute('data-failed'))) return 'busy';
  if (document.documentElement.hasAttribute('data-dev') && !window.__devState) return 'busy';
  return 'done';
})()"""

DECK_DRAWN = """(() => {
  if (document.querySelector('.page-error')) return 'error: ' + document.querySelector('.page-error').textContent;
  if (!window.__deckReady || !window.Reveal) return 'busy';
  const s = window.Reveal.getCurrentSlide();
  if (s && [...s.querySelectorAll('[data-kind="chart"]')].some((c) => !c.hasAttribute('data-drawn') && !c.hasAttribute('data-failed'))) return 'busy';
  if (document.documentElement.hasAttribute('data-dev') && !window.__devState) return 'busy';
  return 'done';
})()"""


def newest_source():
    best = (0.0, None)
    for s in SOURCES:
        p = core.ROOT / s
        for f in ([p] if p.is_file() else p.rglob("*") if p.is_dir() else []):
            if f.is_file() and "__pycache__" not in f.parts and f.name != "dev-checked.json" and not (s == "tool" and f.suffix == ".py"):
                best = max(best, (f.stat().st_mtime, f), key=lambda x: x[0])
    for f in core.data_dir(core.read_map()).glob("*.parquet"):
        best = max(best, (f.stat().st_mtime, f), key=lambda x: x[0])
    return best


def stale(page: Path):
    """The source newer than the built page (its path from the folder), or None."""
    t, f = newest_source()
    if not page.is_file():
        return f"{page.name} (not built yet)"
    return f.relative_to(core.ROOT).as_posix() if f and t > page.stat().st_mtime else None


def wait(b, test: str, what: str) -> None:
    got = None
    for _ in range(240):
        time.sleep(0.25)
        try:
            got = b.evaluate(test)
        except OSError:
            continue
        if got == "done":
            time.sleep(0.5)
            return
        if isinstance(got, str) and got.startswith("error"):
            raise core.Problem(f"{what}: the page shows an {got}")
    raise core.Problem(f"{what}: the page did not finish drawing within a minute")


def png(b, path: Path, width: int = None, height: int = None) -> Path:
    if width:
        b.size(width, height)
        time.sleep(0.4)
    shot = b.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
    path.write_bytes(base64.b64decode(shot["data"]))
    return path


def full_page(b, path: Path) -> Path:
    h = int(b.evaluate("Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)") or 900)
    return png(b, path, 1280, min(max(h, 400), 16000))


def sheet(b, out: Path, n: int, of: int, tiles: list) -> Path:
    """One contact sheet page: up to six slides, 3 across and 2 down, each at half size with its label."""
    cells = "".join(f'<figure><img src="data:image/png;base64,{data}"><figcaption>{html.escape(label)}</figcaption></figure>' for label, data in tiles)
    page = out / f"sheet-{n}.html"
    page.write_text("<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#5B6770}"
                    "body{display:grid;grid-template-columns:repeat(3,640px);gap:16px;padding:16px;font:600 13px Segoe UI,sans-serif;color:#fff}"
                    "figure{margin:0}img{display:block;width:640px;height:360px;background:#fff}figcaption{padding:4px 2px 0}</style>"
                    f"{cells}", encoding="utf-8")
    rows = (len(tiles) + 2) // 3
    b.send("Page.navigate", {"url": page.as_uri()})
    time.sleep(0.6)
    shot = png(b, out / f"sheet-{n}.png", 3 * 640 + 4 * 16, rows * (360 + 24) + (rows + 1) * 16)
    page.unlink()
    return shot


def deck(b, url: str, out: Path, wanted: list, full: str) -> list:
    ids = [s["id"] for s in core.slides(core.read_map())]
    b.size(1280, 720)
    b.send("Page.navigate", {"url": url})
    wait(b, DECK_DRAWN, "the deck")
    pick = [full] if full else (wanted or ids)
    tiles = []
    for sid in pick:
        b.evaluate(f"window.Reveal.slide({ids.index(sid)})")
        time.sleep(0.5)
        wait(b, DECK_DRAWN, sid)
        data = b.send("Page.captureScreenshot", {"format": "png"})["data"]
        if full:
            p = out / f"{sid}.png"
            p.write_bytes(base64.b64decode(data))
            return [p]
        tiles.append((f"{ids.index(sid) + 1}. {sid}", data))
    pages = [tiles[i:i + 6] for i in range(0, len(tiles), 6)]
    return [sheet(b, out, k + 1, len(pages), p) for k, p in enumerate(pages)]


def main(argv=None) -> int:
    a = argparse.ArgumentParser(description=f"Pictures of the {KIND}, into a temporary folder outside the project.")
    a.add_argument("names", nargs="*", help="tab ids (a dashboard or report) or slide ids (a deck); none: all")
    a.add_argument("--dev", action="store_true", help="the dev-mode view: labels and marks showing")
    a.add_argument("--full", metavar="SLIDE", help="a deck: one slide at full size")
    args = a.parse_args(argv)
    try:
        m = core.read_map()
    except core.Problem as e:
        print(f"PROBLEM: {e}")
        return 1
    if KIND == "deck":
        ids = [s["id"] for s in core.slides(m)]
        bad = [x for x in args.names + ([args.full] if args.full else []) if x not in ids]
        if bad:
            print(f"No slide {bad[0]}: the slides are {', '.join(ids)}")
            return 1
    else:
        if args.full:
            print("--full is for a deck's slide: a dashboard or report is pictured a whole page at a time")
            return 1
        ids = [t["id"] for t in core.tabs(m)]
        bad = [x for x in args.names if x not in ids]
        if bad:
            print(f"No tab {bad[0]}: the tabs are {', '.join(ids)}")
            return 1
    built = core.ROOT / f"{core.ROOT.name}.html" if core.IS_REPORT else core.ROOT / "dist" / "index.html"
    if not args.dev:
        old = stale(built)
        if old:
            how = "python tool/build.py" if core.IS_REPORT else "python tool/start.py, or npm run build"
            print(f"The page is older than {old}: build first ({how}), then take the pictures again")
            return 1
    from tool import browser as br
    exes = br.browsers()
    if not exes:
        print("PROBLEM: no Chrome or Edge found for the pictures: install one")
        return 1
    out = Path(tempfile.mkdtemp(prefix=f"shot-{core.ROOT.name}-"))
    server, run, b, made = None, None, None, []
    try:
        if args.dev:
            from tool.devrun import DevRun
            run = DevRun()
            base = run.url
        elif core.IS_REPORT:
            base = built.as_uri()
        else:
            port = br.free_port()
            server = subprocess.Popen([sys.executable, str(core.ROOT / "tool" / "serve.py"), "--port", str(port)], cwd=core.ROOT,
                                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            for _ in range(80):
                if server.poll() is not None or br.http_get(f"http://127.0.0.1:{port}/api/health", 1)[0] == 200:
                    break
                time.sleep(0.25)
            base = f"http://127.0.0.1:{port}/"
        b = br.Browser(exes[0], 1280, 900)
        if KIND == "deck":
            made = deck(b, base + "?export", out, args.names, args.full)
        else:
            tabs = core.tabs(m)
            for t in [t for t in tabs if not args.names or t["id"] in args.names]:
                b.size(1280, 900)
                b.send("Page.navigate", {"url": f"{base}#tab={t['id']}"})
                wait(b, PAGE_DRAWN, f"tab {t['id']}")
                name = "page" if core.single_page(m) else t["id"]
                made.append(full_page(b, out / f"{name}{'-dev' if args.dev else ''}.png"))
    except (core.Problem, OSError) as e:
        print(f"PROBLEM: {e}")
        return 1
    finally:
        if b:
            b.close()
        if run:
            run.stop()
        if server and server.poll() is None:
            server.terminate()
            try:
                server.wait(5)
            except subprocess.TimeoutExpired:
                server.kill()
    for p in made:
        print(p)
    print(f"{len(made)} picture{'s' if len(made) != 1 else ''} of the {KIND}{' in dev mode' if args.dev else ''}, in {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
