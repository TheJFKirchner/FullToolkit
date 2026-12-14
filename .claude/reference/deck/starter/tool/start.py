# Opens the deck for a person: builds its one file when a source changed (python tool/build.py) and opens it; nothing keeps running.
# Present: arrows or space; S opens the speaker view (notes, next slide, timer). The built file is the one to send.
# Run from the deck folder: python tool/start.py [--port 8000] [--no-open] [--dev]
# --dev: dev mode, the author's view (labels, source cards, marks, ticks, rewording), served from source and reloaded on save.
import argparse
import sys
import time
import webbrowser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import core  # noqa: E402


def main(argv=None) -> int:
    a = argparse.ArgumentParser(description="Open the deck.")
    a.add_argument("--port", type=int, default=8000)
    a.add_argument("--no-open", action="store_true", help="do not open the browser")
    a.add_argument("--dev", action="store_true", help="dev mode: the author's view, reloaded on every save")
    args = a.parse_args(argv)
    try:
        core.read_map()
    except core.Problem as e:
        print(f"PROBLEM: {e}")
        return 1
    if not (core.ROOT / "node_modules").is_dir():
        print("node_modules is missing: run npm install (once), then start again.")
        return 1
    if args.dev:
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
    from tool import build
    if build.main([]) != 0:
        return 1
    if not args.no_open:
        webbrowser.open(build.OUT.as_uri())
    print(f"Opened {build.OUT.name}: it is the file to send. Arrows or space move on; S opens the speaker view.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
