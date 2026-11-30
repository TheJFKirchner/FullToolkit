#!/usr/bin/env python3
"""Run and build this report. Do not edit. Do not read unless a command ended in a Python
traceback (not a STOP: line) whose last lines are in this file.

  python run.py list             the registry: sections in order (file, visual, title, description),
                                 then sources with their columns
  python run.py                  run every section's analytic; print question, metrics, table columns
  python run.py NAME [NAME ...]  run only those (a section name or file id) [--rows N]
  python run.py report           build <folder>.html
  python run.py show ID          a library item's parts, the columns that fit them, an add-section to copy
  python run.py add-section NAME --use ID --source SRC --slot SLOT=COL[,COL] ...
        [--agg sum|mean|count] [--by COL] [--where COL=VALUE] [--desc "..."] [--bullets N] [--after N]
                                 copy a design-library chart, table or hero card into sections/sN_NAME.py
  python run.py add-section NAME --own chart|html --source SRC
                                 a blank section to draw your own visual in
  python run.py theme TH-02      put a design-library theme on page.html
  python run.py masthead MH-02   put a design-library masthead (the page top) on page.html; its fields: report.py
  python run.py shell SH-02      put a design-library shell (the page frame: one column, side menu, tabs) on page.html
  python run.py add-control NAME --use CL-05 [--in SECTION | --under-masthead]
                                 copy a design-library control into controls/NAME.html; blocks marked
                                 data-when="NAME=value" show only while it has that value
  python run.py add-text NAME --use LY-10 [--under-masthead | --in SECTION | --after SECTION]
                                 copy a design-library summary or note into texts/NAME.html; its figures are
                                 placeholders filled from the sections' metrics at every build
  python run.py shot [OUT.png]   screenshot the built report with Chrome (Edge if Chrome writes none); prints
                                 the page's script errors and failed requests; --dev: the dev page instead
  python run.py dev              dev mode: serves the report on 127.0.0.1 with a label on every piece, marked words and
                                 click-to-edit text (a save writes only that text into its file); writes nothing here
  python run.py data NAME [TABLE] [--json] [--out FILE]
                                 one table of an analytic (or TABLE=metrics) as CSV or JSON;
                                 --out FILE.xlsx: a workbook, one sheet per table when TABLE is left out
  --refresh                      pull sources listed in KEEP again

Sources and tables are held in memory for one run. Nothing is written except the report,
CSV files a section exports, sources listed in KEEP (saved in data/), and a --out file.
Adding from the library and changing the theme need Node.js; building does not.
"""
from __future__ import annotations

import argparse
import copy
import datetime as dt
import difflib
import html
import importlib.util
import json
import math
import os
import re
import shutil
import string
import subprocess
import sys
import traceback
from pathlib import Path

sys.dont_write_bytecode = True   # no __pycache__ folders in the report
ROOT = Path(__file__).resolve().parent
KEEP_DIR = ROOT / "data"
ECHARTS_CDN = "https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js"
NAME_RE = re.compile(r"^[a-z][a-z0-9_]*$")
NUM_RE = re.compile(r"(?<![\w.])\$?\d[\d,]*(?:\.\d+)?[%KMB]?(?![\w])")
LAYOUTS = ("side", "flip", "above", "below")
SAMPLE_WORDS = ("Sample values", "What is measured, the period and the basis", "What is counted, the period and the basis",
                "Heading: what", "Caption: the")


class Stop(Exception):
    """A problem the author must fix. Printed as one STOP: line, no traceback."""


# ------------------------------------------------------------------ loading

def _load(path: Path, name: str):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_report():
    p = ROOT / "report.py"
    if not p.exists():
        raise Stop("report.py is missing")
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    r = _load(p, "report_settings")
    for f in ("TITLE", "QUESTION"):
        if not str(getattr(r, f, "") or "").strip():
            raise Stop(f"report.py: {f} is missing or empty")
        if "TODO" in str(getattr(r, f)):
            raise Stop(f"report.py: {f} still says TODO")
    r.SOURCES = getattr(r, "SOURCES", None) or {}
    r.PARAMS = getattr(r, "PARAMS", None) or {}
    r.KEEP = list(getattr(r, "KEEP", None) or [])
    r.ANSWER = getattr(r, "ANSWER", None) or {}
    r.SECTION_IDS = [str(s) for s in (getattr(r, "SECTIONS", None) or [])]
    if not isinstance(r.SOURCES, dict):
        raise Stop("report.py: SOURCES must be a dict of name -> file or function")
    for name in list(r.SOURCES) + r.KEEP:
        if not NAME_RE.match(str(name)):
            raise Stop(f"report.py: source name '{name}' must be lower_snake_case")
    for name in r.KEEP:
        if name not in r.SOURCES:
            raise Stop(f"report.py: KEEP names '{name}', which is not in SOURCES")
    return r


SECTIONS_DIR = ROOT / "sections"
SECTION_FILE_RE = re.compile(r"^s(\d+)_([a-z][a-z0-9_]*)$")
SECTION_ATTRS = {"TITLE": "title", "BULLETS": "bullets", "CHART": "chart", "HTML": "html", "KEY": "key",
                 "BASIS": "basis", "KPIS": "kpis", "LAYOUT": "layout", "EXPORT": "export", "HEIGHT": "height",
                 "DESCRIPTION": "description", "USE": "use", "DATA": "data", "SLOTS": "slots", "NAMES": "names",
                 "FORMAT": "format", "CSS": "css", "SCRIPT": "script",
                 "MOTION": "motion", "SCRIPTS": "scripts", "LABEL": "label", "WHEN": "when"}


def load_sections(rep) -> dict:
    """Each sections/sN_<name>.py is one block: DESCRIPTION, <name>(src, params), TITLE, BULLETS, CHART ...
    sections/_shared.py holds DEFAULTS and helpers. Returns name -> (function, file, DEFAULTS) and sets
    rep.SECTIONS (dicts, in report order) and rep.UNUSED (section files not in the order)."""
    if str(SECTIONS_DIR) not in sys.path:
        sys.path.insert(0, str(SECTIONS_DIR))  # so a section can `from _shared import ...`
    shared = SECTIONS_DIR / "_shared.py"
    defaults = (getattr(_load(shared, "_shared"), "DEFAULTS", None) or {}) if shared.exists() else {}
    if not isinstance(defaults, dict):
        raise Stop("sections/_shared.py: DEFAULTS must be a dict")
    found, secs = {}, {}
    for p in sorted(SECTIONS_DIR.glob("s*.py"), key=lambda p: (len(p.stem), p.stem)):
        m = SECTION_FILE_RE.match(p.stem)
        if not m:
            continue
        name = m.group(2)
        try:
            mod = _load(p, p.stem)
        except NameError as e:
            if re.search(r"'(true|false|null)'", str(e)):
                raise Stop(f"sections/{p.name}: write True, False and None (Python), not true, false, null")
            raise
        except SyntaxError as e:
            raise Stop(f"sections/{p.name} line {e.lineno}: {e.msg} (a bracket, comma or quote is off)")
        fn = getattr(mod, name, None)
        if not callable(fn):
            raise Stop(f"sections/{p.name} must define its analytic: def {name}(src, params)")
        if name in found:
            raise Stop(f"two section files are named '{name}' ({found[name][1]} and sections/{p.name})")
        found[name] = (fn, f"sections/{p.name}", defaults)
        sec = {"analytic": name, "file": p.name}
        sec.update({k: getattr(mod, a) for a, k in SECTION_ATTRS.items() if hasattr(mod, a)})
        secs[p.stem] = sec
    missing = [s for s in rep.SECTION_IDS if s not in secs]
    if missing:
        raise Stop(f"report.py SECTIONS names {', '.join(missing)}, but sections/ has: {', '.join(secs) or 'nothing'}")
    rep.SECTIONS = [secs[s] for s in rep.SECTION_IDS]
    rep.UNUSED = [s for s in secs if s not in rep.SECTION_IDS]
    return found


# ------------------------------------------------------------------ sources

class Sources:
    """Analytics call src("name"). Each source is read once per run and held in memory."""

    def __init__(self, rep, refresh: bool):
        self.rep, self.refresh = rep, refresh
        self.cache: dict = {}
        self.used: dict = {}
        self.calls: list = []

    def __call__(self, name: str):
        import pandas as pd
        self.calls.append(name)
        if name in self.cache:
            return self.cache[name].copy()
        if name not in self.rep.SOURCES:
            raise Stop(f"an analytic asked for source '{name}', but report.py SOURCES only has: "
                       f"{', '.join(self.rep.SOURCES) or 'nothing'}")
        spec = self.rep.SOURCES[name]
        kept = KEEP_DIR / f"{name}.parquet"
        note = ""
        if name in self.rep.KEEP and kept.exists() and not self.refresh:
            df = pd.read_parquet(kept)
            note = "kept copy from " + dt.datetime.fromtimestamp(kept.stat().st_mtime).strftime("%Y-%m-%d %H:%M")
            print(f"  {name}: using the {note} (--refresh to pull again)", file=sys.stderr, flush=True)
        else:
            df = self._read(name, spec)
            if name in self.rep.KEEP:
                KEEP_DIR.mkdir(exist_ok=True)
                df.to_parquet(kept, index=False)
                note = "kept copy from " + now()
        label = getattr(spec, "__name__", "function") + "()" if callable(spec) else Path(str(spec)).name
        self.cache[name] = df
        self.used[name] = {"from": label, "rows": int(len(df)), "note": note}
        return df.copy()

    def _read(self, name, spec):
        import pandas as pd
        if callable(spec):
            df = spec()
        else:
            path = Path(str(spec))
            path = Path(os.path.normpath(path if path.is_absolute() else ROOT / path))
            if not path.exists():
                raise Stop(f"source '{name}': file not found: {spec} (looked for {path}). Repoint it in report.py "
                           "SOURCES, relative to this report folder")
            ext = path.suffix.lower()
            if ext == ".sql":
                run_query = getattr(self.rep, "run_query", None)
                if run_query is None:
                    raise Stop(f"source '{name}' is a .sql file, but report.py has no run_query(sql) function")
                sql = path.read_text(encoding="utf-8")
                for k, v in self.rep.PARAMS.items():
                    sql = sql.replace("{" + str(k) + "}", str(v))
                print(f"  pulling {name} ...", file=sys.stderr, flush=True)
                df = run_query(sql)
            elif ext == ".csv":
                df = pd.read_csv(path)
            elif ext in (".tsv", ".txt"):
                df = pd.read_csv(path, sep="\t")
            elif ext == ".parquet":
                df = pd.read_parquet(path)
            elif ext in (".xlsx", ".xls"):
                df = pd.read_excel(path)
            else:
                raise Stop(f"source '{name}': unsupported file type {ext} (.csv .tsv .parquet .xlsx .sql)")
        if not isinstance(df, pd.DataFrame):
            raise Stop(f"source '{name}' did not give a pandas DataFrame")
        return df


# ------------------------------------------------------------------ analytics

def scalar(v):
    if hasattr(v, "item") and not isinstance(v, (str, bytes)):
        try:
            v = v.item()
        except (ValueError, TypeError):
            pass
    if hasattr(v, "isoformat") and not isinstance(v, (str, int, float)):
        s = v.isoformat()
        return s[:10] if s.endswith("T00:00:00") or len(s) == 10 else s
    return v


class Runner:
    def __init__(self, rep, analytics: dict, refresh: bool):
        self.rep, self.analytics = rep, analytics
        self.src = Sources(rep, refresh)
        self.results: dict = {}

    def all_params(self) -> dict:
        """Every analytics file's DEFAULTS, then the report's PARAMS on top."""
        merged = {}
        for _, _, d in self.analytics.values():
            merged.update(d)
        return {**merged, **self.rep.PARAMS}

    def run(self, name: str) -> dict:
        import pandas as pd
        m = SECTION_FILE_RE.match(name.removesuffix(".py"))
        name = m.group(2) if m and m.group(2) in self.analytics else name   # s2_paid_by_month -> paid_by_month
        if name in self.results:
            return self.results[name]
        if name not in self.analytics:
            raise Stop(f"no section or analytic named '{name}'. Sections: {', '.join(self.analytics) or 'none'}")
        fn, where, defaults = self.analytics[name]
        print(f"  running {name} ...", file=sys.stderr, flush=True)
        self.src.calls = []
        try:
            out = fn(self.src, {**defaults, **self.rep.PARAMS})
        except Stop:
            raise
        except Exception:
            traceback.print_exc()
            raise Stop(f"{where}: {name}() failed (traceback above)")
        if not isinstance(out, dict):
            raise Stop(f"{where}: {name}() must return a dict with question, tables, metrics, notes")
        extra = set(out) - {"question", "tables", "metrics", "notes"}
        if extra:
            raise Stop(f"{where}: {name}() returned unknown keys {sorted(extra)}; "
                       "allowed: question, tables, metrics, notes")
        q = str(out.get("question") or "").strip()
        if not q or "TODO" in q:
            raise Stop(f"{where}: {name}() needs a 'question' (one plain sentence)")
        tables = out.get("tables") or {}
        metrics = out.get("metrics") or {}
        for t, df in tables.items():
            if not NAME_RE.match(str(t)):
                raise Stop(f"{where}: {name}() table name '{t}' must be lower_snake_case")
            if isinstance(df, pd.Series):
                df = tables[t] = df.reset_index()
            if not isinstance(df, pd.DataFrame):
                raise Stop(f"{where}: {name}() table '{t}' is not a DataFrame")
        clean = {}
        for m, v in metrics.items():
            if not NAME_RE.match(str(m)):
                raise Stop(f"{where}: {name}() metric name '{m}' must be lower_snake_case")
            v = scalar(v)
            if not (v is None or isinstance(v, (int, float, str, bool))):
                raise Stop(f"{where}: {name}() metric '{m}' must be one value, not {type(v).__name__}")
            clean[m] = v
        res = {"name": name, "where": where, "question": q, "tables": tables, "metrics": clean,
               "notes": str(out.get("notes") or "").strip(), "reads": list(dict.fromkeys(self.src.calls))}
        self.results[name] = res
        return res


# ------------------------------------------------------------------ figures in text

def fmt_value(v, spec: str = "") -> str:
    """Python format specs, plus a leading + (always a sign), $, 'short' (4.1M, 820K) and 'abs' (drop the sign)."""
    v = scalar(v)
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return ""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return format(str(v), spec) if spec and not spec.startswith(("$", "+")) else str(v)
    plus = spec.startswith("+")
    spec = spec[1:] if plus else spec
    cur = spec.startswith("$")
    spec = spec[1:] if cur else spec
    if cur and "%" in spec:
        raise Stop(f"format '${spec}' mixes $ and %. Use one: '$short' or '.0%'")
    if "abs" in spec:
        v, spec = abs(v), spec.replace("abs", "")
    neg, a = v < 0, abs(v)
    if "short" in spec:
        unit = ""
        for size, u in ((1e9, "B"), (1e6, "M"), (1e3, "K")):
            if a >= size:
                a, unit = a / size, u
                break
        s = f"{a:.1f}".removesuffix(".0") if a < 10 else f"{a:,.0f}"
        s += unit
    elif spec:
        s = format(a, spec)
    elif isinstance(v, int) and 1900 <= v <= 2099:
        s = str(v)                                   # a year: no thousands comma
    else:
        s = f"{a:,.0f}" if isinstance(a, int) or (float(a).is_integer() and a >= 1000) else f"{a:,.2f}"
    sign = "-" if neg and s.strip("0.,%$KMB") else ("+" if plus and v > 0 and s.strip("0.,%$KMB") else "")
    return sign + ("$" if cur else "") + s


FIG_O, FIG_S, FIG_C, TYP_O, TYP_C = "\ue000", "\ue001", "\ue002", "\ue003", "\ue004"   # dev mode marker characters


class _NS:
    def __init__(self, label: str, values: dict):
        self._label, self._values = label, values

    def get(self, key):
        if key not in self._values:
            raise Stop(f"{self._label} has no metric '{key}'. It has: {', '.join(self._values) or 'none'}")
        return self._values[key]


class Filler(string.Formatter):
    """Fills {analytic.metric:spec}, {params.x} and, inside a section, {metric} of its own analytic."""

    def __init__(self, runner: Runner):
        super().__init__()
        self.runner = runner
        self.own: dict = {}
        self.own_name = ""
        self.answer: dict = {}
        nums =[v for v in runner.all_params().values() if isinstance(v, (int, float)) and not isinstance(v, bool)]
        self.param_nums = [float(v) for v in nums]

    def get_field(self, field_name, args, kwargs):
        parts = field_name.split(".")
        if len(parts) == 1:
            if parts[0] in self.own:
                return self.own[parts[0]], field_name
            if not self.own_name:  # in ANSWER: name the analytic that has this metric
                names = [s.get("analytic") for s in self.runner.rep.SECTIONS if isinstance(s, dict)]
                has = [n for n in dict.fromkeys(names) if n in self.runner.analytics
                       and parts[0] in self.runner.run(n)["metrics"]]
                if has:
                    raise Stop(f"ANSWER needs the analytic name: write {{{has[0]}.{field_name}}}")
            hint = f" ({self.own_name} has: {', '.join(self.own) or 'none'})" if self.own_name else ""
            raise Stop(f"'{{{field_name}}}' is not a metric{hint}. Use {{analytic.metric}} for another analytic")
        if len(parts) != 2:
            raise Stop(f"'{{{field_name}}}': use {{analytic.metric}} or {{params.name}}")
        head, key = parts
        if head == "answer":   # a summary text item takes the answer's headline and basis
            if key not in ("headline", "basis"):
                raise Stop(f"'{{{field_name}}}': the answer gives {{answer.headline}} and {{answer.basis}}")
            return self.answer.get(key, ""), field_name
        if head == "params":
            return _NS("PARAMS or DEFAULTS", self.runner.all_params()).get(key), field_name
        res = self.runner.run(head)
        return _NS(f"analytic '{head}'", res["metrics"]).get(key), field_name

    def format_field(self, value, format_spec):
        return fmt_value(value, format_spec)

    def fill(self, text: str, where: str, warns: list, check: bool = True) -> str:
        text = str(text)
        try:
            out = self.format(text)
        except Stop as e:
            raise Stop(f"{where}: {e}")
        except (ValueError, IndexError, KeyError) as e:
            raise Stop(f"{where}: cannot fill '{text}': {e}")
        if check:
            bad = [t for t in NUM_RE.findall(re.sub(r"\{[^{}]*\}|&#?\w+;", " ", text)) if not self._allowed(t)]
            if bad:
                warns.append(f"{where}: typed {', '.join(bad)}. Pull results from a metric; "
                             "a threshold must equal a PARAMS value")
        return out

    def fill_marked(self, text: str, where: str):
        """Dev mode only: the same text as fill(), with each filled figure wrapped in marker characters that carry its
        placeholder (FIG_O raw FIG_S value FIG_C) and each typed number in TYP_O ... TYP_C. None when it cannot be marked."""
        out = []
        try:
            for lit, field, spec, conv in string.Formatter().parse(str(text)):
                out.append(NUM_RE.sub(lambda m: m.group(0) if self._allowed(m.group(0)) else TYP_O + m.group(0) + TYP_C, lit))
                if field is None:
                    continue
                obj, _ = self.get_field(field, (), {})
                if conv:
                    obj = self.convert_field(obj, conv)
                raw = "{" + field + ("!" + conv if conv else "") + (":" + spec if spec else "") + "}"
                val = self.format_field(obj, self.format(spec) if "{" in (spec or "") else spec or "")
                out.append(f"{FIG_O}{raw}{FIG_S}{val}{FIG_C}")
        except (Stop, ValueError, IndexError, KeyError):
            return None
        return "".join(out)

    def _allowed(self, token: str) -> bool:
        """Years 1900-2099, and numbers equal to a PARAMS value (5000 = $5,000, 0.25 = 25%)."""
        t = token.replace("$", "").replace(",", "")
        if re.fullmatch(r"(19|20)\d\d", t):
            return True
        mult = {"K": 1e3, "M": 1e6, "B": 1e9, "%": 0.01}.get(t[-1:], 1)
        try:
            v = float(t.rstrip("KMB%")) * mult
        except ValueError:
            return False
        return any(math.isclose(v, p, rel_tol=1e-9, abs_tol=1e-12) for p in self.param_nums)

    def refs(self, text: str) -> list[str]:
        return [f for _, f, _, _ in string.Formatter().parse(str(text)) if f]


def rich(text: str) -> str:
    """Escape, then **bold** lead-ins."""
    return re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", html.escape(text))

# ------------------------------------------------------------------ charts and tables

