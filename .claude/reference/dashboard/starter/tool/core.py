# Reads the map, the analysis scripts and the data files, and runs figures on rows narrowed by the filters.
# One tool for both forms: a folder with dashboard.json is a dashboard, one with report.json a report (no filters; its
# figures worked out once, at build). Used by every script in tool/. Never edited per dashboard or report.
import copy
import importlib.util
import inspect
import json
import math
import re
import sys
import threading
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent   # the dashboard or report folder
IS_REPORT = (ROOT / "report.json").is_file() and not (ROOT / "dashboard.json").is_file()
KIND = "report" if IS_REPORT else "dashboard"
MAP_FILE = ROOT / f"{KIND}.json"
MAP_NAME = MAP_FILE.name
SINGLE_TAB = "main"                             # a map with "sections" and no "tabs": one page, files in sections/main/
USER_TO_WRITE = "[user to write]"
ANALYSIS = ROOT / "analysis"
SECTIONS = ROOT / "sections"
COMMENTARY = ROOT / "commentary"
VALUE_CAP = 50                                  # the check runs each figure under at most this many values of a filter
CONTROLS = ("dropdown", "multi-select", "period", "buttons", "range", "date-range", "toggle", "search")
LISTED = ("dropdown", "multi-select", "period", "buttons")   # the controls that offer the column's values
QUICK = ("3", "6", "12", "ytd")                 # a date-range's quick ranges: whole months back from the data's last date
SECTION_ID = re.compile(r"^S\d+$")
PIECE_ID = re.compile(r"^C\d+$")


class Problem(Exception):
    """A problem a person fixes: the message names the file and the fix."""


# ------------------------------------------------------------------ the map

