# Shared code for tools/probe.py, wording.py and tables.py: the page map, sections, words, server and hidden browser.
# Reads: page-map.json, sections/<id>/settings.json and data.py, the commentary file of the saved copy in use, and that copy
#   (data/app.duckdb, or with slow filters one of data/copies/: pylib/copies.py), read only.
# Writes nothing. Not run by itself: the three tools import it. The browser and server parts are run.py shot's code.
import datetime as dt
import decimal
import importlib.util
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
SECTIONS = ROOT / "sections"
DB = ROOT / "data" / "app.duckdb"
ALL = "All"
COPY = {"set": {}}   # the saved copy open_db() opened: {"set": {slow filter: value}, ...}
try:   # words with long dashes print as written on a Windows console
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass


class Stop(Exception):
    pass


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
    """Every section folder with a settings.json: those on a tab in page order first, then the rest."""
    on = list(dict.fromkeys(s for t in tabs() for s in t["sections"]))
    have = sorted(p.parent.name for p in SECTIONS.glob("*/settings.json")) if SECTIONS.is_dir() else []
    return [s for s in on if s in have] + [s for s in have if s not in on]


def tab_of(sid: str):
    return next((t["id"] for t in tabs() if sid in t["sections"]), None)


def settings(sid: str) -> dict:
    s = read_json(SECTIONS / sid / "settings.json", {})
    return s if isinstance(s, dict) else {}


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


def follows_grain(sid: str) -> bool:
    """Does the section's data.py follow a period filter (month=True in a helper call, or grain(filters))?"""
    f = SECTIONS / sid / "data.py"
    return f.is_file() and bool(re.search(r"month\s*=\s*True|\bgrain\s*\(", f.read_text(encoding="utf-8")))


def reaching(sid: str) -> list:
    """The filter names that reach a section: the page-map filters placed on the dashboard, its tab or itself, but those
    its settings.json "ignores"."""
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from pylib.dash import reaches
    ignores, tab = settings(sid).get("ignores") or [], tab_of(sid)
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


_modules = {}


def run_section(db, sid: str, filters: dict) -> dict:
    """{"rows", "figures"} as POST /api/section/<id> answers (the filters that do not reach it dropped), or {"error": one line}."""
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from pylib.dash import plain_error
    reach, specs = reaching(sid), filter_specs()
    filters = {k: v for k, v in (filters or {}).items() if (k in reach or k not in specs) and specs.get(k, {}).get("type") != "slow"}
    try:
        if sid not in _modules:
            spec = importlib.util.spec_from_file_location(f"section_{sid}", SECTIONS / sid / "data.py")
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            _modules[sid] = mod
        out = _modules[sid].run(db, filters) or {}
        if not isinstance(out, dict):
            raise ValueError('run must return {"rows": [...], "figures": {...}}')
        rows = out.get("rows")
        if hasattr(rows, "to_dict"):
            rows = rows.to_dict(orient="records")
        return {"rows": [{str(k): plain(v) for k, v in r.items()} for r in rows or []],
                "figures": {str(k): plain(v) for k, v in (out.get("figures") or {}).items()}}
    except Exception as e:   # noqa: BLE001 - said, not raised
        return {"error": plain_error(e, f"sections/{sid}/data.py")}


# ------------------------------------------------------------------ words: {figure|format} as the page fills them

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
NA = "n/a"
REF_RE = re.compile(r"\{([^{}]*)\}")
NOTE_RE = re.compile(r"\[\[(C\d+)\]\]")
LIB_SPEC = re.compile(r"^\+?((,|\$,|short|\$short)(\.[0-3])?|\$cents|\.[0-3]%)$")


def _num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _fixed(x: float, d: int) -> str:
    return f"{x:.{d}f}"


def _abbr(v: float) -> str:
    a = abs(v)
    div, unit = (1e9, "B") if a >= 1e9 else (1e6, "M") if a >= 1e6 else (1e3, "K") if a >= 1e3 else (1, "")
    s = _fixed(a / div, 1 if unit else 0)
    return (s[:-2] if s.endswith(".0") else s) + unit