def jsonable(o):
    import numpy as np
    import pandas as pd
    if isinstance(o, dict):
        return {str(k): jsonable(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [jsonable(v) for v in o]
    if isinstance(o, (pd.Series, pd.Index, np.ndarray)):
        return jsonable(o.tolist())
    if isinstance(o, pd.DataFrame):
        return jsonable(o.values.tolist())
    o = scalar(o)
    if isinstance(o, float) and (math.isnan(o) or math.isinf(o)):
        return None
    if o is None or isinstance(o, (str, bool, int, float)):
        return o
    try:
        if pd.isna(o):
            return None
    except (TypeError, ValueError):
        pass
    return str(o)


def pretty(col: str) -> str:
    s = str(col).replace("_", " ").strip()
    return s[:1].upper() + s[1:]


def table_of(res: dict, name, where: str):
    tables = res["tables"]
    if name is None:
        if len(tables) != 1:
            raise Stop(f"{where}: say which table ('table': one of {', '.join(tables) or 'none'})")
        name = next(iter(tables))
    if name not in tables:
        raise Stop(f"{where}: analytic '{res['name']}' has no table '{name}'. It has: {', '.join(tables) or 'none'}")
    return tables[name]


# ------------------------------------------------------------------ design-library items: filling slots
# A Python copy of the design library's fill (support/item.js, support/using-items.md "Adding an item to a project"), so a
# rebuild refills each copied item from its table with no Node. Charts: objects marked "slot" get their
# data from columns. HTML: data-rows repeats a row per table row; data-slot sets text, a class or a style.

VOID_RE = re.compile(r"^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$", re.I)
TAG_RE = re.compile(r"<!--[\s\S]*?-->|<(/?)([a-zA-Z][\w-]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>")
ATTR_RE = re.compile(r"([^\s=]+)(?:\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s\"']+))?")
STATES_RE = re.compile(r"^(good|bad|neutral|over|under|up|down|dn)$")


def h_parse(s: str) -> dict:
    root = {"tag": "#root", "attrs": [], "children": []}
    stack, last, pos = [root], 0, 0
    while True:
        m = TAG_RE.search(s, pos)
        if not m:
            break
        if m.start() > last:
            stack[-1]["children"].append(s[last:m.start()])
        last = pos = m.end()
        if m.group(0).startswith("<!--"):
            stack[-1]["children"].append({"comment": m.group(0)})
            continue
        tag = m.group(2).lower()
        if m.group(1):
            tags = [n["tag"] for n in stack]
            if tag in tags[1:]:
                del stack[len(tags) - 1 - tags[::-1].index(tag):]
            continue
        raw = m.group(3)
        node = {"tag": tag, "attrs": _attrs(re.sub(r"/\s*$", "", raw)), "children": []}
        stack[-1]["children"].append(node)
        if tag in ("script", "style"):
            end = s.lower().find(f"</{tag}", last)
            node["raw"] = s[last:end if end != -1 else len(s)]
            last = pos = len(s) if end == -1 else s.find(">", end) + 1
        elif not VOID_RE.match(tag) and not re.search(r"/\s*$", raw):
            stack.append(node)
    if last < len(s):
        stack[-1]["children"].append(s[last:])
    return root


def _attrs(s: str) -> list:
    out = []
    for m in ATTR_RE.finditer(s):
        v = m.group(2)
        out.append([m.group(1), None if v is None else re.sub(r"^[\"']|[\"']$", "", v)])
    return out


def is_el(n) -> bool:
    return isinstance(n, dict) and "tag" in n


def h_attr(n, k):
    for a, v in n.get("attrs") or []:
        if a == k:
            return "" if v is None else v
    return None


def h_set(n, k, v):
    if v is None:
        n["attrs"] = [a for a in n["attrs"] if a[0] != k]
        return
    for a in n["attrs"]:
        if a[0] == k:
            a[1] = v
            return
    n["attrs"].append([k, v])


def h_text(s) -> str:
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def h_serialize(n) -> str:
    if isinstance(n, str):
        return n
    if "comment" in n:
        return n["comment"]
    inner = n["raw"] if "raw" in n else "".join(h_serialize(c) for c in n["children"])
    if n["tag"] == "#root":
        return inner
    attrs = "".join(f" {k}" if v is None else f' {k}="{v}"' for k, v in n["attrs"])
    return f"<{n['tag']}{attrs}>" if VOID_RE.match(n["tag"]) else f"<{n['tag']}{attrs}>{inner}</{n['tag']}>"


def h_walk(n, fn, parent=None):
    if not is_el(n):
        return
    if fn(n, parent) is False:
        return
    for c in list(n.get("children") or []):
        h_walk(c, fn, n)


def h_elements(n) -> list:
    return [c for c in n.get("children") or [] if is_el(c)]


def h_has_class(n, c) -> bool:
    return f" {c} " in f" {h_attr(n, 'class') or ''} "


class Fill:
    """One table's rows and a section's wiring: SLOTS (slot -> columns), NAMES and FORMAT (by column)."""

    def __init__(self, rows: list, smap: dict, known: set, names: dict | None = None, fmts: dict | None = None,
                 where: str = "", metrics: dict | None = None):
        self.rows, self.smap, self.known, self.metrics = rows, smap, known, metrics or {}
        self.names, self.fmts, self.where = names or {}, fmts or {}, where

    def label(self, c) -> str:
        return str(self.names.get(c) or pretty(c))

    def fmt(self, c) -> str:
        return str(self.fmts.get(c) or self.fmts.get("*") or "")

    def show(self, v, c) -> str:
        if v is None:
            return ""
        return fmt_value(v, self.fmt(c)) if isinstance(v, (int, float)) and not isinstance(v, bool) else str(v)

    def need(self, c):
        if c not in self.known:
            raise Stop(f"{self.where}: SLOTS names '{c}', which is not a column of the table. "
                       f"It has: {', '.join(map(str, self.known)) or 'nothing'}")

    def column(self, c) -> list:
        self.need(c)
        v = [r.get(c) for r in self.rows]
        while v and v[-1] is None:
            v.pop()
        return v

    def figure(self, c):
        """A figure: the first value of a column, else the section's metric of that name, else the value as given."""
        if isinstance(c, str) and c in self.known:
            return next((v for v in self.column(c) if v is not None), None)
        if isinstance(c, str) and c in self.metrics:
            return self.metrics[c]
        return c


def slot_names(spec: str) -> list:
    return [s.strip().lstrip("=") for s in str(spec).split(":")[0].split(",")]   # "=value" follows value


def chart_marks(o) -> list:
    """[(object, parent, key)] for every object marked "slot", in order."""
    out = []

    def go(x, parent, key):
        if isinstance(x, list):
            for i, v in enumerate(x):
                go(v, x, i)
        elif isinstance(x, dict):
            if isinstance(x.get("slot"), str):
                out.append((x, parent, key))
            for k in list(x):
                go(x[k], x, k)
    go(o, None, None)
    return out


def _restyle(old, v):
    """Keep a sample entry's own style by position; drop its label text."""
    if not isinstance(old, dict) or "value" not in old:
        return v
    o = copy.deepcopy(old)
    o["value"] = v
    if isinstance(o.get("label"), dict):
        o["label"].pop("formatter", None)
        if not o["label"]:
            del o["label"]
    return o


def _drop_colour(o):
    for k in ("itemStyle", "lineStyle", "areaStyle", "endLabel", "label"):
        if isinstance(o.get(k), dict):
            o[k].pop("color", None)
            o[k].pop("borderColor", None)


AXIS_TYPES = ("category", "value", "time", "log")


def fill_chart(o: dict, f: Fill, first: bool = False, column_names: bool = False) -> dict:
    """Puts the columns into the chart's slots (as the library's item.js fill does). Returns {id(series): column}
    for formatting. first: as on adding (series names left to NAMES, the sample's fixed axis ranges dropped).
    A follower ("slot": "=value", a lollipop's dot) takes the value slot's first column and is not one of its series."""
    filled, done = {}, set()
    names = list(dict.fromkeys(n for m in chart_marks(o) for n in slot_names(m[0]["slot"])))

    def is_axis(m):
        return str(m[0].get("type") or "") in AXIS_TYPES

    def removable(m):
        return isinstance(m[1], list) and not is_axis(m)

    def remove(m):
        if removable(m) and any(x is m[0] for x in m[1]):
            m[1].remove(m[0])

    for name in names:
        ms = [m for m in chart_marks(o) if name in slot_names(m[0]["slot"])]
        cols = f.smap.get(name) or []
        if any(":" in m[0]["slot"] for m in ms):           # "target:yAxis": one property takes a figure
            for m in ms:
                prop = m[0]["slot"].split(":", 1)[1]
                if cols:
                    m[0][prop] = f.figure(cols[0])
                else:
                    remove(m)
            continue
        tup = [m for m in ms if len(slot_names(m[0]["slot"])) > 1]
        for m in tup:                                       # "x,y": rows of [x, y]; a row with an empty cell left out
            if id(m[0]) in done:
                continue
            done.add(id(m[0]))
            parts = slot_names(m[0]["slot"])
            if m[0].get("type") == "map":                   # a map series: one {name, value, ...} object per row, keyed by
                given = [p for p in parts if f.smap.get(p)]   # slot name; parts given no column are left out
                if parts[0] not in given:
                    remove(m)
                    continue
                for p in given:
                    f.need(f.smap[p][0])
                m[0]["data"] = [d for d in ({p: r.get(f.smap[p][0]) for p in given if r.get(f.smap[p][0]) is not None}
                                            for r in f.rows) if parts[0] in d]
                continue
            if any(not f.smap.get(p) for p in parts):
                remove(m)
                continue
            for p in parts:
                f.need(f.smap[p][0])
            old = m[0].get("data") or []
            data = [[r.get(f.smap[p][0]) for p in parts] for r in f.rows]
            m[0]["data"] = [_restyle(old[i] if i < len(old) else None, t)
                            for i, t in enumerate(t for t in data if all(v is not None for v in t))]
            if isinstance(m[0].get("columns"), list):       # records an item's script names (TB-02's pickers)
                m[0]["columns"] = [f.label(f.smap[p][0]) for p in parts]
            if first and not column_names:
                m[0].pop("name", None)
        if tup and len(tup) == len(ms):
            continue
        single = [m for m in ms if len(slot_names(m[0]["slot"])) == 1]
        for m in single:                                    # an axis (panels share one) takes the first column
            if is_axis(m) and cols:
                col = f.column(cols[0])
                m[0]["data"] = list(dict.fromkeys(str(v) for v in col if v is not None)) \
                    if m[0].get("type") == "category" else col
                if first and m[0].get("type") == "category" and str(m[0].get("name") or "").strip():
                    m[0]["name"] = f.label(cols[0])         # a named category axis takes its column's words
        for m in single:                                    # a follower takes the first column too
            if not str(m[0]["slot"]).startswith("="):
                continue
            if not cols:
                remove(m)
                continue
            old = m[0].get("data") or []
            m[0]["data"] = [_restyle(old[k] if k < len(old) else None, v) for k, v in enumerate(f.column(cols[0]))]
            filled[id(m[0])] = cols[0]
        plain = [m for m in single if not is_axis(m) and not str(m[0]["slot"]).startswith("=")]
        if not plain:
            continue
        if not cols:
            for m in reversed(plain):
                remove(m)
            continue
        for i, c in enumerate(cols):
            if i < len(plain):
                obj = plain[i][0]
            else:                                           # more columns than marks: repeat the last mark
                last = plain[-1]
                obj = copy.deepcopy(last[0])
                _drop_colour(obj)
                obj.pop("name", None)
                if isinstance(last[1], list):
                    at = next(k for k, x in enumerate(last[1]) if x is last[0]) + (i - len(plain)) + 1
                    last[1].insert(at, obj)
            if obj.get("type") == "category":
                obj["data"] = list(dict.fromkeys(str(v) for v in f.column(c) if v is not None))
                continue
            old = obj.get("data") or []
            obj["data"] = [_restyle(old[k] if k < len(old) else None, v) for k, v in enumerate(f.column(c))]
            if obj.get("type") and obj.get("type") != "value":
                if column_names:                            # records an item's script reads: the name is the column
                    obj["name"] = c
                elif first:
                    obj.pop("name", None)
                elif not obj.get("name"):
                    obj["name"] = f.label(c)
                filled[id(obj)] = c
        for m in reversed(plain[len(cols):]):               # two series on one column: name it twice (value=v,v)
            remove(m)
    if names and first:   # a shown value axis drops the sample's fixed range so it fits the real values
        for a in _axes(o, "xAxis") + _axes(o, "yAxis"):
            if a.get("type") == "value" and a.get("show") is not False:
                for k in ("min", "max", "interval"):
                    a.pop(k, None)
    return filled


def _axes(o, key) -> list:
    a = o.get(key)
    return [x for x in (a if isinstance(a, list) else [a]) if isinstance(x, dict)]


PLAIN_AXIS_FMT = re.compile(r"^\$?\{value(:(short|comma))?\}[%KMB]?$")   # FORMAT may replace these


def format_chart(o: dict, filled: dict, f: Fill) -> dict:
    """FORMAT on the page: each filled point gets its label text; returns the value-axis formats to apply.
    A series may name columns for its points: "color_column" (a colour per point, e.g. "var(--muted)" for a
    total) and "label_column" (the label text per point, e.g. "+$16K")."""
    series = o.get("series") if isinstance(o.get("series"), list) else [o.get("series")]
    for s in series:
        if not isinstance(s, dict):
            continue
        by_col = {k: s.pop(k) for k in ("color_column", "label_column") if k in s}
        spec = f.fmt(filled[id(s)]) if id(s) in filled else ""
        if not spec and isinstance(s.get("slot"), str) and "," in s["slot"]:
            first = (f.smap.get(slot_names(s["slot"])[0]) or [None])[0]
            spec = f.fmt(first) if first else ""
        if spec:
            _format_templates(s, spec)
        lab = s.get("label") if isinstance(s.get("label"), dict) else {}
        if not by_col and (not spec or lab.get("formatter")):
            continue
        cols = {k: f.column(c) for k, c in by_col.items()}
        out = []
        for i, d in enumerate(s.get("data") or []):
            v = d.get("value") if isinstance(d, dict) else d
            e = dict(d) if isinstance(d, dict) else {"value": v}
            colour = (cols.get("color_column") or [])[i] if i < len(cols.get("color_column") or []) else None
            text = (cols.get("label_column") or [])[i] if i < len(cols.get("label_column") or []) else None
            if colour not in (None, ""):
                e["itemStyle"] = {**(e.get("itemStyle") or {}), "color": str(colour)}
            if text not in (None, ""):
                e["label"] = {**(e.get("label") or {}), "formatter": str(text)}
            elif spec and not lab.get("formatter") and isinstance(v, (int, float)) and not isinstance(v, bool):
                e["label"] = {**(e.get("label") or {}), "formatter": fmt_value(v, spec)}
            out.append(e if (e.keys() - {"value"}) else d)
        s["data"] = out
    axis_fmt = {}
    for key in ("xAxis", "yAxis"):
        specs, any_ = [], False
        for j, a in enumerate(_axes(o, key)):
            spec = None
            kind = a.get("type") or ("value" if key == "yAxis" else "category")
            own = (a.get("axisLabel") or {}).get("formatter")
            if kind == "value" and (not own or (isinstance(own, str) and PLAIN_AXIS_FMT.match(own))):
                for s in series:
                    if isinstance(s, dict) and id(s) in filled and int(s.get(key + "Index") or 0) == j:
                        spec = f.fmt(filled[id(s)]) or None
                        if spec:
                            break
                if spec and own:                      # FORMAT beats a plain "${value}" template
                    a["axisLabel"].pop("formatter")
            specs.append(spec)
            any_ = any_ or bool(spec)
        if any_:
            axis_fmt[key] = specs
    return axis_fmt


def _format_templates(s: dict, spec: str):
    """FORMAT in the label texts the item wrote itself ("{c}", "{a}  {c}"): the runtime's code when there is one
    ("${c:short}"), else the formatted value put in (each point's label; the end label takes the last value)."""
    data = s.get("data") or []
    pair = lambda d: (d.get("value") if isinstance(d, dict) else d)  # noqa: E731
    if any(isinstance(pair(d), list) for d in data):   # [value, "name"] points: each label shows its value, formatted
        lb = s.get("label")
        if isinstance(lb, dict) and isinstance(lb.get("formatter"), str) and "{@[0]}" in lb["formatter"]:
            t, out = lb["formatter"], []
            for d in data:
                v = pair(d)
                if not (isinstance(v, list) and v and isinstance(v[0], (int, float))):
                    out.append(d)
                    continue
                e = dict(d) if isinstance(d, dict) else {"value": d}
                e["label"] = {**(e.get("label") or {}),
                              "formatter": re.sub(r"\$?\{@\[0\]\}[KMB%]?", lambda _: fmt_value(v[0], spec), t)}
                out.append(e)
            s["data"] = out
            lb.pop("formatter")                     # each point now carries its own text
        return
    code = runtime_code(spec, "c")
    for key in ("label", "endLabel"):
        lb = s.get(key)
        if not (isinstance(lb, dict) and isinstance(lb.get("formatter"), str) and "{c" in lb["formatter"]):
            continue
        t = lb["formatter"]
        if key == "endLabel":
            vals = [d.get("value") if isinstance(d, dict) else d for d in data]
            last = next((v for v in reversed(vals) if v is not None), None)
            lb["formatter"] = re.sub(r"\$?\{c(:\w+)?\}[KMB%]?", lambda _: fmt_value(last, spec), t)
        elif not re.search(r"\{c(:\w+)?\}", t):
            continue
        elif code:
            lb["formatter"] = re.sub(r"\$?\{c(:\w+)?\}[KMB%]?", lambda _: code, t)
        else:
            out = []
            for d in data:
                v = d.get("value") if isinstance(d, dict) else d
                if v is None:
                    out.append(d)
                    continue
                e = dict(d) if isinstance(d, dict) else {"value": v}
                e["label"] = {**(e.get("label") or {}), "formatter": re.sub(r"\$?\{c(:\w+)?\}[KMB%]?",
                                                                           lambda _: fmt_value(v, spec), t)}
                out.append(e)
            s["data"] = out


def unit_check(o: dict, where: str, warns: list):
    """A % format on values over 1,000, or a $ on values all under 1: almost certainly the wrong format."""
    series = o.get("series") if isinstance(o.get("series"), list) else []
    for s in series:
        if not isinstance(s, dict):
            continue
        vals = []
        for d in s.get("data") or []:
            v = d.get("value") if isinstance(d, dict) else d
            v = v[0] if isinstance(v, list) and v else v
            if isinstance(v, (int, float)) and not isinstance(v, bool):
                vals.append(abs(v))
        texts = [x.get("formatter") for x in (s.get("label"), s.get("endLabel")) if isinstance(x, dict)]
        texts += [d["label"]["formatter"] for d in (s.get("data") or [])
                  if isinstance(d, dict) and isinstance(d.get("label"), dict) and isinstance(d["label"].get("formatter"), str)][:1]
        texts = [t for t in texts if isinstance(t, str)]
        if vals and max(vals) > 1000 and any(re.search(r"\{[^}]*\}\s*%", t) for t in texts):
            warns.append(f"{where}: the '{s.get('slot')}' labels show % but the values reach {fmt_value(max(vals), ',')}: "
                         "set FORMAT for its column (e.g. \"$short\") or edit the label's formatter")
        elif vals and max(vals) < 1 and any(re.search(r"\$\{", t) for t in texts):
            warns.append(f"{where}: the '{s.get('slot')}' labels show $ but every value is under 1 (a share?): "
                         "set FORMAT for its column (e.g. \".0%\")")


def tidy_chart(o: dict):
    """Room for a value-axis name above the plot (the library runtime spaces end labels itself)."""
    named = any(a.get("name") and a.get("show") is not False and (a.get("nameLocation") or "end") == "end"
                for a in _axes(o, "yAxis"))
    for g in ([o["grid"]] if isinstance(o.get("grid"), dict) else []):
        if named and isinstance(g.get("top"), (int, float)) and g["top"] < 36:
            g["top"] = 36


def _expand_columns(parent, f: Fill, keep: bool):
    """A cell whose slot has several columns repeats once per column; a text slot given none leaves rows."""
    done, out = set(), []
    for c in parent["children"]:
        spec = h_attr(c, "data-slot") if is_el(c) else None
        if not spec:
            out.append(c)
            continue
        t = next((x for x in spec.split() if "@" not in x), "").split("=")[0]
        if not t:
            out.append(c)
            continue
        if t in done:
            continue
        done.add(t)
        cols = f.smap.get(t) or []
        if not cols:
            if keep:
                out.append(c)
            continue
        if len(cols) == 1:
            out.append(c)
            continue
        for i in range(len(cols)):
            k = copy.deepcopy(c)
            h_set(k, "data-slot", re.sub(rf"(^|\s){re.escape(t)}(@|\s|$)", rf"\g<1>{t}={i}\g<2>", spec))
            out.append(k)
    parent["children"] = out
    for c in out:
        if is_el(c) and c["tag"] not in ("script", "style"):
            _expand_columns(c, f, keep and h_attr(c, "data-rows") is None and c["tag"] != "thead")


def _apply_slot(n, row, m: dict, in_head: bool, f: Fill):
    for t in (h_attr(n, "data-slot") or "").split():
        name, _, prop = t.partition("@")
        cols = m.get(name) or []
        c = cols[0] if cols else None
        if c is None:
            if not prop and row is None and not in_head:
                n["children"] = []                     # a figure given nothing is emptied
            continue
        if prop == "heading":                          # the column's name as text (a button or key naming it)
            n["children"] = [h_text(f.label(c))]
            continue
        if in_head:
            v = f.label(c)
        elif row is not None:
            f.need(c)
            v = row.get(c)
        else:
            v = f.figure(c)
        if not prop:
            n["children"] = [h_text(f.show(v, c))]
        elif prop == "class":
            cls = [x for x in (h_attr(n, "class") or "").split() if not STATES_RE.match(x)]
            if v not in (None, ""):
                cls.append(str(v))
            h_set(n, "class", " ".join(cls))
        elif re.match(r"^(aria-|title$)", prop):
            h_set(n, prop, html.escape(f.show(v, c), quote=True))
        elif re.match(r"^data-(?!slot|rows|template)", prop):          # data-tick-up, data-v ...: the raw value
            h_set(n, prop, html.escape("" if v is None else str(v), quote=True))
        else:
            unitless = re.match(r"^(flex-grow|flex-shrink|opacity|order|z-index)$", prop)
            st = [x.strip() for x in (h_attr(n, "style") or "").split(";")
                  if x.strip() and not x.strip().startswith(prop + ":")]
            if v not in (None, ""):
                st.append(f"{prop}: {v}%" if re.fullmatch(r"-?\d+(\.\d+)?", str(v)) and not unitless
                          else f"{prop}: {html.escape(str(v), quote=True)}")
            h_set(n, "style", "; ".join(st) + ";" if st else None)


DRAW_JSON_RE = re.compile(r'(<script type="application/draw\+json"[^>]*>)([\s\S]*?)(</script>)')


def fill_draw(o, f: Fill) -> dict:
    """A freeform item's data (the library's item.js fillDraw): {names, figures, rows}, every row keyed by slot name from
    SLOTS, names from NAMES. The data it holds now gives the shape: a column slot is a key of names (a list when it takes
    several columns), a figure a key of figures."""
    t = o if isinstance(o, dict) else {}
    names0 = t.get("names") if isinstance(t.get("names"), dict) else {}
    figs0 = t.get("figures") if isinstance(t.get("figures"), dict) else {}
    rows0 = t.get("rows") if isinstance(t.get("rows"), list) else []
    first = rows0[0] if rows0 and isinstance(rows0[0], dict) else {}
    slots = [k for k in dict.fromkeys(list(names0) + list(first)) if k not in figs0]

    def many(k):
        return isinstance(names0.get(k), list) or isinstance(first.get(k), list)
    names, figures, out = {}, {}, []
    for k in slots:
        cols = f.smap.get(k) or []
        for c in cols:
            f.need(c)
        names[k] = [f.label(c) for c in cols] if many(k) else (f.label(cols[0]) if cols else None)
    for k in figs0:
        cols = f.smap.get(k) or []
        figures[k] = f.figure(cols[0]) if cols else None
    for r in f.rows:
        row = {}
        for k in slots:
            cols = f.smap.get(k) or []
            if many(k):
                row[k] = [r.get(c) for c in cols]
            elif cols:
                row[k] = r.get(cols[0])
        if any((any(x is not None for x in v) if isinstance(v, list) else v is not None) for v in row.values()):
            out.append(row)
    return {"names": names, "figures": figures, "rows": out}


def fill_html(markup: str, f: Fill, text=None, collapse: bool = False) -> str:
    """The block with its rows and slots filled. text(s): fills free text (not in slots or scripts).
    collapse: keep one row (the template) for writing into a section file."""
    def records(m):   # an item that builds itself from records keeps them in JSON marked like a chart
        o = json.loads(m.group(2))
        fill_chart(o, f, first=True, column_names=True)
        js = json.dumps(jsonable(o), ensure_ascii=False, separators=(",", ":"))
        return m.group(1) + js.replace("</", "<\\/") + m.group(3)

    def drawing(m):   # a freeform item's data, keyed by slot name; its draw function (SCRIPT) draws it
        js = json.dumps(jsonable(fill_draw(json.loads(m.group(2)), f)), ensure_ascii=False, separators=(",", ":"))
        return m.group(1) + js.replace("</", "<\\/") + m.group(3)
    markup = DRAW_JSON_RE.sub(drawing, markup)
    markup = re.sub(r'(<script type="application/json"[^>]*>)([\s\S]*?)(</script>)', records, markup)
    tree = h_parse(markup)

    def template(n, _):
        if h_attr(n, "data-rows") is not None:
            kids = h_elements(n)
            tpl = next((k for k in kids if h_attr(k, "data-template") is not None), kids[0] if kids else None)
            if tpl is not None:
                n["children"] = ["\n", tpl, "\n"]
    h_walk(tree, template)
    _expand_columns(tree, f, True)
    heads = set()

    def mark_head(n, _):
        if n["tag"] == "thead":
            h_walk(n, lambda x, __: heads.add(id(x)))
            return False
    h_walk(tree, mark_head)

    def at(n, in_head, row):
        spec, m = h_attr(n, "data-slot"), {}
        for t in spec.split():
            nm = t.split("@")[0]
            s, eq, k = nm.partition("=")
            cols = f.smap.get(s) or []
            m[s] = ([cols[int(k)]] if int(k) < len(cols) else []) if eq else cols
        h_set(n, "data-slot", re.sub(r"=[^@\s]+", "", spec))
        _apply_slot(n, row, m, in_head, f)

    def visit(n, parent):
        if h_attr(n, "data-rows") is not None:
            kids = h_elements(n)
            if not kids:
                return False
            tpl, made = kids[0], []
            if collapse and not f.rows:
                return False
            for i, r in enumerate(f.rows[:1] if collapse else f.rows):
                k = copy.deepcopy(tpl)
                if i:
                    h_set(k, "data-template", None)
                cls = [x for x in (h_attr(k, "class") or "").split() if x != "on"]
                h_set(k, "class", " ".join(cls) or None)
                h_walk(k, lambda x, _: at(x, False, r) if h_attr(x, "data-slot") else None)
                made.append(k)
            n["children"] = ["\n"] + [y for k in made for y in (k, "\n")]
            return False
        if h_attr(n, "data-slot"):
            at(n, id(n) in heads, None)
    h_walk(tree, visit)
    if text:
        free_text(tree, text)
    return h_serialize(tree)


def free_text(tree, text):
    """text(s) on every piece of visible text outside slots, rows and scripts."""
    def go(n):
        if not is_el(n) or n["tag"] in ("script", "style") or (n["tag"] != "#root" and (
                h_attr(n, "data-slot") is not None or h_attr(n, "data-rows") is not None)):
            return
        n["children"] = [text(c) if isinstance(c, str) and c.strip() else c for c in n["children"]]
        for c in n["children"]:
            go(c)
    go(tree)


NUM_TEXT_RE = re.compile(r"^(\D*?)(-?\d[\d,]*(?:\.(\d+))?)(\D*)$")


def count_ups(tree, add: bool = False):
    """A count-up ends on the text it shows: $4.2M gives data-tick-up 4.2, prefix $, suffix M, 1 decimal.
    add: every big figure (.lib-big, .kpi-value) holding plain text counts up too (MOTION = "count-up")."""
    def go(n, _):
        plain = all(isinstance(c, str) for c in n["children"])
        if add and plain and (h_has_class(n, "lib-big") or h_has_class(n, "kpi-value")) \
                and h_attr(n, "data-tick-up") is None:
            h_set(n, "data-tick-up", "0")
        if h_attr(n, "data-tick-up") is None:
            return
        text = html.unescape(re.sub(r"<[^>]+>", "", "".join(h_serialize(c) for c in n["children"]))).strip()
        m = NUM_TEXT_RE.match(text)
        if not m:
            h_set(n, "data-tick-up", None)
            return
        h_set(n, "data-tick-up", m.group(2).replace(",", ""))
        h_set(n, "data-prefix", html.escape(m.group(1), quote=True) or None)
        h_set(n, "data-suffix", html.escape(m.group(4), quote=True) or None)
        h_set(n, "data-decimals", str(len(m.group(3) or "")))
    h_walk(tree, go)


def put_chart(markup: str, box: str) -> str:
    """Puts the filled chart into the empty chart element of a block's HTML."""
    tree, done = h_parse(markup), []

    def find(n, parent):
        if not done and h_has_class(n, "chart") and h_attr(n, "data-echart") is not None and parent is not None:
            parent["children"][next(i for i, x in enumerate(parent["children"]) if x is n)] = box
            done.append(1)
            return False
    h_walk(tree, find)
    return h_serialize(tree) if done else box + markup


def check_note(note: list, smap: dict) -> list:
    """What a SLOTS mapping is missing against an item's data note."""
    out = []
    for s in note:
        n = len(smap.get(s["name"]) or [])
        if s["count"] == "one" and n != 1:
            out.append(f"{s['name']} needs one column")
        if s["count"] == "one or more" and n < 1:
            out.append(f"{s['name']} needs one or more columns")
        if s["count"] == "optional" and n > 1:
            out.append(f"{s['name']} takes at most one column")
    names = [s["name"] for s in note]
    out += [f"{k} is not a slot of this item (its slots: {', '.join(names)})" for k in smap if k not in names]
    return out


# ------------------------------------------------------------------ the report

def kpis_html(kpis, filler: Filler, where: str, warns: list, text: list, values: list) -> str:
    """values: figures already shown in the answer; a section repeating one gets a check: line."""
    tiles = []
    for i, k in enumerate(kpis or []):
        if not isinstance(k, (list, tuple)) or len(k) not in (2, 3):
            raise Stop(f"{where}: kpi {i + 1} must be (\"Label\", \"{{metric}}\") or (label, value, note)")
        label = filler.fill(k[0], f"{where} kpi {i + 1}", warns, check=False)
        value = filler.fill(k[1], f"{where} kpi {i + 1}", warns)
        note = filler.fill(k[2], f"{where} kpi {i + 1}", warns) if len(k) == 3 and k[2] else ""
        if where != "ANSWER" and value in values:
            warns.append(f"{where} kpi {i + 1}: {value} repeats a figure in the answer")
        values.append(value)
        text.append(f"  [figure] {label}: {value}" + (f" ({note})" if note else ""))
        tiles.append(f'<div class="kpi"><div class="kpi-value">{html.escape(value)}</div>'
                     f'<div class="kpi-label">{html.escape(label)}</div>'
                     + (f'<div class="kpi-note">{rich(note)}</div>' if note else "") + "</div>")
    return f'<div class="kpis n{len(tiles)}">{"".join(tiles)}</div>' if tiles else ""


def bullets_html(bullets, filler: Filler, where: str, warns: list, text: list, cls: str = "", dev=None, ref=None) -> str:
    """dev, ref: dev mode only (marks and editing); ref names the file and variable the bullets were written in."""
    was_list = not isinstance(bullets, str)
    if isinstance(bullets, str):
        bullets = [bullets]
    lis, units = [], []
    if dev and ref:
        dev.list_check(ref, bullets if was_list else None)
    for i, b in enumerate(bullets or []):
        t = filler.fill(b, f"{where} bullet {i + 1}", warns)
        text.append(f"  - {t.replace('**', '')}")
        if dev and ref:
            attrs, inner = dev.py_unit(filler, str(b), ref, i, f"{ref['part']}.bullet-{i + 1}")
            units.append(attrs)
            lis.append(f"<li{attrs}>{inner}</li>")
        else:
            lis.append(f"<li>{rich(t)}</li>")
    if not lis:
        return ""
    lattrs = dev.list_attrs(ref, units) if dev and ref else ""
    return f'<ul class="bullets{cls}"{lattrs}>{"".join(lis)}</ul>'


def as_cols(v) -> list:
    return list(v) if isinstance(v, (list, tuple)) else [v]


def section_fill(sec: dict, res: dict, where: str) -> Fill | None:
    """The section's table and wiring, ready to fill its visual. None when it has no SLOTS."""
    slots = sec.get("slots")
    if not slots:
        return None
    if not isinstance(slots, dict):
        raise Stop(f"{where}: SLOTS must be a dict: {{\"slot\": \"column\"}} or {{\"slot\": [\"col\", \"col\"]}}")
    df = table_of(res, sec.get("data"), where)
    cols = [str(c) for c in df.columns]
    used = {c for v in slots.values() for c in as_cols(v) if isinstance(c, str) and c != "*"}
    smap = {}
    for k, v in slots.items():
        out = []
        for c in as_cols(v):
            out += [x for x in cols if x not in used] if c == "*" else [c]
        smap[str(k)] = out
    rows = [{c: jsonable(v) for c, v in zip(cols, r)} for r in df.itertuples(index=False, name=None)]
    for d, label in ((sec.get("names"), "NAMES"), (sec.get("format"), "FORMAT")):
        if d is not None and not isinstance(d, dict):
            raise Stop(f"{where}: {label} must be a dict of column -> text")
    for c, spec in (sec.get("format") or {}).items():
        if str(spec).startswith("$") and "%" in str(spec):
            raise Stop(f"{where}: FORMAT {c} '{spec}' mixes $ and %. Use one: '$short' or '.0%'")
    return Fill(rows, smap, set(cols), sec.get("names"), sec.get("format"), where, res.get("metrics"))


def visual_html(sec: dict, res: dict, filler, where: str, warns: list, said: list | None = None, dev_part: str = "") -> str:
    """The section's copied item, filled from its table: <div data-item>...</div>, or ''."""
    chart, markup = sec.get("chart"), sec.get("html")
    if chart is None and markup is None:
        return ""
    f = section_fill(sec, res, where)
    item = str(sec.get("use") or "").split(" ")[0] or "own-" + res["name"]

    def text(s):   # free text in the item's HTML: placeholders filled, typed numbers flagged
        out = filler.fill(s, f"{where} HTML", warns)
        return out.replace("<", "&lt;").replace(">", "&gt;")
    if chart is not None:
        if callable(chart):
            try:
                opt = chart(res["tables"])
            except Exception:
                traceback.print_exc()
                raise Stop(f"{where}: the CHART function failed (traceback above)")
        else:
            opt = copy.deepcopy(chart)
        if not isinstance(opt, dict):
            raise Stop(f"{where}: CHART must be ECharts options (a dict) or a function of the tables returning one")
        axis_fmt = format_chart(opt, fill_chart(opt, f), f) if f else {}
        unit_check(opt, where, warns)
        for x in (opt.get("series") if isinstance(opt.get("series"), list) else []):
            vals = [d.get("value") if isinstance(d, dict) else d for d in (x.get("data") or [])] if isinstance(x, dict) else []
            if isinstance(x, dict) and x.get("slot") and not any(v is not None and v != [] for v in vals):
                warns.append(f"{where}: the {x.get('type')} series for slot '{x.get('slot')}' has no data (fine if expected, e.g. no rises); "
                             "check its column in SLOTS")
        tidy_chart(opt)
        js = json.dumps(jsonable(opt), ensure_ascii=False).replace("</", "<\\/")
        fmt_attr = f' data-axis-format="{html.escape(json.dumps(axis_fmt), quote=True)}"' if axis_fmt else ""
        box = f'<div class="chart" data-echart{fmt_attr}><script type="application/json">{js}</script></div>'
        if markup:   # the HTML round the chart (a wrapper, an animation's stage): its slots and words first
            filled = fill_html(str(markup), f, text) if f else str(markup)
            if not f:
                t = h_parse(filled)
                free_text(t, text)
                filled = h_serialize(t)
            body = put_chart(filled, box)
        else:
            body = box + str(sec.get("key") or "")
    else:
        if f:
            body = fill_html(str(markup), f, text)
        else:
            t = h_parse(str(markup))
            free_text(t, text)
            body = h_serialize(t)
    motion = str(sec.get("motion") or "")
    if motion and motion != "count-up":
        raise Stop(f"{where}: MOTION is \"count-up\" (the section's big figures count up when they come into view)")
    if "data-tick-up" in body or motion:
        t = h_parse(body)
        count_ups(t, add=bool(motion))
        body = h_serialize(t)
    basis = filler.fill(sec["basis"], f"{where} BASIS", warns) if sec.get("basis") else ""
    if basis and said is not None:
        said.append((f"{where} BASIS", basis))
    seen =" ".join([basis, re.sub(r"<[^>]+>", " ", body if chart is None else str(markup or ""))])
    left = [w for w in SAMPLE_WORDS if w in seen]
    if left:
        said = "; ".join(left)
        warns.append(f"{where}: still has the library sample's words ({said} ...). Write the real ones")
    h = sec.get("height")
    style = f' style="--chart-height: {int(h)}px"' if h else ""
    part = (f' data-dv-part="{dev_part}.' + ("chart" if chart is not None else DEV_KINDS.get(item[:2], "visual")) + '"') if dev_part else ""
    bpart = f' data-dv-part="{dev_part}.basis"' if dev_part else ""
    out = (f'<div data-item="{html.escape(item)}"{style}{part}>\n{body}\n'
           + (f'<p class="basis"{bpart}>{rich(basis)}</p>\n' if basis else "") + "</div>")
    return f'<div data-item="AN-count-up">\n{out}\n</div>' if motion else out


DEV_KINDS = {"TB": "table", "HC": "tiles", "AN": "animation"}


def build(rep, runner: Runner, dev=None):
    """The report page. dev: a Dev (dev mode): the page gets labels, marks and editing, is kept in dev.page and is
    never written; without it the page is written to <folder>.html exactly as before."""
    warns: list = []
    filler = Filler(runner)

    # answer (a report with no sections yet builds as a shell, so it can be looked at)
    ans = dict(rep.ANSWER)
    bad = set(ans) - {"headline", "basis", "bullets", "kpis"}
    if bad:
        raise Stop(f"report.py ANSWER: unknown keys {sorted(bad)}; allowed: headline, basis, bullets, kpis")
    if not rep.SECTIONS:
        warns.append("no sections yet: python run.py add-section NAME --use <id> ...")
    for k, say in (("headline", "the answer in one sentence"),
                   ("basis", "which date, compared with what, what is excluded, data through when")):
        if not str(ans.get(k) or "").strip():
            ans[k] = f"({k} to write in report.py ANSWER)"
            if rep.SECTIONS:
                warns.append(f"report.py ANSWER: '{k}' is empty; write {say}")
    headline = filler.fill(ans["headline"], "ANSWER headline", warns)
    basis = filler.fill(ans["basis"], "ANSWER basis", warns)
    filler.answer = {"headline": headline, "basis": basis}
    said = [("report.py TITLE", rep.TITLE), ("report.py ANSWER headline", headline), ("report.py ANSWER basis", basis)]
    shown, scratch = [], []
    if dev:
        dev.figs = []
        dev.cur_label = "A · answer"
    a_bul = bullets_html(ans.get("bullets"), filler, "ANSWER", warns, scratch, dev=dev,
                         ref={"file": "report.py", "var": "ANSWER", "key": "bullets", "part": "A", "max": 3} if dev else None)
    a_kpi = kpis_html(ans.get("kpis"), filler, "ANSWER", warns, scratch, shown)
    said += [(f"report.py ANSWER {'bullet' if s.startswith('  - ') else 'kpi'}", s.strip(" -")) for s in scratch]
    h_attrs, h_inner = "", rich(headline)
    if dev:
        h_attrs, h_inner = dev.py_unit(filler, str(ans["headline"]), {"file": "report.py", "var": "ANSWER", "key": "headline",
                                                                       "part": "A"}, None, "A.headline")
    a_host, a_pill = "", ""
    if dev:
        a_host, a_pill = " data-dv-host", dev.answer_pill()
    answer = (f'<section class="answer" data-label="The answer"{a_host}>{a_pill}<div class="label">The answer</div>'
              f'<p class="headline"{h_attrs}>{h_inner}</p><p class="basis">{rich(basis)}</p>'
              f'{a_bul}{a_kpi}</section>')

    # controls (controls/NAME.html, placed by report.py CONTROLS): under the masthead or inside a section
    controls = load_controls(rep, warns)
    texts = load_texts(rep, warns)   # summaries and notes (texts/NAME.html, placed by report.py TEXTS)
    item_css, item_js, item_libs = [], [], []
    for c in controls + texts:
        for part, store in ((c["css"], item_css), (c["js"], item_js)):
            for p in part:
                if p.strip() and p.strip() not in store:
                    store.append(p.strip())
    for c in controls:
        said.append((f"controls/{c['name']}.html", plain_text(c["html"])))
    if dev:
        for c in controls:
            c["html"] = dev.control_html(c)
    if texts:
        item_css.append(TEXT_CSS)
    top_texts = [t for t in texts if t["where"] == "masthead"]
    summary = next((t for t in top_texts if t["summary"]), None)
    if summary:   # the summary takes the answer box's place, its headline and basis from ANSWER: one answer per page
        if ans.get("bullets") or ans.get("kpis"):
            warns.append(f"report.py ANSWER bullets and kpis are not shown: texts/{summary['name']}.html takes the answer "
                         "box's place. Put those points in the summary's spots, or delete them from ANSWER")
        answer = (f'<section class="answer-summary" data-label="The answer">'
                  f'{render_text(summary, filler, warns, said, dev=dev)}</section>')
    answer += "".join(f'<div class="text-item">{render_text(t, filler, warns, said, dev=dev)}</div>'
                      for t in top_texts if t is not summary)

    # sections
    secs_html, contents, method, exported = [], [], [], []
    for i, sec in enumerate(rep.SECTIONS, 1):
        res = runner.run(sec["analytic"])
        where = f"sections/{sec['file']}"
        if not str(sec.get("description") or "").strip():
            warns.append(f"{where}: no DESCRIPTION (8 to 10 words, shown by `python run.py list`)")
        for k, ln in enumerate((SECTIONS_DIR / sec["file"]).read_text(encoding="utf-8").splitlines(), 1):
            if "MANUAL" in ln or "TODO" in ln or '"(to fill)"' in ln:
                what = ln.split("#", 1)[1].strip() if "#" in ln else "a slot still to fill"
                warns.append(f"{where}:{k}: placeholder data, not filled yet: {what}")
        filler.own, filler.own_name = res["metrics"], f"analytic '{res['name']}'"
        title = filler.fill(sec.get("title") or "", f"{where} TITLE", warns)
        if not title:
            raise Stop(f"{where}: needs a TITLE (the finding, as a sentence)")
        if dev:
            dev.start_piece(sec)
            h2_attrs, h2_inner = dev.py_unit(filler, str(sec.get("title") or ""), {"file": where, "var": "TITLE", "key": None,
                                                                                   "part": dev.slabel(sec)}, None,
                                             f"{dev.slabel(sec)}.title")
        else:
            h2_attrs, h2_inner = "", rich(title)
        said.append((f"{where} TITLE", title))
        kpi = kpis_html(sec.get("kpis"), filler, where, warns, scratch, shown)
        layout = {"wide": "above"}.get(sec.get("layout"), sec.get("layout") or "side")
        if layout not in LAYOUTS:
            raise Stop(f"{where}: LAYOUT is side (text, then the visual beside it), flip (visual left), "
                       "above (visual above the text) or below")
        sid = rep.SECTION_IDS[i - 1]
        in_t = [t for t in texts if t["where"] == "in" and t["section"] == sid]
        after_t = [t for t in texts if t["where"] == "after" and t["section"] == sid]
        holder = next((t for t in in_t if t["chart"]), None)   # a note beside a chart (LY-15): the section's visual goes in it
        if holder:
            layout = "above"
        vis = visual_html(sec, res, filler, where, warns, said, dev.slabel(sec) if dev else "")
        said_bul = []
        bul = bullets_html(sec.get("bullets"), filler, where, warns, said_bul, " cols" if layout == "above" else "", dev=dev,
                           ref={"file": where, "var": "BULLETS", "key": None, "part": dev.slabel(sec), "max": 3} if dev else None)
        said += [(f"{where} bullet {k}", s.strip(" -")) for k, s in enumerate(said_bul, 1)]
        if not filler.refs(sec.get("title") or "") and not data_word(title, res):
            warns.append(thin_title(where, title, sec, res))
        if vis and not bul and not in_t and not after_t:
            warns.append(f"thin section: {where} has a visual and no BULLETS. Add one to three lines saying what the "
                         f"reader should take from it, figures as placeholders: BULLETS = [\"{example_line(sec, res)}\"]")
        if holder:
            if not vis:
                raise Stop(f"texts/{holder['name']}.html holds a chart, and {where} has no visual (CHART or HTML) to put in "
                           f"it. Give the section a visual, or move the note: report.py TEXTS \"{holder['name']}\": \"after {sid}\"")
            vis = render_text(holder, filler, warns, said, visual=vis, dev=dev)
        notes = "".join(f'<div class="text-item">{render_text(t, filler, warns, said, dev=dev)}</div>' for t in in_t if t is not holder)
        after = "".join(f'<div class="text-item after">{render_text(t, filler, warns, said, dev=dev)}</div>' for t in after_t)
        bul += notes
        for part, store in ((sec.get("css"), item_css), (sec.get("script"), item_js)):
            if part and str(part).strip() not in store:
                store.append(str(part).strip())
        libs = sec.get("scripts") or []   # a freeform item's drawing library: its pinned files, loaded once by the page
        if isinstance(libs, str) or not all(isinstance(u, str) and re.match(r"^https://[^\s\"'<>]+$", u) for u in libs):
            raise Stop(f"{where}: SCRIPTS is a list of script addresses (https://...), as the library item gave them")
        item_libs += [u for u in libs if u not in item_libs]
        links = []
        for t in sec.get("export") or []:
            if t not in res["tables"]:
                raise Stop(f"{where}: EXPORT names '{t}', which {res['name']}() did not return")
            fn = f"{ROOT.name}_{t}.csv"
            if not dev:
                res["tables"][t].to_csv(ROOT / fn, index=False)
            exported.append(fn)
            links.append(f'<a href="{html.escape(fn)}">{html.escape(fn)}</a> ({len(res["tables"][t]):,} rows)')
        exp = f'<p class="export">Full list, saved beside this report: {"; ".join(links)}</p>' if links else ""
        if not (bul or vis or kpi):
            raise Stop(f"{where}: add bullets or a visual")
        parts = (f'<div class="text">{bul}</div>' if bul else "") + (f'<div class="visual">{vis}</div>' if vis else "")
        lay = layout if (bul and vis) else "one"
        label = str(sec.get("label") or "").strip()
        when = str(sec.get("when") or "").strip()
        attrs = (f' data-label="{html.escape(label, quote=True)}"' if label else "") + \
                (f' data-when="{html.escape(when, quote=True)}"' if when else "")
        own = [c["html"] for c in controls if c["where"] == rep.SECTION_IDS[i - 1]]
        ctl = f'<div class="sec-controls">{"".join(own)}</div>' if own else ""
        pill = ""
        if dev:
            attrs += " data-dv-host"
            pill = dev.section_pill(sec, res, rep, filler, where)
        secs_html.append(
            f'<section class="sec" id="s{i}"{attrs}>{pill}<div class="sec-head"><span class="num">{i:02d}</span>'
            f'<h2{h2_attrs}>{h2_inner}</h2></div>{ctl}{kpi}<div class="body lay-{lay}">{parts}</div>{after}{exp}</section>')
        contents.append(f'<a href="#s{i}"><span class="num">{i:02d}</span>{html.escape(title)}</a>')
        m = f"<li><b>{i:02d}</b> " + html.escape(res["question"]) + (
            f" <i>{html.escape(res['notes'])}</i>" if res["notes"] else "")
        method.append(m + "</li>")
    filler.own, filler.own_name = {}, ""

    # footer
    srcs = "".join(f"<li><b>{html.escape(pretty(n))}</b>: "
                   + f"{u['rows']:,} rows"
                   + (f", {html.escape(u['note'])}" if u["note"] else "") + "</li>"
                   for n, u in runner.src.used.items()) or "<li>none read</li>"
    footer = ('<div class="foot-body"><h3>How this was made</h3><div class="foot-grid">'
              f'<div><h4>Data</h4><ul>{srcs}</ul></div>'
              f'<div><h4>What each section answers</h4><ul>{"".join(method)}</ul></div></div>'
              f'<p class="foot-line">Every figure and chart is filled from the data when the report is built '
              f'({now()}).</p></div>')

    page_file = ROOT / "page.html"
    if not page_file.exists():
        raise Stop("page.html is missing. Copy it from the reports skill's template/")
    page = page_file.read_text(encoding="utf-8")
    inert = '<script id="host-motion" type="text/x-host-motion">'
    if any(str(x.get("use") or "").startswith("AN-") or x.get("motion") for x in rep.SECTIONS):
        if inert not in page:
            raise Stop("page.html has no host-motion block (it predates animations): copy page.html from the "
                       "reports skill's template/, then python run.py theme <id> if the report had a theme")
        page = page.replace(inert, '<script id="host-motion">', 1)   # played only where a section animates
    else:
        page = re.sub(r'<script id="host-motion" type="text/x-host-motion">[\s\S]*?</script>\n?', "", page, count=1)
    lost = [t for t in ("__ANSWER__", "__SECTIONS__", "__ECHARTS__", "__ITEM_CSS__", "__ITEM_JS__") if t not in page]
    if lost:
        raise Stop(f"page.html has lost {', '.join(lost)}. Put them back; the build fills them in")
    lib = ROOT / "echarts.min.js"
    echarts = ("<script>" + lib.read_text(encoding="utf-8").replace("</script", "<\\/script") + "</script>"
               if lib.exists() else f'<script src="{ECHARTS_CDN}"></script>')
    echarts += "".join(f'\n<script src="{html.escape(u, quote=True)}"></script>' for u in item_libs)
    # maps the sections draw (maps/<name>.js, copied by add-section): inlined once, before host-runtime registers them
    echarts += "".join("\n<script>\n" + p.read_text(encoding="utf-8").replace("</script", "<\\/script") + "\n</script>"
                       for p in sorted((ROOT / "maps").glob("*.js")))
    toc = (f'<nav class="contents"><div class="label">In this report</div>{"".join(contents)}</nav>'
           if len(contents) >= 3 and 'data-spot="nav"' not in page else "")   # a side menu or tabs list them already
    page = fill_masthead(page, rep, filler, warns)
    if MASTHEAD_RE.search(page):
        mf = masthead_fields(rep, filler, [])
        said += [(f"report.py {k}", plain_text(mf[s])) for s, k in (("description", "DESCRIPTION"), ("period", "PERIOD")) if mf[s]]
    warns += wording_check(rep, said)
    top =[c["html"] for c in controls if c["where"] == "masthead"]
    if top and "__CONTROLS__" not in page:
        raise Stop("report.py CONTROLS puts a control under the masthead, but page.html has no place for it (it predates "
                   "mastheads). Put it in a section instead: CONTROLS = {\"<name>\": \"<section id>\"}")
    item_js.append(PAGE_JS)
    today = dt.date.today()
    date = f"{today.day} {today:%B %Y}"
    reader = str(getattr(rep, "FOR", "") or "").strip()
    norm = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower())  # noqa: E731
    same = difflib.SequenceMatcher(None, norm(rep.TITLE), norm(rep.QUESTION)).ratio() >= 0.7
    js = "".join("<script>\n" + j.replace("</script", "<\\/script") + "\n</script>\n" for j in item_js)
    for token, value in {
        "__TITLE__": html.escape(rep.TITLE), "__EYEBROW__": html.escape(f"For {reader} · {date}" if reader else date),
        "__SUBTITLE__": "" if same else f'<p class="question">{html.escape(rep.QUESTION)}</p>',
        "__QUESTION__": html.escape(rep.QUESTION),
        "__DATE__": date, "__ANSWER__": answer, "__CONTENTS__": toc,
        "__SECTIONS__": "\n".join(secs_html), "__FOOTER__": footer, "__ECHARTS__": echarts,
        "__CONTROLS__": f'<div class="report-controls">{"".join(top)}</div>' if top else "",
        "__ITEM_CSS__": "\n".join(item_css).replace("</", "<\\/"), "__ITEM_JS__": js,
    }.items():
        page = page.replace(token, value)
    if dev:
        dev.page = dev.finish(page)
        return None, warns
    out = ROOT / f"{ROOT.name}.html"
    out.write_text(page, encoding="utf-8")
    return out, warns


def now() -> str:
    return dt.datetime.now().strftime("%Y-%m-%d %H:%M")


# ------------------------------------------------------------------ explore and main

def print_result(res: dict, rows: int = 3):
    import pandas as pd
    print(f"\n{res['name']}  ({res['where']})\n  {res['question']}")
    print("  metrics: " + (", ".join(f"{m}={(f'{v:,.0f}' if abs(v) >= 1000 else f'{v:.4g}') if isinstance(v, float) else v}"
                                     for m, v in res["metrics"].items()) or "none"))
    for t, df in res["tables"].items():
        print(f"  table {t} ({len(df):,} rows): {', '.join(map(str, df.columns))}")
        if rows:
            with pd.option_context("display.width", 160, "display.max_columns", 12):
                print("\n".join("    " + line for line in df.head(rows).to_string(index=False).splitlines()))
    if res["notes"]:
        print(f"  notes: {res['notes']}")


def export_data(runner: Runner, args: list, as_json: bool, out: str | None) -> int:
    """data NAME [TABLE]: one table (or 'metrics') as CSV or JSON, to stdout or --out. Nothing else saved."""
    m = SECTION_FILE_RE.match(args[0].removesuffix(".py")) if args else None
    known = args and (args[0] in runner.analytics or (m and m.group(2) in runner.analytics))
    if not known or len(args) > 2:
        print("Analytics and their tables (python run.py data NAME TABLE [--json] [--out FILE]):")
        print("\n".join(_analytic_line(runner, n, _live(runner.rep)) for n in runner.analytics))
        raise Stop(f"no analytic named '{args[0]}'" if args and not known else
                   "use: python run.py data NAME [TABLE] [--json] [--out FILE]")
    res = runner.run(args[0])
    name = args[1] if len(args) == 2 else None
    if out and out.lower().endswith(".xlsx"):   # a real workbook: the named table, or one sheet per table
        try:
            import openpyxl  # noqa: F401
        except ImportError:
            raise Stop("an .xlsx file needs openpyxl: python -m pip install openpyxl (or use --out FILE.csv)")
        import pandas as pd
        sheets = {"metrics": pd.DataFrame([{"metric": k, "value": jsonable(v)} for k, v in res["metrics"].items()])} \
            if name == "metrics" else {t: table_of(res, t, f"data {args[0]}") for t in ([name] if name else res["tables"])}
        if not sheets:
            raise Stop(f"{args[0]} returned no tables")
        Path(out).parent.mkdir(parents=True, exist_ok=True)
        with pd.ExcelWriter(out, engine="openpyxl") as xl:
            for t, df in sheets.items():
                df.to_excel(xl, sheet_name=re.sub(r"[\[\]:*?/\\]", "_", t)[:31], index=False)
        print(f"Wrote {out} (sheets: {', '.join(sheets)})", file=sys.stderr)
        return 0
    if name == "metrics":
        body = json.dumps(jsonable(res["metrics"]), indent=1) if as_json else \
            "metric,value\n" + "".join(f"{k},{jsonable(v)}\n" for k, v in res["metrics"].items())
    else:
        if name is None and len(res["tables"]) != 1:
            raise Stop(f"{args[0]} has tables: {', '.join(res['tables']) or 'none'} (and metrics). Name one")
        df = table_of(res, name, f"data {args[0]}")
        body = df.to_json(orient="records", date_format="iso", indent=1) if as_json else df.to_csv(index=False)
    if out:
        Path(out).write_text(body, encoding="utf-8", newline="")
        print(f"Wrote {out}", file=sys.stderr)
    else:
        sys.stdout.write(body)
    return 0


# ------------------------------------------------------------------ the design library

def find_library(rep, given: str | None = None) -> Path:
    """The design library: --library, report.py LIBRARY, a map's `Design library:` line, design-library
    beside a .claude folder, Toolkit Update/design-library (searched up from this folder), ~/design-library."""
    cands, ups = [], [ROOT, *ROOT.parents]
    for g, base in ((given, Path.cwd()), (str(getattr(rep, "LIBRARY", "") or ""), ROOT)):
        if g:
            p = Path(g).expanduser()
            cands.append(p if p.is_absolute() else base / p)
    for d in ups:
        md = d / "CLAUDE.md"
        if md.is_file():
            m = re.search(r"Design library:\**\s*`?([^`\n|]+?)`?\s*(?:\||$)", md.read_text(encoding="utf-8"), re.M)
            if m:
                p = Path(m.group(1).strip()).expanduser()
                cands.append(p if p.is_absolute() else d / p)
    cands += [d / "design-library" for d in ups] + [d / "Toolkit Update" / "design-library" for d in ups]
    cands.append(Path.home() / "design-library")
    for c in cands:
        c = Path(os.path.normpath(os.path.abspath(c)))      # no "../.." left: Windows limits path length
        if (c / "support" / "item.js").is_file():
            if given:
                remember_library(c)
            return c
    raise Stop("design library not found. Give it once: --library <folder with support/item.js> "
               "(or LIBRARY = \"<path>\" in report.py)")


def remember_library(lib: Path):
    """--library: written into report.py LIBRARY (relative to this folder) so it is not needed again."""
    try:
        rel = Path(os.path.relpath(lib, ROOT)).as_posix()
    except ValueError:                                   # another drive
        rel = lib.as_posix()
    f = ROOT / "report.py"
    text = f.read_text(encoding="utf-8")
    new, n = re.subn(r'(?m)^LIBRARY\s*=.*$', lambda _: "LIBRARY = " + json.dumps(rel), text, count=1)
    if not n:
        new = text.rstrip("\n") + "\n\n# The design library, for add-section --use and theme.\nLIBRARY = " + json.dumps(rel) + "\n"
    if new != text:
        f.write_text(new, encoding="utf-8")


def node_item(lib: Path, *args) -> str:
    node = shutil.which("node")
    if not node:
        raise Stop("this needs Node.js (node on the path) to read the design library. Building does not")
    r = subprocess.run([node, str(lib / "support" / "item.js"), *args], capture_output=True, text=True, encoding="utf-8", cwd=lib)
    if r.returncode:
        raise Stop("design library: " + (r.stderr.strip() or r.stdout.strip()).replace("STOP: ", ""))
    return r.stdout


def set_theme(rep, tid: str, given: str | None) -> int:
    """theme TH-nn: the theme's tokens (and embedded font) into page.html."""
    if not re.fullmatch(r"TH-\d{2,}", tid or ""):
        raise Stop("use: python run.py theme TH-02 (themes: the library's support/index/themes.md)")
    lib = find_library(rep, given)
    info = json.loads(node_item(lib, "theme", tid, "--json"))
    block = node_item(lib, "theme", tid, *(["--fonts"] if info.get("hasFonts") else []))
    page_file = ROOT / "page.html"
    page = page_file.read_text(encoding="utf-8")
    tok = re.search(r'<style id="tokens"[^>]*>[\s\S]*?</style>', block)
    if not tok or not re.search(r'<style id="tokens"[^>]*>', page):
        raise Stop('page.html has no <style id="tokens"> block to replace (an older report: edit its :root by hand)')
    new = tok.group(0).replace('<style id="tokens">', f'<style id="tokens" data-theme="{tid}">', 1)
    fonts = re.search(r'<style id="theme-fonts">[\s\S]*?</style>', block)
    page = re.sub(r'\n?<style id="theme-fonts">[\s\S]*?</style>', "", page)
    page = re.sub(r'<style id="tokens"[^>]*>[\s\S]*?</style>',
                  lambda _: new + ("\n" + fonts.group(0) if fonts else ""), page, count=1)
    page_file.write_text(page, encoding="utf-8")
    keep = Path(info["licence"]).name if info.get("hasFonts") and info.get("licence") else ""
    for lic in (lib / "items" / "themes").glob("*.txt"):          # a font licence left by an earlier theme goes
        if lic.name != keep and (ROOT / lic.name).is_file():
            (ROOT / lic.name).unlink()
            print(f"Removed {lic.name}: this theme does not embed that font.")
    if keep:
        shutil.copy2(lib / info["licence"], ROOT / keep)
        print(f"Its font travels with its licence: copied {keep} beside the report.")
    print(f"Theme {tid} ({info.get('name')}) is on page.html. Next: python run.py report")
    return 0


# ------------------------------------------------------------------ the page frame: masthead, shell, controls
# page.html holds a copied shell (the frame: <!-- frame SH-nn --> ... <!-- /frame -->) with a copied masthead in its
# masthead spot (<!-- masthead MH-nn --> ... <!-- /masthead -->), their CSS (style#masthead-css, #shell-css) and scripts
# (script#masthead-js, #shell-js). The build fills the masthead's spots from report.py and the shell's spots with the
# answer, the sections and the footer. Controls are files in controls/, placed by report.py CONTROLS.

FRAME_RE = re.compile(r"<!-- frame (SH-\d+) -->\n[\s\S]*?<!-- /frame -->")
MASTHEAD_RE = re.compile(r"<!-- masthead (MH-\d+) -->\n([\s\S]*?)\n?<!-- /masthead -->")
FIELDS = {"title": "TITLE", "description": "DESCRIPTION", "prepared-by": "PREPARED_BY", "date": "DATE",
          "period": "PERIOD", "logo": "LOGO"}
OLD_PAGE = ("page.html predates mastheads and shells (it has no frame block), so this report keeps its own header. "
            "To use them: keep a copy of page.html, copy page.html from the reports skill's template/ over it, put back "
            "any page settings you had changed, then python run.py theme <id> if the report had a theme, and "
            "python run.py masthead <id> / shell <id>")
CONTROLS_DIR = ROOT / "controls"


def item_copy(lib: Path, iid: str, kind: str) -> dict:
    c = json.loads(node_item(lib, iid, "--json"))[0]
    if c.get("type") != kind:
        raise Stop(f"{iid} is a {c.get('type')}, not a {kind} (the library's support/index/{kind}s.md lists them)")
    return c


def _inner(block: str) -> str:
    """The markup inside an item's <div data-item="..."> wrapper."""
    b = block.strip()
    return b[b.index(">") + 1:b.rindex("</div>")].strip("\n")


def _all(n) -> list:
    out = []
    h_walk(n, lambda x, _: out.append(x))
    return out


def put_block(page: str, tag: str, ident: str, body: str, attrs: str = "") -> str:
    pat = re.compile(rf'<{tag} id="{ident}"[^>]*>[\s\S]*?</{tag}>')
    if not pat.search(page):
        raise Stop(OLD_PAGE)
    body = body.strip().replace("</" + tag, "<\\/" + tag)
    return pat.sub(lambda _: f'<{tag} id="{ident}"{attrs}>\n{body}\n</{tag}>', page, count=1)


def masthead_block(c: dict) -> str:
    """A masthead's copy for page.html: its spots emptied (the build fills them from report.py) and the item's own
    demonstration (buttons, chips, a sample chart or card: anything holding no spot) left out."""
    tree = h_parse(_inner(c["html"]))

    def spotted(n):
        return any(h_attr(x, "data-spot") is not None for x in _all(n))

    def sample(n):
        return not spotted(n) and any(x["tag"] == "button" or any(h_has_class(x, k) for k in ("chart", "lib-card", "lib-chips"))
                                      for x in _all(n))

    def prune(n):
        n["children"] = [k for k in n["children"] if not (is_el(k) and sample(k))]
        for k in h_elements(n):
            if h_attr(k, "data-spot") is not None:
                k["children"] = []
            else:
                prune(k)
    prune(tree)
    body = re.sub(r"\n\s*\n", "\n", h_serialize(tree)).strip()
    return f'<!-- masthead {c["id"]} -->\n<div data-item="{c["id"]}">\n{body}\n</div>\n<!-- /masthead -->'


def shell_block(c: dict, mast: str) -> str:
    """A shell's copy for page.html: the masthead in its masthead spot (controls under it), the answer, contents and
    sections in its sections spot, the footer in its footer spot; its sample menu links or tabs left out (its script
    builds them from the sections)."""
    tree, seen = h_parse(_inner(c["html"])), set()

    def fill(n, _):
        spot = h_attr(n, "data-spot")
        put = {"masthead": "\n" + mast + "\n__CONTROLS__\n", "sections": "\n__ANSWER__\n__CONTENTS__\n__SECTIONS__\n",
               "footer": "__FOOTER__"}
        if spot in put:
            n["children"] = [put[spot]]
            seen.add(spot)
            return False
        if spot == "nav":
            def drop(m):
                m["children"] = [k for k in m["children"] if not (is_el(k) and (k["tag"] == "a" or h_attr(k, "role") == "tab"))]
                for k in h_elements(m):
                    drop(k)
            drop(n)
            return False
    h_walk(tree, fill)
    lack = [s for s in ("masthead", "sections", "footer") if s not in seen]
    if lack:
        raise Stop(f"{c['id']} has no {', '.join(lack)} spot, so a report cannot use it")
    return f'<!-- frame {c["id"]} -->\n<div data-item="{c["id"]}">\n{h_serialize(tree).strip()}\n</div>\n<!-- /frame -->'


def _same(a: str, b: str) -> bool:
    norm = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower())  # noqa: E731
    return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio() >= 0.7


