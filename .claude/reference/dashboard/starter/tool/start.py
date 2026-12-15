# Starts the dashboard locally for a person: builds the page when a source changed, serves it, opens it. Ctrl+C stops it.
# A report: builds its one file (python tool/build.py) and opens it; nothing keeps running.
# Run from the folder: python tool/start.py [--port 8000] [--no-open] [--dev]
# --dev: dev mode, the author's view (labels, source cards, marks, ticks, rewording), served from source and reloaded on save;
# the same for a report (served by the Python server while dev mode runs; the report's sent file carries none of it).
import argparse
import shutil
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import core  # noqa: E402

SOURCES = ("sections", "tool", "theme", "dashboard.json", "report.json", "package.json", "vite.config.js")


def newest_source() -> float:
    t = 0.0
    for s in SOURCES:
        p = core.ROOT / s
        for f in ([p] if p.is_file() else p.rglob("*") if p.is_dir() else []):
            if f.is_file() and f.suffix in (".jsx", ".js", ".css", ".html", ".json") and "__pycache__" not in f.parts:
                t = max(t, f.stat().st_mtime)
    return t


def main(argv=None) -> int:
    a = argparse.ArgumentParser(description=f"Start the {core.KIND} locally.")
    a.add_argument("--port", type=int, default=8000)
    a.add_argument("--no-open", action="store_true", help="do not open the browser")
    a.add_argument("--dev", action="store_true", help="dev mode: the author's view, reloaded on every save")
    args = a.parse_args(argv)
    try:
        m = core.read_map()
    except core.Problem as e:
        print(f"PROBLEM: {e}")
        return 1
    if not list(core.data_dir(m).glob("*.parquet")):
        print("No data yet: run python pipeline/refresh.py from the project folder first.")
        return 1
    if args.dev:
        return dev(args)
    if core.IS_REPORT:
        from tool import build
        if build.main([]) != 0:
            return 1
        if not args.no_open:
            webbrowser.open(build.OUT.as_uri())
        print(f"Opened {build.OUT.name}: it is the file to send.")
        return 0
    index = core.ROOT / "dist" / "index.html"
    if not index.is_file() or index.stat().st_mtime < newest_source():
        if not (core.ROOT / "node_modules").is_dir():
            print("node_modules is missing: run npm install (once), then start again.")
            return 1
        print("Building the page ...", flush=True)
        npm = shutil.which("npm") or shutil.which("npm.cmd") or "npm"
        if subprocess.run([npm, "run", "build", "--silent"], cwd=core.ROOT).returncode != 0:
            print("The page does not build: run python tool/check.py to see why.")
            return 1
    url = f"http://127.0.0.1:{args.port}/"
    print(f"Dashboard at {url}  (Ctrl+C stops it)", flush=True)
    if not args.no_open:
        threading.Timer(1.5, lambda: webbrowser.open(url)).start()
    import uvicorn
    from tool.server import app
    uvicorn.run(app, host="127.0.0.1", port=args.port, log_level="warning")
    return 0


def dev(args) -> int:
    if not (core.ROOT / "node_modules").is_dir():
        print("node_modules is missing: run npm install (once), then start again.")
        return 1
    import time
    from tool.devrun import DevRun
    run = DevRun(args.port, quiet=False)
    print(f"Dev mode at {run.url}  (Ctrl+C stops it)", flush=True)
    if not args.no_open:
        webbrowser.open(run.url)
    try:
        while run.py.poll() is None and run.js.poll() is None:
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        run.stop()
    return 0


if __name__ == "__main__":
    sys.exit(main())