def _digits(arg, default, hi, name):
    d = default if arg is None else arg
    try:
        n = int(d)
    except ValueError:
        raise ValueError(f'{name} decimals must be 0-{hi}, got "{arg}"')
    if not 0 <= n <= hi or str(n) != str(d).strip():
        raise ValueError(f'{name} decimals must be 0-{hi}, got "{arg}"')
    return n


def _round(v: float) -> int:   # Math.round
    return math.floor(v + 0.5)


def word_format(fmt: str, v, arg=None) -> str:
    """lib/format.js FORMATS, in Python."""
    if fmt == "pct":
        d = _digits(arg, "1", 6, "pct")
        return f"{_fixed(abs(v) * 100, d)}%" if _num(v) else NA
    if fmt == "pts":
        d = _digits(arg, "1", 3, "pts")
        return f"{_fixed(abs(v) * 100, d)} points" if _num(v) else NA
    if fmt == "money":
        d = None if arg is None else _digits(arg, "0", 2, "money")
        if not _num(v):
            return NA
        d = d if d is not None else (2 if abs(v) < 100 else 0)
        return f"{'-' if v < 0 else ''}${abs(v):,.{d}f}"
    if fmt == "compact":
        return f"{'-' if v < 0 else ''}${_abbr(v)}" if _num(v) else NA
    if fmt == "short":
        return f"{'-' if v < 0 else ''}{_abbr(v)}" if _num(v) else NA
    if fmt == "month":
        m = re.match(r"^(\d{4})-(\d{2})", str(v if v is not None else ""))
        if m:
            return f"{MONTHS[int(m.group(2)) - 1]} {m.group(1)}"
        return NA if v is None else str(v)
    if fmt == "int":
        return f"{_round(v):,}" if _num(v) else NA
    if fmt == "num":
        d = _digits(arg, "1", 6, "num")
        return f"{v:,.{d}f}" if _num(v) else NA
    if fmt == "change":
        d = _digits(arg, "1", 3, "change")
        if not _num(v):
            return NA
        return f"up {_fixed(v * 100, d)}%" if v > 0.005 else f"down {_fixed(-v * 100, d)}%" if v < -0.005 else "flat"
    if fmt == "direction":
        band = float(arg) if arg is not None else 0.5
        if not _num(v):
            return NA
        return "rose" if v > band / 100 else "fell" if v < -band / 100 else "was flat"
    if fmt == "signed":
        d = _digits(arg, "1", 3, "signed")
        return f"{'-' if v < 0 else '+'}{_fixed(abs(v) * 100, d)}%" if _num(v) else NA
    if fmt == "name":
        return NA if v is None or v == "" else str(v)
    raise KeyError(fmt)


WORD_FORMATS = ("pct", "pts", "money", "compact", "short", "month", "int", "num", "change", "direction", "signed", "name")