def logo_html(v, warns: list) -> str:
    """LOGO: an image file beside the report (.svg is put in as markup, so a one-colour logo drawn in currentColor
    follows the theme; others are embedded), or <svg> markup as is."""
    import base64
    v = str(v or "").strip()
    if not v:
        return ""
    if v.startswith("<svg"):
        return v
    p = Path(v).expanduser()
    p = p if p.is_absolute() else ROOT / p
    kinds = {".svg": "", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp"}
    if not p.is_file() or p.suffix.lower() not in kinds:
        warns.append(f"report.py LOGO: {v} is not an image file (.svg .png .jpg .gif .webp) beside the report "
                     f"(looked for {p}); the masthead shows no logo")
        return ""
    if p.suffix.lower() == ".svg":
        s = p.read_text(encoding="utf-8")
        return s[s.find("<svg"):].strip()
    return f'<img src="data:{kinds[p.suffix.lower()]};base64,{base64.b64encode(p.read_bytes()).decode()}" alt="Logo">'


def masthead_fields(rep, filler, warns: list) -> dict:
    """Each masthead spot's content from report.py. Missing settings: DESCRIPTION is the question (unless it repeats the
    title), DATE the build date, the rest empty. An empty field empties its spot; the masthead closes up round it."""
    out = {"title": html.escape(rep.TITLE)}
    desc = getattr(rep, "DESCRIPTION", None)
    if desc is None:
        desc = "" if _same(rep.TITLE, rep.QUESTION) else rep.QUESTION
    for spot, key, v in (("description", "DESCRIPTION", desc), ("prepared-by", "PREPARED_BY", getattr(rep, "PREPARED_BY", "")),
                         ("period", "PERIOD", getattr(rep, "PERIOD", ""))):
        v = str(v or "").strip()
        out[spot] = rich(filler.fill(v, f"report.py {key}", warns, check=False)) if v else ""
    d = getattr(rep, "DATE", None)
    if d is None:
        today = dt.date.today()
        d = f"{today.day} {today:%B %Y}"
    out["date"] = html.escape(str(d).strip())
    out["logo"] = logo_html(getattr(rep, "LOGO", ""), warns)
    return out


def fill_masthead(page: str, rep, filler, warns: list) -> str:
    m = MASTHEAD_RE.search(page)
    if not m:
        return page
    fields, tree = masthead_fields(rep, filler, warns), h_parse(m.group(2))

    def put(n, _):
        s = h_attr(n, "data-spot")
        if s in fields:
            n["children"] = [fields[s]] if fields[s] else []
            return False
    h_walk(tree, put)
    return page[:m.start(2)] + h_serialize(tree) + page[m.end(2):]


def _page() -> str:
    f = ROOT / "page.html"
    if not f.exists():
        raise Stop("page.html is missing. Copy it from the reports skill's template/")
    return f.read_text(encoding="utf-8")


def set_masthead(rep, mid: str, given: str | None) -> int:
    """masthead MH-nn: the masthead's copy into page.html (its fields stay in report.py)."""
    if not re.fullmatch(r"MH-\d{2,}", mid or ""):
        raise Stop("use: python run.py masthead MH-03 (mastheads: the library's support/index/mastheads.md)")
    page = _page()
    if not MASTHEAD_RE.search(page):
        raise Stop(OLD_PAGE)
    c = item_copy(find_library(rep, given), mid, "masthead")
    page = MASTHEAD_RE.sub(lambda _: masthead_block(c), page, count=1)
    page = put_block(page, "style", "masthead-css", c.get("css") or "", f' data-item="{mid}"')
    page = put_block(page, "script", "masthead-js", c.get("js") or "")
    (ROOT / "page.html").write_text(page, encoding="utf-8")
    print(f"Masthead {mid} ({c['name']}) is on page.html. Its fields come from report.py:")
    src = (ROOT / "report.py").read_text(encoding="utf-8")
    lack = []
    for spot, key in FIELDS.items():
        has = re.search(rf"(?m)^{key}\s*=", src) is not None
        if not has and key not in ("TITLE", "DESCRIPTION", "DATE"):
            lack.append(key)
        v = getattr(rep, key, None)
        said = ("the question" if key == "DESCRIPTION" and v is None else "the build date" if key == "DATE" and v is None
                else repr(v) if str(v or "").strip() else "empty: left out")
        shown = f'data-spot="{spot}"' in c["html"]
        print(f"  {spot:<12} {key:<12} {said[:60]}" + ("" if shown else "   (this masthead does not show it)"))
    if lack:
        lines = ", ".join(f'{k} = "..."' for k in lack)
        print(f"note: report.py has no {', '.join(lack)} line; add {lines} to fill those fields "
              "(all optional; left out or empty, the masthead closes up)")
    print("Next: python run.py report")
    return 0


def set_shell(rep, sid: str, given: str | None) -> int:
    """shell SH-nn: the page frame rebuilt from the shell's copy, with the masthead kept in it. The sections are filled
    in at every build from the section files, so nothing of them is lost."""
    if not re.fullmatch(r"SH-\d{2,}", sid or ""):
        raise Stop("use: python run.py shell SH-01 (shells: the library's support/index/shells.md)")
    page = _page()
    m = FRAME_RE.search(page)
    if not m:
        raise Stop(OLD_PAGE)
    mh = MASTHEAD_RE.search(m.group(0))
    c = item_copy(find_library(rep, given), sid, "shell")
    page = page[:m.start()] + shell_block(c, mh.group(0) if mh else "") + page[m.end():]
    page = put_block(page, "style", "shell-css", c.get("css") or "", f' data-item="{sid}"')
    page = put_block(page, "script", "shell-js", c.get("js") or "")
    (ROOT / "page.html").write_text(page, encoding="utf-8")
    print(f"Shell {sid} ({c['name']}) is on page.html" + (f", with masthead {mh.group(1)} kept in it." if mh else "."))
    if 'data-spot="nav"' in c["html"]:
        print("  Its menu lists \"The answer\", then each section by its LABEL (in its file), else its title. "
              "The \"In this report\" contents list is left out: the menu does that job.")
    print("Next: python run.py report")
    return 0


# Controls: a copy of a library control in controls/NAME.html; report.py CONTROLS says where it shows.
CONTROL_DROP = {   # the item's own demonstration in its script (it shows the control at work on sample content)
    "CL-02": [r"^var OPTS = .*\n", r"^.*#pace script.*\n", r"^\s*if \(window\.itemRedraw\) window\.itemRedraw\(\);\n"],
    "CL-03": [r"^.*getElementById\('shown'\).*\n"],
    "CL-04": [r"^/\* CSV of the sample rows.*\n", r"^function saveCsv\([\s\S]*?^\}\n", r"^.*getElementById\('csv'\).*\n"],
}
CONTROL_DROP_IDS = {"CL-03": ["shown"], "CL-04": ["csv"]}   # sample elements in the control itself
CONTROL_SAYS = {   # value shape, how a block names it, and what to know
    "chips": ("the labels of the chips left (a list)", 'data-when="{n}=<a chip\'s label>"',
              "a block shows while its chip is there, and every block shows once no chip is left; a chip removed comes "
              "back only on reload, so this suits naming filters more than switching views"),
    "segmented": ("the pressed button's data-k", 'data-when="{n}=<data-k>" (several: a|b)',
                  "rename the buttons and their data-k to your views"),
    "range": ("{low, high}", 'data-when="{n}" data-value="<number>"',
              "a block shows while its data-value lies in the range (data-slot=\"col@data-value\" fills it from a table "
              "row); set the sliders' min, max, step and value to your range"),
    "buttons": ("the pressed button's data-value", 'data-when="{n}=<data-value>"',
                "until a button is pressed every block shows. A button that does something (download, print) is not "
                "a view switch: write your own listener for it"),
    "select": ("the chosen option's data-value", 'data-when="{n}=<data-value>" (several: a|b)',
               "rewrite the options (text and data-value) to your values"),
    "multiselect": ("the ticked values (a list; none means all)", 'data-when="{n}=<value>" (several: a|b)',
                    "a block shows while any of its values is ticked, and every block shows when none is; rewrite the "
                    "checkboxes to your values"),
    "daterange": ("{from, to, preset}, ISO dates", 'data-when="{n}" data-value="YYYY-MM-DD" (or YYYY-MM)',
                  "a block shows while its date lies in the range; set data-latest and data-earliest on the control to "
                  "your data's last and first dates"),
    "toggle": ("true or false", 'data-when="{n}=true" (shown while on) or "{n}=false"', ""),
    "search": ("the typed text", 'data-when="{n}"',
               "a block shows while its text, or its data-search words, holds what is typed (any case); every block "
               "shows while the box is empty"),
}


def load_controls(rep, warns: list) -> list:
    spec = getattr(rep, "CONTROLS", None) or {}
    if not isinstance(spec, dict):
        raise Stop('report.py: CONTROLS is a dict: control name -> "masthead" or a section id ("s2_trend")')
    out = []
    for name, where in spec.items():
        f = CONTROLS_DIR / f"{name}.html"
        if not f.is_file():
            raise Stop(f"report.py CONTROLS names '{name}', but controls/{name}.html is missing. Take it out of "
                       f"CONTROLS, or add it again: python run.py add-control {name} --use CL-..")
        where = str(where)
        if where != "masthead" and where not in rep.SECTION_IDS:
            raise Stop(f"report.py CONTROLS: '{name}' goes in '{where}', which is not a section. Use \"masthead\" or one of: "
                       f"{', '.join(rep.SECTION_IDS) or 'no sections yet'}")
        tree = h_parse(f.read_text(encoding="utf-8"))
        kids = tree["children"]
        css = [k["raw"] for k in kids if is_el(k) and k["tag"] == "style"]
        js = [k["raw"] for k in kids if is_el(k) and k["tag"] == "script"]
        tree["children"] = [k for k in kids if not (is_el(k) and k["tag"] in ("style", "script")) and not (isinstance(k, dict) and "comment" in k)]
        out.append({"name": name, "where": where, "html": h_serialize(tree).strip(), "css": css, "js": js})
    if CONTROLS_DIR.is_dir():
        for f in sorted(CONTROLS_DIR.glob("*.html")):
            if f.stem not in spec:
                warns.append(f"controls/{f.name} is not on the page: add \"{f.stem}\": \"masthead\" (or a section id) to report.py CONTROLS, or delete it")
    return out


def _section_of(rep, given: str) -> str:
    ids = rep.SECTION_IDS
    if given in ids:
        return given
    named = [s for s in ids if SECTION_FILE_RE.match(s).group(2) == given]
    if named:
        return named[0]
    if given.isdigit() and 1 <= int(given) <= len(ids):
        return ids[int(given) - 1]
    raise Stop(f"--in {given}: no such section. Sections: {', '.join(ids) or 'none yet'} (a file id, a name or a number)")


def _set_controls(spec: dict):
    """report.py CONTROLS rewritten (added when report.py predates controls)."""
    _set_dict("CONTROLS", spec, '# Reader inputs: control name -> "masthead" (under it) or a section id. '
                                "python run.py add-control adds one.")


def _set_dict(var: str, spec: dict, comment: str):
    """report.py VAR = {...} rewritten, or added with its comment when report.py has none."""
    import ast
    f = ROOT / "report.py"
    src = f.read_text(encoding="utf-8")
    lit = f"{var} = {{\n" + "".join(f"    {json.dumps(k)}: {json.dumps(v)},\n" for k, v in spec.items()) + "}"
    node = next((n for n in ast.parse(src).body if isinstance(n, ast.Assign)
                 and any(getattr(t, "id", "") == var for t in n.targets)), None)
    if node is None:
        src = src.rstrip("\n") + "\n\n" + comment + "\n" + lit + "\n"
    else:   # ast offsets are utf-8 bytes
        b = src.encode("utf-8")
        starts = [0]
        for line in b.splitlines(keepends=True):
            starts.append(starts[-1] + len(line))
        at, to = starts[node.lineno - 1] + node.col_offset, starts[node.end_lineno - 1] + node.end_col_offset
        src = (b[:at] + lit.encode("utf-8") + b[to:]).decode("utf-8")
    f.write_text(src, encoding="utf-8")


def add_control(rep, rest, a) -> int:
    """add-control NAME --use CL-nn [--in SECTION | --under-masthead]: a control copied into controls/NAME.html."""
    use = "use: python run.py add-control NAME --use CL-05 [--in SECTION | --under-masthead]"
    if len(rest) != 1 or not re.fullmatch(r"[a-z][a-z0-9_-]*", rest[0]):
        raise Stop(f"{use} (NAME: lower case letters, digits, - or _; blocks name it in data-when)")
    name = rest[0]
    if not re.fullmatch(r"CL-\d{2,}", a.use or ""):
        raise Stop(f"{use} (controls: the library's support/index/controls.md)")
    if a.in_section and a.under_masthead:
        raise Stop("give --in SECTION or --under-masthead, not both")
    spec = getattr(rep, "CONTROLS", None)
    if spec is not None and not isinstance(spec, dict):
        raise Stop('report.py: CONTROLS is a dict: control name -> "masthead" or a section id ("s2_trend")')
    spec = dict(spec or {})
    if name in spec or (CONTROLS_DIR / f"{name}.html").exists():
        raise Stop(f"a control named '{name}' is already there (report.py CONTROLS, controls/{name}.html). Pick another NAME")
    if a.in_section:
        where = _section_of(rep, a.in_section)
    else:
        where = "masthead"
        if "__CONTROLS__" not in _page():
            raise Stop("page.html has no place for controls under the masthead (it predates mastheads). Put it in a "
                       "section: --in <section>")
    c = item_copy(find_library(rep, a.library), a.use, "control")
    found = []
    h_walk(h_parse(_inner(c["html"])), lambda n, _: (found.append(n), False)[1] if h_attr(n, "data-control") is not None and not found else None)
    if not found:
        raise Stop(f"{a.use} has no element marked data-control, so it cannot be copied as a control")
    root = found[0]
    kind = h_attr(root, "data-control")
    drop = CONTROL_DROP_IDS.get(a.use, [])

    def prune(n):
        n["children"] = [k for k in n["children"] if not (is_el(k) and h_attr(k, "id") in drop)]
        for k in h_elements(n):
            prune(k)
    prune(root)
    ids = [h_attr(x, "id") for x in _all(root) if h_attr(x, "id")]
    if ids and CONTROLS_DIR.is_dir():   # fixed element ids: the item works once per page
        other = next((f for f in CONTROLS_DIR.glob("*.html") if f'data-item="{a.use}"' in f.read_text(encoding="utf-8")), None)
        if other:
            raise Stop(f"{a.use} uses fixed element ids ({', '.join(ids)}), so it works once per page, and "
                       f"controls/{other.name} is one already")
    h_set(root, "data-name", name)
    h_set(root, "class", " ".join(x for x in (h_attr(root, "class") or "").split() if x != "on-band") or None)
    h_set(root, "style", None)
    js = c.get("js") or ""
    for pat in CONTROL_DROP.get(a.use, []):
        js = re.sub(pat, "", js, count=1, flags=re.M)
    markup = h_serialize(root)
    have = set(re.findall(r'\bid="([^"]+)"', markup))
    asked = set(re.findall(r"getElementById\('([\w-]+)'\)", js))
    for sel in re.findall(r"querySelector(?:All)?\('([^']*)'\)", js):
        asked |= set(re.findall(r"#([A-Za-z][\w-]*)", sel))
    lost = sorted(asked - have)
    where_said = "under the masthead" if where == "masthead" else f"in section {where}"
    text = (f'<!-- Control "{name}": a copy of {a.use} {c["name"]} from the design library; edit it freely. It shows {where_said}\n'
            f'     (report.py CONTROLS). Blocks marked data-when="{name}=<value>" show only while it has that value:\n'
            f'     the reports skill, references/add-a-control.md. -->\n'
            f'<div data-item="{a.use}">\n{markup}\n</div>\n'
            + (f"<style>\n{c['css'].strip()}\n</style>\n" if (c.get("css") or "").strip() else "")
            + (f"<script>\n{js.strip()}\n</script>\n" if js.strip() else ""))
    CONTROLS_DIR.mkdir(exist_ok=True)
    (CONTROLS_DIR / f"{name}.html").write_text(text, encoding="utf-8")
    spec[name] = where
    _set_controls(spec)
    says = CONTROL_SAYS.get(kind, ("its item:change value", 'data-when="{n}=<value>"', "the page does not know this kind "
                                   "of control: write your own listener for its item:change event"))
    vals = [h_attr(x, "data-value") or h_attr(x, "data-k") or (h_attr(x, "value") if x["tag"] == "input" and h_attr(x, "type") == "checkbox" else None)
            for x in _all(root)]
    vals = [v for v in vals if v] or ([h_text("".join(k for k in x["children"] if isinstance(k, str)).strip())
                                       for x in _all(root) if h_has_class(x, "lib-chip")] if kind == "chips" else [])
    print(f"Added controls/{name}.html ({a.use} {c['name']}), {where_said}.")
    print(f"  It sends: {says[0]}" + (f"; values in the copy: {', '.join(vals)}" if vals else ""))
    print(f"  A block (a section: WHEN = \"{name}=...\" in its file; or any element in a section's HTML) shows only "
          f"for some values: {says[1].format(n=name)}")
    if says[2]:
        print(f"  note: {says[2]}")
    if lost:
        print(f"MANUAL: controls/{name}.html: its script looks up #{', #'.join(lost)}, which the copy does not have; "
              "edit the script or the control will not work")
    print("Next: python run.py report")
    return 0


# Text items: a copy of a library summary or note (LY-10 to LY-15) in texts/NAME.html; report.py TEXTS says where it
# shows: "masthead" (under it; a summary there takes the answer box's place), "in <section>" (in its text column, or for a
# note beside a chart, round the section's own visual) or "after <section>" (full width, closing the section).
TEXTS_DIR = ROOT / "texts"
TEXT_CSS = """/* text items (texts/NAME.html), placed by report.py TEXTS */
.text-item { margin-top: 22px; }
.body .text > .text-item:first-child { margin-top: 0; }
.text-item.after { margin-top: 28px; }
[data-spot="sections"] > .answer-summary + .text-item, [data-spot="sections"] > .answer + .text-item { margin-top: 18px; }
@media print { .text-item, .answer-summary { break-inside: avoid; } }"""
TEXT_SAMPLE_FOOT = "WORD: what data, what period, what was left out"


def plain_text(markup: str) -> str:
    s = re.sub(r"<(script|style)\b[\s\S]*?</\1>", " ", str(markup), flags=re.I)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def load_texts(rep, warns: list) -> list:
    spec = getattr(rep, "TEXTS", None) or {}
    if not isinstance(spec, dict):
        raise Stop('report.py: TEXTS is a dict: text name -> "masthead", "in <section id>" or "after <section id>"')
    out = []
    for name, where in spec.items():
        f = TEXTS_DIR / f"{name}.html"
        if not f.is_file():
            raise Stop(f"report.py TEXTS names '{name}', but texts/{name}.html is missing. Take it out of TEXTS, or add it "
                       f"again: python run.py add-text {name} --use LY-..")
        kind, _, sid = str(where).strip().partition(" ")
        sid = sid.strip()
        if not ((kind == "masthead" and not sid) or (kind in ("in", "after") and sid in rep.SECTION_IDS)):
            raise Stop(f'report.py TEXTS: "{name}": "{where}" is not a place. Use "masthead", "in <section id>" or '
                       f'"after <section id>"; sections: {", ".join(rep.SECTION_IDS) or "none yet"}')
        tree = h_parse(f.read_text(encoding="utf-8"))
        kids = tree["children"]
        css = [k["raw"] for k in kids if is_el(k) and k["tag"] == "style"]
        js = [k["raw"] for k in kids if is_el(k) and k["tag"] == "script"]
        tree["children"] = [k for k in kids if not (is_el(k) and k["tag"] in ("style", "script")) and not (isinstance(k, dict) and "comment" in k)]
        body = h_serialize(tree).strip()
        root = next((k for k in h_elements(tree) if h_attr(k, "data-item")), None)
        chart = bool(re.search(r'data-spot="chart(-\d+)?"', body))
        if chart and kind != "in":
            raise Stop(f"texts/{name}.html holds a chart, and a report's charts belong to its sections: in report.py TEXTS "
                       f'write "{name}": "in <section id>"; that section\'s own visual is drawn in its chart spot')
        summary = kind == "masthead" and root is not None and h_attr(root, "data-kind") == "summary"
        if summary and any(t["summary"] for t in out):
            raise Stop(f"texts/{name}.html is a second summary under the masthead; a page has one answer. Take one out of TEXTS")
        if chart and any(t["chart"] and t["section"] == sid for t in out):
            raise Stop(f"{sid} already has a note beside its chart; texts/{name}.html would be a second. Take one out of TEXTS")
        out.append({"name": name, "where": "masthead" if kind == "masthead" else kind, "section": sid, "html": body,
                    "css": css, "js": js, "summary": summary, "chart": chart})
    if TEXTS_DIR.is_dir():
        for f in sorted(TEXTS_DIR.glob("*.html")):
            if f.stem not in spec:
                warns.append(f"texts/{f.name} is not on the page: add \"{f.stem}\": \"masthead\" (or \"in <section>\", "
                             "\"after <section>\") to report.py TEXTS, or delete it")
    return out


def render_text(t: dict, filler, warns: list, said: list, visual: str = "", dev=None) -> str:
    """A text item filled: every placeholder from the metrics (or {answer.headline}), a typed number flagged, a sentence
    still starting WORD: flagged as sample wording; a chart spot holds the section's visual."""
    where = f"texts/{t['name']}.html"
    tree, spots, samples = h_parse(t["html"]), [], []
    if dev:
        dev.start_text(t)

    def go(n, label, sample, in_unit=False):
        if not is_el(n) or n["tag"] in ("script", "style"):
            return
        spot = h_attr(n, "data-spot") or ""
        if re.fullmatch(r"chart(-\d+)?", spot):
            n["children"] = ["\n" + visual + "\n"] if visual else []
            return
        unit = bool(dev) and not in_unit and html_is_unit(n["tag"], spot)
        if unit:
            orig = copy.deepcopy(n["children"])
        if n["tag"] == "li" or (spot and not spot.startswith("figure") and spot != "bullets"):
            label = spot or label
            plain = plain_text(h_serialize(n))
            sample = plain.startswith("WORD:")
            if sample:
                samples.append(label)
            spots.append((label, n))
        new, k = [], 0
        for c in n["children"]:
            if isinstance(c, str):
                if c.strip():
                    c = rich(filler.fill(html.unescape(c), f"{where} {label}", warns, check=not sample))
                new.append(c)
                continue
            new.append(c)
            if is_el(c) and c["tag"] == "li":
                k += 1
                go(c, f"bullet {k}", sample, in_unit or unit)
            else:
                go(c, label, sample, in_unit or unit)
        n["children"] = new
        if unit:
            dev.text_unit(n, orig, filler, where, label)
        elif dev and not in_unit and n["tag"] in ("ul", "ol"):
            dev.text_list(n)
    go(tree, "text", False)
    if samples:
        warns.append(f"{where}: still sample wording in {', '.join(samples)}. Write each line that starts WORD: "
                     "and delete WORD:; keep its figures as placeholders")
    said += [(f"{where} {label}", plain_text(h_serialize(n))) for label, n in spots]
    if dev:
        return dev.wrap_text(t, h_serialize(tree))
    return h_serialize(tree)


def _metric_format(key: str, v, fmts: list) -> str:
    if re.search(r"share|rate|pct|percent|ratio", key):
        return ".0%" if abs(v) <= 1.5 else ",.1f"
    if re.search(r"groups|rows|count|top_n|number", key):
        return ","
    if any(str(f).startswith("$") for f in fmts):
        return "$short"
    if abs(v) >= 1000:
        return "short"
    return "," if float(v).is_integer() else ",.1f"


def figure_metrics(rep, runner, first: str | None = None) -> list:
    """(placeholder, value shown) for every numeric metric of the sections, a named section's first."""
    order = ([first] if first else []) + [s for s in rep.SECTION_IDS if s != first]
    out, later = [], []
    for sid in order:
        sec = rep.SECTIONS[rep.SECTION_IDS.index(sid)]
        try:
            res = runner.run(sec["analytic"])
        except Stop:
            continue
        fmts = list((sec.get("format") or {}).values())
        for k, v in res["metrics"].items():
            v = scalar(v)
            if isinstance(v, bool) or not isinstance(v, (int, float)) or (isinstance(v, float) and math.isnan(v)):
                continue
            spec = _metric_format(k, v, fmts)
            ph = f"{{{sec['analytic']}.{k}:{spec}}}"
            (later if re.search(r"groups|rows|top_n", k) else out).append((ph, fmt_value(v, spec)))
    return out + later


def _example_core(sec: dict, res: dict) -> str:
    m = res.get("metrics") or {}
    fmts = list((sec.get("format") or {}).values())
    num = lambda k: isinstance(scalar(m.get(k)), (int, float)) and not isinstance(scalar(m.get(k)), bool)  # noqa: E731
    f = lambda k: _metric_format(k, scalar(m[k]), fmts)  # noqa: E731
    if "largest_label" in m and num("largest"):
        return f"{{largest_label}} is the largest, at {{largest:{f('largest')}}}"
    if "latest_label" in m and num("latest"):
        return f"{{latest_label}} ended at {{latest:{f('latest')}}}"
    k = next((k for k in m if num(k)), None)
    return f"<what the visual shows> at {{{k}:{f(k)}}}" if k else "<what the visual shows>, with a metric from the calculation's m"


def example_line(sec: dict, res: dict) -> str:
    return f"**<Lead-in>:** {_example_core(sec, res)}."


def thin_title(where: str, title: str, sec: dict, res: dict) -> str:
    return (f'thin section: {where} TITLE "{title}" reads as a label, not a finding: it carries no figure and nothing from '
            f'the data. Say what the visual shows, with its figure, e.g. TITLE = "{_example_core(sec, res)}"')


def data_word(title: str, res: dict) -> bool:
    """The title carries a value from the section's data (a group's name, a month) or a metric's words."""
    norm = lambda s: " " + re.sub(r"[^\w%$.]+", " ", str(s).lower()).strip() + " "  # noqa: E731
    t = norm(title)
    vals = {scalar(v) for v in (res.get("metrics") or {}).values()}
    vals = {v for v in vals if isinstance(v, str)}
    for df in (res.get("tables") or {}).values():
        for c in getattr(df, "columns", []):
            if str(df[c].dtype) in ("object", "string", "category", "str"):
                vals.update(str(x) for x in list(df[c].dropna().unique())[:500])
    return any(len(norm(v).strip()) >= 2 and norm(v) in t for v in vals)


# The wording every report, deck and dashboard check warns on: the design library's support/wording.json, or this copy
# of it when no library is found. Phrases and patterns are case-insensitive regular expressions (a dot is any character).
WORDING = {
    "long_dashes": ["—", "–"],
    "phrases": ["notably", "key insight", "underscores", "highlights that", "it is worth noting", "it's worth noting",
                "robust", "leverage", "crucial", "delve", "in conclusion", "game.changer", "deep dive", "seamless"],
    "patterns": [{"name": "not X but Y",
                  "pattern": r"\b(is|are|was|were|it'?s)\s+not\s+(just|only|merely|simply)\b[^.]{0,80}\b(but|it'?s)\b"}],
    "needs_evidence": ["significant", "significantly"],
    "unfilled": [r"\{[a-z0-9_.|:$-]+\}", r"\bundefined\b", r"\bNaN\b", r"\bWORD:"],
}


def load_wording(rep) -> dict:
    d = None
    try:
        f = find_library(rep) / "support" / "wording.json"
        if f.is_file():
            d = json.loads(f.read_text(encoding="utf-8"))
    except (Stop, OSError, ValueError):
        d = None
    d = d if isinstance(d, dict) else WORDING
    fix = lambda s: str(s).replace("\b", r"\b")   # a JSON "\b" is a backspace; the list means a word edge  # noqa: E731
    return {"long_dashes": [str(x) for x in d.get("long_dashes") or []],
            "phrases": [fix(x) for x in d.get("phrases") or []],
            "patterns": [(str(x.get("name") or x.get("pattern")), fix(x.get("pattern") or "")) for x in d.get("patterns") or []
                         if isinstance(x, dict) and x.get("pattern")],
            "needs_evidence": [fix(x) for x in d.get("needs_evidence") or []],
            "unfilled": [fix(x) for x in d.get("unfilled") or []]}


def _snip(t: str, i: int) -> str:
    a = max(0, i - 35)
    return ("..." if a else "") + t[a:a + 90] + ("..." if a + 90 < len(t) else "")


def wording_check(rep, said: list) -> list:
    """Warnings for the words a reader sees, after figures are filled: long dashes, listed phrases and patterns, unfilled
    placeholders. Words that need evidence come back as ("supported", line) pairs. WORD: lines have their own check."""
    w = load_wording(rep)

    def rx(p, edge=False):
        try:
            return re.compile(rf"(?<!\w){p}(?!\w)" if edge else p, re.I)
        except re.error:
            return None
    phrases = [(p, rx(p, True)) for p in w["phrases"]]
    pats = [(n, rx(p)) for n, p in w["patterns"]]
    unfilled = [rx(p) for p in w["unfilled"] if "WORD" not in p]
    evidence = [rx(p, True) for p in w["needs_evidence"]]
    out, seen, read = [], set(), set()
    for where, text in said:
        t = re.sub(r"\s+", " ", html.unescape(str(text or "")).replace("**", "")).strip()
        if not t or t in read:   # the same words shown twice (ANSWER's headline in a summary): named once, where written
            continue
        read.add(t)
        hits = [(f'a long dash ("{d}")', t.find(d)) for d in w["long_dashes"] if d and d in t]
        hits += [(f'the phrase "{p}"', m.start()) for p, r in phrases if r and (m := r.search(t))]
        hits += [(f'"{n}"', m.start()) for n, r in pats if r and (m := r.search(t))]
        hits += [(f'unfilled "{m.group(0)}"', m.start()) for r in unfilled if r and (m := r.search(t))]
        for what, i in hits:
            line = f'wording: {where}: {what} in "{_snip(t, i)}"'
            if line not in seen:
                seen.add(line)
                out.append(line)
        for r in evidence:
            m = r.search(t) if r else None
            if m:
                out.append(("supported", f'{where}: "{m.group(0)}" in "{_snip(t, m.start())}". Say what shows it (a test, '
                                         "a range, a comparison) or use a plainer word"))
    return out


def add_text(rep, runner, rest, a) -> int:
    """add-text NAME --use LY-nn [--under-masthead | --in SECTION | --after SECTION]: a summary or note copied into
    texts/NAME.html, its figures written as placeholders and its sentences marked WORD: to write."""
    use = "use: python run.py add-text NAME --use LY-10 [--under-masthead | --in SECTION | --after SECTION]"
    if len(rest) != 1 or not re.fullmatch(r"[a-z][a-z0-9_-]*", rest[0]):
        raise Stop(f"{use} (NAME: lower case letters, digits, - or _)")
    name = rest[0]
    if not re.fullmatch(r"LY-\d{2,}", a.use or ""):
        raise Stop(f"{use} (summaries and notes: LY-10 to LY-15 in the library's support/index/layout.md)")
    if sum(bool(x) for x in (a.under_masthead, a.in_section, a.after)) > 1:
        raise Stop("give one of --under-masthead, --in SECTION or --after SECTION")
    spec = getattr(rep, "TEXTS", None)
    if spec is not None and not isinstance(spec, dict):
        raise Stop('report.py: TEXTS is a dict: text name -> "masthead", "in <section id>" or "after <section id>"')
    spec = dict(spec or {})
    if name in spec or (TEXTS_DIR / f"{name}.html").exists():
        raise Stop(f"a text named '{name}' is already there (report.py TEXTS, texts/{name}.html). Pick another NAME")
    c = json.loads(node_item(find_library(rep, a.library), a.use, "--json"))[0]
    if c.get("type") != "layout" or not re.match(r"(summary|note)-", str(c.get("name"))) or 'data-spot="' not in c["html"]:
        raise Stop(f"{a.use} ({c.get('name')}) is not a summary or note. Text items: LY-10, LY-11, LY-12 (summaries), "
                   "LY-13, LY-14, LY-15 (notes) in the library's support/index/layout.md")
    sid = _section_of(rep, a.in_section or a.after) if (a.in_section or a.after) else ""
    where = f"in {sid}" if a.in_section else f"after {sid}" if a.after else "masthead"
    holds_chart = bool(re.search(r'data-spot="chart(-\d+)?"', c["html"]))
    if holds_chart:
        if not a.in_section:
            raise Stop(f"{a.use} holds a chart, and a report's charts belong to its sections: add it with --in <section>. "
                       "That section's own visual is drawn in its chart spot, with these notes beside it")
        sec = rep.SECTIONS[rep.SECTION_IDS.index(sid)]
        if sec.get("chart") is None and sec.get("html") is None:
            raise Stop(f"{sid} has no visual (CHART or HTML) for {a.use} to hold. Pick a section with one, or use LY-13 or LY-14")
        for n2, w2 in spec.items():
            f2 = TEXTS_DIR / f"{n2}.html"
            if w2 == where and f2.is_file() and re.search(r'data-spot="chart(-\d+)?"', f2.read_text(encoding="utf-8")):
                raise Stop(f"{sid} already has a note beside its chart (texts/{n2}.html)")
    summary = c["name"].startswith("summary-") and where == "masthead"
    if summary:
        for n2, w2 in spec.items():
            f2 = TEXTS_DIR / f"{n2}.html"
            if w2 == "masthead" and f2.is_file() and 'data-kind="summary"' in f2.read_text(encoding="utf-8"):
                raise Stop(f"texts/{n2}.html is the page's summary already; a page has one answer. Pick another place "
                           "(--in or --after a section) or delete that one first")
    figs = figure_metrics(rep, runner, sid or None)
    if not figs:
        raise Stop("no section has a numeric metric yet, and a text item's figures come from them. Add a section first")
    tree = h_parse(_inner(c["html"]))
    used = []

    def figures(n, _):
        spot = h_attr(n, "data-spot") or ""
        if spot.startswith("figure"):
            ph, shown = figs[len(used) % len(figs)]
            used.append((spot, ph, shown))
            n["children"] = [ph]
            return False
        if re.fullmatch(r"chart(-\d+)?", spot):
            n["children"] = ["\n"]
            return False

    def word(n):   # WORD: before the first text that is not a figure
        for k, ch in enumerate(n["children"]):
            if isinstance(ch, str) and ch.strip():
                n["children"][k] = ch[:len(ch) - len(ch.lstrip())] + "WORD: " + ch.lstrip()
                return True
            if is_el(ch) and not (h_attr(ch, "data-spot") or "").startswith("figure") and ch["tag"] not in ("script", "style") and word(ch):
                return True
        return False

    def sentences(n, _):
        spot = h_attr(n, "data-spot") or ""
        if spot.startswith(("figure", "kicker")) or re.fullmatch(r"chart(-\d+)?", spot):
            return False
        if spot == "headline" and summary:
            n["children"] = ["{answer.headline}"]
        elif spot == "footnote":
            n["children"] = ["{answer.basis}" if summary else TEXT_SAMPLE_FOOT]
        elif spot.startswith(("headline", "text")) or (n["tag"] == "li"):
            word(n)
        else:
            return None
        return False
    h_walk(tree, sentences)   # first: a summary's headline is ANSWER's, so its sample figure goes
    h_walk(tree, figures)
    root = h_parse(f'<div data-item="{a.use}"' + (' data-kind="summary"' if summary else "") + "></div>")["children"][0]
    root["children"] = ["\n", h_serialize(tree).strip("\n"), "\n"]
    said_where = ("under the masthead, in place of the answer box" if summary else "under the masthead" if where == "masthead"
                  else f"in section {sid}" + (", round its own visual" if holds_chart else ", in its text column")
                  if a.in_section else f"after section {sid}, full width")
    head = [f'<!-- Text "{name}": a copy of {a.use} {c["name"]} from the design library; edit it freely. It shows {said_where}',
            "     (report.py TEXTS)."]
    if summary:
        head.append("     Its headline and source line are report.py ANSWER's headline and basis: write them there.")
    if holds_chart:
        head.append(f"     Its chart spot is filled at every build with section {sid}'s own visual (CHART or HTML in its file).")
    head += ["     Write each sentence that starts WORD: and delete WORD:. Figures are placeholders {section.metric:format},",
             "     filled from the sections at every build (python run.py list shows each section's metrics); a typed number",
             "     is flagged. The reports skill, references/add-a-summary-or-note.md. -->"]
    text = ("\n".join(head) + "\n" + h_serialize(root) + "\n"
            + (f"<style>\n{c['css'].strip()}\n</style>\n" if (c.get("css") or "").strip() else "")
            + (f"<script>\n{c['js'].strip()}\n</script>\n" if (c.get("js") or "").strip() else ""))
    TEXTS_DIR.mkdir(exist_ok=True)
    (TEXTS_DIR / f"{name}.html").write_text(text, encoding="utf-8")
    spec[name] = where
    _set_dict("TEXTS", spec, '# Summaries and notes: text name -> "masthead", "in <section id>" or "after <section id>". '
                             "python run.py add-text adds one.")
    print(f"Added texts/{name}.html ({a.use} {c['name']}), {said_where}.")
    if summary:
        print("  The answer box is not shown while it is there: its headline and source line come from report.py ANSWER.")
    for spot, ph, shown in used:
        print(f"  {spot:<9} {ph}   (now {shown})")
    if used:
        print("  Change any figure to the metric the sentence needs. Every metric: python run.py list")
    print("  Then write each WORD: sentence in the file. Next: python run.py report")
    return 0


PAGE_JS = r"""/* The page's controls, written by run.py. A block marked data-when="NAME=a|b" (several conditions: "x=a; y=b") or
   data-when-NAME="a|b" shows only while control NAME has one of those values; a list value (chips, multi-select) shows
   it when any chosen value matches or nothing is chosen; true or false for a toggle; with a search box or a range, a
   block named by data-when="NAME" shows while its text (or data-search) holds the typed words, or its data-value lies in
   the range. Each control sends item:change { id, value } from its root: listen for it to do more. */
(function () {
  var doc = document, arr = function (x) { return Array.prototype.slice.call(x); };
  var st = doc.createElement('style');
  st.textContent = '[data-off] { display: none !important; }';
  doc.head.appendChild(st);
  var kind = {}, state = {};
  function valueOf(c) {
    var k = c.getAttribute('data-control'), b;
    if (k === 'chips') return arr(c.querySelectorAll('.lib-chip')).map(function (x) { return (x.firstChild ? x.firstChild.textContent : '').trim(); });
    if (k === 'segmented') { b = c.querySelector('[aria-pressed="true"]'); return b ? b.getAttribute('data-value') || b.getAttribute('data-k') : null; }
    if (k === 'range') { var r = arr(c.querySelectorAll('input[type="range"]')).map(function (i) { return +i.value; }); return r.length ? { low: Math.min.apply(null, r), high: Math.max.apply(null, r) } : null; }
    if (k === 'buttons') { b = c.querySelector('[data-value][aria-pressed="true"]'); return b ? b.getAttribute('data-value') : null; }
    if (k === 'select') { b = c.querySelector('[role="option"][aria-selected="true"]'); return b ? b.getAttribute('data-value') : null; }
    if (k === 'multiselect') return arr(c.querySelectorAll('input[type="checkbox"]:checked')).map(function (i) { return i.value; });
    if (k === 'daterange') { var f = c.querySelector('.cl-from'), t = c.querySelector('.cl-to'); return f && t && f.value && t.value ? { from: f.value, to: t.value } : null; }
    if (k === 'toggle') return c.getAttribute('aria-checked') === 'true';
    if (k === 'search') { b = c.querySelector('input'); return b ? b.value.trim() : ''; }
    return null;
  }
  function list(s) { return s.split('|').map(function (x) { return x.trim(); }); }
  function conds(el) {
    var out = [];
    (el.getAttribute('data-when') || '').split(';').forEach(function (p) {
      p = p.trim(); if (!p) return;
      var i = p.indexOf('=');
      out.push(i < 0 ? [p, null] : [p.slice(0, i).trim(), list(p.slice(i + 1))]);
    });
    arr(el.attributes).forEach(function (a) { if (a.name.indexOf('data-when-') === 0) out.push([a.name.slice(10), list(a.value)]); });
    return out;
  }
  function holds(el, name, want, v) {
    if (v === undefined || v === null) return true;                       /* no such control, or nothing chosen yet */
    if (Array.isArray(v)) return !v.length || !want || v.some(function (x) { return want.indexOf(String(x)) !== -1; });
    if (typeof v === 'boolean') return want ? want.some(function (w) { return /^(true|on|yes)$/i.test(w) === v; }) : v;
    if (typeof v === 'object') {
      var d = el.getAttribute('data-value-' + name); if (d === null) d = el.getAttribute('data-value');
      if (d === null || d === '') return true;
      if ('low' in v) { var n = parseFloat(d); return isNaN(n) || (n >= v.low && n <= v.high); }
      if ('from' in v) return d >= String(v.from).slice(0, d.length) && d <= String(v.to).slice(0, d.length);
      return true;
    }
    v = String(v);
    if (kind[name] === 'search') return !v || ((el.getAttribute('data-search') || '') + ' ' + el.textContent).toLowerCase().indexOf(v.toLowerCase()) !== -1;
    return v === '' || !want || want.indexOf(v) !== -1;
  }
  var blocks = arr(doc.querySelectorAll('body *')).filter(function (el) {
    return el.hasAttribute('data-when') || arr(el.attributes).some(function (a) { return a.name.indexOf('data-when-') === 0; });
  });
  function nav() {   /* a section hidden by a control leaves the side menu or the tabs too */
    arr(doc.querySelectorAll('[data-spot="sections"] > section[id]')).forEach(function (s) {
      var off = s.hasAttribute('data-off');
      arr(doc.querySelectorAll('[data-spot="nav"] a[href="#' + s.id + '"], [data-spot="nav"] [aria-controls="' + s.id + '"]')).forEach(function (a) {
        if (off) a.setAttribute('data-off', ''); else a.removeAttribute('data-off');
        if (off && a.getAttribute('aria-selected') === 'true') { var next = doc.querySelector('[data-spot="nav"] [role="tab"]:not([data-off])'); if (next) next.click(); }
      });
    });
  }
  function apply() {
    var changed = false;
    blocks.forEach(function (el) {
      var on = conds(el).every(function (c) { return holds(el, c[0], c[1], state[c[0]]); });
      if (on === el.hasAttribute('data-off')) { changed = true; if (on) el.removeAttribute('data-off'); else el.setAttribute('data-off', ''); }
    });
    nav();
    return changed;
  }
  arr(doc.querySelectorAll('[data-control][data-name]')).forEach(function (c) { var n = c.getAttribute('data-name'); kind[n] = c.getAttribute('data-control'); state[n] = valueOf(c); });
  apply();
  doc.addEventListener('item:change', function (e) {
    var d = e.detail || {};
    if (d.id === undefined) return;
    state[d.id] = d.value;
    if (kind[d.id] === 'buttons' && e.target && e.target.querySelectorAll) arr(e.target.querySelectorAll('[data-value]')).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-value') === d.value)); });
    if (apply() && window.ItemHost) window.ItemHost.draw();   /* charts that were hidden draw at their size */
  });
  /* tabs: print (and a screenshot) shows every section, its charts drawn at their size */
  if (doc.querySelector('[data-shell="tabs"]')) {
    var all = function (on) { doc.documentElement.classList.toggle('all-tabs', on); if (window.ItemHost) window.ItemHost.draw(); };
    window.addEventListener('beforeprint', function () { all(true); });
    window.addEventListener('afterprint', function () { all(false); });
  }
})();"""


# ------------------------------------------------------------------ list and add-section

MONTH_RE = re.compile(r"^\d{4}-\d{2}$")
DATE_RE = re.compile(r"^(\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{4})")
MONEY_RE = re.compile(r"paid|amount|cost|price|spend|revenue|charge|premium|dollar", re.I)
WHERE_RE = re.compile(r"^\s*([^<>=]+?)\s*(>=|<=|=)\s*(.+?)\s*$")
WHERE_WORDS = {"=": "is", ">=": "is at least", "<=": "is at most"}


def where_text(wheres) -> str:
    return " and ".join(f"{pretty(c).lower()} {WHERE_WORDS[op]} {v}" for c, op, v, _ in wheres)


def py_lit(v) -> str:
    """A value as a Python literal, on one line."""
    if isinstance(v, dict):
        return "{" + ", ".join(f"{json.dumps(str(k), ensure_ascii=False)}: {py_lit(x)}" for k, x in v.items()) + "}"
    if isinstance(v, (list, tuple)):
        return "[" + ", ".join(py_lit(x) for x in v) + "]"
    if v is True or v is False or v is None:
        return repr(v)
    return json.dumps(v, ensure_ascii=False)


def chart_text(o: dict) -> list:
    """CHART = {...}: one key a line, one series a line (a series with styled points: one point a line)."""
    out = ["CHART = {"]
    for k, v in o.items():
        key = json.dumps(k, ensure_ascii=False)
        if k == "series" and isinstance(v, list):
            out.append(f"    {key}: [")
            for s in v:
                d = s.get("data") if isinstance(s, dict) else None
                if isinstance(d, list) and any(isinstance(x, dict) for x in d):
                    head = py_lit({a: b for a, b in s.items() if a != "data"})[:-1]
                    out.append(f"        {head}{', ' if len(head) > 1 else ''}\"data\": [")
                    out += [f"            {py_lit(x)}," for x in d] + ["        ]},"]
                else:
                    out.append(f"        {py_lit(s)},")
            out.append("    ],")
        elif len(f"    {key}: {py_lit(v)},") > 110 and isinstance(v, (dict, list)) and v:
            items = v.items() if isinstance(v, dict) else enumerate(v)
            out.append(f"    {key}: " + ("{" if isinstance(v, dict) else "["))
            out += [f"        {json.dumps(a, ensure_ascii=False) + ': ' if isinstance(v, dict) else ''}{py_lit(b)},"
                    for a, b in items]
            out.append("    " + ("}," if isinstance(v, dict) else "],"))
        else:
            out.append(f"    {key}: {py_lit(v)},")
    return out + ["}"]


def py_block(s: str, raw: bool = False) -> str:
    s = s.strip("\n")
    if raw and '"""' not in s and not s.endswith("\\"):
        return 'r"""\n' + s + '\n"""'
    return '"""\n' + s.replace("\\", "\\\\").replace('"""', '\\"\\"\\"') + '\n"""'


def time_kind(s) -> str:
    """'date', 'month' or '' for a column."""
    import pandas as pd
    if pd.api.types.is_datetime64_any_dtype(s):
        return "date"
    if not (s.dtype == object or pd.api.types.is_string_dtype(s)):
        return ""
    v = s.dropna().astype(str).head(200)
    if not len(v):
        return ""
    return "month" if v.str.match(MONTH_RE).all() else ("date" if v.str.match(DATE_RE).all() else "")


def describe_column(name, s) -> str:
    import pandas as pd
    kind, v = time_kind(s), s.dropna()
    if kind:
        d = pd.to_datetime(v, errors="coerce").dropna()
        f = "%Y-%m-%d" if kind == "date" else "%Y-%m"
        info = f"{d.min():{f}} to {d.max():{f}}" if len(d) else "no dates"
    elif pd.api.types.is_bool_dtype(s):
        kind, info = "yes/no", f"{int(v.sum()):,} yes"
    elif pd.api.types.is_numeric_dtype(s):
        kind = "number"
        info = f"{fmt_value(v.min(), 'short')} to {fmt_value(v.max(), 'short')}" if len(v) else "empty"
    else:
        kind, n = "text", v.nunique()
        eg = [str(x) for x in v.drop_duplicates().head(3)]
        info = f"all different, e.g. {eg[0]}" if n == len(v) and n > 20 else \
            f"{n:,} values: {', '.join(eg)}" + (" ..." if n > 3 else "")
    return f"    {str(name):<18} {kind:<7} {info}"


def _analytic_code(name, src, keys, nums, agg, by, timed, wheres, stubs, sig, period="month",
                   top=None, kinds=None, derived=None) -> tuple[str, str, list, str]:
    """-> (code, table name, metric names, value format)."""
    per, out = {"month": ("M", "%b %Y"), "quarter": ("Q", "%Y Q%q"), "year": ("Y", "%Y")}[period]
    first = nums[0] if nums else None
    tname = ("by_" + re.sub(r"[^a-z0-9_]", "_", keys[0].lower())) if keys else "totals"
    what = {"sum": f"total {pretty(first or '').lower()}", "count": f"the number of {pretty(src).lower()}",
            "mean": f"the average {pretty(first or '').lower()}"}[agg]
    q = (f"What does each {pretty(keys[0]).lower()} show" if keys and not first else
         f"How does {what} vary by {pretty(keys[0]).lower()}" if keys else f"What is {what}") \
        + (f", split by {pretty(by).lower()}" if by else "") + (f", where {where_text(wheres)}?" if wheres else "?")
    L = [f"def {name}(src, params):", f'    """Added by add-section: {sig}. Edit freely."""',
         "    import pandas as pd", f'    df = src("{src}")']
    for c, op, v, numeric in wheres:
        op = "==" if op == "=" else op
        L.append(f'    df = df[df["{c}"] {op} {v!r}]' if numeric else
                 f'    df = df[df["{c}"].astype(str) {op} {json.dumps(str(v))}]')
    for c in keys:
        if timed.get(c):
            L += [f'    df["{c}"] = pd.to_datetime(df["{c}"], errors="coerce").dt.to_period("{per}")   # by {period}',
                  f'    df = df.dropna(subset=["{c}"])']
    how = "count" if agg == "count" else agg
    if keys and by:
        L += [f'    t = df.groupby({keys + [by]!r})["{first}"].{how}().unstack(fill_value=0)',
              "    t = t[t.sum().sort_values(ascending=False).index]",
              "    if t.shape[1] > 6:   # the five largest groups, the rest summed",
              '        t = pd.concat([t.iloc[:, :5], t.iloc[:, 5:].sum(axis=1).rename("All other")], axis=1)',
              "    t.columns = [str(c) for c in t.columns]", "    t = t.reset_index()"]
    elif keys:
        L.append(f"    t = df.groupby({keys!r}, as_index=False)[{nums!r}].{how}()" if nums else
                 f"    t = df[{keys!r}].drop_duplicates()")
        if first and not any(timed.get(c) for c in keys):
            L.append(f'    t = t.sort_values("{first}", ascending=False)')
            if top:
                L += [f'    whole = t["{first}"].sum()', f"    t = t.head({top})   # the {top} largest"]
    elif nums:
        L.append(f"    t = df[{nums!r}].{how}().to_frame().T")
    else:
        L.append("    t = pd.DataFrame(index=range(3))   # MANUAL: placeholder rows until the slots name real columns")
    for c in keys:
        if timed.get(c):
            L += [f'    t = t.sort_values("{c}")', f'    t["{c}"] = t["{c}"].dt.strftime("{out}")']
    for c in stubs:
        if (kinds or {}).get(c) == "text":
            L.append(f'    t["{c}"] = [f"Placeholder {{i + 1}}" for i in range(len(t))]   # MANUAL: placeholder - make this column')
        else:
            L.append(f'    t["{c}"] = 1   # MANUAL: placeholder - make this column')
    L += list(derived or [])
    L.append("    t = t.reset_index(drop=True)")
    names = ["rows"]
    if first:
        L.append((f'    vals = t.drop(columns={keys!r}).{"mean" if agg == "mean" else "sum"}(axis=1)') if by
                 else f'    vals = t["{first}"]')
        names = ["overall" if agg == "mean" else "total"]
        if keys:
            L.append(f'    labels = t["{keys[0]}"].astype(str)')
            names += ["largest", "largest_label", "smallest", "smallest_label", "groups"] \
                + (["latest", "latest_label"] if timed.get(keys[0]) else []) + (["top_group", "top_group_total"] if by else [])
    topped = bool(top and first and keys and not by and not any(timed.get(c) for c in keys))
    if topped:
        names += ["share_of_all", "top_n"]
    L.append(f"    m = dict.fromkeys({names!r})   # empty input: every metric stays None")
    if topped:
        L.append(f'    m["top_n"] = {top}')
    if wheres:
        names.append("where")
        L.append(f'    m["where"] = {json.dumps(where_text(wheres))}   # the filter, in words')
    L.append("    if len(t):")
    if not first:
        L.append("        m['rows'] = len(t)")
    else:
        L.append(f'        m["overall"] = df["{first}"].mean()' if agg == "mean" else '        m["total"] = vals.sum()')
        if keys:
            L.append("        m.update(largest=vals.max(), largest_label=labels[vals.idxmax()], smallest=vals.min(),")
            L.append("                 smallest_label=labels[vals.idxmin()], groups=len(t))")
            if timed.get(keys[0]):
                L.append("        m.update(latest=vals.iloc[-1], latest_label=labels.iloc[-1])")
            if topped:
                L.append("        m[\"share_of_all\"] = vals.sum() / whole if whole else None   # the top rows' share")
            if by:
                L.append(f"        g = t.drop(columns={keys!r}).iloc[-1]   # averages: the latest row, never summed"
                         if agg == "mean" else f"        g = t.drop(columns={keys!r}).sum()")
                L.append("        m.update(top_group=g.idxmax(), top_group_total=g.max())")
    L.append('    # another figure: add a key to m, e.g. m["share"] = ..., then use it in the text as {share}')
    notes = " ".join(([f"{period.title()}s come from {pretty(c).lower()}." for c in keys if timed.get(c) == "date"])
                     + ([f"Only {pretty(src).lower()} where {where_text(wheres)}."] if wheres else []))
    L += ["    return {", f'        "question": {json.dumps(q)},', f'        "tables": {{"{tname}": t}},',
          '        "metrics": m,', f'        "notes": {json.dumps(notes)},', "    }"]
    money = bool(first and MONEY_RE.search(first)) and agg != "count"
    f = "$short" if money else ("," if agg == "count" else (",.1f" if agg == "mean" else ",.0f"))
    return "\n".join(L) + "\n", tname, names, f


def _insert_section(src: str, item: str, pos: int) -> str:
    """Put one string item into the SECTIONS list of report.py at position pos."""
    import ast
    node = next((n for n in ast.parse(src).body if isinstance(n, ast.Assign)
                 and any(getattr(t, "id", "") == "SECTIONS" for t in n.targets)), None)
    if node is None or not isinstance(node.value, ast.List):
        raise Stop("report.py: SECTIONS is not a plain list; add the section id to it by hand")
    b = src.encode("utf-8")
    starts = [0]
    for line in b.splitlines(keepends=True):
        starts.append(starts[-1] + len(line))
    off = lambda ln, col: starts[ln - 1] + col  # noqa: E731
    elts, it = node.value.elts, item.encode("utf-8")
    if not elts:
        lst = node.value
        new = b"[\n    " + it + b",\n]"
        return (b[:off(lst.lineno, lst.col_offset)] + new + b[off(lst.end_lineno, lst.end_col_offset):]).decode("utf-8")
    if pos < len(elts):
        at = off(elts[pos].lineno, elts[pos].col_offset)
        return (b[:at] + it + b",\n" + b" " * elts[pos].col_offset + b[at:]).decode("utf-8")
    at = off(elts[-1].end_lineno, elts[-1].end_col_offset)
    return (b[:at] + b",\n" + b" " * elts[0].col_offset + it + b[at:]).decode("utf-8")


def _parse_wheres(df, given, src) -> list:
    import pandas as pd
    wheres, rows = [], df
    for w in given or []:
        mt = WHERE_RE.match(w)
        if not mt or mt.group(1) not in df.columns:
            raise Stop(f"--where {w}: use col=value, col>=value or col<=value with a column of '{src}': "
                       f"{', '.join(map(str, df.columns))}")
        c, op, v = mt.groups()
        num = pd.api.types.is_numeric_dtype(df[c])
        if num:
            try:
                v = int(v) if re.fullmatch(r"-?\d+", v) else float(v)
            except ValueError:
                raise Stop(f"--where {w}: '{c}' holds numbers, so the value must be a number")
        col = rows[c] if num else rows[c].astype(str)
        keep = {"=": col == v, ">=": col >= v, "<=": col <= v}[op]
        if not keep.any():
            vals = sorted(map(str, rows[c].dropna().unique()))
            raise Stop(f"--where {w} matches no rows. '{c}' has: {', '.join(vals[:15])}"
                       + (f" ... ({len(vals)} values)" if len(vals) > 15 else ""))
        rows = rows[keep]
        wheres.append((c, op, v, num))
    return wheres


def split_chart_block(block: str) -> dict:
    """A chart item's block -> CHART (options), KEY, BASIS, and HTML only when it wraps the chart."""
    wrap = h_elements(h_parse(block))[0]
    kids, charts = h_elements(wrap), []
    h_walk(wrap, lambda n, _: charts.append(n) if h_has_class(n, "chart") and h_attr(n, "data-echart") is not None else None)
    if len(charts) != 1:
        raise Stop("this item holds several charts; add it with --own and copy its parts by hand")
    script = next((c for c in h_elements(charts[0]) if c["tag"] == "script"), None)
    out = {"chart": json.loads(script["raw"]), "key": "", "html": "", "basis": ""}
    basis = next((k for k in kids if k["tag"] == "p" and h_has_class(k, "basis")), None)
    if basis:
        out["basis"] = html.unescape(re.sub(r"<[^>]+>", "", "".join(h_serialize(c) for c in basis["children"]))).strip()
    others = [k for k in kids if k is not basis and k is not charts[0]]
    if all(h_has_class(k, "key") for k in others):
        out["key"] = "\n".join(h_serialize(k) for k in others)
    else:
        charts[0]["children"] = []
        out["html"] = "\n".join(h_serialize(k) for k in kids if k is not basis)
    return out


def _default_text_col(df) -> str:
    import pandas as pd
    text = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c]) and not time_kind(df[c])]
    text.sort(key=lambda c: (df[c].nunique() < 2, df[c].nunique()))     # few groups first
    return str((text or list(df.columns))[0])


