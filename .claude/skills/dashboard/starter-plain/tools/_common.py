# Shared code for tools/probe.py, wording.py and tables.py: the page map, sections, words, server and hidden browser.
# Reads: page-map.json, each section's table and words (calculations/<topic>.py, words/<topic>.json: found by
#   pylib/layout.py), the commentary file of the saved copy in use, and that copy (data/app.duckdb, or with slow filters one
#   of data/copies/: pylib/copies.py), read only.
# Writes nothing. Not run by itself: the three tools import it. The browser and server parts are run.py shot's code.
import datetime as dt
import decimal
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent   # the dashboard folder
MAP_FILE = ROOT / "page-map.json"
DB = ROOT / "data" / "app.duckdb"
ALL = "All"
COPY = {"set": {}}   # the saved copy open_db() opened: {"set": {slow filter: value}, ...}
try:   # words with long dashes print as written on a Windows console
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass


class Stop(Exception):
    pass


if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
from pylib import layout  # noqa: E402


def refuse_old():
    """A Stop when the dashboard is in the older form, a folder per section."""
    old = layout.old_form()
    if old:
        raise Stop(old)


# ------------------------------------------------------------------ the page map, sections, filters

def read_json(path: Path, default=None):
    if not path.is_file():
        return default
    return json.loads(path.read_text(encoding="utf-8").lstrip("\ufeff"))


def read_map() -> dict:
    m = read_json(MAP_FILE, {})
    if not isinstance(m, dict):
        raise Stop("page-map.json is not an object")
    return m


def _ids(entries) -> list:
    out = []
    for e in entries if isinstance(entries, list) else []:
        if isinstance(e, list):
            out += _ids(e)
        elif isinstance(e, str) and e.strip():
            out.append(e.split(":", 1)[0])
    return out


def tabs() -> list:
    """[{id, label, sections: [ids in page order]}] from the page map."""
    return [{"id": t["id"], "label": t.get("label", t["id"]), "sections": _ids(t.get("sections"))}
            for t in read_map().get("tabs") or [] if isinstance(t, dict) and t.get("id")]


def section_ids() -> list:
    """Every section with a "draws" line: those on a tab in page order first, then the rest."""
    m = read_map()
    have = layout.draws(m)
    return [s for s in layout.section_ids(m) if s in have]


def tab_of(sid: str):
    return next((t["id"] for t in tabs() if sid in t["sections"]), None)


def words(sid: str) -> dict:
    """A section's words entry {"headline", "note", "basis"} ({} when there is none or its file is broken)."""
    try:
        return layout.words(read_map(), sid)
    except layout.Problem:
        return {}


def commentary(sid: str):
    """The commentary unit a section shows (page-map.json "commentary"), or None."""
    return layout.commentary(read_map(), sid)


def kind(sid: str) -> str:
    return layout.kind(read_map(), sid)


def words_file(sid: str) -> str:
    """The words file a section's words sit in, for a fix line."""
    t = layout.topic_of(read_map(), sid)
    return layout.words_rel(t) if t else "page-map.json"


def base_kind(kind) -> str:
    """A filter line's kind without a copy's number: "dropdown-2" -> "dropdown"."""
    return re.sub(r"-\d+$", "", str(kind or "dropdown"))


def filter_specs() -> dict:
    """{name: {name, label, kind, column, place, type}} from the page map's filters list. type: the kind without a copy's
    number, or "slow" for a line with "slow": true (it picks the saved copy)."""
    found = read_map().get("filters") or []
    out = {}
    for f in found if isinstance(found, list) else []:
        if isinstance(f, dict) and f.get("name"):
            out[f["name"]] = {"kind": "dropdown", "label": f["name"], "column": f["name"], "place": "dashboard", **f}
            out[f["name"]]["type"] = "slow" if f.get("slow") else base_kind(out[f["name"]]["kind"])
    return out


def period_default(f: dict) -> str:
    """A period filter's starting grain: its "default", else its first option, else m."""
    opts = [o for o in f.get("options") or ["m", "q", "y"] if o in ("m", "q", "y")] or ["m"]
    return f.get("default") if f.get("default") in opts else opts[0]