def _short1(a: float, dp):
    units = [(1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K"), (1, "")]
    k, d = 0, 1 if dp is None else dp
    while k < len(units) - 1 and a < units[k][0]:
        k += 1
    n = round(a / units[k][0] * 10 ** d) / 10 ** d
    if n >= 1000 and k > 0:
        k -= 1
        n = round(a / units[k][0] * 10 ** d) / 10 ** d
    return _group(n, 0 if dp is None else d, d) + units[k][1]


def _group(a: float, lo: int, hi: int) -> str:
    s = f"{a:,.{hi}f}"
    if hi > lo and "." in s:
        whole, frac = s.split(".")
        frac = frac.rstrip("0")
        frac = frac + "0" * max(0, lo - len(frac))
        s = whole + ("." + frac if frac else "")
    return s


def library_format(v, spec: str) -> str:
    """The library's number formats (lib/host-runtime.js format), in Python: "", ",", "$,", "short", "$short", ".1%" ..."""
    if v is None or v == "" or (isinstance(v, float) and not math.isfinite(v)):
        return ""
    m = re.search(r"\{v(?:\.([0-3]))?\}", spec)
    if m:
        return re.sub(r"\{v(?:\.([0-3]))?\}", lambda x: library_format(v, ",." + x.group(1) if x.group(1) else ","), spec)
    if spec == "text":
        return str(v)
    if spec == "month":
        mm = re.match(r"^(\d{4})-(\d{2})", str(v))
        return f"{MONTHS[int(mm.group(2)) - 1]} {mm.group(1)[2:]}" if mm and 1 <= int(mm.group(2)) <= 12 else str(v)
    sign = spec.startswith("+")
    if sign:
        spec = spec[1:]
    try:
        n = float(v) if not isinstance(v, bool) else float("nan")
    except (TypeError, ValueError):
        return str(v)
    if math.isnan(n):
        return str(v)
    a = abs(n)
    pct = re.match(r"^\.(\d)%$", spec)
    dm = re.search(r"\.(\d)$", spec)
    dp = int(dm.group(1)) if dm and not pct else None
    base = spec if dp is None else spec[:-2]
    if pct:
        s = _fixed(a * 100, int(pct.group(1))) + "%"
    elif base in ("short", "$short"):
        s = _short1(a, dp)
    elif base == "$,":
        s = _group(_round(a), 0, 0) if dp is None else _group(a, dp, dp)
    elif base == "$cents":
        s = _group(a, 2, 2)
    else:
        s = _group(a, 0, 2) if dp is None else _group(a, dp, dp)
    if spec.startswith("$"):
        s = "$" + s
    shown = bool(re.search(r"[1-9]", s))
    return ("-" if n < 0 and shown else "+" if sign and n > 0 and shown else "") + s


def refs(template: str) -> list:
    """Every {figure|format:arg} in a template: [(raw, inner, figure, format, arg)]."""
    out = []
    for m in REF_RE.finditer(str(template or "")):
        parts = [p.strip() for p in m.group(1).split("|")]
        metric, fmt = parts[0], parts[1] if len(parts) > 1 else ""
        f, _, arg = fmt.partition(":")
        out.append((m.group(0), m.group(1), metric, f.strip() or None, arg.strip() or None))
    return out


def segments(template, figures: dict, note_words: dict) -> list:
    """Text -> [(text, ref or None)], as app.js segmentsOf: each {figure|format} filled or "[missing: ...]", each [[C2]]
    the note's words (a [[C9]] the commentary file in use does not hold stays as written, so wording flags it)."""
    t = str(template or "")
    out, last = [], 0
    for m in REF_RE.finditer(t):
        if m.start() > last:
            out.append((t[last:m.start()], None))
        last = m.end()
        raw, inner, metric, fmt, arg = refs(m.group(0))[0]
        text = f"[missing: {inner}]"
        if metric and metric in figures and fmt:
            try:
                if fmt in WORD_FORMATS:
                    text = word_format(fmt, figures[metric], arg)
                elif LIB_SPEC.match(fmt) or fmt in ("month", "text") or re.search(r"\{v(\.[0-3])?\}", fmt):
                    text = library_format(figures[metric], fmt)
            except (ValueError, KeyError):
                pass
        out.append((text, (raw, metric, fmt)))
    if last < len(t):
        out.append((t[last:], None))
    filled = []
    for text, ref in out:
        if ref:
            filled.append((text, ref))
            continue
        filled.append((NOTE_RE.sub(lambda x: note_words.get(x.group(1), x.group(0)), text), None))
    return filled


def render(template, figures: dict, note_words: dict) -> str:
    return "".join(s for s, _ in segments(template, figures, note_words))


def note_lines(sid: str) -> list:
    return [str(n) for n in ([settings(sid).get("note")] if isinstance(settings(sid).get("note"), str)
                             else settings(sid).get("note") or []) if str(n).strip()]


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