def _own_section(name, src, kind, df, sid, bullets) -> str:
    col = _default_text_col(df)
    tname = "by_" + re.sub(r"[^a-z0-9_]", "_", col.lower())
    L = [f'"""Section {sid}: one block of the report. Everything for it is in this file."""', "",
         f'DESCRIPTION = "Your own {kind}: rows by {pretty(col).lower()} (reword)"', "",
         "# Wiring: the visual's slots, filled from table DATA at every build (data changes need no edits).",
         f'DATA = "{tname}"', f'SLOTS = {{"label": "{col}", "value": ["rows"]}}',
         f'NAMES = {{"{col}": "{pretty(col)}", "rows": "Rows"}}   # words the reader sees for a column',
         'FORMAT = {"rows": ","}   # number format per column: "$short", ".0%", ",", "$,.0f"', "", "",
         f"def {name}(src, params):", '    """Your own section: make the table your visual needs."""',
         "    import pandas as pd", f'    df = src("{src}")',
         f'    t = df.groupby("{col}", as_index=False).size().rename(columns={{"size": "rows"}})',
         '    t = t.sort_values("rows", ascending=False).reset_index(drop=True)',
         '    m = {"total": int(t["rows"].sum()) if len(t) else None}',
         f'    return {{"question": "How many rows fall in each {pretty(col).lower()}?", "tables": {{"{tname}": t}},',
         '            "metrics": m, "notes": ""}', "", "",
         f'TITLE = "{pretty(col)}: {{total:,}} rows in all"   # reword: the finding, as a sentence',
         f'LABEL = "{pretty(name)}"   # its name in a side menu or a tab (a few words)',
         *(['BULLETS = [   # reword each; keep the {placeholders}', '    "**Total:** {total:,} rows.",', "]"]
           if bullets else []),
         'LAYOUT = "side"   # side, flip (visual left), above or below the text', ""]
    if kind == "chart":
        L += ["# Your own chart: ECharts options (echarts.apache.org/en/option.html). \"slot\" marks where a",
              "# SLOTS column goes; colours as \"var(--blue)\"; the data lists refill at every build.",
              'CHART = {', '    "grid": {"left": 8, "right": 56, "top": 30, "bottom": 8, "containLabel": True},',
              '    "xAxis": {"type": "category", "slot": "label", "data": []},',
              '    "yAxis": {"type": "value"},', '    "series": [',
              '        {"type": "bar", "slot": "value", "label": {"show": True, "position": "top"}, "data": []},',
              "    ],", "}", 'BASIS = "What is counted, the period and the basis"   # the line under the chart']
    else:
        L += ["# Your own HTML: data-rows repeats its first child once per table row; data-slot=\"name\"",
              "# puts a SLOTS column's value in (\"name@class\" a class, \"name@width\" a width in %).",
              "# Classes: the library's kit (lib-panel, lib-cards, lib-card, lib-big, lib-table ...).",
              "HTML = " + py_block('<div class="lib-panel">\n<h2>Heading: what this shows</h2>\n<div class="lib-cards" data-rows>\n'
                                   '<div class="lib-card"><div class="lib-lab" data-slot="label">Label</div>'
                                   '<div class="lib-big" data-slot="value">0</div></div>\n</div>\n</div>'),
              "CSS = " + py_block(f'[data-item="own-{name}"] .lib-big {{ font-size: 36px; }}', raw=True)]
    return "\n".join(L) + "\n"