def left_at_default() -> list:
    """Lines for the filters a tool does not vary: a range (both ends open) and a slow filter (the saved copy in use)."""
    out = []
    for n, f in filter_specs().items():
        if f["type"] == "range":
            out.append(f"{n} (range on {f['column']}) left at its default: both ends open")
        elif f["type"] == "slow":
            on = COPY.get("set", {}).get(n)
            out.append(f"{n} (slow filter) on the saved copy {n}={on} (one copy per run)" if on is not None
                       else f"{n} (slow filter) on the saved copy the page starts on (the newest, or its line's default)")
    return out


_grain = {}


def follows_grain(db, sid: str) -> bool:
    """Does the section's table follow a period filter? It is run once with no filter set, noting whether it asked for the
    grain (month=True in a helper call, or grain(filters)); a table that fails is judged by its code."""
    if sid in _grain:
        return _grain[sid]
    from pylib import dash
    found = False
    try:
        fn, ref = layout.table(read_map(), sid, _modules)
    except layout.Problem:
        _grain[sid] = False
        return False
    dash.TRACE = []
    try:
        fn(db, {})
        found = any(x[0] == "grain" for x in dash.TRACE)
    except Exception:   # noqa: BLE001 - judged by its code
        import inspect
        try:
            code = inspect.getsource(fn)
        except (OSError, TypeError):
            code = ""
        found = bool(re.search(r"month\s*=\s*True|\bgrain\s*\(", code))
    finally:
        dash.TRACE = None
    _grain[sid] = found
    return found


def reaching(sid: str) -> list:
    """The filter names that reach a section: the page-map filters placed on the dashboard, its tab or itself, but those
    its table "ignores" (page-map.json "ignores")."""
    from pylib.dash import reaches
    ignores, tab = layout.ignores(read_map(), sid), tab_of(sid)
    return [n for n, f in filter_specs().items() if n not in ignores and reaches(f.get("place"), sid, tab)]


def notes() -> dict:
    """The hand-written notes of the commentary file the page reads on the copy in use: {C2: words} (items with one string,
    no filters, no generated)."""
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from pylib import copies
    items = copies.commentary_items(ROOT, copies.page_map(ROOT), COPY["set"])
    return {it["id"]: it["commentary"] for it in items if isinstance(it, dict) and isinstance(it.get("id"), str)
            and isinstance(it.get("commentary"), str) and not it.get("filters") and not it.get("generated")}


# ------------------------------------------------------------------ the data: choices and section runs, in this process

def open_db(asked=None):
    """A read-only connection to the saved copy these slow values pick ({name: value}; none: the default copy, as the page
    starts on). COPY says which."""
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from pylib import copies
    refuse_old()
    pmap = copies.page_map(ROOT)
    if copies.old_reloads(pmap):
        raise Stop(copies.rename_line(copies.old_reloads(pmap)))
    specs = copies.slow_specs(pmap)
    COPY.clear()
    if not specs:
        if not DB.is_file():
            raise Stop("no data/app.duckdb yet: python load.py first")
        COPY.update({"set": {}, "db": DB})
    else:
        found = copies.usable(copies.saved(ROOT), specs)
        if not found:
            raise Stop("no saved copy of the data yet: python load.py " + " ".join(f"--set {f['name']}=<value>" for f in specs))
        asked = {k: str(v) for k, v in (asked or {}).items()}
        unknown = [k for k in asked if k not in {f["name"] for f in specs}]
        if unknown:
            raise Stop(f"--set {', '.join(unknown)}: not a slow filter (slow filters: {', '.join(f['name'] for f in specs)})")
        if asked and not any(all(c["set"].get(k) == v for k, v in asked.items()) for c in found):
            raise Stop(f"no saved copy for {copies.describe(asked)} (saved: " + "; ".join(copies.describe(c["set"]) for c in found)
                       + "); python load.py " + " ".join(f"--set {k}={v}" for k, v in asked.items()) + " saves one")
        COPY.update(copies.resolve(specs, found, asked))
    import duckdb
    return duckdb.connect(str(COPY["db"]), read_only=True)