def read_map() -> dict:
    if (ROOT / "report.json").is_file() and (ROOT / "dashboard.json").is_file():
        raise Problem("the folder holds both dashboard.json and report.json: keep one (a dashboard or a report)")
    if not MAP_FILE.is_file():
        raise Problem("dashboard.json (a dashboard) or report.json (a report) is missing: copy it from the starter")
    try:
        m = json.loads(MAP_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise Problem(f"{MAP_NAME} is not valid JSON (line {e.lineno}, column {e.colno}): {e.msg}")
    if not isinstance(m, dict):
        raise Problem(f"{MAP_NAME} is not a JSON object: copy it from the starter")
    return m


def tabs(m: dict) -> list:
    """The map's tabs; a map with "sections" and no "tabs" is one page: a single tab "main" (files in sections/main/)."""
    if m.get("tabs"):
        return list(m.get("tabs") or [])
    if m.get("sections"):
        return [{"id": SINGLE_TAB, "label": "", "sections": list(m.get("sections") or [])}]
    return []


def single_page(m: dict) -> bool:
    return not m.get("tabs") and bool(m.get("sections"))


def data_dir(m: dict = None) -> Path:
    """The data folder the map names ("data"), from the output's folder or a full path. The folder is the project's, shared."""
    m = m if m is not None else read_map()
    return folder(m.get("data") or "data")


def filters(m: dict) -> list:
    """The map's filters, each with name, label, column (default: its name), columns (a search's columns; else [column]),
    control, all (the words for no choice)."""
    out = []
    for f in (m.get("filters") or []) if not IS_REPORT else []:
        f = dict(f)
        cols = f.get("columns")
        cols = [str(c) for c in cols] if isinstance(cols, list) and cols else [str(cols)] if isinstance(cols, str) and cols else None
        f.setdefault("column", cols[0] if cols else f.get("name"))
        f["columns"] = cols or [f["column"]]
        f.setdefault("label", str(f.get("name", "")).replace("_", " ").capitalize())
        f.setdefault("control", "dropdown")
        f.setdefault("all", "All")
        out.append(f)
    return out


def follows(f: dict, cols) -> bool:
    """A data file follows a filter when it has the filter's column (a search: any of its columns)."""
    return any(c in cols for c in f["columns"])


# ------------------------------------------------------------------ a filter's value, and the rows it leaves
# The value a filter holds, as the page sends it: dropdown, period, buttons: one value; multi-select: a list; range:
# "low..high" (numbers); date-range: "YYYY-MM-DD..YYYY-MM-DD"; toggle: "off" (its "leaves_out" rows left out) or nothing;
# search: the text. Nothing ("", None, []) is no filter.

def pair(v):
    """A range or date-range value as (low, high) text, or None: "low..high", or {"low", "high"} / {"from", "to"}."""
    if isinstance(v, dict):
        a, b = v.get("low", v.get("from")), v.get("high", v.get("to"))
    else:
        a, _, b = str(v or "").partition("..")
    a, b = str(a if a is not None else "").strip(), str(b if b is not None else "").strip()
    return (a, b) if a and b else None


def normal(f: dict, v):
    """The value in one plain form (None: not set): text, a sorted tuple for a multi-select, "low..high" for a range."""
    c = f["control"]
    if isinstance(v, list):
        v = [str(x) for x in v if x not in (None, "")]
        return tuple(sorted(v)) if v else None
    if v in (None, ""):
        return None
    if c in ("range", "date-range"):
        p = pair(v)
        return f"{p[0]}..{p[1]}" if p else None
    if c == "toggle":
        return "off" if str(v).lower() in ("off", "false", "0") else None
    if c == "search":
        return str(v).strip() or None
    return str(v)


def narrow(rows, f: dict, v):
    """The rows a set filter leaves (v as normal() gives it)."""
    import pandas as pd
    c, col = f["control"], f["column"]
    if c == "search":
        cols = [x for x in f["columns"] if x in rows.columns]
        if not cols:
            return rows
        hit = None
        for x in cols:
            h = rows[x].astype(str).str.contains(v, case=False, regex=False, na=False)
            hit = h if hit is None else hit | h
        return rows[hit]
    if c == "range":
        lo, hi = (float(x) for x in pair(v))
        x = pd.to_numeric(rows[col], errors="coerce")
        return rows[(x >= lo) & (x <= hi)]
    if c == "date-range":
        lo, hi = (pd.Timestamp(x) for x in pair(v))
        x = as_dates(rows[col])
        return rows[(x >= lo) & (x <= hi)]
    if c == "toggle":
        out = f.get("leaves_out")
        out = [str(x) for x in out] if isinstance(out, list) else [str(out)]
        return rows[~rows[col].astype(str).isin(out)]
    vals = list(v) if isinstance(v, tuple) else [v]
    return rows[rows[col].astype(str).isin(vals)]


def as_dates(s):
    """A column as dates: dates stay dates; text "2026-03" or "2026-03-15" is read as a date (a month: its first day)."""
    import pandas as pd
    if pd.api.types.is_datetime64_any_dtype(s):
        return s.dt.tz_localize(None) if getattr(s.dt, "tz", None) is not None else s
    return pd.to_datetime(s.astype(str), errors="coerce", format="mixed")


def sections(m: dict) -> list:
    """Every section in the map, in order: {id, tab, figure, purpose, script, function}."""
    out = []
    for t in tabs(m):
        for s in t.get("sections") or []:
            fig = str(s.get("figure") or "")
            script, _, fn = fig.partition(".")
            out.append({"id": s.get("id"), "tab": t.get("id"), "figure": fig, "purpose": s.get("purpose", ""),
                        "script": script, "function": fn})
    return out


def section_files(tab: str, sid: str) -> list:
    folder = SECTIONS / str(tab)
    return sorted(folder.glob(f"{sid}-*.jsx")) if folder.is_dir() else []


MASTHEADS = ROOT / "theme" / "masthead"        # a library masthead's folder, copied in as it is: theme/masthead/MH-03-report-cover/
NAVS = ("tabs", "rail")                         # "nav": the tab row (default) or a rail down the left


def masthead(m: dict):
    """The map's "masthead" as {"item": name, <place>: value, ...}, or None (the built-in page top). A string names the item."""
    v = m.get("masthead")
    if v in (None, "", {}):
        return None
    return {"item": v} if isinstance(v, str) else dict(v) if isinstance(v, dict) else {"item": v}


def masthead_folder(name) -> Path:
    """The folder under theme/masthead/ the name picks: its whole name, its id (MH-03) or its short name (report-cover)."""
    want = str(name or "").strip().lower()
    if not want or not MASTHEADS.is_dir():
        return None
    for d in sorted(p for p in MASTHEADS.iterdir() if p.is_dir()):
        n = d.name.lower()
        if n == want or n.startswith(want + "-") or n.endswith("-" + want):
            return d
    return None


def masthead_figures(m: dict) -> dict:
    """{place: figure} for each place of the masthead that is a box (its folder has <place>.visual.js): there, the value names a figure."""
    mh = masthead(m)
    d = masthead_folder(mh.get("item")) if mh else None
    if not d:
        return {}
    return {k: str(v) for k, v in mh.items() if k != "item" and isinstance(v, str) and (d / f"{k}.visual.js").is_file()}


# ------------------------------------------------------------------ the analysis scripts

def script_names() -> list:
    return sorted(p.stem for p in ANALYSIS.glob("*.py") if not p.stem.startswith("_")) if ANALYSIS.is_dir() else []


_modules = {}


def load_script(m: dict, name: str):
    """analysis/<name>.py as a module, reloaded when the file changes. The map's "analytics" folder is put on Python's path."""
    path = ANALYSIS / f"{name}.py"
    if not path.is_file():
        raise Problem(f"analysis/{name}.py is missing: a figure names script \"{name}\"; add the file or correct the figure in {MAP_NAME}")
    for p in (ROOT, ANALYSIS, folder(m.get("analytics"))):
        if p and str(p) not in sys.path:
            sys.path.insert(0, str(p))
    stamp = path.stat().st_mtime_ns
    got = _modules.get(name)
    if got and got[0] == stamp:
        return got[1]
    spec = importlib.util.spec_from_file_location(f"analysis_{name}", path)
    mod = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(mod)
    except Exception as e:  # noqa: BLE001 - the person sees the error with its file
        raise Problem(f"analysis/{name}.py does not load: {type(e).__name__}: {e}")
    _modules[name] = (stamp, mod)
    return mod


def folder(v):
    """A folder the map names, from the output's folder (or a full path); None when the map names none."""
    if not v:
        return None
    p = Path(str(v))
    return (p if p.is_absolute() else ROOT / p).resolve()


def figures_of(mod) -> dict:
    """A script's figures: every public function defined in it."""
    return {n: f for n, f in inspect.getmembers(mod, inspect.isfunction)
            if not n.startswith("_") and f.__module__ == mod.__name__}


def all_figures(m: dict) -> list:
    """Every figure in analysis/, as "<script>.<function>"."""
    out = []
    for s in script_names():
        try:
            out += [f"{s}.{n}" for n in figures_of(load_script(m, s))]
        except Problem:
            continue
    return out


RESERVED = ("settings", "chosen")


def made_by_pipeline(m: dict, name: str) -> bool:
    """The project's pipeline makes data file <name>: pipeline/<name>.py, or <name>.parquet named in pipeline/refresh.py."""
    pipe = data_dir(m).parent / "pipeline"
    steps = pipe / "refresh.py"
    return (pipe / f"{name}.py").is_file() or (steps.is_file() and f"{name}.parquet" in steps.read_text(encoding="utf-8"))


def no_data(name: str) -> str:
    return f"data file {name}.parquet is missing: run python pipeline/refresh.py from the project folder"


# ------------------------------------------------------------------ the data

class Data:
    """The data files a figure names, read into memory; answers remembered per figure and filter choice until a data file,
    an analysis script or the map changes."""

    def __init__(self):
        self.stamp, self.frames, self.cache, self.working = None, {}, {}, {}
        self.lock = threading.Lock()

    def current_stamp(self, m: dict):
        files = sorted(data_dir(m).glob("*.parquet")) + sorted(ANALYSIS.glob("*.py")) + [MAP_FILE]
        return tuple((str(p), p.stat().st_mtime_ns, p.stat().st_size) for p in files if p.is_file())

    def fresh(self, m: dict):
        st = self.current_stamp(m)
        with self.lock:
            if st != self.stamp:
                self.stamp, self.frames, self.cache, self.working = st, {}, {}, {}

    def frame(self, m: dict, name: str):
        import pandas as pd
        if name not in self.frames:
            p = data_dir(m) / f"{name}.parquet"
            if not p.is_file():
                raise Problem(no_data(name))
            self.frames[name] = pd.read_parquet(p)
        return self.frames[name]

    def figure(self, m: dict, figure: str):
        """A figure's function, the data files it names (in order) and its KEEPS filters."""
        script, _, fn = figure.partition(".")
        mod = load_script(m, script)
        func = figures_of(mod).get(fn)
        if func is None:
            raise Problem(f"analysis/{script}.py has no figure function {fn}(): add it, or correct the figure in {MAP_NAME}")
        there = sorted(p.stem for p in data_dir(m).glob("*.parquet"))
        files = []
        for arg in inspect.signature(func).parameters:
            if arg in RESERVED:
                continue
            if arg not in there:
                if made_by_pipeline(m, arg):
                    raise Problem(no_data(arg))
                raise Problem(f"analysis/{script}.py {fn}(): argument \"{arg}\" is not a data file, settings or chosen; "
                              f"the data files are: {', '.join(there) or 'none (run python pipeline/refresh.py from the project folder)'}")
            files.append(arg)
        keeps = (getattr(mod, "KEEPS", None) or {}).get(fn) or []
        return func, files, keeps

    def used(self, m: dict) -> list:
        """The data files this output's figures name (the data folder is shared and may hold others)."""
        out = []
        for fig in [s["figure"] for s in sections(m)] + list(masthead_figures(m).values()):
            try:
                out += self.figure(m, fig)[1]
            except Problem:
                continue
        return list(dict.fromkeys(out))

    def reach(self, m: dict, figure: str) -> dict:
        """{follows, ignores, only_some}: the filters a figure follows (one of its data files has the column) and does not;
        only_some: [(filter, files it narrows, files it does not)] for a filter that reaches some of its files, not in KEEPS."""
        _, files, keeps = self.figure(m, figure)
        cols = {n: self.frame(m, n).columns for n in files}
        out = {"follows": [], "ignores": [], "only_some": []}
        for f in filters(m):
            hit = [n for n in files if follows(f, cols[n])]
            out["follows" if hit else "ignores"].append(f["name"])
            if hit and len(hit) < len(files) and f["name"] not in keeps:
                out["only_some"].append((f["name"], hit, [n for n in files if n not in hit]))
        return out

    def values(self, m: dict, column: str) -> list:
        """Every value of a column across the data files this output uses, sorted."""
        seen = set()
        for n in self.used(m):
            df = self.frame(m, n)
            if column in df.columns:
                seen.update(str(v) for v in df[column].dropna().unique())
        return sorted(seen)

    def span(self, m: dict, f: dict):
        """A range's lowest and highest number, or a date-range's first and last day (ISO text), across the data files this
        output uses; None when none has its column. A month column ("2026-09") ends on the month's last day."""
        import pandas as pd
        lo = hi = None
        months = True
        for n in self.used(m):
            df = self.frame(m, n)
            if f["column"] not in df.columns:
                continue
            s = df[f["column"]].dropna()
            if f["control"] == "date-range":
                months = months and bool(len(s)) and s.astype(str).str.fullmatch(r"\d{4}-\d{2}").all()
                s = as_dates(s).dropna()
            else:
                s = pd.to_numeric(s, errors="coerce").dropna()
            if len(s):
                lo = s.min() if lo is None else min(lo, s.min())
                hi = s.max() if hi is None else max(hi, s.max())
        if lo is None:
            return None
        if f["control"] == "date-range":
            if months:
                hi = hi + pd.offsets.MonthEnd(0)
            return lo.strftime("%Y-%m-%d"), hi.strftime("%Y-%m-%d")
        return plain(lo), plain(hi)

    def cases(self, m: dict, f: dict) -> list:
        """The values the check (and figure.py --by) runs a figure under, for one filter: every value of a listed control
        (at most VALUE_CAP); a range's low half, high half and whole span; a date-range's first half, second half and last
        3 months; a toggle off and on; a search for the start of a value in small letters, the same in capitals, and text no
        row holds."""
        c = f["control"]
        if c in LISTED:
            vals = self.values(m, f["column"])[:VALUE_CAP]
            return [[v] for v in vals] if c == "multi-select" else vals
        if c == "toggle":
            return ["off", "on"]
        if c == "search":
            seen = []
            for col in f["columns"]:
                seen += self.values(m, col)[:1]
            part = seen[0][:3].lower() if seen else "a"
            return [part, part.upper(), "zzzz-no-row-holds-this"]
        sp = self.span(m, f)
        if not sp:
            return []
        if c == "range":
            lo, hi = float(sp[0]), float(sp[1])
            mid = lo + (hi - lo) / 2
            return [f"{num(lo)}..{num(mid)}", f"{num(mid)}..{num(hi)}", f"{num(lo)}..{num(hi)}"]
        import pandas as pd
        a, b = pd.Timestamp(sp[0]), pd.Timestamp(sp[1])
        mid = a + (b - a) / 2
        d = lambda x: x.strftime("%Y-%m-%d")  # noqa: E731
        return [f"{d(a)}..{d(mid)}", f"{d(mid + pd.Timedelta(days=1))}..{d(b)}", quick(f, sp, "3")]

    def run(self, m: dict, figure: str, chosen: dict) -> dict:
        """{data, follows, ignores} for one figure under the filter choices. Each data file it names gets its rows narrowed by
        the set filters whose column it has (none for a filter in its KEEPS); answers are remembered per choice."""
        self.fresh(m)
        func, files, keeps = self.figure(m, figure)
        r = self.reach(m, figure)
        fs = {f["name"]: f for f in filters(m)}
        used = [(n, normal(fs[n], chosen.get(n))) for n in r["follows"] if normal(fs[n], chosen.get(n)) is not None]
        key = (figure, tuple(used))
        with self.lock:
            if key in self.cache:
                return {"data": self.cache[key], "follows": r["follows"], "ignores": r["ignores"]}
            busy = self.working.setdefault(key, threading.Lock())
        with busy:   # two requests for the same answer at once: the second waits for the first
            if key not in self.cache:
                args = {}
                for n in files:
                    rows = self.frame(m, n)
                    for name, v in used:
                        if name not in keeps and follows(fs[name], rows.columns):
                            rows = narrow(rows, fs[name], v)
                    args[n] = rows.copy()
                args["settings"] = copy.deepcopy(m.get("settings") or {})
                args["chosen"] = {name: chosen[name] for name, _ in used}
                want = inspect.signature(func).parameters
                self.cache[key] = plain(func(**{k: v for k, v in args.items() if k in want}))
        return {"data": self.cache[key], "follows": r["follows"], "ignores": r["ignores"]}


def num(x: float) -> str:
    """A bound as short text: 2500 not 2500.0; at most 2 decimals."""
    r = round(float(x), 2)
    return str(int(r)) if r == int(r) else str(r)


def quick(f: dict, sp, key: str) -> str:
    """A date-range's quick range as "from..to": whole months back from the last day (ytd: from 1 January), ending on it,
    never before the first day."""
    import pandas as pd
    a, b = pd.Timestamp(sp[0]), pd.Timestamp(sp[1])
    s = pd.Timestamp(b.year, 1, 1) if key == "ytd" else (pd.Timestamp(b.year, b.month, 1) - pd.DateOffset(months=int(key) - 1))
    s = max(s, a)
    return f"{s.strftime('%Y-%m-%d')}..{b.strftime('%Y-%m-%d')}"


def filter_info(m: dict, data: "Data") -> list:
    """Each filter as the page needs it: its values (a listed control), its span ("min", "max": a range or date-range), a
    range's "step", and "start" as a value (a date-range's quick range worked out to its dates)."""
    out = []
    for f in filters(m):
        f = dict(f, values=data.values(m, f["column"]) if f["control"] in LISTED else [])
        if f["control"] in ("range", "date-range"):
            sp = data.span(m, f)
            f["min"], f["max"] = (f.get("min", sp[0]), f.get("max", sp[1])) if sp else (f.get("min"), f.get("max"))
            if f["control"] == "range" and "step" not in f and sp:
                width = float(f["max"]) - float(f["min"])
                f["step"] = 10 ** math.floor(math.log10(width / 100)) if width > 0 else 1
            if f["control"] == "date-range" and str(f.get("start")) in QUICK and sp:
                f["start"] = quick(f, (f["min"], f["max"]), str(f["start"]))
        out.append(f)
    return out


def plain(v):
    """A figure's answer as JSON: a table becomes a list of rows, numbers stay numbers, a missing value is null."""
    import numpy as np
    import pandas as pd
    if isinstance(v, pd.DataFrame):
        return [plain(r) for r in v.to_dict(orient="records")]
    if isinstance(v, pd.Series):
        return {str(k): plain(x) for k, x in v.items()}
    if isinstance(v, dict):
        return {str(k): plain(x) for k, x in v.items()}
    if isinstance(v, (list, tuple, set)):
        return [plain(x) for x in v]
    if isinstance(v, np.ndarray):
        return [plain(x) for x in v.tolist()]
    if v is None or v is pd.NaT:
        return None
    if isinstance(v, (np.bool_, bool)):
        return bool(v)
    if isinstance(v, np.integer):
        return int(v)
    if isinstance(v, (np.floating, float)):
        f = float(v)
        return None if math.isnan(f) or math.isinf(f) else f
    if isinstance(v, (pd.Timestamp, datetime, date)):
        return v.isoformat()
    if isinstance(v, (int, str)):
        return v
    try:
        if pd.isna(v):
            return None
    except (TypeError, ValueError):
        pass
    return str(v)


# ------------------------------------------------------------------ commentary
# commentary/shell.json: the list of pieces ([{"id": "C1", "writer", "about", "commentary": "", "source", "note"}]); never shown.
# A words file, commentary/<version or filter value>.json or commentary/commentary.json:
#   {"written_for": {"deliverable", "version", "identified_by"}, "items": [{"id": "C1", "commentary": "..." or ["...", ...],
#    "source", "note", "generated", "filters": {"<filter>": "value"} (dashboards only: one item per scenario)}]}

def words_name(m: dict, chosen: dict = None):
    """The words file in use, as its name in commentary/ (None: none for this choice).
    A report: commentary/<"version">.json, else commentary.json. A dashboard: commentary/<value>.json for the value of the
    filter its "commentary" line names (None while that filter is at All or holds several values), else commentary.json."""
    if IS_REPORT:
        v = str(m.get("version") or "").strip()
        return f"{safe_name(v)}.json" if v else "commentary.json"
    by = m.get("commentary")
    if not by:
        return "commentary.json"
    v = (chosen or {}).get(by)
    if isinstance(v, list):
        v = v[0] if len(v) == 1 else None
    return None if v in (None, "") else f"{safe_name(v)}.json"


def safe_name(v) -> str:
    return re.sub(r"[^\w.-]", "_", str(v))


def read_words(path: Path):
    """A words file as {"written_for": {...}, "items": [...]}; raises ValueError naming what is wrong."""
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise ValueError(f"is not valid JSON (line {e.lineno}, column {e.colno}): {e.msg}")
    if not isinstance(doc, dict) or not isinstance(doc.get("items"), list):
        raise ValueError('is not a words file: it is {"written_for": {...}, "items": [{"id": "C1", "commentary": "..."}]}')
    return doc


def commentary(m: dict, chosen: dict) -> dict:
    """The words file in use for the choice: {"file": "commentary/<name>.json", "items": [...]}; none: {"file": None, "items": []}.
    The page picks each piece's item itself (an item's "filters" against the filters its section follows)."""
    name = words_name(m, chosen)
    p = COMMENTARY / name if name else None
    if not p or not p.is_file():
        return {"file": None, "items": []}
    try:
        doc = read_words(p)
    except ValueError:
        return {"file": None, "items": []}
    items = [i for i in doc["items"] if isinstance(i, dict)]
    return {"file": f"commentary/{name}", "items": items}


def shell() -> list:
    """commentary/shell.json: the list of pieces ([] when missing or unreadable)."""
    p = COMMENTARY / "shell.json"
    if not p.is_file():
        return []
    try:
        doc = json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []
    return [x for x in doc if isinstance(x, dict)] if isinstance(doc, list) else []


# ------------------------------------------------------------------ the page's map, for the server and the report build

def page_map(m: dict, data: "Data") -> dict:
    """The map, its tabs, each filter's values, and when the data this output uses was last refreshed."""
    import time
    data.fresh(m)
    fs = filter_info(m, data)
    files = [data_dir(m) / f"{n}.parquet" for n in data.used(m)]
    stamp = max((p.stat().st_mtime for p in files), default=None)
    return {"map": m, "kind": KIND, "tabs": tabs(m), "single": single_page(m), "filters": fs,
            "refreshed": time.strftime("%Y-%m-%d %H:%M", time.localtime(stamp)) if stamp else None}