def add_section(rep, runner, rest, a) -> int:
    """add-section NAME --use ID ...: copy a library item into a new sections/sN_NAME.py, or --own."""
    use = "use: python run.py add-section NAME --use CT-34 --source SRC --slot label=COL --slot value=COL"
    if len(rest) != 1 or not NAME_RE.match(rest[0]):
        raise Stop(f"{use} (NAME in lower_snake_case)")
    name = rest[0]
    if name in runner.analytics:
        raise Stop(f"a section named '{name}' already exists ({runner.analytics[name][1]}). Pick another NAME")
    if bool(a.use) == bool(a.own):
        raise Stop(f"give --use <library id> or --own chart|html. {use}")
    if a.own and a.own not in ("chart", "html"):
        raise Stop("--own is chart or html")
    if a.agg not in (None, "sum", "count", "mean"):
        raise Stop("--agg is sum, count or mean. Anything else: edit the new file's calculation")
    if not a.source and rep.SOURCES and (a.own or len(rep.SOURCES) == 1):
        a.source = next(iter(rep.SOURCES))               # the only source, or a blank section's first one
    if not a.source:
        raise Stop(f"--source is needed. Sources: {', '.join(rep.SOURCES) or 'none (add one to SOURCES in report.py)'}")
    if not 0 <= a.bullets <= 3:
        raise Stop("--bullets is 0 to 3")
    if a.after is not None and not str(a.after).isdigit():
        raise Stop(f"--after with add-section is a section number, 0 to {len(rep.SECTIONS)}")
    pos = len(rep.SECTIONS) if a.after is None else int(a.after)
    if not 0 <= pos <= len(rep.SECTIONS):
        raise Stop(f"--after is 0 to {len(rep.SECTIONS)}")
    df = runner.src(a.source)
    used = [int(m.group(1)) for p in SECTIONS_DIR.glob("s*.py") if (m := SECTION_FILE_RE.match(p.stem))]
    sid = f"s{max(used, default=0) + 1}_{name}"
    if a.own:
        text = _own_section(name, a.source, a.own, df, sid, a.bullets)
        edit = ["DESCRIPTION", "def ", "t = ", "TITLE", "CHART", "HTML"]
        head = f"a blank {a.own} section to make your own"
    else:
        text, edit, head = _library_section(rep, runner, name, sid, df, a)
    sfile, rfile = SECTIONS_DIR / f"{sid}.py", ROOT / "report.py"
    old_r = rfile.read_text(encoding="utf-8")
    new_r = _insert_section(old_r, json.dumps(sid), pos)
    SECTIONS_DIR.mkdir(exist_ok=True)
    sfile.write_text(text, encoding="utf-8")
    rfile.write_text(new_r, encoding="utf-8")
    chk = subprocess.run([sys.executable, str(ROOT / "run.py"), "_check", name], capture_output=True,
                         text=True, encoding="utf-8", cwd=ROOT)
    if chk.returncode != 0 or "STOP" in chk.stdout:
        sfile.unlink()
        rfile.write_text(old_r, encoding="utf-8")
        print(chk.stdout + chk.stderr[-2000:])
        raise Stop("the new section did not build (above), so nothing was changed")
    print(f"Added sections/{sid}.py, {head}, as section {pos + 1} of {len(rep.SECTIONS) + 1}. Lines to edit:")
    in_bullets = False
    for i, line in enumerate(text.splitlines(), 1):
        s = line.strip()
        show = any(s.startswith(e) for e in edit) or "TODO" in s or             any(h in s for h in ("<h2", 'class="cap"', 'class="lib-source"')) or             (s.startswith(('"name":', '"text":')) and not in_bullets)
        if s.startswith("BULLETS"):
            in_bullets, show = True, False
        elif in_bullets:
            in_bullets = s != "]"
            show = in_bullets
        if show:
            print(f"  {i:>3}  {s[:110]}" + (" ..." if len(s) > 110 else ""))
    print("Then: python run.py report, and python run.py shot to look at it.")
    return 0


PERIODS = {"month": ("M", "%b %Y"), "quarter": ("Q", "%Y Q%q"), "year": ("Y", "%Y")}


def parse_compare(df, given: str | None):
    """--compare COL=A,B -> (column, a, b, side expression, a label, b label), or None.
    A date column compares months (2026-04), quarters (2026-Q2) or years (2026); any other column, values."""
    import pandas as pd
    if not given:
        return None
    col, eq, vals = given.partition("=")
    parts = [v.strip() for v in vals.split(",") if v.strip()]
    if not eq or col not in df.columns or len(parts) != 2:
        raise Stop(f"--compare {given}: use --compare COL=A,B with a column of the source: {', '.join(map(str, df.columns))}")
    a, b = parts
    if time_kind(df[col]):
        if re.fullmatch(r"\d{4}-\d{2}", a) and re.fullmatch(r"\d{4}-\d{2}", b):
            per, lab = "M", lambda v: pd.Period(v, "M").strftime("%b %Y")
        elif re.fullmatch(r"\d{4}-?Q[1-4]", a, re.I) and re.fullmatch(r"\d{4}-?Q[1-4]", b, re.I):
            a, b = (re.sub(r"-?q", "Q", v, flags=re.I) for v in (a, b))
            per, lab = "Q", lambda v: v.replace("Q", " Q")
        elif re.fullmatch(r"\d{4}", a) and re.fullmatch(r"\d{4}", b):
            per, lab = "Y", str
        else:
            raise Stop(f"--compare {given}: {col} is a date; compare months (2026-04), quarters (2026-Q2) or years (2026)")
        expr = f'pd.to_datetime(df["{col}"], errors="coerce").dt.to_period("{per}").astype(str)'
        return col, a, b, expr, lab(a), lab(b)
    have = set(df[col].astype(str))
    for v in (a, b):
        if v not in have:
            raise Stop(f"--compare {given}: no rows where {col} is {v}. It has: {', '.join(sorted(have)[:12])}")
    return col, a, b, f'df["{col}"].astype(str)', a, b


def _head(name, src, sig, wheres, cmp=None) -> list:
    L = [f"def {name}(src, params):", f'    """Added by add-section: {sig}. Edit freely."""',
         "    import pandas as pd", f'    df = src("{src}")']
    for c, op, v, numeric in wheres:
        op = "==" if op == "=" else op
        L.append(f'    df = df[df["{c}"] {op} {v!r}]' if numeric else
                 f'    df = df[df["{c}"].astype(str) {op} {json.dumps(str(v))}]')
    if cmp:
        L += [f"    a, b = {cmp[1]!r}, {cmp[2]!r}   # the two compared ({pretty(cmp[0]).lower()})",
              f"    df[\"_side\"] = {cmp[3]}", '    df = df[df["_side"].isin([a, b])]']
    return L


def _tail(L, tname, q, notes) -> str:
    L += ['    # another figure: add a key to m, e.g. m["share"] = ..., then use it in the text as {share}',
          "    return {", f'        "question": {json.dumps(q)},', f'        "tables": {{"{tname}": t}},',
          '        "metrics": m,', f'        "notes": {json.dumps(notes)},', "    }"]
    return "\n".join(L) + "\n"


def _value_format(col, agg) -> str:
    money = bool(col and MONEY_RE.search(col)) and agg != "count"
    return "$short" if money else ("," if agg == "count" else (",.1f" if agg == "mean" else ",.0f"))


def _bridge_code(name, src, step, meas, cmp, wheres, top, sig):
    """CT-06 shape: one row per bar; totals at both ends, each step's size in rise, fall or key (the biggest rise)."""
    L = _head(name, src, sig, wheres, cmp)
    L += [f'    g = df.pivot_table(index="{step}", columns="_side", values="{meas}", aggfunc="sum", fill_value=0)',
          "    g = g.reindex(columns=[a, b], fill_value=0)",
          "    start, end = g[a].sum(), g[b].sum()",
          "    d = g[b] - g[a]",
          "    d = d[d != 0]",
          "    d = d.reindex(d.abs().sort_values(ascending=False).index)"]
    if top:
        L += [f"    if len(d) > {top}:   # the {top} biggest movers, the rest together",
              f'        d = pd.concat([d.iloc[:{top}], pd.Series({{"All other": d.iloc[{top}:].sum()}})])']
    L += ["    key = d.idxmax() if len(d) and d.max() > 0 and d.abs().idxmax() == d.idxmax() else None   # stands out",
          f'    rows, run = [{{"step": {json.dumps(cmp[4])}, "base": 0, "total": start}}], start',
          "    for step, x in d.items():   # base: the running total before a rise, after a fall",
          '        rows.append({"step": str(step), "base": run if x >= 0 else run + x,',
          '                     ("key" if step == key else "rise" if x >= 0 else "fall"): abs(x)})',
          "        run += x",
          f'    rows.append({{"step": {json.dumps(cmp[5])}, "base": 0, "total": end}})',
          '    t = pd.DataFrame(rows, columns=["step", "base", "total", "rise", "fall", "key"])',
          "    tops = t[[\"base\", \"total\", \"rise\", \"fall\", \"key\"]].fillna(0).sum(axis=1)",
          "    low = min([start, end] + t[\"base\"].iloc[1:-1].tolist()) if len(t) > 2 else 0",
          "    p = 10 ** max(len(str(int(abs(low)))) - 2, 0)",
          "    t[\"floor\"] = 0 if low < 0.6 * tops.max() else low * 0.95 // p * p   # where the value axis starts",
          '    m = dict.fromkeys(["start", "end", "change", "change_pct", "top_step", "top_change", "a_label", "b_label"])',
          f'    m.update(a_label={json.dumps(cmp[4])}, b_label={json.dumps(cmp[5])})',
          "    if len(d):",
          "        m.update(start=start, end=end, change=end - start, change_pct=(end / start - 1) if start else None,",
          "                 top_step=d.abs().idxmax(), top_change=d[d.abs().idxmax()])"]
    q = f"Which {pretty(step).lower()} moved {pretty(meas).lower()} between {cmp[4]} and {cmp[5]}?"
    return _tail(L, "bridge", q, ""), "bridge"


def _figures_code(name, src, meas, agg, cmp, wheres, with_note, sig):
    """Hero cards: the two compared figures and the change."""
    L = _head(name, src, sig, wheres, cmp)
    L += [f'    s = df.groupby("_side")["{meas}"].{agg}().reindex([a, b], fill_value=0)',
          "    chg = s[b] - s[a]",
          f'    t = pd.DataFrame({{"label": [{json.dumps(cmp[4])}, {json.dumps(cmp[5])}, "Change"], "{meas}": [s[a], s[b], chg]}})']
    if with_note:
        L.append(f'    t["note"] = ["", "", f"{{chg / s[a]:+.0%}} on {cmp[4]}" if s[a] else ""]')
    L += ['    m = {"a_value": s[a], "b_value": s[b], "change": chg, "change_pct": (chg / s[a]) if s[a] else None,',
          f'         "a_label": {json.dumps(cmp[4])}, "b_label": {json.dumps(cmp[5])}}}']
    q = f"How did {pretty(meas).lower()} change from {cmp[4]} to {cmp[5]}?"
    return _tail(L, "figures", q, ""), "figures"


def _pivot_code(name, src, keys, meas, agg, cmp, wheres, timed, period, top, sig):
    """One column per compared value (A, B), one row per group."""
    L = _head(name, src, sig, wheres, cmp)
    per, out = PERIODS[period]
    for c in keys:
        if timed.get(c):
            L.append(f'    df["{c}"] = pd.to_datetime(df["{c}"], errors="coerce").dt.to_period("{per}")')
    L += [f'    t = df.pivot_table(index={keys!r}, columns="_side", values="{meas}", aggfunc="{agg}", fill_value=0)',
          "    t = t.reindex(columns=[a, b], fill_value=0)",
          f"    t.columns = [{json.dumps(cmp[4])}, {json.dumps(cmp[5])}]",
          "    t = t.reset_index()"]
    if any(timed.get(c) for c in keys):
        L += [f'    t = t.sort_values("{keys[0]}")', f'    t["{keys[0]}"] = t["{keys[0]}"].dt.strftime("{out}")']
    else:
        L.append(f'    t = t.sort_values({json.dumps(cmp[5])}, ascending=False)')
        if top:
            L.append(f"    t = t.head({top})   # the {top} largest")
    L += ["    t = t.reset_index(drop=True)",
          f'    chg = t[{json.dumps(cmp[5])}] - t[{json.dumps(cmp[4])}]',
          '    m = dict.fromkeys(["total_a", "total_b", "change", "change_pct", "top_label", "top_change"])',
          "    if len(t):",
          f'        ta, tb = t[{json.dumps(cmp[4])}].sum(), t[{json.dumps(cmp[5])}].sum()',
          "        m.update(total_a=ta, total_b=tb, change=tb - ta, change_pct=(tb / ta - 1) if ta else None,",
          f'                 top_label=t["{keys[0]}"][chg.abs().idxmax()], top_change=chg[chg.abs().idxmax()])']
    q = f"How did {pretty(meas).lower()} by {pretty(keys[0]).lower()} change from {cmp[4]} to {cmp[5]}?"
    return _tail(L, "by_" + re.sub(r"[^a-z0-9_]", "_", keys[0].lower()), q, ""), \
        "by_" + re.sub(r"[^a-z0-9_]", "_", keys[0].lower())


def runtime_code(spec: str, var: str) -> str | None:
    """A FORMAT spec as the library runtime's own code: "$short" -> "${value:short}"; None when it has none."""
    core = spec.lstrip("+$")
    if core == "short":
        code = f"{{{var}:short}}"
    elif core in (",", ",.0f", ",d"):
        code = f"{{{var}:comma}}"
    else:
        return None
    return ("$" if "$" in spec else "") + code


def _library_section(rep, runner, name, sid, df, a):
    import pandas as pd
    item_id = a.use.upper()
    lib = find_library(rep, a.library)
    c = json.loads(node_item(lib, item_id, "--json"))[0]
    if c["type"] not in ("chart", "table", "hero card", "animation"):
        raise Stop(f"{item_id} is a {c['type']}; add-section takes a chart (CT), table (TB), hero card (HC) "
                   "or animation (AN)")
    fits = str(c.get("fits") or "")
    if c["type"] == "animation" and (fits.startswith("none") or "report" not in [x.strip() for x in fits.split(",")]):
        raise Stop(f"{item_id} does not fit a report ({c.get('fits')}). Use a chart instead")
    for mp in c.get("maps") or []:       # a map it draws (support/maps/<name>.js): copied once into maps/, inlined at build
        src, dst = lib / "support" / "maps" / f"{mp}.js", ROOT / "maps" / f"{mp}.js"
        if src.is_file() and not dst.exists():
            dst.parent.mkdir(exist_ok=True)
            shutil.copyfile(src, dst)
            lic = src.with_name(f"{mp}-LICENSE.txt")
            if lic.is_file():
                shutil.copyfile(lic, dst.with_name(lic.name))
            print(f"copied its map into maps/{mp}.js (the page carries it once)")
    note = c.get("data") or []
    slot_names_ = {s["name"] for s in note}
    req, manual = {}, []                 # manual: (slot, column, kind, what to do) left on placeholder data
    for s in a.slot or []:
        k, eq, v = s.partition("=")
        if not eq or not k:
            print(f"note: --slot {s} ignored (use --slot NAME=COLUMN)")
            continue
        if k.strip() not in slot_names_:
            print(f"note: {item_id} has no slot '{k.strip()}'; ignored (its slots: {', '.join(sorted(slot_names_)) or 'none'})")
            continue
        req[k.strip()] = [x.strip() for x in v.split(",") if x.strip()]
    period = (a.period or "month").lower()
    if period not in PERIODS:
        print(f"note: --period {a.period} ignored (month, quarter or year); grouping by month")
        period = "month"
    top = a.top
    agg = a.agg or "sum"
    wheres = _parse_wheres(df, a.where, a.source)
    try:
        cmp = parse_compare(df, a.compare)
    except Stop as e:
        print(f"note: --compare ignored: {e}")
        cmp = None
    for s in note:                       # a number slot given a text column cannot be summed: placeholder instead
        if s["kind"] != "text" and agg != "count":
            for col in list(req.get(s["name"]) or []):
                if col in df.columns and not pd.api.types.is_numeric_dtype(df[col]):
                    req[s["name"]] = [x if x != col else f"{col}_number" for x in req[s["name"]]]
                    manual.append((s["name"], f"{col}_number", "number",
                                   f"'{col}' is text, not numbers: make a number column here, or use --agg count"))
    nums_in = [col for s in note if s["kind"] != "text" for col in req.get(s["name"]) or [] if col in df.columns]
    texts_in = [col for s in note if s["kind"] == "text" for col in req.get(s["name"]) or [] if col in df.columns]
    shape = "plain"
    if cmp:
        if {"step", "base", "total", "rise", "fall"} <= slot_names_ and not any(s["kind"] == "figure" for s in note):
            shape = "bridge"
        elif c["type"] == "hero card" and slot_names_ <= {"label", "value", "note", "status"}:
            shape = "figures"
        elif any(s["count"] in ("one or more", "any") and s["kind"] == "number" for s in note) and texts_in:
            shape = "pivot"
        else:
            print(f"note: --compare ignored: it does not fit {item_id} ({c['dataLine']})")
            cmp = None
        if cmp and not nums_in:
            print(f"note: --compare ignored: no slot names the number to compare "
                  f"(e.g. --slot {'total' if shape == 'bridge' else 'value'}=AMOUNT)")
            cmp, shape = None, "plain"
        if shape == "bridge" and not texts_in:
            print("note: --compare ignored: a waterfall needs its steps (--slot step=COLUMN)")
            cmp, shape = None, "plain"
        if not cmp:
            shape = "plain"
    sig = f"{a.source} | {item_id} | " + " | ".join(f"{k}={','.join(v)}" for k, v in req.items()) \
        + (f" | {agg}" if nums_in else "") + (f" | by {a.by}" if a.by else "") + (f" | {period}s" if a.period else "") \
        + (f" | top {top}" if top else "") + (f" | compare {a.compare}" if cmp else "") \
        + (f" | where {where_text(wheres)}" if wheres else "")
    stubs, literal, many, timed, keys = [], {}, [], {}, []
    meas = nums_in[0] if nums_in else None
    f = _value_format(meas, agg)
    if shape == "bridge":
        step = texts_in[0]
        code, tname = _bridge_code(name, a.source, step, meas, cmp, wheres, top, sig)
        slots = {k: k for k in ("step", "base", "total", "rise", "fall", "key") if k in slot_names_}
        slots["floor"] = "floor"
        labels = {"step": pretty(step), "total": pretty(meas)}
        fmts = {k: f for k in ("base", "total", "rise", "fall", "key")}
        keys = ["step"]
        title = f"{pretty(meas)} went from {{start:{f}}} in {{a_label}} to {{end:{f}}} in {{b_label}}; {{top_step}} moved most"
        pool = [f"**Biggest mover:** {{top_step}}, {{top_change:+{f}}}.",
                f"**Overall:** {{change:+{f}}}, or {{change_pct:+.0%}}."]
    elif shape == "figures":
        code, tname = _figures_code(name, a.source, meas, agg, cmp, wheres, "note" in slot_names_, sig)
        slots = {"label": "label", "value": meas}
        if "note" in slot_names_:
            slots["note"] = "note"
        labels, fmts = {meas: pretty(meas)}, {meas: f}
        title = f"{pretty(meas)} {{change:+{f}}} from {{a_label}} to {{b_label}}"
        pool = [f"**{{b_label}}:** {{b_value:{f}}}, against {{a_value:{f}}} in {{a_label}} ({{change_pct:+.0%}})."]
    elif shape == "pivot":
        keys = list(dict.fromkeys(texts_in))
        timed = {k: time_kind(df[k]) for k in keys}
        code, tname = _pivot_code(name, a.source, keys, meas, agg, cmp, wheres, timed, period, top, sig)
        many = [s["name"] for s in note if s["count"] in ("one or more", "any") and s["kind"] == "number"][0]
        slots = {s["name"]: req[s["name"]][0] for s in note if s["kind"] == "text" and req.get(s["name"])}
        slots[many] = [cmp[4], cmp[5]]
        labels = {k: pretty(k) for k in keys}
        fmts = {cmp[4]: f, cmp[5]: f}
        title = f"{pretty(meas)} by {pretty(keys[0]).lower()}: {{top_label}} moved most, {{top_change:+{f}}}"
        pool = [f"**{{top_label}}:** {{top_change:+{f}}} from {{a_label}} to {{b_label}}.".replace(
                    "{a_label}", cmp[4]).replace("{b_label}", cmp[5]),
                f"**All groups:** {{total_a:{f}}} to {{total_b:{f}}} ({{change_pct:+.0%}})."]
    else:
        if a.by:
            many = [s["name"] for s in note if s["count"] in ("one or more", "any") and s["kind"] == "number"]
            if a.by not in df.columns:
                print(f"note: --by {a.by} ignored: '{a.source}' has no such column")
                a.by = None
            elif not many or len(req.get(many[0]) or []) != 1:
                print("note: --by ignored: it needs a slot taking one or more number columns, given one column")
                a.by = None
        recipe = c.get("recipe") or ""
        rules = recipe_rules(recipe, note)
        auto_slots = {}
        for slot, r in rules.items():   # worked out from the columns given, in the recipe's order
            if r["auto"] and all((req.get(d) and req[d][0] in df.columns) or d in auto_slots for d in r["auto"][1]):
                if req.get(slot):
                    print(f"note: {slot} is worked out for you ({r['text']}); --slot {slot}={','.join(req[slot])} ignored")
                auto_slots[slot] = r
                req.pop(slot, None)
            elif r["derived"] and req.get(slot):
                print(f"note: {slot} should be {r['text']}: make sure '{req[slot][0]}' is that")
        for s in note:
            if s["name"] in auto_slots:
                continue
            if s["count"] in ("one", "one or more") and not req.get(s["name"]):
                r = rules.get(s["name"]) or {}
                if r.get("derived") and s["kind"] != "figure":
                    req[s["name"]] = [s["name"]]
                    manual.append((s["name"], s["name"], s["kind"], f"work it out: {r['text']}"))
                    continue
                if s["kind"] == "figure":
                    literal[s["name"]] = "(to fill)"
                    manual.append((s["name"], None, "figure", "give a number, a column or a metric name in SLOTS"))
                else:
                    req[s["name"]] = [s["name"]]
                    manual.append((s["name"], s["name"], s["kind"], "make this column in the calculation"
                                   + (" (see the recipe line near the top)" if recipe else "")))
            elif s["count"] in ("optional", "any") and not req.get(s["name"]):
                print(f"info: optional slot '{s['name']}' left out")
        nums, kinds_ = [], {}
        for s in note:
            for col in req.get(s["name"]) or []:
                if col in df.columns:
                    (keys if s["kind"] == "text" else nums).append(col)
                elif s["kind"] == "figure":
                    literal[s["name"]] = float(col) if re.fullmatch(r"-?\d+(\.\d+)?", col) else col
                else:
                    stubs.append(col)
                    kinds_[col] = s["kind"]
                    if not any(m[1] == col for m in manual):
                        manual.append((s["name"], col, s["kind"], f"'{col}' is not in '{a.source}': make it in the "
                                       "calculation" + (" (see the recipe line near the top)" if recipe else "")))
        keys, nums, stubs = list(dict.fromkeys(keys)), list(dict.fromkeys(nums)), list(dict.fromkeys(stubs))
        numeric_stubs = {x for x in stubs if kinds_.get(x) == "number"}
        col_of = {sl: cols[0] for sl, cols in req.items() if cols}
        derived_lines = []
        for slot, r in auto_slots.items():
            target = slot.replace("-", "_") if slot.replace("-", "_") not in df.columns else slot.replace("-", "_") + "_calc"
            line = derive_code(slot, r["auto"], col_of, target)
            if line:
                derived_lines.append(f"{line}   # worked out (recipe): {r['text']}")
            else:                          # the recipe could not be turned into code: placeholder data instead
                stubs.append(target)
                kinds_[target] = "number"
                manual.append((slot, target, "number", f"work it out: {r['text']}"))
            col_of[slot] = target
            req[slot] = [target]
            numeric_stubs.add(target)
        if not note:   # an item whose data lives in its own script (AN-03): nothing to fill
            shape = "static"
        timed = {k: time_kind(df[k]) for k in keys}
    if shape == "static":
        code = (f'def {name}(src, params):\n    """Added by add-section: {sig}. {item_id} keeps its data in its own '
                f'script (SCRIPT below): change it there."""\n    df = src("{a.source}")\n'
                f'    return {{"question": "What does this show?", "tables": {{}}, "metrics": {{"rows": len(df)}}, "notes": ""}}\n')
        tname, slots, labels, fmts, title, pool = None, {}, {}, {}, f"{c['name']} (reword)", ["**Point:** reword."]
    elif shape == "plain":
        code, tname, _, f = _analytic_code(name, a.source, keys, nums, agg, a.by, timed, wheres, stubs, sig, period, top,
                                           kinds_, derived_lines)
        slots = {k: (v[0] if len(v) == 1 else v) for k, v in req.items() if k not in literal}
        slots.update(literal)
        if a.by:
            slots[many[0]] = "*"
        fmts = {"*": f} if a.by else {col: f for col in nums + [x for x in stubs if x in numeric_stubs]}
        fmts.update({req[sl][0]: f for sl in auto_slots if req.get(sl)})   # worked-out columns share the measure's format
        fmts.update({v: f for v in literal.values() if isinstance(v, str)})   # a figure named by a metric
        per_word = {"month": "Month", "quarter": "Quarter", "year": "Year"}[period]
        labels = {col: (f"{per_word} of {pretty(col).lower()}" if timed.get(col) == "date" else pretty(col))
                  for col in keys + ([] if a.by else nums) + stubs}
        first = nums[0] if nums else None
        ylab = pretty(first) if first and agg != "mean" else (f"Average {pretty(first).lower()}" if first else "Rows")
        xlab = labels.get(keys[0], "").lower() if keys else ""
        if keys and first:
            title = f"{ylab} by {xlab}: highest {{largest:{f}}}, in {{largest_label}}"
            pool = [f"**Highest:** {{largest_label}}, {{largest:{f}}}.",
                    ((f"**Highest {pretty(a.by).lower()}, latest {per_word.lower() if timed.get(keys[0]) else 'row'}:** "
                      f"{{top_group}}, {{top_group_total:{f}}}." if agg == "mean" else
                      f"**Largest {pretty(a.by).lower()}:** {{top_group}}, {{top_group_total:{f}}} in total.") if a.by else
                     f"**Latest:** {{latest_label}}, {{latest:{f}}}." if timed.get(keys[0]) else
                     "**Top {top_n}:** {share_of_all:.0%} of the total." if top else
                     f"**Lowest:** {{smallest_label}}, {{smallest:{f}}}."),
                    f"**{'Average' if agg == 'mean' else 'Total'}:** {{{'overall' if agg == 'mean' else 'total'}:{f}}}"
                    f" over {{groups}} {per_word.lower() + 's' if timed.get(keys[0]) else 'groups'}."]
        elif first:
            title, pool = f"{ylab}: {{total:{f}}}", [f"**Total:** {{total:{f}}}."]
        elif keys:
            title, pool = f"{pretty(keys[0])}: {{rows}} rows", ["**Rows:** {rows}."]
        else:
            title, pool = "Placeholder: fill the slots, then reword this title", ["**Point:** reword."]
    ns: dict = {}
    exec(code, ns)
    try:
        out = ns[name](runner.src, runner.all_params())
    except Exception as e:
        raise Stop(f"the calculation for the new section failed: {e}")
    import pandas as pd
    t = out["tables"][tname] if tname else pd.DataFrame()
    known = {str(x) for x in t.columns}
    smap = {k: ([x for x in map(str, t.columns) if x not in keys] if v == "*" else as_cols(v)) for k, v in slots.items()}
    if c["html"].count("data-echart") == 1:   # series of different types sharing a slot (a stem and a dot) read the same column
        sample = split_chart_block(c["html"])["chart"]
        for k, cols in list(smap.items()):
            ms = [m[0] for m in chart_marks(sample) if slot_names(m[0]["slot"]) == [k] and ":" not in m[0]["slot"]
                  and str(m[0].get("type") or "") not in AXIS_TYPES and not m[0]["slot"].startswith("=")]
            types = [m.get("type") for m in ms]
            if slots.get(k) != "*" and cols and len(set(types)) > 1 and len(cols) < len(ms):
                seen, wired = {}, []
                for typ in types:
                    seen[typ] = seen.get(typ, -1) + 1
                    wired.append(cols[min(seen[typ], len(cols) - 1)])
                smap[k] = slots[k] = wired
    rows = [{str(k): jsonable(v) for k, v in r.items()} for r in t.to_dict("records")]
    fill = Fill(rows, smap, known, labels, fmts, f"sections/{sid}.py", out.get("metrics"))
    q = lambda s: json.dumps(s, ensure_ascii=False)  # noqa: E731
    what = {"bridge": f"{pretty(meas)} from {cmp[4]} to {cmp[5]}" if cmp else "",
            "figures": f"{pretty(meas or '')}, {cmp[4]} against {cmp[5]}" if cmp else "",
            "pivot": f"{pretty(meas or '')} by {pretty(keys[0]).lower() if keys else ''}, {cmp[4]} against {cmp[5]}" if cmp else ""}
    desc = a.desc or (what.get(shape) or title.split(":")[0]) + f", {item_id} {c['name']}"
    kind = c["type"]
    layout = "below" if kind == "table" else "above" if kind in ("hero card", "animation") or any(timed.values()) else "side"
    L = [f'"""Section {sid}: one block of the report. Everything for it is in this file."""', "",
         f"DESCRIPTION = {q(desc)}", f"USE = {q(item_id + ' ' + c['name'])}   # the library item this was copied from", "",
         "# Wiring: the visual's slots, filled from table DATA at every build (data changes need no edits).",
         f"# {item_id} takes: {c['dataLine']}"]
    if c.get("recipe") and shape == "plain":
        L.append(f"# recipe: {c['recipe']}")
    L += ([f"DATA = {q(tname)}"] if tname else []) + [f"SLOTS = {py_lit(slots)}",
          f"NAMES = {py_lit(labels)}   # words the reader sees for a column: legend, table headings",
          f"FORMAT = {py_lit(fmts)}   # number format per column: \"$short\", \".0%\", \",\", \"$,.0f\"",
          "", "", code.rstrip("\n"), "", "",
          f"TITLE = {q(title)}   # reword: the finding, as a sentence",
          f"LABEL = {q(pretty(name))}   # its name in a side menu or a tab (a few words)"]
    if a.bullets:
        L += ["BULLETS = [   # reword each: what the figure means; keep the {placeholders}"]
        L += [f"    {q(b)}," for b in pool[:a.bullets]] + ["]"]
    L += [f'LAYOUT = "{layout}"   # side, flip (visual left), above or below the text', "",
          f"# {item_id} {c['name']}, copied from the design library. Edit freely; data lists refill at every build."]
    edit = ["TITLE", "BASIS", "NAMES"]
    if c.get("draw"):   # a freeform item: its drawing (data keyed by slot name, refilled at every build) and its draw function
        block = c["html"].strip()
        tree = h_parse(block[block.index(">") + 1:block.rindex("</div>")].strip("\n"))
        bnode = next((k for k in h_elements(tree) if k["tag"] == "p" and h_has_class(k, "basis")), None)
        basis = html.unescape(re.sub(r"<[^>]+>", "", "".join(h_serialize(x) for x in bnode["children"]))).strip() if bnode else ""
        tree["children"] = [x for x in tree["children"] if x is not bnode]
        sample = DRAW_JSON_RE.search(h_serialize(tree))
        first = fill_draw(json.loads(sample.group(2)), fill) if sample else {"names": {}, "figures": {}}
        shape_js = json.dumps(jsonable({"names": first["names"], "figures": first["figures"], "rows": []}), ensure_ascii=False)
        body = DRAW_JSON_RE.sub(lambda m: m.group(1) + shape_js + m.group(3), h_serialize(tree)).strip()
        L.append("# The drawing: its rows refill from DATA at every build, keyed by slot name; SCRIPT below draws them.")
        L.append("HTML = " + py_block(body))
        L.append(f"BASIS = {q(basis)}   # the line under the chart")
        if c.get("scripts"):
            L.append(f"SCRIPTS = {py_lit(c['scripts'])}   # its drawing library ({c.get('library')}), loaded once by the page")
        edit.append("SCRIPT")
    elif kind == "chart" or (kind == "animation" and c["html"].count("data-echart") == 1):
        parts = split_chart_block(c["html"])
        opt = parts["chart"]
        before = [(x.get("type"), x.get("slot")) for x in (opt.get("series") or []) if isinstance(x, dict)]
        filled = fill_chart(opt, fill, first=True)
        after = [(x.get("type"), x.get("slot")) for x in (opt.get("series") or []) if isinstance(x, dict)]
        for typ, slot in before:
            if (typ, slot) in after:
                after.remove((typ, slot))
            elif slot in req:
                print(f"  check: the item's {typ} series for slot '{slot}' was left out: give that slot a column")
        for obj, _, _ in chart_marks(opt):   # data lists refill at build: keep only each styled point's style
            d = obj.get("data")
            if ":" not in obj["slot"] and isinstance(d, list):
                d = [dict(x, value=None) if isinstance(x, dict) and "value" in x else None for x in d]
                while d and d[-1] is None:
                    d.pop()
                obj["data"] = d
        _adapt_chart(opt, filled, fill, shape)
        L += chart_text(opt)
        if parts["key"]:
            L.append("KEY = " + py_block(parts["key"]) + "   # the legend, written by hand")
        if parts["html"]:
            L.append("HTML = " + py_block(parts["html"]) + "   # holds the chart; the build puts CHART in it")
        L.append(f"BASIS = {q(parts['basis'])}   # the line under the chart")
    else:
        block = c["html"].strip()
        inner = block[block.index(">") + 1:block.rindex("</div>")].strip("\n")
        L.append("HTML = " + py_block(fill_html(inner, fill, collapse=True)))
    if c.get("css"):
        L.append("CSS = " + py_block(c["css"], raw=True))
    if c.get("js"):
        L.append("SCRIPT = " + py_block(c["js"], raw=True))
    lines = ("\n".join(L) + "\n").splitlines()
    for slot, col, kind, todo in manual:   # the placeholder's own line says what to write there
        lines = [re.sub(r"# MANUAL: placeholder - make this column.*$", f"# MANUAL: {slot} - {todo}", ln)
                 if col and ln.lstrip().startswith(f't["{col}"]') else ln for ln in lines]
    text = "\n".join(lines) + "\n"
    for slot, col, kind, todo in manual:   # each placeholder, with the line to edit
        at = next((i for i, ln in enumerate(lines, 1) if (col and ln.lstrip().startswith(f't["{col}"]'))
                   or (not col and ln.startswith("SLOTS"))), 0)
        print(f"MANUAL: {slot} not filled - edit sections/{sid}.py:{at}: {todo}")
    return text, edit, f"{item_id} {c['name']}"


