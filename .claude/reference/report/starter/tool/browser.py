# A hidden Chrome or Edge driven over the DevTools protocol (a small websocket client, no packages), for the check.
# Not run by itself: tool/check.py imports it. Every browser it opens is closed by close(), even after a failure.
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

BROWSERS = [   # Chrome first: hidden Edge writes no picture on some machines
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "~/AppData/Local/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "~/AppData/Local/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
]
BROWSER_GLOBS = ["/opt/pw-browsers/chromium-*/chrome-linux*/chrome", "~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome"]
BROWSER_NAMES = ["google-chrome", "google-chrome-stable", "chrome", "chromium", "chromium-browser",
                 "msedge", "microsoft-edge", "microsoft-edge-stable"]


def browsers() -> list:
    import glob
    found = []
    more = [Path(g) for pat in BROWSER_GLOBS for g in sorted(glob.glob(os.path.expanduser(pat)))]
    for p in [Path(b).expanduser() for b in BROWSERS] + [Path(w) for w in (shutil.which(n) for n in BROWSER_NAMES) if w] + more:
        if p.is_file() and p.resolve() not in [f.resolve() for f in found]:
            found.append(p)
    return found


def free_port() -> int:
    import socket
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def http_get(url: str, timeout: float = 2):
    import urllib.request
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return r.status, r.read()
    except Exception:   # noqa: BLE001 - no answer is an answer
        return None, b""


class Browser:
    """A hidden Chrome or Edge with one page, driven over the DevTools protocol (a small websocket client, no packages).
    errors collects console errors, uncaught exceptions and failed requests from the moment it connects."""

    def __init__(self, exe: Path, width: int, height: int):
        import socket
        from urllib.parse import urlparse
        self.profile = tempfile.mkdtemp(prefix="dash-probe-")
        args = [str(exe), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
                f"--user-data-dir={self.profile}", "--remote-debugging-port=0", "--window-position=-2400,-2400", f"--window-size={width},{height}", "about:blank"]
        if hasattr(os, "geteuid") and os.geteuid() == 0:
            args.append("--no-sandbox")
        self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                     creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        self.sock, self.buf, self.id, self.errors, self.urls = None, bytearray(), 0, [], {}
        port_file, page = Path(self.profile) / "DevToolsActivePort", None
        for _ in range(80):
            if self.proc.poll() is not None:
                raise OSError(f"{exe.name} closed at start")
            if port_file.is_file() and port_file.read_text().strip():
                port = port_file.read_text().split()[0]
                st, body = http_get(f"http://127.0.0.1:{port}/json/list")
                page = next((t for t in json.loads(body or b"[]") if t.get("type") == "page"), None) if st == 200 else None
                if page:
                    break
            time.sleep(0.25)
        if not page:
            raise OSError(f"{exe.name} opened no debugging port")
        u = urlparse(page["webSocketDebuggerUrl"])
        self.sock = socket.create_connection((u.hostname, u.port), timeout=60)
        key = __import__("base64").b64encode(os.urandom(16)).decode()
        self.sock.sendall((f"GET {u.path} HTTP/1.1\r\nHost: {u.hostname}:{u.port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                           f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        while b"\r\n\r\n" not in self.buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise OSError("the browser refused the connection")
            self.buf += chunk
        head, _, rest = bytes(self.buf).partition(b"\r\n\r\n")
        if b" 101" not in head.split(b"\r\n", 1)[0]:
            raise OSError("the browser refused the connection")
        self.buf = bytearray(rest)
        for method in ("Page.enable", "Runtime.enable", "Log.enable", "Network.enable"):
            self.send(method)
        self.size(width, height)

    def _read(self, n: int) -> bytes:
        while len(self.buf) < n:
            chunk = self.sock.recv(max(65536, n - len(self.buf)))
            if not chunk:
                raise OSError("the browser closed the connection")
            self.buf += chunk
        out = bytes(self.buf[:n])
        del self.buf[:n]
        return out

    def _frame(self, op: int, data: bytes):
        n, head = len(data), bytearray([0x80 | op])
        head += bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + n.to_bytes(2, "big") if n < 65536 else bytes([0x80 | 127]) + n.to_bytes(8, "big")
        mask = os.urandom(4)
        self.sock.sendall(bytes(head) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def _message(self) -> dict:
        msg = bytearray()
        while True:
            b0, b1 = self._read(2)
            n = b1 & 0x7F
            n = int.from_bytes(self._read(2 if n == 126 else 8), "big") if n >= 126 else n
            mask = self._read(4) if b1 & 0x80 else None
            data = self._read(n)
            if mask:
                data = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
            op = b0 & 0x0F
            if op == 8:
                raise OSError("the browser closed the connection")
            if op == 9:
                self._frame(10, data)
                continue
            msg += data
            if b0 & 0x80 and op in (0, 1, 2):
                return json.loads(msg.decode("utf-8", "replace"))

    def _event(self, msg: dict):
        method, p = msg.get("method"), msg.get("params") or {}
        short = lambda u: re.sub(r"^https?://(localhost|127\.0\.0\.1):\d+", "", str(u or ""))  # noqa: E731
        if method == "Runtime.consoleAPICalled" and p.get("type") in ("error", "assert"):
            self.errors.append("console error: " + " ".join(str(x.get("value", x.get("description", ""))) for x in p.get("args", []))[:300])
        elif method == "Runtime.exceptionThrown":
            d = p.get("exceptionDetails", {})
            self.errors.append("uncaught: " + str((d.get("exception") or {}).get("description") or d.get("text") or "").split("\n")[0])
        elif method == "Log.entryAdded" and p.get("entry", {}).get("level") == "error" and p["entry"].get("source") != "network":
            e = p["entry"]
            self.errors.append(f"browser log: {e.get('text', '')[:300]}" + (f" ({short(e.get('url'))})" if e.get("url") else ""))
        elif method == "Network.requestWillBeSent":
            self.urls[p.get("requestId")] = p.get("request", {}).get("url")
        elif method == "Network.responseReceived" and p.get("response", {}).get("status", 0) >= 400:
            self.errors.append(f"failed request: {p['response']['status']} {short(p['response'].get('url'))}")
        elif method == "Network.loadingFailed" and not p.get("canceled"):
            self.errors.append(f"failed request: {p.get('errorText')} {short(self.urls.get(p.get('requestId')))}")

    def send(self, method: str, params: dict = None) -> dict:
        self.id += 1
        mine = self.id
        self._frame(1, json.dumps({"id": mine, "method": method, "params": params or {}}).encode())
        while True:
            msg = self._message()
            if msg.get("id") == mine:
                if "error" in msg:
                    raise OSError(f"{method}: {msg['error'].get('message')}")
                return msg.get("result") or {}
            if "method" in msg:
                self._event(msg)

    def evaluate(self, js: str):
        r = self.send("Runtime.evaluate", {"expression": js, "returnByValue": True, "awaitPromise": True})
        if r.get("exceptionDetails"):
            d = r["exceptionDetails"]
            raise OSError(str((d.get("exception") or {}).get("description") or d.get("text")).split("\n")[0])
        return (r.get("result") or {}).get("value")

    def size(self, width: int, height: int):
        self.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})

    def close(self):
        try:
            if self.sock:
                self.sock.close()
        except OSError:
            pass
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
        for _ in range(10):
            shutil.rmtree(self.profile, ignore_errors=True)
            if not Path(self.profile).exists():
                break
            time.sleep(0.3)