def choices(db) -> dict:
    """Each filter's choices as /api/filters gives them: {name: [values]} (dropdown, multi-select), {name: [grains]}
    (period: m, q, y), {name: (first day, last day)} (date-range), {name: (lowest, highest)} (range); search, toggle and
    a slow filter: none."""
    specs = filter_specs()
    out = {}
    for name, f in specs.items():
        col, kind = f["column"], f["type"]
        if kind == "period":
            out[name] = [o for o in f.get("options") or ["m", "q", "y"] if o in ("m", "q", "y")]
            continue
        if kind == "slow":
            continue
        found = [r[0] for r in db.execute("SELECT DISTINCT table_name FROM information_schema.columns WHERE column_name = ? "
                                          "ORDER BY 1", [col]).fetchall()]
        if kind in ("dropdown", "multi-select"):
            values = set()
            for t in found:
                values.update(str(r[0]) for r in db.execute(f'SELECT DISTINCT "{col}" FROM "{t}"').fetchall() if r[0] is not None)
            order = [str(v) for v in f.get("order") or []]
            out[name] = [v for v in order if v in values] + sorted(values - set(order))
        elif kind == "date-range":
            lo = hi = None
            for t in found:
                a, b = db.execute(f'SELECT min(substr(CAST("{col}" AS VARCHAR), 1, 10)), '
                                  f'max(substr(CAST("{col}" AS VARCHAR), 1, 10)) FROM "{t}"').fetchone()
                lo = a if a and (lo is None or a < lo) else lo
                hi = b if b and (hi is None or b > hi) else hi
            out[name] = (lo, hi)
        elif kind == "range":
            lo = hi = None
            for t in found:
                a, b = db.execute(f'SELECT min(TRY_CAST("{col}" AS DOUBLE)), max(TRY_CAST("{col}" AS DOUBLE)) FROM "{t}"').fetchone()
                lo = a if a is not None and (lo is None or a < lo) else lo
                hi = b if b is not None and (hi is None or b > hi) else hi
            out[name] = (lo, hi)
    return out


def plain(v):
    """One value as the server sends it: NaN to None, dates to ISO text, numpy numbers to plain numbers."""
    if v is None or isinstance(v, (str, bool)):
        return v
    if hasattr(v, "item") and not isinstance(v, (list, dict)):
        v = v.item()
    if isinstance(v, decimal.Decimal):
        v = float(v)
    if isinstance(v, float):
        return None if math.isnan(v) or math.isinf(v) else v
    if isinstance(v, int):
        return v
    if isinstance(v, (dt.datetime, dt.date)):
        return v.isoformat()
    if hasattr(v, "isoformat"):
        return None if str(v) == "NaT" else v.isoformat()
    try:
        import pandas as pd
        if pd.isna(v):
            return None
    except (ImportError, TypeError, ValueError):
        pass
    return str(v)


_modules = {}   # topic -> its calculations module (or the Problem reading it), loaded once per run


def run_section(db, sid: str, filters: dict) -> dict:
    """{"rows", "figures"} as POST /api/section/<id> answers (the filters that do not reach it dropped), or {"error": one line}."""
    from pylib.dash import plain_error
    reach, specs = reaching(sid), filter_specs()
    filters = {k: v for k, v in (filters or {}).items() if (k in reach or k not in specs) and specs.get(k, {}).get("type") != "slow"}
    ref = layout.drawn(read_map(), sid)
    try:
        fn, ref = layout.table(read_map(), sid, _modules)
        out = fn(db, filters) or {}
        if not isinstance(out, dict):
            raise ValueError(f'{ref} must return {{"rows": [...], "figures": {{...}}}}')
        rows = out.get("rows")
        if hasattr(rows, "to_dict"):
            rows = rows.to_dict(orient="records")
        return {"rows": [{str(k): plain(v) for k, v in r.items()} for r in rows or []],
                "figures": {str(k): plain(v) for k, v in (out.get("figures") or {}).items()}}
    except layout.Problem as e:
        return {"error": str(e)}
    except Exception as e:   # noqa: BLE001 - said, not raised
        return {"error": plain_error(e, layout.calc_rel((layout.split(ref) or ("?",))[0]))}


