# Serves the built dashboard and its figures; the command Databricks Apps runs (app.yaml) and the check starts.
# Run from the dashboard folder: python tool/serve.py [--host 127.0.0.1] [--port 8000] [--dev]
# --dev adds dev mode's routes (tool/devapi.py) and listens on 127.0.0.1 only; tool/start.py --dev and the check use it.
# --parent <pid>: stop when that process has gone (dev mode's starter, even one killed by force), so no server is left running.
import argparse
import os
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def app_for(dev: bool):
    from tool.server import app
    if dev:
        from tool import devapi
        app.include_router(devapi.router)
        routes = app.router.routes   # the page's catch-all route goes last, after the dev routes
        last = [r for r in routes if getattr(r, "path", "") == "/{path:path}"]
        for r in last:
            routes.remove(r)
            routes.append(r)
    return app


def alive(pid: int) -> bool:
    """Whether a process is still running (Windows: asked of the system; elsewhere: signal 0)."""
    if os.name == "nt":
        import ctypes
        k = ctypes.windll.kernel32
        h = k.OpenProcess(0x1000, False, pid)   # PROCESS_QUERY_LIMITED_INFORMATION
        if not h:
            return False
        code = ctypes.c_ulong()
        ok = k.GetExitCodeProcess(h, ctypes.byref(code))
        k.CloseHandle(h)
        return bool(ok) and code.value == 259   # STILL_ACTIVE
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def watch(parent: int):
    """Ends this server once the parent process has gone."""
    def loop():
        while alive(parent):
            time.sleep(1)
        os._exit(0)
    threading.Thread(target=loop, daemon=True).start()


def main(argv=None):
    a = argparse.ArgumentParser(description="Serve the built dashboard.")
    a.add_argument("--host", default="127.0.0.1")
    a.add_argument("--port", type=int, default=8000)
    a.add_argument("--dev", action="store_true", help="add dev mode's routes (127.0.0.1 only)")
    a.add_argument("--parent", type=int, help="stop when this process has gone")
    args = a.parse_args(argv)
    if args.parent:
        watch(args.parent)
    import uvicorn
    uvicorn.run(app_for(args.dev), host="127.0.0.1" if args.dev else args.host, port=args.port, log_level="warning")


if __name__ == "__main__":
    main()
