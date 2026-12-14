# Reads a deck's map (deck.json), its own table files and data, and runs each slide's figure: the deck's own (tables/) or one
# borrowed from a report or dashboard in the project, run by that output's own tool on its own data at the filter choices given.
# Used by every script in tool/. Never edited per deck. Same names as the dashboard's tool/core.py where they mean the same.
import importlib.util
import inspect
import json
import math
import re
import subprocess
import sys
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent   # the deck folder
KIND = "deck"
IS_REPORT = True                                # built like a report: no filters, figures worked out at build, one file
MAP_FILE = ROOT / "deck.json"
MAP_NAME = MAP_FILE.name
USER_TO_WRITE = "[user to write]"
TABLES = ROOT / "tables"
SECTIONS = ROOT / "slides"                      # the slide files (named SECTIONS so the shared tool files read them)
SLIDES = SECTIONS
COMMENTARY = ROOT / "commentary"
MOTION = ROOT / "theme" / "motion"              # copied library motions (<name>.js) and slide effects (<name>.css)
SECTION_ID = re.compile(r"^S\d+$")
PIECE_ID = re.compile(r"^C\d+$")
FOLDER_ID = re.compile(r"^[a-z0-9][a-z0-9-]*$")
BUILT_IN_TRANSITIONS = ("none", "fade", "slide", "convex", "concave", "zoom")


class Problem(Exception):
    """A problem a person fixes: the message names the file and the fix."""


# ------------------------------------------------------------------ the map