def _adapt_chart(o: dict, filled: dict, f: Fill, shape: str):
    """On adding: the sample's axis name follows the real column (number formats follow FORMAT at each build)."""
    series = o.get("series") if isinstance(o.get("series"), list) else []
    col_of = {id(s): c for s in series for c in [filled.get(id(s))] if c}
    if shape == "bridge":
        for s in series:
            if isinstance(s, dict) and s.get("slot") in ("total", "rise", "fall", "key"):
                col_of[id(s)] = s["slot"]
    for key in ("xAxis", "yAxis"):
        for j, ax in enumerate(_axes(o, key)):
            if ax.get("type", "value" if key == "yAxis" else "category") != "value":
                continue
            on_axis = [col_of[id(s)] for s in series if isinstance(s, dict) and id(s) in col_of
                       and int(s.get(key + "Index") or 0) == j]
            src = next((x for x in on_axis if x in f.names),          # a measure, not a worked-out column
                       next((x for x in f.names if x in f.fmts), on_axis[0] if on_axis else None))
            if src is None:
                continue
            if ax.get("name"):
                ax["name"] = f.label(src if shape != "bridge" else "total")
            if shape == "bridge" and key == "yAxis" and j == 0:
                ax["slot"] = "floor:min"


# ------------------------------------------------------------------ recipes: columns an item needs worked out first
# An item's recipe line names, slot by slot, how a column is made ("low: the smaller of start and end; gap: the
# difference between them"). The phrasings below are worked out by add-section itself; any other slot the recipe
# describes as a calculation is marked "work this out first" and gets placeholder data and a MANUAL line.

DERIVED_WORDS = re.compile(r"%|\bminus\b|difference|\bsum\b|running|cumulative|smaller|larger|position|as text|"
                           r"combined|indexed|in words|width|\bshare\b|=", re.I)


def recipe_rules(recipe: str, note: list) -> dict:
    """slot -> {"text": the recipe's words, "auto": (how, [slots]) or None, "derived": bool}."""
    names = {s["name"]: s for s in note}
    norm = lambda w: re.sub(r"\s+", "-", w.strip().lower())  # noqa: E731
    out, prev = {}, None
    for clause in re.split(r";\s*", recipe or ""):
        m = re.match(r"^\s*([A-Za-z][A-Za-z0-9 -]*?)\s*(:|=)\s*(.+)$", clause)
        if not m or norm(m.group(1)) not in names:
            continue
        slot, op, body = norm(m.group(1)), m.group(2), m.group(3).strip().rstrip(".")
        auto = None
        mm = re.match(r"^the (smaller|larger) of ([A-Za-z -]+?) and ([A-Za-z -]+?)$", body, re.I)
        if mm and norm(mm.group(2)) in names and norm(mm.group(3)) in names:
            auto = ("min" if mm.group(1).lower() == "smaller" else "max", [norm(mm.group(2)), norm(mm.group(3))])
        elif re.match(r"^the difference between them", body, re.I) and prev and prev[1] and len(prev[1]) == 2:
            auto = ("absdiff", list(prev[1]))
        elif re.match(r"^its (cumulative sum|running total)", body, re.I) and prev:
            auto = ("cumsum", [prev[0]])
        elif re.match(r"^the running total as a % of the grand total", body, re.I):
            main = next((n for n, s in names.items() if s["kind"] == "number" and n != slot), None)
            auto = ("cumshare", [main]) if main else None
        elif op == "=" and names[slot]["kind"] == "number":
            words = sorted(names, key=len, reverse=True)
            expr, deps = body, []
            for w in words:
                pat = r"(?<![\w-])" + re.escape(w).replace(r"\-", r"[\s-]") + r"(?![\w-])"
                if re.search(pat, expr, re.I):
                    deps.append(w)
                    expr = re.sub(pat, "{" + w + "}", expr, flags=re.I)
            expr = expr.replace("×", "*").replace("÷", "/").replace("−", "-")
            # only slot names, numbers and arithmetic: any other word (a name that is not a slot) means no code
            if deps and re.fullmatch(r"[\s0-9.()+*/-]*", re.sub(r"\{[a-z0-9-]+\}", "", expr)) \
                    and all(names[d]["kind"] == "number" for d in deps):
                auto = ("expr", deps, expr)
        derived = bool(auto or op == "=" or DERIVED_WORDS.search(body)) and names[slot]["kind"] != "figure"
        out[slot] = {"text": body, "auto": auto, "derived": derived}
        prev = (slot, auto[1] if auto else None)
    return out


def derive_code(slot: str, auto: tuple, col_of: dict, target: str) -> str | None:
    """The calculation line that works out a slot's column, or None when a column it needs is missing."""
    how, deps = auto[0], auto[1]
    cols = [col_of.get(d) for d in deps]
    if not all(cols):
        return None
    c = [json.dumps(x) for x in cols]
    expr = {"min": f"t[[{c[0]}, {c[1]}]].min(axis=1)" if len(c) == 2 else None,
            "max": f"t[[{c[0]}, {c[1]}]].max(axis=1)" if len(c) == 2 else None,
            "absdiff": f"(t[{c[0]}] - t[{c[1]}]).abs()" if len(c) == 2 else None,
            "cumsum": f"t[{c[0]}].cumsum()",
            "cumshare": f"t[{c[0]}].cumsum() / t[{c[0]}].sum() * 100"}.get(how)
    if how == "expr":
        expr = auto[2]
        for d, col in zip(deps, cols):
            expr = expr.replace("{" + d + "}", f"t[{json.dumps(col)}]")
    if not expr:
        return None
    line = f"    t[{json.dumps(target)}] = {expr}"
    try:                                   # never write a line that will not run
        compile(line.strip(), "<recipe>", "exec")
    except SyntaxError:
        return None
    return line


def show_item(rep, runner, rest, a) -> int:
    """show ID: an item's parts (never its code), the source columns that fit each, and an add-section to copy."""
    import contextlib
    import io
    import pandas as pd
    if len(rest) != 1:
        raise Stop("use: python run.py show CT-34 (ids: the design library's support/index/charts.md, tables.md, ...)")
    item_id = rest[0].upper()
    c = json.loads(node_item(find_library(rep, a.library), item_id, "--json"))[0]
    purpose = " ".join(str(c.get("purpose") or "").split())
    out = [f"{item_id} {c['name']} ({c['type']})", f"  {purpose[:150] + ' ...' if len(purpose) > 150 else purpose}"]
    if c["type"] == "animation":
        out.append(f"  moves: {c.get('attaches') or '-'}; fits: {c.get('fits') or '-'}")
        if str(c.get("fits") or "").startswith("none") or "report" not in str(c.get("fits") or ""):
            out.append("  not for a report: add a chart instead")
    note = c.get("data") or []
    need = {"one": "required, one column", "one or more": "required, one or more columns",
            "optional": "optional, one column", "any": "optional, any number of columns"}
    kind_word = {"text": "labels", "number": "numbers", "figure": "one value"}
    out.append("Parts:" if note else "Parts: none (its data is in its own script)")
    rules = recipe_rules(c.get("recipe") or "", note)
    for sl in note:
        r = rules.get(sl["name"]) or {}
        mark = "  worked out for you" if r.get("auto") else ("  work this out first" if r.get("derived") else "")
        out.append(f"  {sl['name']:<14} {kind_word.get(sl['kind'], sl['kind']):<9} {need.get(sl['count'], sl['count'])}{mark}")
    if c.get("recipe"):
        r = " ".join(c["recipe"].split())
        out.append(f"Recipe: {r[:300] + ' ...' if len(r) > 300 else r}")
    src = next((n for n in rep.SOURCES if n not in _live(rep)), None)
    if not note or src is None:
        out.append("No source to read here." if src is None and note else "")
        print("\n".join(x for x in out if x))
        return 0
    with contextlib.redirect_stderr(io.StringIO()):
        df = runner.src(src)
    text = [x for x in df.columns if not pd.api.types.is_numeric_dtype(df[x])]
    dates = [x for x in text if time_kind(df[x])]
    groups = sorted([x for x in text if x not in dates and 1 < df[x].nunique() <= 50], key=lambda x: df[x].nunique())
    numbers = [x for x in df.columns if pd.api.types.is_numeric_dtype(df[x]) and not pd.api.types.is_bool_dtype(df[x])]
    money = sorted(numbers, key=lambda x: not MONEY_RE.search(str(x)))
    out.append(f"Columns of '{src}' that fit:")
    picks, used = {}, set()
    for sl in note:
        r = rules.get(sl["name"]) or {}
        if r.get("auto"):
            out.append(f"  {sl['name']:<14} worked out from {' and '.join(r['auto'][1])}: {r['text']}")
            continue
        if r.get("derived"):
            out.append(f"  {sl['name']:<14} work this out first - {r['text']} (a MANUAL line will say where)")
            continue
        if sl["kind"] == "text":
            fit = (dates + groups) if re.search(r"month|period|quarter|year|date|age", sl["name"]) else (groups + dates)
        elif sl["kind"] == "number":
            fit = money
        else:
            fit = ["a number", "a metric name", *money[:2]]
        out.append(f"  {sl['name']:<14} {', '.join(map(str, fit[:6])) or '(none: it gets placeholder data)'}")
        if sl["count"] in ("one", "one or more") and sl["kind"] != "figure":
            pick = next((x for x in fit if x not in used), fit[0] if fit else None)
            if pick:
                picks[sl["name"]] = pick
                used.add(pick)
    bridge = {"step", "base", "total", "rise", "fall"} <= {sl["name"] for sl in note}
    cmd = f"python run.py add-section NAME --use {item_id} --source {src}"
    extra = ""
    if bridge and dates:
        months = sorted(pd.to_datetime(df[dates[0]], errors="coerce").dropna().dt.to_period("M").astype(str).unique())
        picks = {k: v for k, v in picks.items() if k in ("step", "total")}
        if len(months) >= 2:
            extra = f" --compare {dates[0]}={months[-2]},{months[-1]}"
    cmd += "".join(f" --slot {k}={v}" for k, v in picks.items()) + extra
    shaped = [x for x in picks.values() if x in dates]
    out.append("Add it (NAME: a short lower_snake_case name):")
    out.append(f"  {cmd}")
    tips = []
    if shaped:
        tips.append(f"{shaped[0]} is a date: grouped by month (--period quarter|year)")
    if any(x in groups and df[x].nunique() > 12 for x in picks.values()):
        tips.append("many groups: --top 10 keeps the largest")
    if bridge and not extra:
        tips.append("--compare COL=A,B builds the waterfall's columns")
    if c.get("recipe") and not bridge and any(r["derived"] and not r["auto"] for r in rules.values()):
        tips.append("slots marked 'work this out first' get placeholder data and a MANUAL line saying where to work them out")
    out += [f"  ({t})" for t in tips]
    print("\n".join(out))
    return 0


def check_section(rep, runner, name) -> int:
    """_check NAME: fill the texts and the visual of the sections that show NAME."""
    warns, filler = [], Filler(runner)
    for i, sec in enumerate(rep.SECTIONS, 1):
        if not isinstance(sec, dict) or sec.get("analytic") != name:
            continue
        res, where = runner.run(name), f"sections/{sec['file']}"
        filler.own, filler.own_name = res["metrics"], f"analytic '{name}'"
        print(f"  section {i}: {filler.fill(sec.get('title') or '', where + ' title', warns)}")
        for j, b in enumerate(sec.get("bullets") or []):
            print(f"    - {filler.fill(b, f'{where} bullet {j + 1}', warns).replace('**', '')}")
        visual_html(sec, res, filler, where, warns)
    for w in warns:
        print(f"  check: {w}")
    return 0


def _short(items, n=8) -> str:
    items = list(items)
    return ", ".join(map(str, items[:n])) + (f" (+{len(items) - n} more)" if len(items) > n else "") or "none"


def _live(rep) -> list:
    """Sources that need a live query (no file, no kept copy)."""
    return [n for n, s in rep.SOURCES.items() if (callable(s) or str(s).lower().endswith(".sql"))
            and not (n in rep.KEEP and (KEEP_DIR / f"{n}.parquet").exists())]


def _analytic_line(runner, name, live) -> str:
    """One line: the analytic's tables with their columns, and its metric names."""
    import contextlib
    import io
    if live:
        return f"     {name}(): not run here (a source is a live query); `python run.py {name}` shows it"
    try:
        with contextlib.redirect_stderr(io.StringIO()):
            r = runner.run(name)
    except Stop as e:
        return f"     {name}(): fails: {e}"
    tabs = "; ".join(f"table {t} [{_short(df.columns, 10)}]" for t, df in r["tables"].items()) or "no tables"
    return f"     {name}(): {tabs}; metrics {_short(r['metrics'], 10)}"


def inventory(rep, runner) -> int:
    """list: the registry. One line per section in order, then sources with their columns."""
    import contextlib
    import io
    page = ROOT / f"{ROOT.name}.html"
    built = dt.datetime.fromtimestamp(page.stat().st_mtime).strftime("%Y-%m-%d %H:%M") if page.exists() else "not built"
    basis = str(rep.ANSWER.get("basis") or "(not written)")
    out = [f"{rep.TITLE}  ({page.name}: {built})",
           "basis: " + (basis[:140] + " ..." if len(basis) > 140 else basis),
           f"DEFAULTS (sections/_shared.py): {_short(f'{k}={v}' for k, v in runner.all_params().items() if k not in rep.PARAMS)}"
           f" | PARAMS: {_short(f'{k}={v}' for k, v in rep.PARAMS.items())}"]
    pg = (ROOT / "page.html").read_text(encoding="utf-8") if (ROOT / "page.html").exists() else ""
    fr, mh = FRAME_RE.search(pg), MASTHEAD_RE.search(pg)
    ctl = getattr(rep, "CONTROLS", None) or {}
    txt = getattr(rep, "TEXTS", None) or {}
    out += [f"page: shell {fr.group(1) if fr else '(none: page.html predates shells)'}, masthead {mh.group(1) if mh else '(none)'}"
            + (f"; controls: {', '.join(f'{k} ({v})' for k, v in ctl.items())}" if isinstance(ctl, dict) and ctl else "")
            + (f"; texts: {', '.join(f'{k} ({v})' for k, v in txt.items())}" if isinstance(txt, dict) and txt else ""), ""]
    live = _live(rep)
    out.append(f"Sections ({len(rep.SECTIONS)}), in order"
               + ("" if live else "; tables and metrics come from running each analytic once") + ":")
    for i, s in enumerate(rep.SECTIONS, 1):
        title = str(s.get("title") or "(no title)")
        kind = str(s.get("use") or "").split(" ")[0] or (
            "own" if s.get("chart") is not None or s.get("html") is not None else "text")
        desc = str(s.get("description") or "(no description)")
        label = f"S{SECTION_FILE_RE.match(s['file'][:-3]).group(1)} · {s['analytic'].replace('_', '-')}"
        out.append(f"  {i}. {s['file']:<28} {label:<26} {kind:<6} {title[:50] + '...' if len(title) > 50 else title}  | {desc}")
        out.append(_analytic_line(runner, s["analytic"], live))
    for sid in rep.UNUSED:
        out.append(f"  -  {sid}.py (not in the report)")
        out.append(_analytic_line(runner, SECTION_FILE_RE.match(sid).group(2), live))
    if not live:   # the dev labels of texts and controls come from their order on the built page
        try:
            with contextlib.redirect_stderr(io.StringIO()):
                dev = Dev(rep)
                dev.section_names = {x["analytic"] for x in rep.SECTIONS} | set(rep.SECTION_IDS)
                build(rep, runner, dev)
            extra = [(l, f) for l, f in dev.pieces if not l.startswith("S")]
            if extra:
                out.append("Texts and controls (dev labels, in page order):")
                out += [f"  {l:<26} {f}" for l, f in extra]
        except Exception as e:   # list still answers when the page cannot be built
            out.append(f"Texts and controls: dev labels not shown, the build stops: {str(e).strip().splitlines()[-1] if str(e).strip() else type(e).__name__}")
    out.append("Sources:")
    for n in rep.SOURCES:
        if n in live:
            out.append(f"  {n}: live query, not read here")
            continue
        try:
            with contextlib.redirect_stderr(io.StringIO()):
                df = runner.src(n)
        except Stop as e:
            out.append(f"  {n}: {e}")
            continue
        out.append(f"  {n}: {runner.src.used[n]['from']}, {len(df):,} rows")
        out += [describe_column(c, df[c]) for c in df.columns[:15]]
        if len(df.columns) > 15:
            out.append(f"    ... {len(df.columns) - 15} more columns")
    out.append("\nSee an item's parts and a ready command: python run.py show CT-34")
    print("\n".join(out))
    return 0


# ------------------------------------------------------------------ dev mode
# `python run.py dev`: the report with a label on every piece, marks on its words and click-to-edit text, served on 127.0.0.1
# from memory. `python run.py shot --dev` pictures the same page. The normal build (`python run.py report`) never calls
# anything below with a Dev, so its page holds no dev label, mark, style or script.

DEV_SENTENCE_END = re.compile(r"[.!?]+[\"')\]]*(?=\s+[\"'(\[*]*[A-Z0-9$\u2022])")   # \u2022: a figure; the next sentence starts
DEV_NOT_END = {"e.g", "i.e", "vs", "approx", "est", "incl", "excl", "no", "nos", "mr", "mrs", "ms", "dr", "st", "u.s", "u.k", "jan",
               "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec"}   # a dot after these ends no sentence
DEV_SENT_RE = re.compile(FIG_O + r"(.*?)" + FIG_S + r"(.*?)" + FIG_C + "|" + TYP_O + r"(.*?)" + TYP_C, re.S)
DEV_UNIT_SPOT = re.compile(r"(headline|text|figure)(-\d+)?")
DEV_TOKEN_T, DEV_TOKEN_F = ("", ""), ("", "")
DEV_MAX_BULLETS = 3
DEV_KEPT = "Your typed words are still in the box: copy them before you reload."


def html_is_unit(tag: str, spot: str) -> bool:
    """A piece of a text file that dev mode marks and edits: a list item, a headline, a text or a lone figure spot."""
    return tag == "li" or bool(DEV_UNIT_SPOT.fullmatch(spot or ""))


def dev_nodes(s: str) -> list:
    """A marked text with **bold** as a list of text and <strong> nodes."""
    out, pos = [], 0
    for m in re.finditer(r"\*\*(.+?)\*\*", s):
        g = m.group(1)
        if g.count(FIG_O) != g.count(FIG_C) or g.count(TYP_O) != g.count(TYP_C):   # ** inside a figure's value: left as it is
            continue
        if m.start() > pos:
            out.append(s[pos:m.start()])
        out.append({"tag": "strong", "attrs": [["data-dv-md", None]], "children": [m.group(1)]})
        pos = m.end()
    if pos < len(s):
        out.append(s[pos:])
    return out


def _dev_events(children, ev: list):
    for c in children:
        if isinstance(c, str):
            pos = 0
            for m in DEV_SENT_RE.finditer(c):
                if m.start() > pos:
                    ev.append(("txt", c[pos:m.start()]))
                ev.append(("fig", m.group(1), m.group(2)) if m.group(1) is not None else ("typ", m.group(3)))
                pos = m.end()
            if pos < len(c):
                ev.append(("txt", c[pos:]))
        elif is_el(c):
            if "raw" in c or c["tag"] in ("script", "style"):
                ev.append(("raw", h_serialize(c)))
                continue
            ev.append(("open", c))
            _dev_events(c["children"], ev)
            ev.append(("close", c))
        elif isinstance(c, dict) and "comment" in c:
            ev.append(("raw", c["comment"]))


def dev_ends(vis: str, m) -> bool:
    """Does this stop end a sentence? Not the dot of an abbreviation (e.g., vs., Sep.) or of an initial."""
    if not m.group(0).startswith("."):
        return True
    w = re.search(r"[A-Za-z.]*$", vis[:m.start()]).group(0).strip(".")
    return not (w.lower() in DEV_NOT_END or len(w) == 1)


def dev_render(children, prefix: str, sink=None) -> str:
    """The unit's words as HTML with the marks: a calculated figure is a chip carrying its placeholder, a typed number a typed
    mark, a sentence with no calculated figure a written mark and one with a calculated figure a formula mark (decided per
    sentence). Each sentence that can be checked (written, or holding a typed figure) carries data-dv-s and data-dv-fp, the
    fingerprint of its words (a calculated figure as its placeholder); sink(list) gets those fingerprints."""
    import bisect
    import hashlib
    ev: list = []
    _dev_events(children, ev)
    vis = "".join(e[1] if e[0] == "txt" else "•" for e in ev if e[0] in ("txt", "fig", "typ"))
    bold_ends, p0 = set(), 0   # a bold lead-in is part of the sentence after it: no cut where a bold run ends
    for e in ev:
        if e[0] == "txt":
            p0 += len(e[1])
        elif e[0] in ("fig", "typ"):
            p0 += 1
        elif e[0] == "close" and e[1]["tag"] in ("strong", "b"):
            bold_ends.add(p0)
    cuts = sorted({m.end() for m in DEV_SENTENCE_END.finditer(vis) if m.end() < len(vis) and dev_ends(vis, m)} - bold_ends)
    sid = lambda p: bisect.bisect_right(cuts, p)  # noqa: E731
    with_fig, with_typ, words, pos = set(), set(), {}, 0
    for e in ev:
        if e[0] == "txt":
            for a, b in zip([0] + [c - pos for c in cuts if pos < c < pos + len(e[1])], [c - pos for c in cuts if pos < c < pos + len(e[1])] + [len(e[1])]):
                words.setdefault(sid(pos + a), []).append(e[1][a:b])
            pos += len(e[1])
        elif e[0] in ("fig", "typ"):
            if e[0] == "fig":
                with_fig.add(sid(pos))
            else:
                with_typ.add(sid(pos))
            words.setdefault(sid(pos), []).append(e[1] if e[0] == "fig" else e[1])
            pos += 1
    fps = {i: hashlib.sha1(re.sub(r"\s+", " ", "".join(w)).strip().encode("utf-8")).hexdigest()[:12] for i, w in words.items()}
    if sink is not None:
        sink([fps[i] for i in sorted(fps) if i not in with_fig or i in with_typ])
    cutset, started = set(cuts), set()
    ck = lambda i: f' data-dv-s="{prefix}-{i}" data-dv-fp="{fps[i]}"' if i in fps and (i not in with_fig or i in with_typ) else ""  # noqa: E731
    esc = lambda s: html.escape(s, quote=False)  # noqa: E731
    out, pos = [], 0
    for e in ev:
        k = e[0]
        if k == "open":
            n = e[1]
            out.append("<" + n["tag"] + "".join(f" {a}" if v is None else f' {a}="{v}"' for a, v in n["attrs"]) + ">")
        elif k == "close":
            if not VOID_RE.match(e[1]["tag"]):
                out.append(f"</{e[1]['tag']}>")
        elif k == "raw":
            out.append(e[1])
        elif k == "fig":
            raw = e[1]
            metric, _, spec = raw[1:-1].partition(":")
            i = sid(pos)
            started.add(i)
            out.append(f'<span class="dv-fig" contenteditable="false"{ck(i)} data-ph="{html.escape(raw)}" '
                       f'data-dv-tip="{html.escape(metric.split("!")[0])} · format {html.escape(spec) if spec else "none"}">{esc(e[2])}</span>')
            pos += 1
        elif k == "typ":
            i = sid(pos)
            started.add(i)
            out.append(f'<span class="dv-typed"{ck(i)} data-dv-tip="typed figure: not filled from data">{esc(e[1])}</span>')
            pos += 1
        else:
            s = e[1]
            bounds = [0] + [c - pos for c in cuts if pos < c < pos + len(s)] + [len(s)]
            for a, b in zip(bounds, bounds[1:]):
                seg, i = s[a:b], sid(pos + a)
                if not seg.strip():
                    out.append(esc(seg))
                    continue
                # the span runs from the sentence's first word to its last: spaces inside the sentence stay inside the mark
                last = pos + b in cutset or pos + b == len(vis)
                lead = re.match(r"\s*", seg).group(0) if i not in started else ""
                trail = re.search(r"\s*$", seg).group(0) if last else ""
                started.add(i)
                kind = "dv-w" if i not in with_fig else "dv-f"
                out.append(f'{esc(lead)}<span class="dv-s {kind}"{ck(i)}>{esc(seg[len(lead):len(seg) - len(trail)])}</span>{esc(trail)}')
            pos += len(s)
    return "".join(out)


def dev_unit_attrs(uid, part, mode, ok, text_hint=""):
    if ok:
        return f' data-dv-id="{uid}" data-dv-part="{part}" data-dv-mode="{mode}" data-dv-tip="{part} · click to edit"'
    return f' data-dv-part="{part}" data-dv-tip="{part} · made by code: not editable here, ask for the change by label {part}"'


def project_results(folder: Path, period: list | None = None):
    """The project's results log rows, found by walking up from the report folder to the project's CLAUDE.md: results.md beside
    it, else the latest versions/<period>/results.md. -> (project folder or None, [row dicts]). period (a list) gets the
    versions/<period> folder name of the log read, "" for a log beside the plan."""
    proj = next((p for p in [folder.parent] + list(folder.parent.parents) if (p / "CLAUDE.md").is_file()), None)
    if proj is None:
        return None, []
    f = proj / "results.md"
    if not f.is_file():
        vs = sorted(p for p in (proj / "versions").glob("*/results.md")) if (proj / "versions").is_dir() else []
        f = vs[-1] if vs else None
    if f is None:
        return proj, []
    if period is not None:
        period.append("" if f.parent == proj else f.parent.name)
    rows, head = [], None
    try:
        lines = f.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return proj, []
    for ln in lines:
        if not ln.strip().startswith("|"):
            head = None   # a table ends at the first line that is not a row
            continue
        cells = [c.strip().replace("\\|", "|") for c in re.split(r"(?<!\\)\|", ln.strip().strip("|"))]
        if head is None:
            if "Source" in cells and "Finding" in cells:
                head = cells
            continue
        if set("".join(cells)) <= set("-: "):
            continue
        if len(cells) >= len(head):
            d = dict(zip(head, cells))
            rows.append({"n": d.get("#", ""), "finding": d.get("Finding", ""), "source": d.get("Source", "")})
    return proj, rows


class Dev:
    """Everything dev mode adds to one build: labels, the source card of each piece, and the table of text a save may change."""

    def __init__(self, rep):
        import hashlib
        import secrets
        self.rep, self.units, self.lists, self.n = rep, {}, {}, 0
        self.cards, self.pieces, self.figs, self.outer_figs = {}, [], [], []
        self.files: dict = {}
        self.hashes: dict = {}
        self._list_ok: dict = {}
        self._hashlib = hashlib
        self.build_id = secrets.token_hex(8)
        self.cur_label, self.outer_label = "", ""   # the piece whose words are being marked (for dev-checked.json)
        self.sents: list = []                        # (piece label, fingerprint) of every sentence that can be checked
        self.sent_set: dict = {}                     # piece file -> fingerprints of its sentences that can be checked
        self.piece_file: dict = {}                   # piece label -> its file (dev-checked.json is kept per file)
        self.built = now()
        self.page = ""
        self.tt = ""
        self.ordinal = 0
        per: list = []
        self.proj, self.rows = project_results(ROOT, per)
        self.period = per[0] if per else ""
        self.stamps: dict = {}                       # piece file -> its findings stamp (dev-checked.json)
        self.finds: dict = {}                        # finding number -> its sentence, for the pinned card
        self._ties = None

    # ---- files read once per build
    def read(self, file: str):
        import ast
        if file not in self.files:
            try:
                b = (ROOT / file).read_bytes()
            except OSError:
                b = b""
            self.hashes[file] = self._hashlib.sha256(b).hexdigest()
            tree = None
            if file.endswith(".py"):
                try:
                    tree = ast.parse(b)
                except (SyntaxError, ValueError):
                    tree = None
            self.files[file] = (b, tree)
        return self.files[file]

    def py_find(self, file, var, key=None, index=None):
        import ast
        b, tree = self.read(file)
        if tree is None:
            return None
        stores = [n for n in ast.walk(tree) if isinstance(n, ast.Name) and n.id == var and isinstance(n.ctx, ast.Store)]
        val = None
        for st in tree.body:
            if isinstance(st, ast.Assign) and len(st.targets) == 1 and isinstance(st.targets[0], ast.Name) and st.targets[0].id == var:
                val = st.value
        if val is None or len(stores) != 1:
            return None
        if key is not None:
            if not isinstance(val, ast.Dict):
                return None
            hit = [v for k, v in zip(val.keys, val.values) if isinstance(k, ast.Constant) and k.value == key]
            val = hit[-1] if len(hit) == 1 else None
            if val is None:
                return None
        if index is not None:
            if not isinstance(val, ast.List) or index >= len(val.elts):
                return None
            val = val.elts[index]
        return val

    def _is_str(self, node, raw=None):
        import ast
        return isinstance(node, ast.Constant) and isinstance(node.value, str) and (raw is None or node.value == raw)

    # ---- labels and cards
    def slabel(self, sec) -> str:
        return "S" + re.match(r"s(\d+)_", sec["file"]).group(1)

    def start_piece(self, sec):
        self.figs = []
        self.cur_label = f"{self.slabel(sec)} · {sec['analytic'].replace('_', '-')}"

    def _note_figs(self, marked):
        for m in DEV_SENT_RE.finditer(marked or ""):
            if m.group(1) is not None and (m.group(1), m.group(2)) not in self.figs:
                self.figs.append((m.group(1), m.group(2)))

    def _fig_lines(self) -> str:
        out = []
        for raw, val in self.figs:
            metric, _, spec = raw[1:-1].partition(":")
            out.append(f"{metric.split('!')[0]} · {spec or 'no format'} · now {val}")
        return "\n".join(out)

    def _row_ties(self) -> list:
        """Per results row, in log order: (row, names this report's folder, `python run.py X` arguments, words of the Source
        cell, the number of the finding it checks or None)."""
        if self._ties is None:
            self._ties = []
            if self.proj is not None:
                rel = Path(os.path.relpath(ROOT, self.proj)).as_posix()
                for r in self.rows:
                    src = r["source"].replace("`", "").replace("\\", "/")   # a path written the Windows way names the same files
                    ours = bool(re.search(rf"(^|[\s/:(]){re.escape(rel)}(/|$|[\s:,;)])", src)) or (rel == "." and "run.py" in src)
                    args = re.findall(r"python\s+run\.py\s+([A-Za-z0-9_]+)", src)
                    words = [w.rstrip(".").removesuffix(".py") for w in re.findall(r"[\w.-]+", src.replace("/", " "))]
                    chk = re.match(r"\W*checks\s+finding\s+(\d+)", r["finding"], re.I)
                    self._ties.append((r, ours, args, words, chk.group(1) if chk else None))
        return self._ties

    def findings_of(self, names, wide: bool = False) -> tuple:
        """(rows tied to the piece named by names, rows for the whole report, rows of its findings stamp), each a list of results
        log rows in log order, through the Source cell only. A row starting "Checks finding N" is tied wherever row N is, and
        wherever its own Source cell points. Rows for the whole report (they name the folder and no piece) go into the stamp of
        a wide piece only (the answer box and the texts)."""
        ties = self._row_ties()
        texts = getattr(self.rep, "TEXTS", None)
        every = set(self.section_names or set()) | {f"{n}.html" for n in (texts if isinstance(texts, dict) else {})}
        filelike = lambda n: bool(SECTION_FILE_RE.match(n.removesuffix(".py"))) or n.endswith(".html")  # noqa: E731
        at = {}
        for i, t in enumerate(ties):
            at.setdefault(t[0]["n"], i)

        def hits(t, pool):
            return bool(pool) and t[1] and (any(a in pool for a in t[2]) or any(w in pool and filelike(w) for w in t[3]))

        def checked(i, seen):   # the row this one checks, if it is an earlier row not yet followed
            j = at.get(ties[i][4]) if ties[i][4] else None
            return j if j is not None and j not in seen else None

        def tied(i, pool, seen=frozenset()):
            j = checked(i, seen | {i})
            return hits(ties[i], pool) or (j is not None and tied(j, pool, seen | {i}))

        def general(i, seen=frozenset()):
            if tied(i, every):
                return False
            j = checked(i, seen | {i})
            return (ties[i][1] and not hits(ties[i], every)) or (j is not None and general(j, seen | {i}))
        own = [t[0] for i, t in enumerate(ties) if names and tied(i, names)]
        wide_rows = [t[0] for i, t in enumerate(ties) if general(i)]
        stamp = [t[0] for t in ties if any(t[0] is r for r in own + (wide_rows if wide else []))]
        return own, wide_rows, stamp

    def findings_stamp(self, rows) -> str:
        """A short hash over the results log's period and each row's number and Finding words; "" for no rows."""
        if not rows:
            return ""
        s = self.period + "\n" + "\n".join(f"{r['n']}\t{r['finding']}" for r in rows)
        return self._hashlib.sha1(s.encode("utf-8")).hexdigest()[:12]

    section_names: set = set()

    def card(self, file, head, details, names=None, wide=False) -> dict:
        """A piece's source card: head (Data) and the Findings line on hover; details (File, Library item, Period, Source line,
        Figures, Built) behind "Details" on the pinned card. Works out the piece's findings stamp on the way."""
        own, general, stamp = self.findings_of(names, wide)
        self.stamps[file] = self.findings_stamp(stamp)
        for r in own + general:
            self.finds[r["n"]] = r["finding"]
        details = list(details) + [("Built", self.built)]
        return {"head": [(k, v) for k, v in head if v], "find": {"own": [r["n"] for r in own], "wide": [r["n"] for r in general]},
                "details": [(k, v) for k, v in details if v]}

    def _sink(self):
        return lambda fps: self.sents.extend((self.cur_label, f) for f in fps)

    def pill(self, label: str, card: list) -> str:
        self.cards[label] = card
        return f'<span class="dv-pill" data-dv-label="{html.escape(label)}">{html.escape(label)}</span>'

    def _src_line(self, name) -> str:
        spec = self.rep.SOURCES.get(name)
        if callable(spec):
            return f"{name}: a function in report.py (no file)"
        kept = KEEP_DIR / f"{name}.parquet"
        p = kept if name in self.rep.KEEP and kept.exists() else Path(os.path.normpath(ROOT / str(spec)))
        when = dt.datetime.fromtimestamp(p.stat().st_mtime).strftime("%Y-%m-%d") if p.exists() else "not found"
        return f"{p.name} ({when})"

    def section_pill(self, sec, res, rep, filler, where) -> str:
        label = f"{self.slabel(sec)} · {sec['analytic'].replace('_', '-')}"
        rows = [("File", where), ("Library item", str(sec.get("use") or ""))]
        data = [self._src_line(n) for n in res.get("reads", [])]
        tbl = sec.get("data") or (next(iter(res["tables"]), "") if len(res["tables"]) == 1 else "")
        head = [("Data", ", ".join(data) + (f", table {tbl}" if data and tbl else ""))]
        try:
            per = str(getattr(rep, "PERIOD", "") or "").strip()
            rows.append(("Period", plain_text(filler.fill(per, "PERIOD", [], check=False)) if per else ""))
        except Stop:
            pass
        try:
            rows.append(("Source line", plain_text(filler.fill(sec["basis"], "BASIS", [], check=False)) if sec.get("basis") else ""))
        except Stop:
            pass
        rows.append(("Figures", self._fig_lines()))
        stem = where.split("/")[-1].removesuffix(".py")
        card = self.card(where, head, rows, {sec["analytic"], stem})
        self.pieces.append((label, where))
        return self.pill(label, card)

    def answer_pill(self) -> str:
        """The label of the answer box (A · answer) with its source card."""
        card = self.card("report.py", [], [("File", "report.py"), ("Figures", self._fig_lines())], wide=True)
        self.figs = []
        self.pieces.append(("A · answer", "report.py"))
        return self.pill("A · answer", card)

    def wrap_text(self, t, inner: str) -> str:
        label = f"{self.tt} · {t['name'].replace('_', '-')}"
        file = f"texts/{t['name']}.html"
        card = self.card(file, [], [("File", file), ("Figures", self._fig_lines())], {f"{t['name']}.html"}, wide=True)
        self.figs = self.outer_figs
        self.cur_label = self.outer_label
        self.pieces.append((label, file))
        return f'<div class="dv-host" data-dv-host>{self.pill(label, card)}{inner}</div>'

    def control_html(self, c) -> str:
        label = f"{DEV_TOKEN_F[0]}{c['name']}{DEV_TOKEN_F[1]} · {c['name'].replace('_', '-')}"
        file = f"controls/{c['name']}.html"
        self.pieces.append((label, file))
        item, kind = re.search(r'data-item="([^"]+)"', c["html"]), re.search(r'data-control="([^"]+)"', c["html"])
        vals = len(re.findall(r"\sdata-value=", c["html"]))
        card = [("File", file), ("Name", c["name"]), ("Library item", item.group(1) if item else ""),
                ("Type", kind.group(1) if kind else ""), ("Values", str(vals) if vals else ""), ("Built", self.built)]
        return f'<div class="dv-host" data-dv-host>{self.pill(label, [(k, v) for k, v in card if v])}{c["html"]}</div>'

    # ---- text written in a .py file
    def list_check(self, ref, bullets):
        node = self.py_find(ref["file"], ref["var"], ref["key"])
        import ast
        ok = (bullets is not None and isinstance(node, ast.List) and len(node.elts) == len(bullets)
              and all(self._is_str(e, str(b)) for e, b in zip(node.elts, bullets)))
        self._list_ok[(ref["file"], ref["var"], ref["key"])] = ok

    def py_unit(self, filler, raw: str, ref, index, part):
        """(attributes, inner HTML) of one title, headline or bullet written in a .py file."""
        marked = filler.fill_marked(raw, part)
        self._note_figs(marked)
        node = self.py_find(ref["file"], ref["var"], ref["key"], index)
        ok = self._is_str(node, raw)
        if index is not None:
            ok = ok and self._list_ok.get((ref["file"], ref["var"], ref["key"]), False)
        ok = ok and marked is not None   # a figure that cannot be shown as a chip would be saved as typed words
        self.n += 1
        uid = f"u{self.n}"
        if ok:
            self.units[uid] = {"kind": "py", "file": ref["file"], "var": ref["var"], "key": ref["key"], "index": index, "orig": raw}
        inner = dev_render(dev_nodes(marked), uid, self._sink()) if marked is not None else rich(filler.fill(raw, part, []))
        return dev_unit_attrs(uid, part, "py", ok), inner

    def list_attrs(self, ref, unit_attrs: list) -> str:
        part = f"{ref['part']}.bullets"
        ids = [m.group(1) for a in unit_attrs for m in [re.search(r'data-dv-id="(u\d+)"', a)] if m]
        if len(ids) != len(unit_attrs) or not ids:
            return f' data-dv-part="{part}"'
        self.n += 1
        lid = f"l{self.n}"
        self.lists[lid] = {"kind": "py", "file": ref["file"], "var": ref["var"], "key": ref["key"], "ids": ids}
        return (f' data-dv-list="{lid}" data-dv-part="{part}" data-dv-mode="py" data-dv-max="{ref.get("max") or 0}"'
                f' data-dv-tip="{part} · click a bullet to edit"')

    # ---- text written in a texts/NAME.html file
    def start_text(self, t):
        self.tt = f"{DEV_TOKEN_T[0]}{t['name']}{DEV_TOKEN_T[1]}"
        self.outer_label = self.cur_label
        self.cur_label = f"{self.tt} · {t['name'].replace('_', '-')}"
        self.cur_file = f"texts/{t['name']}.html"
        self.ordinal = 0
        self.outer_figs, self.figs = self.figs, []   # a note inside a section: the section's own figures come back after it
        self.read(self.cur_file)

    def mark_nodes(self, nodes, filler, where, bad: list):
        """The unit's nodes with figures and typed numbers marked and **bold** as <strong>, as render_text shows them.
        bad gets an entry when a text cannot be marked."""
        out = []
        for c in nodes:
            if isinstance(c, str):
                if c.strip():
                    m = filler.fill_marked(html.unescape(c), where)
                    self._note_figs(m)
                    if m is None:
                        bad.append(c)
                    out += dev_nodes(m if m is not None else html.unescape(c))
                else:
                    out.append(c)
            elif is_el(c) and "raw" not in c and c["tag"] not in ("script", "style"):
                c["children"] = self.mark_nodes(c["children"], filler, where, bad)
                out.append(c)
            else:
                out.append(c)
        return out

    def text_unit(self, n, orig, filler, where, label):
        src = plain_text(h_serialize({"tag": "#root", "attrs": [], "children": orig}))
        bad: list = []
        marked = self.mark_nodes(orig, filler, where, bad)
        text = self.read(self.cur_file)[0].decode("utf-8", "replace")
        units = html_units(text)
        k = self.ordinal
        self.ordinal += 1
        # the piece found in the file must be this one: same tag, same words (a list item left unclosed, say, would
        # otherwise shift the count and send a save into the next piece)
        ok = (not bad and k < len(units) and units[k]["tag"] == n["tag"] and "close_end" in units[k]
              and plain_text(text[units[k]["inner_start"]:units[k]["inner_end"]]) == src)
        self.n += 1
        uid = f"u{self.n}"
        part = f"{self.tt}.{label.replace(' ', '-')}"
        if ok:
            self.units[uid] = {"kind": "html", "file": self.cur_file, "ordinal": k, "tag": n["tag"], "label": label}
        n["children"] = [dev_render(marked, uid, self._sink())]
        for a, v in re.findall(r' ([\w-]+)="([^"]*)"', dev_unit_attrs(uid, part, "html", ok)):
            h_set(n, a, v)

    def text_list(self, n):
        lis = [c for c in n["children"] if is_el(c) and c["tag"] == "li"]
        if not lis:
            return
        ids = [h_attr(c, "data-dv-id") for c in lis]
        part = f"{self.tt}.bullets"
        if not all(ids):
            h_set(n, "data-dv-part", part)
            return
        self.n += 1
        lid = f"l{self.n}"
        self.lists[lid] = {"kind": "html", "file": self.cur_file, "ids": ids}
        for a, v in (("data-dv-list", lid), ("data-dv-part", part), ("data-dv-mode", "html"), ("data-dv-tip", f"{part} · click a bullet to edit")):
            h_set(n, a, v)

    # ---- the finished page
    def finish(self, page: str) -> str:
        toks = {}
        for kind, (o, c) in (("T", DEV_TOKEN_T), ("F", DEV_TOKEN_F)):
            names = list(dict.fromkeys(re.findall(re.escape(o) + r"(.*?)" + re.escape(c), page)))
            for i, name in enumerate(names, 1):
                toks[o + name + c] = f"{kind}{i}"
        cards = json.dumps(self.cards, ensure_ascii=False).replace("</", "<\\/")
        base = ROOT.name   # the file as the project sees it; without a project, from the report folder's parent
        if self.proj is not None:
            base = Path(os.path.relpath(ROOT, self.proj)).as_posix()
            base = "" if base == "." else base
        refs = json.dumps({"report": ROOT.name, "files": {l: (base + "/" if base else "") + f for l, f in self.pieces},
                           "finds": self.finds}, ensure_ascii=False).replace("</", "<\\/")
        dev_js = (f'<script>window.__DV = {{token: "__DVTOKEN__", build: "{self.build_id}", checked: __DVCHECKED__}};</script>\n'
                  f'<script type="application/json" id="dv-cards">{cards}</script>\n'
                  f'<script type="application/json" id="dv-refs">{refs}</script>\n<script>\n{DEV_JS}</script>\n')
        page = page.replace("</head>", f'<style id="dev-style">\n{DEV_CSS}</style>\n</head>', 1)
        i = page.rfind("</body>")
        page = page[:i] + dev_js + page[i:] if i >= 0 else page + dev_js
        for t, v in toks.items():
            page = page.replace(t, v)
        self.pieces = [(self._untok(l, toks), f) for l, f in self.pieces]
        self.piece_file = dict(self.pieces)
        for l, f in self.sents:
            file = self.piece_file.get(self._untok(l, toks))
            if file:
                self.sent_set.setdefault(file, set()).add(f)
        return page

    @staticmethod
    def _untok(s, toks):
        for t, v in toks.items():
            s = s.replace(t, v)
        return s