# ------------------------------------------------------------------ words: {figure|format} as the page fills them
# One filler for reports and dashboards: pylib/fill.py (the same file in both starters).
from pylib.fill import (MONTHS, NA, REF_RE, NOTE_RE, LIB_SPEC, WORD_FORMATS, word_format, library_format,  # noqa: E402,F401
                        refs, segments, render)


def note_lines(sid: str) -> list:
    return layout.note_lines(words(sid))


# ------------------------------------------------------------------ server and hidden browser (run.py shot's code)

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


def config_port() -> int:
    cfg = read_json(ROOT / "dashboard.config.json", {}) or {}
    return int((cfg.get("server") or {}).get("port", 8766))


def serves_this_folder(port: int) -> bool:
    """A server on the port that answers /api/health and serves this folder's page-map.json, app.js and styles.css."""
    if http_get(f"http://127.0.0.1:{port}/api/health")[0] != 200:
        return False
    for f in ("page-map.json", "app.js", "styles.css"):
        st, body = http_get(f"http://127.0.0.1:{port}/{f}")
        if (ROOT / f).is_file() and (st != 200 or body != (ROOT / f).read_bytes()):
            return False
    return True


def start_server():
    """server.py's app on a free port, hidden: (process, port, log) or a Stop."""
    port = free_port()
    code = ("import sys, uvicorn; sys.path.insert(0, sys.argv[1]); import server; "
            "uvicorn.run(server.app, host='127.0.0.1', port=int(sys.argv[2]), log_level='warning')")
    log = tempfile.TemporaryFile()
    proc = subprocess.Popen([sys.executable, "-c", code, str(ROOT), str(port)], cwd=str(ROOT), stdout=log, stderr=log,
                            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    for _ in range(80):
        if proc.poll() is not None:
            break
        if http_get(f"http://127.0.0.1:{port}/api/health", 1)[0] == 200:
            return proc, port, log
        time.sleep(0.25)
    stop_server(proc, None)
    log.seek(0)
    last = [x for x in log.read().decode("utf-8", "replace").splitlines() if x.strip()][-2:]
    log.close()
    raise Stop(f"server.py did not start ({' | '.join(last) or 'no message'}); run python server.py to see why")


def stop_server(proc, log):
    if proc and proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(5)
        except subprocess.TimeoutExpired:
            proc.kill()
    if log:
        log.close()


class Browser:
    """A hidden Chrome or Edge with one page, driven over the DevTools protocol (a small websocket client, no packages).
    errors collects console errors, uncaught exceptions and failed requests from the moment it connects."""

    def __init__(self, exe: Path, width: int, height: int):
        import socket
        from urllib.parse import urlparse
        self.profile = tempfile.mkdtemp(prefix="dash-probe-")
        args = [str(exe), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
                f"--user-data-dir={self.profile}", "--remote-debugging-port=0", f"--window-size={width},{height}", "about:blank"]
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


# Is every section on the tab drawn (or showing an error)? -> "busy" | "done"   (run.py shot's test)
PAGE_STATE = """(() => {
  if (document.readyState !== 'complete' || !document.querySelector('#root *') || document.querySelector('#root > .page.loading')) return 'busy';
  const panel = document.querySelector('section.tab-panel:not([data-tab-hidden])') || document.querySelector('.tabs-body');
  if (!panel) return document.querySelector('.section-error') ? 'done' : 'busy';
  const busy = [...panel.querySelectorAll('section.section')].some((s) => s.classList.contains('refreshing') || s.querySelector('.section-loading')
    || (!s.querySelector('.section-error') && s.querySelector('[data-visual]') && !s.querySelector('[data-visual][data-drawn]')));
  return busy ? 'busy' : 'done';
})()"""


def settle(b: Browser, seconds: float = 60) -> bool:
    for _ in range(int(seconds * 4)):
        try:
            if b.evaluate(PAGE_STATE) == "done":
                time.sleep(0.3)
                return True
        except OSError:
            pass
        time.sleep(0.25)
    return False
