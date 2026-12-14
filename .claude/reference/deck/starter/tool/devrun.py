# Starts and stops dev mode: the Python server with its dev routes and the page served from source (tool/dev/serve.mjs).
# Used by tool/start.py --dev and the check's dev pass. stop() ends both, even after a failure; and both are tied to the
# process that started them (--parent): if it is killed by force, they stop within a second or two by themselves.
import os
import shutil
import subprocess
import sys
import tempfile
import time

from tool import core
from tool.browser import free_port, http_get

NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


class DevRun:
    def __init__(self, port: int = 0, quiet: bool = True):
        self.api, self.port = free_port(), port or free_port()
        self.log = tempfile.TemporaryFile() if quiet else None
        out = self.log if quiet else None
        self.py = subprocess.Popen([sys.executable, str(core.ROOT / "tool" / "serve.py"), "--dev", "--port", str(self.api), "--parent", str(os.getpid())],
                                   cwd=core.ROOT, stdout=out, stderr=out, creationflags=NO_WINDOW)
        node = shutil.which("node") or "node"
        self.js = subprocess.Popen([node, str(core.ROOT / "tool" / "dev" / "serve.mjs"), str(self.port), str(self.api), str(os.getpid())],
                                   cwd=core.ROOT, stdout=out, stderr=out, creationflags=NO_WINDOW)
        self.url = f"http://127.0.0.1:{self.port}/"
        for _ in range(120):
            if self.py.poll() is not None or self.js.poll() is not None:
                break
            if http_get(f"http://127.0.0.1:{self.api}/api/health", 1)[0] == 200 and http_get(self.url, 2)[0] == 200:
                return
            time.sleep(0.25)
        why = self.tail()
        self.stop()
        raise core.Problem(f"dev mode did not start: {why or 'no message'}")

    def tail(self) -> str:
        if not self.log:
            return ""
        self.log.seek(0)
        return " | ".join([x for x in self.log.read().decode("utf-8", "replace").splitlines() if x.strip()][-3:])

    def stop(self):
        for p in (self.js, self.py):
            if p and p.poll() is None:
                p.terminate()
                try:
                    p.wait(5)
                except subprocess.TimeoutExpired:
                    p.kill()
        if self.log:
            self.log.close()
            self.log = None