def html_units(text: str) -> list:
    """The text pieces of a texts/NAME.html file that dev mode edits, in order, each with where its words start and end:
    [{tag, open_start, inner_start, inner_end, close_end, parent}]. The same pieces render_text marks."""
    units, stack, pos = [], [], 0
    while True:
        m = TAG_RE.search(text, pos)
        if not m:
            break
        pos = m.end()
        if m.group(0).startswith("<!--"):
            continue
        tag = m.group(2).lower()
        if m.group(1):
            names = [e["tag"] for e in stack]
            if tag in names:
                j = len(names) - 1 - names[::-1].index(tag)
                e = stack[j]
                e["inner_end"], e["close_end"] = m.start(), m.end()
                del stack[j:]
            continue
        raw = m.group(3)
        selfclose = bool(re.search(r"/\s*$", raw))
        node = {"tag": tag, "attrs": _attrs(re.sub(r"/\s*$", "", raw))}
        if tag in ("script", "style"):
            end = text.lower().find(f"</{tag}", pos)
            pos = len(text) if end == -1 else text.find(">", end) + 1
            continue
        if VOID_RE.match(tag) or selfclose:
            continue
        spot = h_attr(node, "data-spot") or ""
        inside = any(e.get("unit") or e.get("chart") for e in stack)
        entry = {"tag": tag, "open_start": m.start(), "inner_start": m.end(), "unit": False,
                 "chart": bool(re.fullmatch(r"chart(-\d+)?", spot)), "parent": stack[-1]["open_start"] if stack else -1}
        if not inside and not entry["chart"] and html_is_unit(tag, spot):
            entry["unit"] = True
            units.append(entry)
        stack.append(entry)
    return units   # a piece never closed has no close_end: it keeps its place in the count and is not editable


# ---- writing a saved text back into its file

def py_string(s: str) -> str:
    return json.dumps(s, ensure_ascii=False)


def _py_spans(b: bytes, node):
    starts, off = [], 0
    for ln in b.splitlines(keepends=True):
        starts.append(off)
        off += len(ln)
    bom = 3 if b.startswith(b"\xef\xbb\xbf") else 0   # the parser's columns on line 1 do not count a BOM
    return (starts[node.lineno - 1] + node.col_offset + (bom if node.lineno == 1 else 0),
            starts[node.end_lineno - 1] + node.end_col_offset + (bom if node.end_lineno == 1 else 0))


def _py_item_span(b: bytes, node):
    """A list item's span with any brackets round it: ("a" "b") is one item, and edits next to it go outside them."""
    s, e = _py_spans(b, node)
    while True:
        ms, me = re.search(rb"\(\s*$", b[:s]), re.match(rb"\s*\)", b[e:])
        if not (ms and me):
            return s, e
        s, e = ms.start(), e + me.end()


def py_edit_text(b: bytes, node, text: str) -> bytes:
    """One string assignment: only the string's own characters change."""
    s, e = _py_spans(b, node)
    return b[:s] + py_string(text).encode("utf-8") + b[e:]


def py_edit_list(b: bytes, lst, items: list) -> bytes:
    """items: the final bullets in order, (original index or None, text). Unchanged bullets, comments and spacing stay as
    written; a changed bullet is replaced, an emptied one's line is removed, a new one gets a line like its neighbour's."""
    elts = lst.elts
    old = [e.value for e in elts]
    kept = [i for i, _ in items if i is not None]
    if kept != sorted(kept) or len(set(kept)) != len(kept):
        raise Stop("the bullets were reordered; nothing saved")
    nl = b"\r\n" if b"\r\n" in b else b"\n"
    spans = [_py_item_span(b, e) for e in elts]
    ls, le = _py_spans(b, lst)
    if not kept:
        lit = "[" + ", ".join(py_string(t) for _, t in items) + "]"
        return b[:ls] + lit.encode("utf-8") + b[le:]

    def line_of(s, e):
        a = b.rfind(b"\n", 0, s) + 1
        z = b.find(b"\n", e)
        z = len(b) if z == -1 else z + 1
        return a, z

    def own_lines(i):
        s, e = spans[i]
        a, z = line_of(s, e)
        return (not b[a:s].strip()) and re.fullmatch(rb"[ \t]*,?[ \t]*(#[^\r\n]*)?\r?\n?", b[e:z]) is not None

    edits, cuts = [], []
    for i in range(len(elts)):
        s, e = spans[i]
        if i not in kept:
            if own_lines(i):
                a, z = line_of(s, e)
                cuts.append([a, z])
            else:
                m = re.match(rb"[ \t]*,[ \t]*", b[e:])
                if m:
                    cuts.append([s, e + m.end()])
                else:
                    pm = re.search(rb",[ \t]*$", b[:s])
                    cuts.append([pm.start() if pm else s, e])
    merged = []   # two removed bullets side by side can claim the same comma: one cut over both
    for c in sorted(cuts):
        if merged and c[0] <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], c[1])
        else:
            merged.append(c)
    edits += [(a, z, b"") for a, z in merged]
    for idx, (i, text) in enumerate(items):
        if i is not None:
            if text != old[i]:
                edits.append((spans[i][0], spans[i][1], py_string(text).encode("utf-8")))
            continue
        prev = next((j for j, _ in reversed(items[:idx]) if j is not None), None)
        lit = py_string(text).encode("utf-8")
        if prev is None:
            nxt = next(j for j, _ in items[idx:] if j is not None)
            s, e = spans[nxt]
            if own_lines(nxt):
                a, _ = line_of(s, e)
                indent = re.match(rb"[ \t]*", b[a:s]).group(0)
                edits.append((a, a, indent + lit + b"," + nl))
            else:
                edits.append((s, s, lit + b", "))
            continue
        s, e = spans[prev]
        if own_lines(prev):
            a, z = line_of(s, e)
            indent = re.match(rb"[ \t]*", b[a:s]).group(0)
            if not re.match(rb"[ \t]*,", b[e:z]):
                edits.append((e, e, b","))
            edits.append((z, z, indent + lit + b"," + nl))
        else:
            edits.append((e, e, b", " + lit))
    for s, e, rep_ in sorted(edits, key=lambda x: (x[0], x[1]), reverse=True):
        b = b[:s] + rep_ + b[e:]
    return b


def html_edit(text: str, units: list, ords: list, new: list, tag: str) -> str:
    """Replace the words of one text piece (new: its new inner HTML), or rewrite a bullet list: ords are the pieces still
    there in order (None for a new bullet), new their HTML. Everything else in the file stays as written."""
    if len(ords) == 1 and ords[0] is not None and len(new) == 1 and tag != "list":
        u = units[ords[0]]
        return text[:u["inner_start"]] + new[0] + text[u["inner_end"]:]
    group = [u for u in units if u["tag"] == "li" and u["parent"] == units[next(o for o in ords if o is not None)]["parent"]] \
        if any(o is not None for o in ords) else []
    if not group or any("close_end" not in u for u in group):
        raise Stop("this list cannot be rewritten here; ask for the change by label")
    for a, z in zip(group, group[1:]):
        if text[a["close_end"]:z["open_start"]].strip():
            raise Stop("this list has other content between its bullets; ask for the change by label")
    sep = text[group[0]["close_end"]:group[1]["open_start"]] if len(group) > 1 else "\n"
    parts = []
    for o, inner in zip(ords, new):
        if o is None:
            parts.append(f"<li>{inner}</li>")
        else:
            u = units[o]
            parts.append(text[u["open_start"]:u["inner_start"]] + inner + text[u["inner_end"]:u["close_end"]])
    return text[:group[0]["open_start"]] + sep.join(parts) + text[group[-1]["close_end"]:]


def dev_check_text(new: str, allowed: set):
    """A saved text must read as a template, and may only hold placeholders that were in the text before."""
    try:
        found = {("{" + f + ("!" + c if c else "") + (":" + sp if sp else "") + "}") for _, f, sp, c in string.Formatter().parse(new) if f}
    except ValueError as e:
        raise Stop(f"the text has a stray brace ({e}); nothing saved")
    extra = found - allowed
    if extra:
        raise Stop(f"the text holds a figure that was not in it before ({', '.join(sorted(extra))}); changing a figure is not a "
                   "dev edit: ask for it by label")


def _placeholders(s: str) -> set:
    try:
        return {("{" + f + ("!" + c if c else "") + (":" + sp if sp else "") + "}") for _, f, sp, c in string.Formatter().parse(s) if f}
    except ValueError:
        return set()


def dev_apply(dev: "Dev", p: dict) -> tuple:
    """A save from the page: -> (file, new bytes). Checks the page is the build the server holds and the file is as it was."""
    import ast
    if p.get("build") != dev.build_id:
        raise Stop("this page is out of date: reload it, then edit again. " + DEV_KEPT)
    if "list" in p:
        lst = dev.lists.get(p["list"])
        if not lst:
            raise Stop("this list is not editable")
        infos = [dev.units[i] for i in lst["ids"]]
        file = lst["file"]
        items = [(i.get("id"), str(i.get("text") or "")) for i in p.get("items") or []]
    else:
        info = dev.units.get(p.get("id"))
        if not info:
            raise Stop("this text is not editable")
        infos, lst, file = [info], None, info["file"]
        items = [(p["id"], str(p.get("text") or ""))]
    for _, t in items:
        if not t.strip():
            raise Stop("an empty text is not saved")
        if "<script" in t.lower() or "<style" in t.lower():
            raise Stop("scripts and styles are not text")
    path = ROOT / file
    cur = path.read_bytes()
    if dev._hashlib.sha256(cur).hexdigest() != dev.hashes.get(file):
        raise Stop(f"{file} changed on disk since this page was built: reload it, then edit again. " + DEV_KEPT)
    allowed = set()
    for i in infos:
        allowed |= _placeholders(i["orig"]) if i["kind"] == "py" else set()
    if infos[0]["kind"] == "html":
        text = cur.decode("utf-8")
        for _, t in items:   # a figure placeholder may only come from this file's own text
            dev_check_text(t, _placeholders(text))
        units = html_units(text)
        if lst is None:
            u = infos[0]
            if units[u["ordinal"]]["tag"] != u["tag"]:
                raise Stop("the file no longer matches this page: reload it")
            return file, html_edit(text, units, [u["ordinal"]], [items[0][1]], u["tag"]).encode("utf-8")
        ords = [dev.units[i]["ordinal"] if i else None for i, _ in items]
        return file, html_edit(text, units, ords, [t for _, t in items], "list").encode("utf-8")
    for _, t in items:
        dev_check_text(t, allowed)
    ref = infos[0]
    tree = ast.parse(cur)
    probe = Dev.__new__(Dev)
    probe.files = {file: (cur, tree)}
    node = Dev.py_find(probe, file, ref["var"], ref["key"])
    if lst is None:
        node = Dev.py_find(probe, file, ref["var"], ref["key"], ref["index"])
        if not (isinstance(node, ast.Constant) and node.value == ref["orig"]):
            raise Stop("the file no longer matches this page: reload it")
        new = py_edit_text(cur, node, items[0][1])
        want = [items[0][1]]
    else:
        if not isinstance(node, ast.List):
            raise Stop("the file no longer matches this page: reload it")
        idx = {u: dev.units[u]["index"] for u in lst["ids"]}
        final = [(idx.get(i) if i else None, t) for i, t in items]
        orig_n = len(lst["ids"])
        if len(final) > max(DEV_MAX_BULLETS, orig_n):
            raise Stop(f"past the limit of {DEV_MAX_BULLETS} bullets: nothing saved")
        new = py_edit_list(cur, node, final)
        want = [t for _, t in final]
    try:
        tree2 = ast.parse(new)
        probe.files = {file: (new, tree2)}
        chk = Dev.py_find(probe, file, ref["var"], ref["key"])
        got = [chk.value] if lst is None and ref["index"] is None else (
            [chk.elts[ref["index"]].value] if lst is None else [e.value for e in chk.elts])
    except (SyntaxError, ValueError, AttributeError, IndexError):
        got = None
    if got != want:
        raise Stop("the text could not be written back safely; nothing saved")
    return file, new


# ---- the server

def dev_page_text(token: str = "") -> tuple:
    """Build the report in dev mode, in memory. -> (Dev, warnings)."""
    sys.modules.pop("_shared", None)
    rep = load_report()
    runner = Runner(rep, load_sections(rep), False)
    dev = Dev(rep)
    dev.section_names = {s["analytic"] for s in rep.SECTIONS} | set(rep.SECTION_IDS)
    _, warns = build(rep, runner, dev)
    return dev, warns


DEV_CHECKED = "dev-checked.json"   # the one file dev mode writes in the report folder:
# {piece file: {"checked": [sentence fingerprints], "findings": "<findings stamp>"}}; a bare list (the earlier shape) means
# "stamp unknown": its checks hold until the next tick on that piece writes it in the new shape


def dev_checked_read(strict: bool = False) -> dict:
    """The checked sentences kept by dev mode, per piece file: {file: {"checked": [...], "findings": stamp, or None when the
    entry is in the earlier shape}}; {} when there is no file. A file not as written here is {}, or, strict (before a write),
    a Stop, so a file damaged by hand or by a merge is never overwritten. Only dev mode reads it."""
    try:
        text = (ROOT / DEV_CHECKED).read_text(encoding="utf-8")
    except FileNotFoundError:
        return {}
    except (OSError, ValueError) as e:
        if strict:
            raise Stop(f"{DEV_CHECKED} cannot be read ({type(e).__name__}): nothing saved")
        return {}
    try:
        d = json.loads(text) if text.strip() else {}
    except ValueError:
        d = None

    def entry(v):
        if isinstance(v, list):
            return {"checked": [f for f in v if isinstance(f, str)], "findings": None}
        if isinstance(v, dict) and isinstance(v.get("checked"), list) and isinstance(v.get("findings", ""), str):
            return {"checked": [f for f in v["checked"] if isinstance(f, str)], "findings": v.get("findings", "")}
        return None
    out = {k: entry(v) for k, v in d.items()} if isinstance(d, dict) else None
    if out is None or not all(isinstance(k, str) and v is not None for k, v in out.items()):
        if strict:
            raise Stop(f"{DEV_CHECKED} is not as dev mode writes it (damaged by hand or by a merge?): fix it or delete it, "
                       "then reload. Nothing saved")
        return {}
    return out


def dev_checked_live(dev: "Dev", file: str, e: dict | None) -> list:
    """The checks of one entry that hold: none when the findings tied to the piece changed since they were made."""
    if not e or (e["findings"] is not None and e["findings"] != dev.stamps.get(file, "")):
        return []
    return e["checked"]


def dev_checked_page(dev: "Dev") -> str:
    """The checked sentences as the page reads them, per piece label: JSON, safe inside a <script>."""
    cur = dev_checked_read()
    out = {label: dev_checked_live(dev, file, cur.get(file)) for label, file in dev.piece_file.items() if file in cur}
    return json.dumps({k: v for k, v in out.items() if v}, ensure_ascii=False).replace("</", "<\\/")


def dev_checked_write(dev: "Dev", cur: dict) -> dict:
    """Write dev-checked.json: entries for sentences no longer on a piece of this build dropped (a piece not in this build keeps
    its entries), an entry in the earlier shape kept in it. -> the checks that hold per piece label, for the page."""
    on_page = set(dev.piece_file.values())
    kept = {}
    for k, e in sorted(cur.items()):
        fps = sorted({f for f in e["checked"] if k not in on_page or f in dev.sent_set.get(k, set())})
        if fps:
            kept[k] = fps if e["findings"] is None else {"checked": fps, "findings": e["findings"]}
    text = json.dumps(kept, indent=2, ensure_ascii=False) + "\n"
    try:
        same = (ROOT / DEV_CHECKED).read_text(encoding="utf-8") == text
    except (OSError, ValueError):
        same = False
    if not same:
        (ROOT / DEV_CHECKED).write_text(text, encoding="utf-8")
    now_ = dev_checked_read()
    return {label: v for label, f in dev.piece_file.items() for v in [dev_checked_live(dev, f, now_.get(f))] if v}


def dev_checked_set(dev: "Dev", piece, fp, on) -> dict:
    """Mark one sentence of a piece (by its label) checked or not and write dev-checked.json, kept per piece file so a text
    renumbered (T1 to T2) keeps its checks. The piece's entry is written with its findings stamp now; checks made before the
    findings tied to it changed are dropped. -> the checks that hold per piece label, for the page."""
    if not (isinstance(piece, str) and isinstance(fp, str) and isinstance(on, bool)):
        raise Stop("not a check request")
    file = dev.piece_file.get(piece)
    if on and (not file or fp not in dev.sent_set.get(file, set())):
        raise Stop("this sentence is not on the current build: reload the page")
    cur = dev_checked_read(strict=True)
    if file:
        live = dev_checked_live(dev, file, cur.get(file))
        cur[file] = {"checked": [f for f in live if f != fp] + ([fp] if on else []), "findings": dev.stamps.get(file, "")}
    return dev_checked_write(dev, cur)


def dev_checked_prune(dev: "Dev"):
    """After a saved edit: drop the checks of sentences no longer on the page, so retyping old words does not bring a check
    back. Nothing is written when there is no file, or it is not as dev mode writes it."""
    try:
        cur = dev_checked_read(strict=True)
    except Stop:
        return
    if cur:
        dev_checked_write(dev, cur)


def dev_signature(dev=None) -> tuple:
    """When and how big each file the page is built from is: the report's own files and the data files it reads."""
    files = [ROOT / "report.py", ROOT / "page.html"] + [p for d in ("sections", "texts", "controls") for p in sorted((ROOT / d).glob("*"))
                                                           if p.is_file()]
    if dev is not None:
        files += [ROOT / str(v) for v in dev.rep.SOURCES.values() if isinstance(v, (str, Path))]
    out = []
    for p in files:
        try:
            st = p.stat()
            out.append((str(p), st.st_mtime_ns, st.st_size))
        except OSError:
            out.append((str(p), None, None))
    return tuple(out)


def dev_about(warning: str, payload: dict, dev: "Dev") -> bool:
    """Is this build warning about the text that was just saved (its file, and its kind of text)?"""
    infos = [dev.units[i] for i in (dev.lists[payload["list"]]["ids"] if "list" in payload else [payload.get("id")]) if i in dev.units]
    for i in infos:
        if i["kind"] == "html":   # warnings name a text's piece: "texts/NAME.html headline: ...", "... bullet 2: ..."
            if f"{i['file']} {i.get('label', '')}" in warning or ("list" in payload and f"{i['file']} bullet" in warning):
                return True
        elif i["file"] == "report.py":
            if "ANSWER" in warning and ("headline" if i["key"] == "headline" else "bullet") in warning:
                return True
        elif i["file"] in warning and ("TITLE" if i["var"] == "TITLE" else "bullet") in warning:
            return True
    return False