def read_map() -> dict:
    if not MAP_FILE.is_file():
        raise Problem("deck.json is missing: copy it from the starter")
    try:
        m = json.loads(MAP_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise Problem(f"deck.json is not valid JSON (line {e.lineno}, column {e.colno}): {e.msg}")
    if not isinstance(m, dict):
        raise Problem("deck.json is not a JSON object: copy it from the starter")
    return m


def filters(m: dict) -> list:
    """A deck has no filters of its own: a borrowed figure names its filter choices on its slide line."""
    return []


def single_page(m: dict) -> bool:
    return True


def section_label(m: dict, sec: str) -> str:
    labels = m.get("sections") if isinstance(m.get("sections"), dict) else {}
    return str(labels.get(sec) or str(sec).replace("-", " ").capitalize())


def slides(m: dict) -> list:
    """Every slide in the map, in order: {id, section, figure, from, filters, purpose, table, function, number, line}."""
    out = []
    for i, s in enumerate(m.get("slides") or [], 1):
        if not isinstance(s, dict):
            s = {}
        fig = str(s.get("figure") or "")
        table, _, fn = fig.partition(".")
        out.append({"id": s.get("id"), "section": s.get("section"), "figure": fig, "from": s.get("from"),
                    "filters": s.get("filters") or {}, "purpose": s.get("purpose", ""), "table": table, "function": fn,
                    "number": i, "line": s})
    return out


def sections(m: dict) -> list:
    """The slides as the shared tool files read sections: "tab" is the slide's section folder."""
    return [dict(s, tab=s["section"]) for s in slides(m)]


def tabs(m: dict) -> list:
    return [{"id": "main", "label": "", "sections": [s["line"] for s in slides(m)]}]


def section_files(sec: str, sid: str) -> list:
    folder = SLIDES / str(sec)
    return sorted(folder.glob(f"{sid}-*.jsx")) if folder.is_dir() and sec else []


def slide_files(sec: str, sid: str) -> list:
    return section_files(sec, sid)


def data_dir(m: dict = None) -> Path:
    m = m if m is not None else read_map()
    p = Path(str(m.get("data") or "data"))
    return p if p.is_absolute() else ROOT / p


def settings(m: dict, overrides: dict = None) -> dict:
    s = dict(m.get("settings") or {})
    for k, v in (overrides or {}).items():
        s[k] = number(v)
    return s


def number(v):
    if not isinstance(v, str):
        return v
    try:
        return int(v)
    except ValueError:
        try:
            return float(v)
        except ValueError:
            return v


def borrowed_root(s: dict) -> Path:
    """The folder of the report or dashboard a slide borrows from ("from", relative to the deck folder)."""
    p = Path(str(s["from"]))
    return (p if p.is_absolute() else ROOT / p).resolve()


# ------------------------------------------------------------------ the deck's own table files

def table_names() -> list:
    return sorted(p.stem for p in TABLES.glob("*.py") if not p.stem.startswith("_")) if TABLES.is_dir() else []


_modules = {}


def load_table(name: str):
    path = TABLES / f"{name}.py"
    if not path.is_file():
        raise Problem(f"tables/{name}.py is missing: a slide names table \"{name}\"; add the file, or correct the figure (or its \"from\") in deck.json")
    stamp = path.stat().st_mtime_ns
    got = _modules.get(name)
    if got and got[0] == stamp:
        return got[1]
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    spec = importlib.util.spec_from_file_location(f"deck_tables_{name}", path)
    mod = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(mod)
    except Exception as e:  # noqa: BLE001 - the person sees the error with its file
        raise Problem(f"tables/{name}.py does not load: {type(e).__name__}: {e}")
    _modules[name] = (stamp, mod)
    return mod


def figures_of(mod) -> dict:
    return {n: f for n, f in inspect.getmembers(mod, inspect.isfunction)
            if not n.startswith("_") and n != "build" and f.__module__ == mod.__name__}


class Data:
    """The deck's own Parquet files, read into memory (the shared figure.py and refresh.py read them through this)."""

    def __init__(self):
        self.stamp, self.frames, self.cache = None, {}, {}

    def current_stamp(self, m: dict):
        files = sorted(data_dir(m).glob("*.parquet")) + sorted(TABLES.glob("*.py"))
        return tuple((p.name, p.stat().st_mtime_ns, p.stat().st_size) for p in files)

    def fresh(self, m: dict):
        st = self.current_stamp(m)
        if st != self.stamp:
            self.stamp, self.frames, self.cache = st, {}, {}

    def frame(self, m: dict, table: str):
        import pandas as pd
        if table not in self.frames:
            p = data_dir(m) / f"{table}.parquet"
            if not p.is_file():
                raise Problem(f"{p.name} is not in the deck's data folder: run python refresh.py")
            self.frames[table] = pd.read_parquet(p)
        return self.frames[table]

    def columns(self, m: dict, table: str) -> list:
        return list(self.frame(m, table).columns)

    def values(self, m: dict, column: str) -> list:
        return []

    def run(self, m: dict, figure: str, chosen: dict = None) -> dict:
        self.fresh(m)
        table, _, fn = figure.partition(".")
        key = (figure, ())
        if key not in self.cache:
            df = self.frame(m, table)
            func = figures_of(load_table(table)).get(fn)
            if func is None:
                raise Problem(f"tables/{table}.py has no figure function {fn}(rows): add it, or correct the figure in deck.json")
            self.cache[key] = plain(func(df.copy()))
        return {"data": self.cache[key], "follows": [], "ignores": []}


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


# ------------------------------------------------------------------ every slide's figure

def borrow(folder: Path, asks: list) -> list:
    """Runs figures in another output's folder with its own tool (tool/borrow.py there as a separate process, so its tool
    and tables never mix with the deck's): asks [{"figure", "filters"}] -> [{"data"} or {"error"}], one per ask."""
    if not (folder / "tool" / "core.py").is_file():
        return [{"error": f"{folder.name}: not a report or dashboard folder (no tool/core.py there)"} for _ in asks]
    r = subprocess.run([sys.executable, str(ROOT / "tool" / "borrow.py"), str(folder)], input=json.dumps(asks),
                       capture_output=True, text=True, encoding="utf-8", errors="replace",
                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    try:
        got = json.loads(r.stdout.strip().splitlines()[-1])
        if isinstance(got, list) and len(got) == len(asks):
            return got
    except (ValueError, IndexError):
        pass
    why = " | ".join([x for x in (r.stderr or r.stdout or "").splitlines() if x.strip()][-3:]) or "no answer"
    return [{"error": f"{folder.name}: its tool did not answer: {why}"} for _ in asks]


def run_all(m: dict, only: list = None) -> dict:
    """Every slide's figure: {slide id: {"data": ...} or {"error": "..."}}; a slide with no figure gets {"data": None}.
    Borrowed figures: one process per borrowed folder, every figure from that folder at once."""
    out, groups, d = {}, {}, Data()
    for s in slides(m):
        sid = s["id"]
        if only and sid not in only:
            continue
        if not s["figure"]:
            out[sid] = {"data": None}
            continue
        if not s["table"] or not s["function"]:
            out[sid] = {"error": f'{sid} "figure" is "{s["figure"]}": write it as "<table>.<function>"'}
            continue
        if s["from"]:
            groups.setdefault(str(borrowed_root(s)), []).append(s)
            continue
        try:
            out[sid] = {"data": d.run(m, s["figure"])["data"]}
            json.dumps(out[sid])
        except Problem as e:
            out[sid] = {"error": str(e)}
        except Exception as e:  # noqa: BLE001 - reported with the slide
            out[sid] = {"error": f"tables/{s['table']}.py {s['function']}() failed: {type(e).__name__}: {e}"}
    for folder, ss in groups.items():
        root = Path(folder)
        if not root.is_dir():
            for s in ss:
                out[s["id"]] = {"error": f'"from": "{s["from"]}" is no folder (from the deck folder): correct the path to the report or dashboard'}
            continue
        got = borrow(root, [{"figure": s["figure"], "filters": s["filters"]} for s in ss])
        for s, g in zip(ss, got):
            out[s["id"]] = g if "error" in g else {"data": g.get("data")}
    return out


def borrowed_stamp(m: dict) -> tuple:
    """What a borrowed figure depends on: each borrowed folder's map, tables and data files, with their times."""
    seen, out = set(), []
    for s in slides(m):
        if not s["from"]:
            continue
        root = borrowed_root(s)
        if root in seen or not root.is_dir():
            continue
        seen.add(root)
        for p in [root / "dashboard.json", root / "report.json"] + sorted((root / "tables").glob("*.py")) + sorted((root / "data").glob("*.parquet")):
            if p.is_file():
                out.append((str(p), p.stat().st_mtime_ns))
    return tuple(out)


# ------------------------------------------------------------------ commentary (as a report's: the words file follows "version")

def words_name(m: dict, chosen: dict = None):
    v = str(m.get("version") or "").strip()
    return f"{safe_name(v)}.json" if v else "commentary.json"


def safe_name(v) -> str:
    return re.sub(r"[^\w.-]", "_", str(v))


def read_words(path: Path):
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise ValueError(f"is not valid JSON (line {e.lineno}, column {e.colno}): {e.msg}")
    if not isinstance(doc, dict) or not isinstance(doc.get("items"), list):
        raise ValueError('is not a words file: it is {"written_for": {...}, "items": [{"id": "C1", "commentary": "..."}]}')
    return doc


def commentary(m: dict, chosen: dict = None) -> dict:
    name = words_name(m)
    p = COMMENTARY / name
    if not p.is_file():
        return {"file": None, "items": []}
    try:
        doc = read_words(p)
    except ValueError:
        return {"file": None, "items": []}
    return {"file": f"commentary/{name}", "items": [i for i in doc["items"] if isinstance(i, dict)]}


def shell() -> list:
    p = COMMENTARY / "shell.json"
    if not p.is_file():
        return []
    try:
        doc = json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []
    return [x for x in doc if isinstance(x, dict)] if isinstance(doc, list) else []


# ------------------------------------------------------------------ what the page reads

LOOK_KEYS = ("transition", "speed", "build")


def page_map(m: dict) -> dict:
    """The deck's words and layout for the page: title, the slides in order with their section, bar, transition, builds and
    motion; no settings, paths, purposes or filters."""
    import time
    keep = {k: m[k] for k in ("title", "version") + LOOK_KEYS if k in m}
    out = []
    for s in slides(m):
        line = s["line"]
        out.append({"id": s["id"], "section": s["section"], "label": section_label(m, s["section"]),
                    "bar": line.get("bar", True) is not False, "transition": line.get("transition"),
                    "builds": line.get("builds") or [], "motion": line.get("motion") or {}})
    stamps = [p.stat().st_mtime for p in data_dir(m).glob("*.parquet")]
    return {"map": keep, "kind": KIND, "slides": out, "motions": sorted(p.stem for p in MOTION.glob("*.js")) if MOTION.is_dir() else [],
            "effects": sorted(p.stem for p in MOTION.glob("*.css")) if MOTION.is_dir() else [],
            "refreshed": time.strftime("%Y-%m-%d %H:%M", time.localtime(max(stamps))) if stamps else None}
