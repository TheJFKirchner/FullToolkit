# Reads a deck's map (deck.json), its analysis scripts and the project's data files, and runs each slide's figure: the deck's
# own (analysis/) or one borrowed from a report or dashboard in the project, run by that output's own tool on its own data at
# the filter choices given. Used by every script in tool/. Never edited per deck. Same names as the dashboard's tool/core.py
# where they mean the same.
import copy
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
ANALYSIS = ROOT / "analysis"
SECTIONS = ROOT / "slides"                      # the slide files (named SECTIONS as in the dashboard's tool)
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
    """Every slide in the map, in order: {id, section, figure, from, filters, purpose, script, function, number, line}."""
    out = []
    for i, s in enumerate(m.get("slides") or [], 1):
        if not isinstance(s, dict):
            s = {}
        fig = str(s.get("figure") or "")
        script, _, fn = fig.partition(".")
        out.append({"id": s.get("id"), "section": s.get("section"), "figure": fig, "from": s.get("from"),
                    "filters": s.get("filters") or {}, "purpose": s.get("purpose", ""), "script": script, "function": fn,
                    "number": i, "line": s})
    return out


def tabs(m: dict) -> list:
    return [{"id": "main", "label": "", "sections": [s["line"] for s in slides(m)]}]


def slide_files(sec: str, sid: str) -> list:
    folder = SLIDES / str(sec)
    return sorted(folder.glob(f"{sid}-*.jsx")) if folder.is_dir() and sec else []


def data_dir(m: dict = None) -> Path:
    """The data folder the map names ("data"), from the deck folder or a full path. The folder is the project's, shared."""
    m = m if m is not None else read_map()
    return folder(m.get("data") or "data")


def borrowed_root(s: dict) -> Path:
    """The folder of the report or dashboard a slide borrows from ("from", relative to the deck folder)."""
    return folder(s["from"])


def folder(v):
    """A folder the map names, from the deck folder (or a full path); None when the map names none."""
    if not v:
        return None
    p = Path(str(v))
    return (p if p.is_absolute() else ROOT / p).resolve()


# ------------------------------------------------------------------ the deck's own analysis scripts

def script_names() -> list:
    return sorted(p.stem for p in ANALYSIS.glob("*.py") if not p.stem.startswith("_")) if ANALYSIS.is_dir() else []


_modules = {}


def load_script(m: dict, name: str):
    """analysis/<name>.py as a module, reloaded when the file changes. The map's "analytics" folder is put on Python's path."""
    path = ANALYSIS / f"{name}.py"
    if not path.is_file():
        raise Problem(f"analysis/{name}.py is missing: a slide names script \"{name}\"; add the file, or correct the figure (or its \"from\") in {MAP_NAME}")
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
    """The data files the deck's own figures name, read into memory; answers remembered per figure until a data file, an
    analysis script or the map changes. A deck has no filters: each figure gets every row, "settings", and "chosen" empty."""

    def __init__(self):
        self.stamp, self.frames, self.cache = None, {}, {}

    def current_stamp(self, m: dict):
        files = sorted(data_dir(m).glob("*.parquet")) + sorted(ANALYSIS.glob("*.py")) + [MAP_FILE]
        return tuple((str(p), p.stat().st_mtime_ns, p.stat().st_size) for p in files if p.is_file())

    def fresh(self, m: dict):
        st = self.current_stamp(m)
        if st != self.stamp:
            self.stamp, self.frames, self.cache = st, {}, {}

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
        """The data files the deck's own figures name (the data folder is shared and may hold others)."""
        out = []
        for s in slides(m):
            if not s["figure"] or s["from"]:
                continue
            try:
                out += self.figure(m, s["figure"])[1]
            except Problem:
                continue
        return list(dict.fromkeys(out))

    def run(self, m: dict, figure: str, chosen: dict = None) -> dict:
        """{data, follows, ignores} for one of the deck's own figures: each data file it names, every row."""
        self.fresh(m)
        if figure not in self.cache:
            func, files, _ = self.figure(m, figure)
            args = {n: self.frame(m, n).copy() for n in files}
            args["settings"] = copy.deepcopy(m.get("settings") or {})
            args["chosen"] = {}
            want = inspect.signature(func).parameters
            self.cache[figure] = plain(func(**{k: v for k, v in args.items() if k in want}))
        return {"data": self.cache[figure], "follows": [], "ignores": []}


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

def borrow(root: Path, asks: list) -> list:
    """Runs figures in another output's folder with its own tool (tool/borrow.py there as a separate process, so its tool
    and analysis scripts never mix with the deck's): asks [{"figure", "filters"}] -> [{"data"} or {"error"}], one per ask."""
    if not (root / "tool" / "core.py").is_file():
        return [{"error": f"{root.name}: not a report or dashboard folder (no tool/core.py there)"} for _ in asks]
    r = subprocess.run([sys.executable, str(ROOT / "tool" / "borrow.py"), str(root)], input=json.dumps(asks),
                       capture_output=True, text=True, encoding="utf-8", errors="replace",
                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    try:
        got = json.loads(r.stdout.strip().splitlines()[-1])
        if isinstance(got, list) and len(got) == len(asks):
            return got
    except (ValueError, IndexError):
        pass
    why = " | ".join([x for x in (r.stderr or r.stdout or "").splitlines() if x.strip()][-3:]) or "no answer"
    return [{"error": f"{root.name}: its tool did not answer: {why}"} for _ in asks]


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
        if not s["script"] or not s["function"]:
            out[sid] = {"error": f'{sid} "figure" is "{s["figure"]}": write it as "<script>.<function>" (a function in analysis/<script>.py)'}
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
            out[sid] = {"error": f"analysis/{s['script']}.py {s['function']}() failed: {type(e).__name__}: {e}"}
    for where, ss in groups.items():
        root = Path(where)
        if not root.is_dir():
            for s in ss:
                out[s["id"]] = {"error": f'"from": "{s["from"]}" is no folder (from the deck folder): correct the path to the report or dashboard'}
            continue
        got = borrow(root, [{"figure": s["figure"], "filters": s["filters"]} for s in ss])
        for s, g in zip(ss, got):
            out[s["id"]] = g if "error" in g else {"data": g.get("data")}
    return out


def borrowed_stamp(m: dict) -> tuple:
    """What a borrowed figure depends on beyond the project's data files: each borrowed folder's map and analysis scripts,
    with their times."""
    seen, out = set(), []
    for s in slides(m):
        if not s["from"]:
            continue
        root = borrowed_root(s)
        if root in seen or not root.is_dir():
            continue
        seen.add(root)
        for p in [root / "dashboard.json", root / "report.json"] + sorted((root / "analysis").glob("*.py")):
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