def dev_serve(port: int = 0) -> int:
    import http.server
    import secrets
    import threading
    token = secrets.token_hex(16)
    state = {"dev": None, "warns": [], "err": "", "sig": None}
    lock = threading.Lock()

    def rebuild():
        first = state["dev"] is None
        state["sig"] = dev_signature(state["dev"])
        try:
            state["dev"], state["warns"] = dev_page_text()
            state["err"] = ""
            if first:   # the data files are known once the report has been read
                state["sig"] = dev_signature(state["dev"])
        except Stop as e:
            state["err"] = str(e)
        except Exception:   # a traceback in a section file: show it in the page, keep serving
            state["err"] = traceback.format_exc()

    class Handler(http.server.BaseHTTPRequestHandler):
        server_version = "ReportDev"

        def log_message(self, *a):
            pass

        def _ok_host(self) -> bool:
            return self.headers.get("Host", "") in (f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}")

        def _send(self, code, body: bytes, ctype="text/html; charset=utf-8"):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Frame-Options", "DENY")   # no other page can frame it and steer clicks into it
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if not self._ok_host():
                return self._send(403, b"forbidden", "text/plain")
            path = self.path.split("?")[0]
            if path == "/favicon.ico":
                return self._send(204, b"", "image/x-icon")
            if path == "/":
                with lock:
                    if state["dev"] is None or state["sig"] != dev_signature(state["dev"]):
                        rebuild()
                    if state["err"]:
                        msg = html.escape(state["err"])
                        return self._send(200, f"<pre style='font:14px monospace;padding:20px'>STOP: {msg}\n\nFix the file and reload.</pre>".encode())
                    chk = dev_checked_page(state["dev"])
                    return self._send(200, state["dev"].page.replace("__DVTOKEN__", token).replace("__DVCHECKED__", chk).encode("utf-8"))
            f = (ROOT / path.lstrip("/")).resolve()   # files the page links to (a logo, a map): read-only, inside the folder
            ok_ext = f.suffix.lower() in (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".csv", ".js", ".css", ".ico", ".json")
            if ROOT in f.parents and f.is_file() and ok_ext and f.name not in ("report.py", DEV_CHECKED):
                import mimetypes
                return self._send(200, f.read_bytes(), mimetypes.guess_type(f.name)[0] or "application/octet-stream")
            self._send(404, b"not found", "text/plain")

        def do_POST(self):
            if not self._ok_host() or self.path not in ("/save", "/check") or self.headers.get("X-Dev-Token") != token \
                    or self.headers.get("Origin", f"http://127.0.0.1:{self.server.server_port}") not in (
                        f"http://127.0.0.1:{self.server.server_port}", f"http://localhost:{self.server.server_port}"):
                return self._send(403, b'{"ok": false, "error": "not allowed"}', "application/json")
            try:
                n = int(self.headers.get("Content-Length", "0"))
                if n > 200_000:
                    raise Stop("too large")
                p = json.loads(self.rfile.read(n).decode("utf-8"))
            except (ValueError, Stop) as e:
                return self._send(400, json.dumps({"ok": False, "error": f"bad request: {e}"}).encode(), "application/json")
            if self.path == "/check":
                with lock:
                    try:
                        if state["dev"] is None:
                            raise Stop("no build yet: reload the page")
                        out = {"ok": True, "checked": dev_checked_set(state["dev"], p.get("piece"), p.get("fp"), p.get("on"))}
                    except Stop as e:
                        out = {"ok": False, "error": str(e)}
                    except (OSError, AttributeError) as e:
                        out = {"ok": False, "error": f"not saved: {type(e).__name__}: {e}"}
                return self._send(200 if out["ok"] else 400, json.dumps(out).encode(), "application/json")
            with lock:
                try:
                    if state["dev"] is None:
                        raise Stop("no build yet: reload the page")
                    state["dev_prev"] = state["dev"]
                    file, new = dev_apply(state["dev"], p)
                    path = ROOT / file
                    old = path.read_bytes()
                    if new == old:
                        out = {"ok": True, "changed": False, "warnings": []}
                    else:
                        path.write_bytes(new)
                        rebuild()
                        if state["err"]:
                            path.write_bytes(old)
                            err = state["err"]
                            rebuild()
                            raise Stop(f"the build failed after this edit, so it was not kept: {err.splitlines()[-1] if err else ''}")
                        try:
                            dev_checked_prune(state["dev"])
                        except OSError:
                            pass
                        warns = [w if isinstance(w, str) else w[1] for w in state["warns"]]
                        out = {"ok": True, "changed": True, "warnings": [w for w in warns if dev_about(w, p, state["dev_prev"])]}
                except Stop as e:
                    out = {"ok": False, "error": str(e)}
                except Exception as e:   # a malformed request or an unexpected error: the page still gets an answer
                    out = {"ok": False, "error": f"not saved: {type(e).__name__}: {e}"}
            self._send(200 if out["ok"] else 400, json.dumps(out).encode(), "application/json")

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    with lock:
        rebuild()
    for w in state["warns"]:
        print(f"  check: {w if isinstance(w, str) else w[1]}")
    if state["err"]:
        print(f"STOP: {state['err']}\n(serving anyway: fix the file and reload the page)")
    host = f"http://127.0.0.1:{srv.server_port}/"
    print(f"Dev mode: {host}   (Ctrl+C to stop; the only dev file written here is {DEV_CHECKED}, when text is marked checked)", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    srv.server_close()
    return 0


DEV_CSS = r"""
[data-dv-host] { position: relative; }
.dv-pill { position: absolute; top: 2px; right: 2px; z-index: 60; font: 10px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  background: #1f2937; color: #e5e7eb; padding: 2px 6px; border-radius: 3px; opacity: 0; cursor: pointer; white-space: nowrap;
  user-select: none; letter-spacing: 0; text-transform: none; font-weight: 400; }
[data-dv-host]:hover > .dv-pill, [data-dv-host]:focus-within > .dv-pill, .dv-pill:hover, .dv-pill.dv-on { opacity: 1; }
.dv-pill.dv-copied { background: #166534; }
.dv-pill.dv-nocopy, #dv-card .dv-part.dv-nocopy { background: #991b1b; }
.dv-fig { border-bottom: 1px dotted currentColor; background: rgba(22, 163, 74, 0.12); }
.dv-s.dv-f { background: rgba(22, 163, 74, 0.12); }
.dv-s.dv-w { background: rgba(220, 38, 38, 0.13); }
.dv-typed { background: rgba(220, 38, 38, 0.30); border-bottom: 2px solid #dc2626; }
.dv-s.dv-w.dv-c { background: rgba(245, 158, 11, 0.20); }
.dv-typed.dv-c { background: rgba(245, 158, 11, 0.40); border-bottom: 2px solid #f59e0b; }
#dv-tick { position: fixed; z-index: 9100; display: none; width: 18px; height: 18px; padding: 0; border-radius: 3px; border: 1px solid #1f2937;
  background: #fff; color: #1f2937; font: 700 12px/16px system-ui, sans-serif; text-align: center; cursor: pointer; }
#dv-tick.dv-on { background: #f59e0b; border-color: #b45309; color: #fff; }
html.dv-off .dv-pill { display: none; }
html.dv-off .dv-s.dv-w, html.dv-off .dv-typed, html.dv-off .dv-s.dv-f { background: none; border-bottom: 0; }
html.dv-off .dv-fig { border-bottom: 0; background: none; }
html.dv-off #dv-tick { display: none !important; }
[data-dv-id]:not(.dv-editing):hover { outline: 1px dashed rgba(37, 99, 235, .5); outline-offset: 2px; cursor: text; }
.dv-editing { outline: 2px solid #2563eb !important; outline-offset: 3px; cursor: text; }
.dv-editing [contenteditable="true"] { outline: none; }
.dv-editing .dv-fig { background: #e5e7eb; border-bottom: 0; border-radius: 3px; padding: 0 3px; cursor: not-allowed; }
.dv-flash { outline: 3px solid #f59e0b !important; outline-offset: 3px; }
.dv-bar { display: flex; gap: 8px; align-items: center; margin: 8px 0 4px; font: 12px/1.3 system-ui, sans-serif; color: #374151; }
.dv-bar button { font: 600 12px system-ui, sans-serif; padding: 4px 12px; border-radius: 4px; border: 1px solid #1f2937; cursor: pointer; }
.dv-bar .dv-save { background: #1f2937; color: #fff; }
.dv-bar .dv-cancel { background: #fff; color: #1f2937; }
.dv-bar .dv-msg { color: #b91c1c; }
#dv-corner { position: fixed; right: 12px; bottom: 12px; z-index: 9000; display: flex; gap: 10px; align-items: center;
  font: 12px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: #1f2937; color: #e5e7eb; padding: 7px 10px;
  border-radius: 6px; box-shadow: 0 2px 8px rgba(0, 0, 0, .3); }
#dv-corner a, #dv-corner button { color: #e5e7eb; text-decoration: none; cursor: pointer; background: none; border: 0; font: inherit; padding: 0; }
#dv-corner a:hover, #dv-corner button:hover { text-decoration: underline; }
#dv-corner .dv-w-n { background: rgba(220, 38, 38, .55); padding: 2px 6px; border-radius: 3px; }
#dv-corner .dv-t-n { background: rgba(220, 38, 38, .85); padding: 2px 6px; border-radius: 3px; }
#dv-corner .dv-done { background: rgba(22, 163, 74, .80); color: #fff; cursor: default; }
#dv-corner .dv-done:hover, #dv-corner .dv-n0:hover { text-decoration: none; }
#dv-corner .dv-n0 { padding: 2px 6px; cursor: default; }
#dv-tip { position: fixed; z-index: 9500; pointer-events: none; display: none; max-width: 320px; font: 11px/1.35 ui-monospace, Menlo, Consolas, monospace;
  background: #111827; color: #f3f4f6; padding: 4px 8px; border-radius: 4px; }
#dv-card { position: fixed; z-index: 9600; display: none; width: 440px; max-width: calc(100vw - 24px); font: 12px/1.4 ui-monospace, Menlo, Consolas, monospace;
  background: #111827; color: #f3f4f6; padding: 10px 12px; border-radius: 6px; box-shadow: 0 4px 16px rgba(0, 0, 0, .4); pointer-events: none;
  user-select: text; }
#dv-card.dv-pinned { pointer-events: auto; outline: 1px solid #60a5fa; max-height: calc(100vh - 16px); overflow: auto; }
#dv-card .dv-fn { font: inherit; color: #93c5fd; background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline dotted; }
#dv-card .dv-fn.dv-on { color: #fff; text-decoration: underline; }
#dv-card .dv-say { margin: 2px 0 4px 12px; color: #d1d5db; font-size: 11px; font-weight: 400; white-space: pre-wrap; overflow-wrap: anywhere; }
#dv-card .dv-details { margin-top: 6px; }
#dv-card .dv-details summary { cursor: pointer; color: #9ca3af; }
#dv-card .dv-parts { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0 8px; }
#dv-card .dv-part { font: 11px ui-monospace, Menlo, Consolas, monospace; background: #374151; color: #e5e7eb; border: 1px solid #6b7280; border-radius: 3px; padding: 1px 6px; cursor: pointer; }
#dv-card .dv-part:hover { background: #4b5563; }
#dv-card .dv-part.dv-copied { background: #166534; }
#dv-card .dv-ct { font-weight: 700; margin-bottom: 6px; color: #fff; }
#dv-card .dv-cr { display: flex; gap: 8px; margin: 3px 0; }
#dv-card .dv-ck { flex: 0 0 auto; color: #9ca3af; }
#dv-card .dv-cv { flex: 1; white-space: pre-wrap; overflow-wrap: anywhere; }
#dv-toast { position: fixed; left: 12px; bottom: 12px; z-index: 9400; max-width: 520px; font: 12px/1.4 system-ui, sans-serif; background: #111827; color: #f3f4f6;
  padding: 8px 12px; border-radius: 6px; display: none; cursor: pointer; }
#dv-toast .dv-warn { color: #fbbf24; margin-top: 4px; }
"""
DEV_JS = r"""
(function () {
  var DV = window.__DV || {}, R = document.documentElement, CARDS = {};
  try { CARDS = JSON.parse(document.getElementById('dv-cards').textContent); } catch (e) {}
  var REFS = { report: '', files: {} };
  try { REFS = JSON.parse(document.getElementById('dv-refs').textContent); } catch (e) {}
  // what a click copies: "S5.chart · paid-by-month, report <name>, file <path>" (a label alone: "S5 · paid-by-month, ...")
  function refLine(label, part) {
    var tail = label.indexOf(' \u00b7 ') >= 0 ? label.slice(label.indexOf(' \u00b7 ')) : '';
    return (part ? part + tail : label) + ', report ' + REFS.report + ', file ' + (REFS.files[label] || '');
  }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // corner: switch and counts
  var corner = mk('div'); corner.id = 'dv-corner';
  var sw = mk('button'); var nw = mk('a'); var nt = mk('a'); nw.href = '#'; nt.href = '#';
  corner.appendChild(sw); corner.appendChild(nw); corner.appendChild(nt); document.body.appendChild(corner);
  function marksOn() { return !R.classList.contains('dv-off'); }
  function paintSwitch() { sw.textContent = 'Dev marks: ' + (marksOn() ? 'on' : 'off'); }
  sw.onclick = function () {
    R.classList.toggle('dv-off'); try { localStorage.setItem('dv-off', marksOn() ? '' : '1'); } catch (e) {} paintSwitch(); hideCard(true); hideTick();
  };
  try { if (localStorage.getItem('dv-off')) R.classList.add('dv-off'); } catch (e) {}
  paintSwitch();
  // checked sentences: {piece label: [fingerprints]}, kept in dev-checked.json by the dev server
  var CHK = DV.checked || {};
  function pieceOf(e) {
    var h = e.closest('[data-dv-host]'), p = h && h.querySelector('.dv-pill');
    return p ? p.getAttribute('data-dv-label') : '';
  }
  function isChecked(e) { var l = CHK[pieceOf(e)]; return !!l && l.indexOf(e.getAttribute('data-dv-fp')) >= 0; }
  function paintChecked() {
    qa('[data-dv-fp]').forEach(function (e) { e.classList.toggle('dv-c', isChecked(e)); });
  }
  function writtenFirsts(all) {
    var seen = {}, out = [];
    qa('.dv-s.dv-w').forEach(function (e) {
      var k = e.getAttribute('data-dv-s');
      if (!seen[k]) { seen[k] = 1; if (all || !e.classList.contains('dv-c')) out.push(e); }
    });
    return out;
  }
  function typedList(all) { return qa('.dv-typed').filter(function (e) { return all || !e.classList.contains('dv-c'); }); }
  function paintCounts() {
    var w = writtenFirsts(true).length, t = typedList(true).length, wl = writtenFirsts().length, tl = typedList().length;
    // green once there is at least one and every one is checked; a click on a green count does nothing (nothing left to visit)
    // a count of 0 is neutral: the corner's plain text, no red or green
    nw.textContent = w + ' written (' + (w - wl) + ' checked)'; nw.className = !w ? 'dv-n0' : !wl ? 'dv-w-n dv-done' : 'dv-w-n';
    nt.textContent = t + ' typed (' + (t - tl) + ' checked)'; nt.className = !t ? 'dv-n0' : !tl ? 'dv-t-n dv-done' : 'dv-t-n';
  }
  paintChecked();
  var last = { w: -1, t: -1 };
  function jump(kind) {
    var list = (kind === 'w' ? writtenFirsts() : typedList()).filter(function (e) { return e.getClientRects().length; });   // not in a hidden tab or section
    if (!list.length) return;
    if (!marksOn()) { R.classList.remove('dv-off'); try { localStorage.setItem('dv-off', ''); } catch (e) {} paintSwitch(); }
    last[kind] = (last[kind] + 1) % list.length;
    var e = list[last[kind]]; e.scrollIntoView({ block: 'center', behavior: 'smooth' });
    e.classList.add('dv-flash'); setTimeout(function () { e.classList.remove('dv-flash'); }, 1200);
  }
  nw.onclick = function (ev) { ev.preventDefault(); jump('w'); };
  nt.onclick = function (ev) { ev.preventDefault(); jump('t'); };
  paintCounts();

  // part names and figure notes on hover
  var tip = mk('div'); tip.id = 'dv-tip'; document.body.appendChild(tip);
  // the source card
  var card = mk('div'); card.id = 'dv-card'; document.body.appendChild(card);
  var pinned = null;
  function cardRow(k, v) {
    var row = mk('div', 'dv-cr'); row.appendChild(mk('div', 'dv-ck', k + ':')); var cv = mk('div', 'dv-cv'); if (v != null) cv.textContent = v; row.appendChild(cv); return row;
  }
  // a section, text or answer box: {head: Data, find: {own, wide}, details}; a control's card is a plain list of rows
  function fillCard(label, parts) {
    var c = CARDS[label] || [], full = !Array.isArray(c);
    card.textContent = '';
    card.appendChild(mk('div', 'dv-ct', label));
    if (!full) { if (parts) partButtons(label); c.forEach(function (r) { card.appendChild(cardRow(r[0], r[1])); }); return; }
    (c.head || []).forEach(function (r) { card.appendChild(cardRow(r[0], r[1])); });
    var f = c.find || {}, own = f.own || [], wide = f.wide || [];
    if (own.length || wide.length) {
      var fr = cardRow('Findings'), cv = fr.lastChild, says = mk('div', 'dv-says');
      card.appendChild(fr);
      var add = function (n) {
        if (!parts) { cv.appendChild(document.createTextNode(n)); return; }
        var b = mk('button', 'dv-fn', n); b.type = 'button'; b.title = 'Show finding ' + n;
        b.onclick = function () {   // a click shows the row's sentence under the line; a second click hides it
          var open = says.querySelector('[data-n="' + n + '"]');
          if (open) open.remove();
          else { var s = mk('div', 'dv-say', 'finding ' + n + ': ' + ((REFS.finds || {})[n] || '')); s.setAttribute('data-n', n); says.appendChild(s); }
          b.classList.toggle('dv-on', !open); fitCard();
        };
        cv.appendChild(b);
      };
      own.forEach(function (n, i) { if (i) cv.appendChild(document.createTextNode(', ')); add(n); });
      if (wide.length) {
        cv.appendChild(document.createTextNode((own.length ? '; ' : '') + 'whole report: '));
        wide.forEach(function (n, i) { if (i) cv.appendChild(document.createTextNode(', ')); add(n); });
      }
      if (parts) card.appendChild(says);
    }
    if (!parts) return;
    partButtons(label);
    if ((c.details || []).length) {
      var d = mk('details', 'dv-details'); d.appendChild(mk('summary', null, 'Details'));
      c.details.forEach(function (r) { d.appendChild(cardRow(r[0], r[1])); });
      d.addEventListener('toggle', fitCard); card.appendChild(d);
    }
  }
  function fitCard() {   // a pinned card that grew (Details opened, a finding shown) moves up to stay on screen
    var r = card.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) card.style.top = Math.max(8, innerHeight - 8 - r.height) + 'px';
  }
  function partButtons(label) {   // the piece's parts as buttons, each copying the reference line for that part
    var host = (qa('.dv-pill').filter(function (p) { return p.getAttribute('data-dv-label') === label; })[0] || {}).parentNode, seen = {}, row = mk('div', 'dv-parts');
    qa('[data-dv-part]', host).forEach(function (e) {
      var n = e.getAttribute('data-dv-part');
      if (e.closest('[data-dv-host]') !== host || seen[n]) return;
      seen[n] = 1;
      var b = mk('button', 'dv-part', n.indexOf(label.split(' ')[0] + '.') === 0 ? n.slice(label.split(' ')[0].length + 1) : n); b.type = 'button'; b.title = 'Copy ' + n;
      b.onclick = function () { copyText(refLine(label, n), b); };
      row.appendChild(b);
    });
    if (row.childNodes.length) card.appendChild(row);
  }
  function placeCard(x, y) {
    var w = card.offsetWidth, h = card.offsetHeight;
    var l = x + 14, t = y + 14;
    if (l + w > innerWidth - 8) l = Math.max(8, x - w - 14);
    if (t + h > innerHeight - 8) t = Math.max(8, y - h - 14);
    card.style.left = l + 'px'; card.style.top = t + 'px';
  }
  function showCard(label, x, y) { fillCard(label); card.style.display = 'block'; placeCard(x, y); }
  function hideCard(force) {
    if (pinned && !force) return;
    pinned = null; card.classList.remove('dv-pinned'); card.style.display = 'none';
    qa('.dv-pill.dv-on').forEach(function (p) { p.classList.remove('dv-on'); });   // a label stays shown only while its card is pinned
  }
  function copyText(t, pill) {
    function done(copied) {
      if (!pill) return;
      if (pill.dvText == null) { pill.dvText = pill.textContent; pill.style.minWidth = pill.offsetWidth + 'px'; }   // same size: a second click lands on it, not on the text under it
      clearTimeout(pill.dvTimer); pill.classList.add(copied ? 'dv-copied' : 'dv-nocopy'); pill.textContent = copied ? 'copied' : 'not copied';
      pill.dvTimer = setTimeout(function () {
        pill.classList.remove('dv-copied', 'dv-nocopy'); pill.textContent = pill.dvText; pill.style.minWidth = ''; pill.dvText = null;
      }, copied ? 700 : 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { done(true); }, fallback); } else fallback();
    function fallback() {
      var ta = mk('textarea'), copied = false; ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      try { copied = document.execCommand('copy'); } catch (e) {} ta.remove(); done(copied);
    }
  }
  function toastErr(msg) {
    var old = document.getElementById('dv-toast'); if (old) old.remove();
    var t = mk('div'); t.id = 'dv-toast'; t.appendChild(mk('div', 'dv-warn', msg)); t.onclick = function () { t.remove(); }; document.body.appendChild(t); t.style.display = 'block';
  }
  // the tick: one floating button, moved to the end of the sentence under the mouse (it never takes room on the page)
  var tick = mk('button', null, '\u2713'); tick.id = 'dv-tick'; tick.type = 'button'; document.body.appendChild(tick);
  var tickKey = null, tickOff = null;
  function keepTick() { clearTimeout(tickOff); tickOff = null; }
  function hideTick() { keepTick(); tick.style.display = 'none'; tickKey = null; }
  function showTick(el) {
    var k = el.getAttribute('data-dv-s'), g = qa('[data-dv-s="' + k + '"]'), rs = g[g.length - 1].getClientRects();
    if (!rs.length) { hideTick(); return; }
    var r = rs[rs.length - 1];
    keepTick(); tickKey = k; tick.classList.toggle('dv-on', isChecked(el)); tick.title = isChecked(el) ? 'Checked: click to uncheck' : 'Mark as checked';
    // it overlaps the sentence's last 2px, so the mouse goes from the words onto it without crossing a gap
    tick.style.display = 'block'; tick.style.left = Math.min(r.right - 2, innerWidth - 22) + 'px'; tick.style.top = (r.top + r.height / 2 - 9) + 'px';
  }
  function toggleCheck() {
    var el = tickKey && qa('[data-dv-s="' + tickKey + '"]')[0]; if (!el) return;
    var on = !isChecked(el);
    fetch('/check', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dev-Token': DV.token },
                      body: JSON.stringify({ piece: pieceOf(el), fp: el.getAttribute('data-dv-fp'), on: on }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j.ok) { toastErr(j.error || 'Not saved.'); return; }
        CHK = j.checked || {}; paintChecked(); paintCounts(); showTick(el);
      })
      .catch(function (e) { toastErr('Not saved: ' + e); });
  }
  tick.onmousedown = function (e) { e.preventDefault(); };
  window.addEventListener('scroll', hideTick, true); window.addEventListener('resize', hideTick);
  document.addEventListener('mousemove', function (e) {
    if (e.target === tick) keepTick();
    else {
      var sn = e.target.closest && e.target.closest('[data-dv-s]');
      if (sn && marksOn() && !cur) { if (tickKey !== sn.getAttribute('data-dv-s')) showTick(sn); else keepTick(); }
      else if (tickKey && marksOn() && !cur) { if (!tickOff) tickOff = setTimeout(hideTick, 250); }   // a short grace on the way to the tick
      else hideTick();
    }
    var pill = e.target.closest && e.target.closest('.dv-pill');
    if (pill && marksOn()) {
      tip.style.display = 'none';
      if (!pinned) { var lb = pill.getAttribute('data-dv-label'); if (card.style.display !== 'block' || card.getAttribute('data-l') !== lb) { card.setAttribute('data-l', lb); showCard(lb, e.clientX, e.clientY); } else placeCard(e.clientX, e.clientY); }
      return;
    }
    if (!pinned && card.style.display === 'block' && !(e.target.closest && e.target.closest('#dv-card'))) hideCard();
    var t = marksOn() && e.target.closest && e.target.closest('[data-dv-tip], [data-dv-part]');   // the innermost named part
    if (!t || cur) { tip.style.display = 'none'; return; }
    tip.textContent = t.getAttribute('data-dv-tip') || t.getAttribute('data-dv-part'); tip.style.display = 'block';
    tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (e.clientY + 16) + 'px';
  });

  // editing
  var cur = null;
  function esc(s, htmlMode) {
    s = s.replace(/ /g, ' ');
    if (htmlMode) s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return s.replace(/\{/g, '{{').replace(/\}/g, '}}');
  }
  function ser(node, mode) {
    var out = '';
    Array.prototype.forEach.call(node.childNodes, function (c) {
      if (c.nodeType === 3) { out += esc(c.nodeValue, mode === 'html'); return; }
      if (c.nodeType !== 1) return;
      if (c.classList.contains('dv-fig')) { out += c.getAttribute('data-ph'); return; }
      var tag = c.tagName.toLowerCase(), orig = c.hasAttribute('data-dv-o');
      var empty = /^(br|img|wbr|hr)$/.test(tag);
      if (empty && !(orig && mode === 'html')) return;
      var inner = empty ? '' : ser(c, mode);
      if (c.classList.contains('dv-s') || c.classList.contains('dv-typed')) { out += inner; return; }
      if (c.hasAttribute('data-dv-md') || ((tag === 'b' || tag === 'strong') && (mode === 'py' || !orig))) { out += inner.trim() ? '**' + inner + '**' : inner; return; }
      if (orig && mode === 'html') {
        var at = '';
        Array.prototype.forEach.call(c.attributes, function (a) {
          if (a.name.indexOf('data-dv') === 0 || a.name === 'contenteditable' || a.name === 'spellcheck') return;
          at += ' ' + a.name + '="' + a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"';
        });
        out += '<' + tag + at + '>' + (empty ? '' : inner + '</' + tag + '>'); return;
      }
      out += inner;
    });
    return out;
  }
  function modeOf(unit) { return unit.getAttribute('data-dv-mode') || 'py'; }
  function setEditable(e, on) { if (on) e.setAttribute('contenteditable', 'true'); else e.removeAttribute('contenteditable'); }
  function startEdit(target, x, y) {
    if (cur) return;
    var li = target.closest('li[data-dv-id]'), list = li && li.closest('[data-dv-list]');
    var unit = list || target.closest('[data-dv-id]');
    if (!unit) return;
    var mode = unit.getAttribute('data-dv-mode') || (li && li.getAttribute('data-dv-mode')) || 'py';
    var lis = list ? qa(':scope > li', unit) : [unit];
    cur = { unit: unit, list: !!list, saved: unit.innerHTML, mode: mode, count: lis.length };
    unit.classList.add('dv-editing'); tip.style.display = 'none'; hideTick();
    lis.forEach(function (e) {
      qa('*', e).forEach(function (x) {
        if (!x.classList.contains('dv-s') && !x.classList.contains('dv-typed') && !x.classList.contains('dv-fig') && !x.hasAttribute('data-dv-md')) x.setAttribute('data-dv-o', '1');
        if (x.classList.contains('dv-fig')) x.setAttribute('contenteditable', 'false');
      });
      setEditable(e, true); e.spellcheck = false;
    });
    cur.base = snapshot();
    var bar = mk('div', 'dv-bar'), sv = mk('button', 'dv-save', 'Save'), cn = mk('button', 'dv-cancel', 'Cancel'), hint = mk('span', null, 'Ctrl+Enter saves, Esc cancels' + (list ? ', Enter adds a bullet' : ''));
    cur.msg = mk('span', 'dv-msg'); bar.appendChild(sv); bar.appendChild(cn); bar.appendChild(hint); bar.appendChild(cur.msg);
    sv.onmousedown = function (e) { e.preventDefault(); }; cn.onmousedown = function (e) { e.preventDefault(); };
    sv.onclick = save; cn.onclick = cancel;
    unit.parentNode.insertBefore(bar, unit.nextSibling); cur.bar = bar;
    (lis.indexOf(li) >= 0 ? li : lis[0]).focus();
    var r = x != null && document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;   // the caret where the click was
    if (r && unit.contains(r.startContainer)) { var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  }
  function items() {
    if (!cur.list) return [{ id: cur.unit.getAttribute('data-dv-id'), text: clean(ser(cur.unit, cur.mode).trim()) }];
    return qa(':scope > li', cur.unit).map(function (l) { return { id: l.getAttribute('data-dv-id') || null, text: clean(ser(l, cur.mode).trim()) }; });
  }
  function clean(t) { return t.replace(/\*\*\*\*/g, ''); }   // adjacent bold runs merge, an empty one goes: never ****
  function snapshot() { return JSON.stringify(items()); }
  function endEdit(restore) {
    var u = cur.unit;
    if (restore) u.innerHTML = cur.saved;
    qa('li', u).concat([u]).forEach(function (e) { setEditable(e, false); e.removeAttribute('spellcheck'); });
    qa('[data-dv-o]', u).forEach(function (x) { x.removeAttribute('data-dv-o'); });
    u.classList.remove('dv-editing'); cur.bar.remove(); cur = null; paintCounts();
  }
  function cancel() { if (cur) endEdit(true); }
  function save() {
    if (!cur) return;
    var its = items();
    if (snapshot() === cur.base) { endEdit(true); return; }
    var max = +cur.unit.getAttribute('data-dv-max') || 0, kept = its.filter(function (i) { return i.text; });
    if (cur.list && max && kept.length > max && kept.length > cur.count) { cur.msg.textContent = 'Past the limit of ' + max + ' bullets: nothing saved.'; return; }
    var body = { build: DV.build };
    if (cur.list) { body.list = cur.unit.getAttribute('data-dv-list'); body.items = kept; }
    else { body.id = its[0].id; body.text = its[0].text; if (!body.text) { cur.msg.textContent = 'The text is empty: nothing saved.'; return; } }
    cur.msg.textContent = 'Saving...'; cur.msg.style.color = '#374151';
    fetch('/save', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dev-Token': DV.token }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j.ok) { cur.msg.style.color = '#b91c1c'; cur.msg.textContent = j.error || 'Not saved.'; return; }
        var host = cur.unit.closest('[data-label][id]');   // its tab, in a tabbed page
        try { sessionStorage.setItem('dv-after', JSON.stringify({ y: window.scrollY, sec: host ? host.id : '', warns: j.warnings || [] })); } catch (e) {}
        location.reload();
      })
      .catch(function (e) { cur.msg.style.color = '#b91c1c'; cur.msg.textContent = 'Not saved: ' + e; });
  }
  document.addEventListener('keydown', function (e) {
    if (!cur) return;
    if (e.key === 'Escape') { e.preventDefault(); cancel(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { save(); return; }
      if (cur.list) {
        var li = e.target.closest('li'); if (!li) return;
        var n = mk('li'); n.className = li.className; n.setAttribute('contenteditable', 'true'); n.setAttribute('data-dv-new', '1');
        n.setAttribute('data-dv-mode', li.getAttribute('data-dv-mode') || 'py');
        li.parentNode.insertBefore(n, li.nextSibling); n.focus();
      }
      return;
    }
    if (e.key === 'Backspace' && cur.list) {
      var l = e.target.closest && e.target.closest('li');
      if (l && !l.textContent.trim() && !l.querySelector('.dv-fig') && qa(':scope > li', cur.unit).length > 1) {
        e.preventDefault(); var p = l.previousElementSibling || l.nextElementSibling; l.remove(); if (p) { p.focus(); var r = document.createRange(); r.selectNodeContents(p); r.collapse(false); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      }
    }
  }, true);
  // cut, copy and paste: a figure chip stays a chip when it is pasted back into the text it came from
  var clip = null;
  function editRange() {
    var s = getSelection();
    return cur && s.rangeCount && !s.isCollapsed && cur.unit.contains(s.getRangeAt(0).commonAncestorContainer) ? s.getRangeAt(0) : null;
  }
  function onCopy(e) {
    var r = editRange(); if (!r) return;
    var box = mk('div'); box.appendChild(r.cloneContents());
    var parts = [];
    (function walk(n) {
      Array.prototype.forEach.call(n.childNodes, function (c) {
        if (c.nodeType === 3) parts.push(c.nodeValue);
        else if (c.nodeType === 1 && c.classList.contains('dv-fig')) parts.push(c.cloneNode(true));
        else if (c.nodeType === 1) walk(c);
      });
    })(box);
    var text = box.textContent.replace(/\s+/g, ' ');
    clip = { unit: cur.unit, text: text, parts: parts };
    e.clipboardData.setData('text/plain', text); e.preventDefault();
    if (e.type === 'cut') { r.deleteContents(); }
  }
  document.addEventListener('copy', onCopy); document.addEventListener('cut', onCopy);
  document.addEventListener('paste', function (e) {
    if (!cur) return; e.preventDefault();
    var t = (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s+/g, ' ');
    var s = getSelection();
    if (clip && clip.unit === cur.unit && t === clip.text && s.rangeCount && cur.unit.contains(s.getRangeAt(0).startContainer)) {
      var r = s.getRangeAt(0), frag = document.createDocumentFragment(), last = null;
      r.deleteContents();
      clip.parts.forEach(function (p) { last = typeof p === 'string' ? document.createTextNode(p) : p.cloneNode(true); frag.appendChild(last); });
      r.insertNode(frag);
      if (last) { r.setStartAfter(last); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
      return;
    }
    document.execCommand('insertText', false, t);
  });
  document.addEventListener('input', function () { if (cur) { cur.msg.textContent = ''; } });
  document.addEventListener('click', function (e) {
    var pill = e.target.closest && e.target.closest('.dv-pill');
    if (pill) {
      var lb = pill.getAttribute('data-dv-label'); copyText(refLine(lb), pill);
      qa('.dv-pill.dv-on').forEach(function (p) { p.classList.remove('dv-on'); }); pill.classList.add('dv-on'); pinned = lb; fillCard(lb, true); card.style.display = 'block'; card.classList.add('dv-pinned'); card.setAttribute('data-l', lb); placeCard(e.clientX, e.clientY);
      e.stopPropagation(); return;
    }
    if (pinned && !(e.target.closest && e.target.closest('#dv-card'))) hideCard(true);
    if (e.target === tick) { e.preventDefault(); e.stopPropagation(); toggleCheck(); return; }
    if (cur || (e.target.closest && e.target.closest('#dv-corner, .dv-bar, #dv-toast'))) return;
    if (e.target.closest && e.target.closest('[data-dv-id]')) { e.preventDefault(); startEdit(e.target, e.clientX, e.clientY); }
  }, true);

  // after a save: same place, and the build's warnings about the text
  var st = null;
  try { st = JSON.parse(sessionStorage.getItem('dv-after') || 'null'); sessionStorage.removeItem('dv-after'); } catch (e) {}
  if (st) {
    var toast = mk('div'); toast.id = 'dv-toast'; toast.appendChild(mk('div', null, 'Saved, rebuilt.'));
    (st.warns || []).forEach(function (w) { toast.appendChild(mk('div', 'dv-warn', 'check: ' + w)); });
    toast.onclick = function () { toast.remove(); }; document.body.appendChild(toast); toast.style.display = 'block';
    if (!(st.warns || []).length) setTimeout(function () { toast.remove(); }, 4000);
    var sec = st.sec && document.getElementById(st.sec);   // a tabbed page opens the edited section's tab again
    if (sec) { try { history.replaceState(null, '', '#' + st.sec); } catch (e) {} }
    var back = function () { window.scrollTo(0, st.y || 0); };
    back(); window.addEventListener('load', function () {
      if (sec && !sec.getClientRects().length) {
        if (location.hash === '#' + st.sec) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#' + st.sec;
      }
      back(); setTimeout(back, 300);
    });
  }
})();
"""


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
BROWSER_GLOBS = ["/opt/pw-browsers/chromium-*/chrome-linux*/chrome", "~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome"]   # Playwright's Chromium
BROWSER_NAMES = ["google-chrome", "google-chrome-stable", "chrome", "chromium", "chromium-browser",
                 "msedge", "microsoft-edge", "microsoft-edge-stable"]
# Put first in a copy of the page that only the screenshot reads: console errors, uncaught errors and files that did not
# load (a script, a style sheet, an image, the chart library from the internet), written on <html> for --dump-dom.
PAGE_RECORDER = """<script>(function () {
  var r = document.documentElement;
  function add(k, s) { s = String(s).replace(/\\s+/g, ' ').slice(0, 240); var v = r.getAttribute(k) || '';
    if ((' | ' + v).indexOf(' | ' + s + ' | ') === -1) r.setAttribute(k, v + s + ' | '); }
  var ce = console.error;
  console.error = function () { try { add('data-shot-console', Array.prototype.map.call(arguments, function (a) {
    return a && a.message ? a.message : String(a); }).join(' ')); } catch (e) {} return ce.apply(console, arguments); };
  window.addEventListener('error', function (e) { var t = e.target;
    if (t && t !== window && (t.src || t.href)) add('data-shot-failed', t.src || t.href);
    else add('data-shot-console', e.message || 'error'); }, true);
  window.addEventListener('unhandledrejection', function (e) {
    add('data-shot-console', 'unhandled: ' + (e.reason && e.reason.message || e.reason)); });
})();</script>"""


def screenshot(rep, args: list, dev: bool = False) -> int:
    """shot [OUT.png]: the built report as a PNG, via headless Chrome (then Edge, when a browser writes no picture);
    the page's console errors and failed requests are printed as check: lines. dev: the dev page (labels and marks), built in
    memory, instead of the report file."""
    import shutil
    import subprocess
    import tempfile
    page = ROOT / f"{ROOT.name}.html"
    dev_text = ""
    if dev:
        d = dev_page_text()[0]
        dev_text = d.page.replace("__DVTOKEN__", "").replace("__DVCHECKED__", dev_checked_page(d))
    elif not page.exists():
        raise Stop(f"{page.name} is not built yet. Run `python run.py report` first")
    found = []
    import glob
    more = [Path(g) for pat in BROWSER_GLOBS for g in sorted(glob.glob(os.path.expanduser(pat)))]
    for p in [Path(b).expanduser() for b in BROWSERS] + [Path(w) for w in (shutil.which(n) for n in BROWSER_NAMES) if w] + more:
        if p.is_file() and p.resolve() not in [f.resolve() for f in found]:
            found.append(p)
    if not found:
        raise Stop("no Chrome or Edge found (looked in the standard Windows, macOS and Linux install "
                   f"folders and on the path for {', '.join(BROWSER_NAMES)}). Open {page.name} by hand")
    given = args[0] if args else ""
    if sys.platform == "win32":
        given = re.sub(r"^/([a-zA-Z])/", r"\1:/", given)          # /c/... from Git Bash
    out = Path(given) if given else Path(tempfile.gettempdir()) / "report-shots" / f"{ROOT.name}{'_dev' if dev else ''}_shot.png"   # never kept with the report
    out.parent.mkdir(parents=True, exist_ok=True)
    out = out.resolve()
    work = Path(tempfile.mkdtemp(prefix="report-shot-"))
    # the copy that is read for height and errors: the report's own folder as its base, the recorder first in <head>
    probe = work / "probe.html"
    text = dev_text if dev else page.read_text(encoding="utf-8")
    probe.write_text(re.sub(r"<head[^>]*>", lambda m: f'{m.group(0)}\n<base href="{ROOT.as_uri()}/">\n{PAGE_RECORDER}', text, count=1),
                     encoding="utf-8")
    shown = page
    if dev:   # the dev page lives only here, in the temporary folder
        shown = work / "dev-page.html"
        shown.write_text(re.sub(r"<head[^>]*>", lambda m: f'{m.group(0)}\n<base href="{ROOT.as_uri()}/">', text, count=1), encoding="utf-8")
    tried, dom, used = [], "", None
    try:
        for b in found:
            out.unlink(missing_ok=True)
            base = [str(b), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
                    f"--user-data-dir={work / ('profile-' + str(len(tried)))}", "--virtual-time-budget=8000"]
            if hasattr(os, "geteuid") and os.geteuid() == 0:   # Chromium refuses to start as root on Linux without this
                base.append("--no-sandbox")
            try:   # first the page's own height (page.html writes it on <html>), then the picture at that height
                dom = subprocess.run(base + ["--window-size=1280,900", "--dump-dom", probe.as_uri() + "#shot"],
                                     capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120).stdout or ""
                m = re.search(r'data-height="(\d+)"', dom)
                height = int(m.group(1)) + 4 if m else 750 + 600 * len(rep.SECTIONS)
                subprocess.run(base + [f"--window-size=1280,{min(height, 16000)}", f"--screenshot={out}",
                                       shown.as_uri() + "#shot"], capture_output=True, timeout=120)   # every animation in its end state
            except (OSError, subprocess.TimeoutExpired) as e:
                tried.append(f"{b.name}: {e}")
                continue
            if out.exists():
                used = b
                break
            tried.append(f"{b.name}: ran but wrote no picture")
    finally:
        shutil.rmtree(work, ignore_errors=True)
    if not used:
        raise Stop(f"no browser wrote a screenshot to {out} ({'; '.join(tried)}). Open {page.name} by hand")
    print(f"Screenshot: {out}" + (f"  ({used.name}; {'; '.join(tried)})" if tried else ""))
    attr = lambda k: [x.strip() for x in html.unescape((re.search(rf'{k}="([^"]*)"', dom) or [None, ""])[1]).split(" | ") if x.strip()]  # noqa: E731
    errors = list(dict.fromkeys(attr("data-errors") + attr("data-shot-console")))
    failed = attr("data-shot-failed")
    if not dom:
        print("  check: page errors: not read (the browser gave back no page)")
    elif not errors and not failed:
        print("  check: page errors: none")
    for e in errors:
        print(f"  check: page error: {e}")
    for f in failed:
        print(f"  check: failed request: {f}" + (" (no internet? the chart library loads from it)" if f.startswith("http") else ""))
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("what", nargs="*", help="nothing, analytic names, report, list, add-section, theme, shot or data")
    ap.add_argument("--refresh", action="store_true", help="pull sources listed in KEEP again")
    ap.add_argument("--json", action="store_true", help="with data: JSON instead of CSV")
    ap.add_argument("--out", help="with data: write to this file instead of printing")
    ap.add_argument("--rows", type=int, default=3, help="with NAME: table rows to print")
    for opt in ("--use", "--own", "--source", "--agg", "--by", "--desc", "--library"):
        ap.add_argument(opt, help="with add-section (--library also with theme)")
    ap.add_argument("--slot", action="append", help="with add-section: SLOT=COLUMN or SLOT=COL1,COL2")
    ap.add_argument("--where", action="append", help="with add-section: col=value, col>=value or col<=value")
    ap.add_argument("--bullets", type=int, default=2, help="with add-section: 0 to 3")
    ap.add_argument("--period", help="with add-section: month (default), quarter or year for a date column")
    ap.add_argument("--top", type=int, help="with add-section: keep the N largest groups")
    ap.add_argument("--compare", help="with add-section: COL=A,B, two periods or groups side by side")
    ap.add_argument("--after", help="with add-section: put it after section N (default last); "
                                    "with add-text: the section it closes (file id, name or number)")
    ap.add_argument("--dev", action="store_true", help="with shot: picture the dev page (labels and marks)")
    ap.add_argument("--port", type=int, default=0, help="with dev: the port to serve on (default: a free one)")
    ap.add_argument("--in", dest="in_section", help="with add-control, add-text: the section it goes in (file id, name or number)")
    ap.add_argument("--under-masthead", action="store_true", help="with add-control, add-text: under the masthead (the default)")
    args = ap.parse_args(argv)
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    try:
        rep = load_report()
        what = args.what
        if what[:1] == ["theme"]:
            return set_theme(rep, what[1] if len(what) > 1 else "", args.library)
        if what[:1] == ["masthead"]:
            return set_masthead(rep, what[1] if len(what) > 1 else "", args.library)
        if what[:1] == ["shell"]:
            return set_shell(rep, what[1] if len(what) > 1 else "", args.library)
        if what[:1] == ["add-control"]:
            return add_control(rep, what[1:], args)
        if what == ["dev"]:
            return dev_serve(args.port)
        runner = Runner(rep, load_sections(rep), args.refresh)
        if what == ["list"]:
            return inventory(rep, runner)
        if what[:1] == ["_check"] and len(what) == 2:
            return check_section(rep, runner, what[1])
        if what[:1] == ["add-section"]:
            return add_section(rep, runner, what[1:], args)
        if what[:1] == ["add-text"]:
            return add_text(rep, runner, what[1:], args)
        if what[:1] == ["show"]:
            return show_item(rep, runner, what[1:], args)
        if what[:1] == ["shot"]:
            return screenshot(rep, what[1:], args.dev)
        if what[:1] == ["data"]:
            return export_data(runner, what[1:], args.json, args.out)
        if what == ["report"]:
            out, warns = build(rep, runner)
            print(f"Report: {out}")
            for w in warns:   # a ("supported", ...) pair: a word that needs evidence, listed after the rest
                if not isinstance(w, tuple):
                    print(f"  check: {w}")
            for w in warns:
                if isinstance(w, tuple):
                    print(f"  check this is supported: {w[1]}")
            return 0
        names = what or list(runner.analytics)
        for n in names:
            print_result(runner.run(n), args.rows)
        print("\nNothing saved. The report is `python run.py report`.")
        return 0
    except Stop as e:
        print(f"STOP: {e}")
        return 2


if __name__ == "__main__":
    sys.exit(main())
