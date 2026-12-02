"""Table access: Data/Current/*.parquet and *.csv via DuckDB, with fast filters pushed into the query.

Tables come from Data/Current/manifest.json (written by Pipeline/ scripts through write_dataset), plus any
.parquet or .csv file dropped straight into Data/Current (table name = file name in snake_case).
The ONLY code that reads Data/. To move to another store later (e.g. Databricks SQL), change this file.
"""
from __future__ import annotations

import json
import re
import threading
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[2]   # the dashboard folder, worked out from this file's place
CURRENT = ROOT / "Data" / "Current"          # an export with pinned slow parameters calls use_data_dir() instead
ALL = "All"
_con = duckdb.connect()    # one in-memory DuckDB; each query uses its own cursor (cheap, thread-safe)


class _ReadWriteLock:
    """Many readers at once; the pipeline swap (writer) waits for them and blocks new ones."""

    def __init__(self):
        self._cond = threading.Condition()
        self._readers = 0
        self._writing = False

    def read(self):
        return _Guard(self, False)

    def write(self):
        return _Guard(self, True)


class _Guard:
    def __init__(self, lock, write):
        self.lock, self.write = lock, write

    def __enter__(self):
        c = self.lock._cond
        with c:
            if self.write:
                c.wait_for(lambda: not self.lock._writing and self.lock._readers == 0)
                self.lock._writing = True
            else:
                c.wait_for(lambda: not self.lock._writing)
                self.lock._readers += 1

    def __exit__(self, *exc):
        c = self.lock._cond
        with c:
            if self.write:
                self.lock._writing = False
            else:
                self.lock._readers -= 1
            c.notify_all()


LOCK = _ReadWriteLock()    # LOCK.read() around queries; LOCK.write() while the pipeline swaps Data/Current


def read_json(path: Path):
    """A JSON file as Windows tools write it too (byte-order mark, CRLF); a clear message when it is broken."""
    try:
        return json.loads(Path(path).read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as e:
        raise ValueError(f"{Path(path).name} is not valid JSON at line {e.lineno}: {e.msg}") from None


def use_data_dir(folder) -> None:
    """Read tables from another folder (precompute.py --data, for a report's pinned pull)."""
    global CURRENT
    CURRENT = Path(folder).resolve()


def config() -> dict:
    return read_json(ROOT / "dashboard.config.json")


FILTERS = ROOT / "Src" / "Filters"
_CONST = re.compile(r"const\s+([A-Za-z_]\w*)\s*=\s*")
_filter_cache: dict = {}


def read_filter(text: str) -> dict:
    """A filter file's header (Src/Filters/<name>.filter.jsx) as its spec: every `const <name> = <JSON>;` line from the
    top (blank and // lines skipped) up to the first other line; line 1 names the library control it was copied from.
    `start` becomes "default". A leftover `place` line is ignored: a filter's place is its line in page-map.json
    ("filters"), which filter_files() adds as "tab" or "section"; `npm run convert` removes the leftover."""
    lines = text.lstrip("﻿").splitlines()
    spec: dict = {}
    first = re.match(r"//\s*(CL-\d\d)\b", lines[0]) if lines else None
    dec = json.JSONDecoder()
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("//"):
            continue
        m = _CONST.match(line)
        if not m:
            break
        try:
            value, _ = dec.raw_decode(line[m.end():])
        except json.JSONDecodeError:
            break
        spec[m.group(1)] = value
    spec.pop("place", None)
    if "start" in spec:
        spec["default"] = spec.pop("start")
    spec = {k: v for k, v in spec.items() if v is not None}
    if first:
        spec["control"] = first.group(1)
    return spec


PAGE_MAP = ROOT / "page-map.json"
_map_cache: dict = {}


def page_map() -> dict:
    """page-map.json (title, filters, tabs with their sections in order), re-read when the file changes; {} when
    it is missing or not valid JSON (npm run check says so)."""
    try:
        stamp = PAGE_MAP.stat().st_mtime
    except OSError:
        return {}
    if _map_cache.get("stamp") != stamp:
        try:
            _map_cache["map"] = json.loads(PAGE_MAP.read_text(encoding="utf-8-sig"))
        except (OSError, ValueError):
            _map_cache["map"] = {}
        _map_cache["stamp"] = stamp
    return _map_cache["map"] if isinstance(_map_cache["map"], dict) else {}


def filter_files() -> dict:
    """Every Src/Filters/<name>.filter.jsx: {name: spec}. The filters that exist are the files present; each one's
    place is its line in page-map.json "filters" (no line: the whole dashboard)."""
    if not FILTERS.exists():
        return {}
    files = sorted(FILTERS.glob("*.filter.jsx"))
    places = page_map().get("filters")
    places = places if isinstance(places, dict) else {}
    key = (tuple((f.name, f.stat().st_mtime) for f in files), tuple(sorted((k, str(v)) for k, v in places.items())))
    if key not in _filter_cache:
        _filter_cache.clear()
        out = {}
        for f in files:
            name = f.name[: -len(".filter.jsx")]
            spec = read_filter(f.read_text(encoding="utf-8"))
            place = places.get(name)
            if isinstance(place, str) and place.startswith("tab:"):
                spec["tab"] = place[4:]
            elif isinstance(place, str) and place.startswith("section:"):
                spec["section"] = place[8:]
            out[name] = spec
        _filter_cache[key] = out
    return _filter_cache[key]


def specs(section: str) -> dict:
    """The fast filters (section "filters": the files in Src/Filters), or dashboard.config.json "parameters"
    (slow filters), without "_note"-style keys."""
    if section == "filters":
        return dict(filter_files())
    return {k: v for k, v in (config().get(section) or {}).items() if not k.startswith("_")}


DATA_SUFFIXES = (".parquet", ".csv")
_described: dict = {}   # (file, mtime) -> {column: type}, so dropped-in files are described once


def _table_name(stem: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", stem.lower()).strip("_")


def _source_sql(path: str) -> str:
    return f"read_csv_auto('{path}')" if path.lower().endswith(".csv") else f"read_parquet('{path}')"


def _kind(t: str) -> str:
    if re.match(r"(TINY|SMALL|BIG|HUGE|U)?INT|DOUBLE|FLOAT|DECIMAL|REAL", t):
        return "number"
    if t.startswith(("DATE", "TIMESTAMP")):
        return "date"
    return "boolean" if t == "BOOLEAN" else "string"


def _describe(f: Path) -> dict:
    key = (f.name, f.stat().st_mtime)
    if key not in _described:
        cur = _con.cursor()
        try:
            rows = cur.execute(f"DESCRIBE SELECT * FROM {_source_sql(f.as_posix())}").fetchall()
        finally:
            cur.close()
        _described[key] = {r[0]: _kind(str(r[1]).upper()) for r in rows}
    return _described[key]


def data_stamp() -> tuple:
    """Changes whenever Data/Current changes (manifest or any data file), so cached results are dropped."""
    if not CURRENT.exists():
        return ()
    return tuple(sorted((f.name, f.stat().st_mtime) for f in CURRENT.iterdir()
                        if f.name == "manifest.json" or f.suffix.lower() in DATA_SUFFIXES))


def manifest() -> dict:
    """manifest.json (pipeline tables) plus any .parquet/.csv in Data/Current that it doesn't list."""
    f = CURRENT / "manifest.json"
    m = read_json(f) if f.exists() else {"generated_at": None, "params": {}, "tables": {}}
    m.setdefault("tables", {})
    listed = {e.get("path") for e in m["tables"].values()}
    if CURRENT.exists():
        for data in sorted(CURRENT.iterdir()):
            name = _table_name(data.stem)
            if data.suffix.lower() not in DATA_SUFFIXES or data.name in listed or not name or name in m["tables"]:
                continue
            m["tables"][name] = {"path": data.name, "grain": None, "columns": _describe(data), "rows": None,
                                 "as_of": "", "source": f"file {data.name}", "discovered": True}
    return m


def _path(name: str, m: dict) -> str:
    entry = m["tables"].get(name)
    if not entry:
        raise KeyError(f'table "{name}" is not in Data/Current (run python Pipeline/run_all.py, or add {name}.parquet / {name}.csv)')
    return (CURRENT / entry["path"]).as_posix()


# Filter types (dashboard.config.json "type", or worked out from "control"). Every value travels as one string, so the
# filter state, the URL hash, the server's query string and the result cache are the same for every type:
#   choice  one value                       "East"
#   multi   several values, "|" between     "East|West" ("All" or empty: every value)
#   dates   a from..to pair of ISO dates    "2026-01-01..2026-06-30" (either side may be empty)
#   search  text the column contains        "smith" (any case)
#   toggle  "on" keeps the rows whose column is the filter's "value" (default: true / 1 / yes)
#   period  m, q or y: the time grain of sections grouped by a date (no rows are dropped)
#   range   a low..high pair of numbers     "100..250" (either side may be empty) on a number column, or on a
#           per-row measure: "measure": "<SQL over the row's columns>", e.g. "paid / members"; rows kept when the
#           value lies between the two (both included). Optional "step" (the slider's step) and "format" ($, %).
TYPES = ("choice", "multi", "dates", "search", "toggle", "period", "range")
CONTROL_TYPE = {"CL-05": "choice", "CL-06": "multi", "CL-07": "dates", "CL-08": "toggle", "CL-09": "search", "CL-02": "period",
                "CL-03": "range"}
TYPE_CONTROL = {"choice": "CL-05", "multi": "CL-06", "dates": "CL-07", "toggle": "CL-08", "search": "CL-09", "period": "CL-02",
                "range": "CL-03"}
# the controls each type may be shown with (the first is its default)
TYPE_CONTROLS = {"choice": ("CL-05", "CL-02"), "multi": ("CL-06",), "dates": ("CL-07",), "toggle": ("CL-08",),
                 "search": ("CL-09",), "period": ("CL-02", "CL-05"), "range": ("CL-03",)}
_RANGE = re.compile(r"(-?\d+(?:\.\d+)?)?\.\.(-?\d+(?:\.\d+)?)?")
_SQL_WORDS = {"case", "when", "then", "else", "end", "and", "or", "not", "null", "is", "in", "as", "cast", "double",
              "integer", "bigint", "float", "decimal", "varchar", "nullif", "coalesce", "abs", "round", "least",
              "greatest", "ln", "log", "sqrt", "power", "floor", "ceil", "true", "false", "try_cast", "if"}
PERIODS = {"m": "month", "q": "quarter", "y": "year"}
SEP = "|"


def filter_type(spec: dict) -> str:
    """A filter's type: its "type", else the type its "control" stands for, else choice."""
    t = str(spec.get("type") or "").lower()
    if t in TYPES:
        return t
    c = str(spec.get("control") or "").upper()
    if c == "CL-02" and spec.get("column"):   # a switch over a column's values; without a column, a period switch
        return "choice"
    return CONTROL_TYPE.get(c, "choice")


def filter_control(spec: dict) -> str:
    """The library control a filter is drawn with: its "control" when it suits the type, else the type's default."""
    t = filter_type(spec)
    c = str(spec.get("control") or "").upper()
    return c if c in TYPE_CONTROLS[t] else TYPE_CONTROL[t]


def filter_columns(name: str, spec: dict) -> list[str]:
    """The columns a filter needs in a table to narrow it: its column, or every column its range "measure" names."""
    if filter_type(spec) == "range" and spec.get("measure"):
        names = re.findall(r'"([^"]+)"|\b([A-Za-z_][A-Za-z0-9_]*)\b', str(spec["measure"]))
        return list(dict.fromkeys(q or w for q, w in names if (q or w.lower() not in _SQL_WORDS)))
    return [spec.get("column", name)]


def filter_applies(name: str, spec: dict, columns) -> bool:
    """Does the filter narrow a table with these columns? (a period switch never does: it has no column)"""
    return filter_type(spec) != "period" and all(c in columns for c in filter_columns(name, spec))


def range_expr(name: str, spec: dict) -> str:
    """The SQL a range filter compares: its measure, else its column, as a number."""
    if spec.get("measure"):
        return f"TRY_CAST(({spec['measure']}) AS DOUBLE)"
    return f'TRY_CAST("{spec.get("column", name)}" AS DOUBLE)'


def range_bounds(value) -> tuple | None:
    """A range value's (low, high), None for an open side; None when the value is no range."""
    m = _RANGE.fullmatch(str(value or "").strip())
    if not m or not (m.group(1) or m.group(2)):
        return None
    return (float(m.group(1)) if m.group(1) else None, float(m.group(2)) if m.group(2) else None)


def _where(spec: dict, col: str, value: str, name: str = "") -> tuple[str, list] | None:
    """The SQL condition (and its arguments) one filter value puts on a table, or None when it narrows nothing."""
    t = filter_type(spec)
    q = f'"{col}"'
    text = f"CAST({q} AS VARCHAR)"
    if t == "multi":
        vals = [v for v in str(value).split(SEP) if v and v != ALL]
        return (f"{text} IN ({', '.join('?' * len(vals))})", vals) if vals else None
    if t == "dates":
        # compared as text on the column's own length, so a month column ("2026-03") matches the days in it
        lo, _, hi = str(value).partition("..")
        v = f"substr({text}, 1, 10)"
        parts, args = [], []
        if lo:
            parts.append(f"{v} >= substr(?, 1, length({v}))")
            args.append(lo[:10])
        if hi:
            parts.append(f"{v} <= substr(?, 1, length({v}))")
            args.append(hi[:10])
        return (" AND ".join(parts), args) if parts else None
    if t == "search":
        s = str(value).strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        return (f"{text} ILIKE ? ESCAPE '\\'", [f"%{s}%"]) if s else None
    if t == "toggle":
        if str(value).lower() not in ("on", "true", "1"):
            return None
        if spec.get("value") is not None:
            return (f"{text} = ?", [str(spec["value"])])
        return (f"lower({text}) IN ('true', '1', 'yes', 'y')", [])
    if t == "period":
        return None
    if t == "range":
        b = range_bounds(value)
        if not b:
            return None
        e = range_expr(name or col, {**spec, "column": col})
        parts, args = [], []
        if b[0] is not None:
            parts.append(f"{e} >= ?")
            args.append(b[0])
        if b[1] is not None:
            parts.append(f"{e} <= ?")
            args.append(b[1])
        return " AND ".join(parts), args
    return (f"{q} = ?", [value])


def load(name: str, filters: dict | None = None, m: dict | None = None):
    """Rows of one table as a pandas DataFrame, with fast filters (not "All") applied when the table has the column."""
    m = m or manifest()
    cols = m["tables"].get(name, {}).get("columns", {})
    where, args = [], []
    fast = specs("filters")
    for fname, value in (filters or {}).items():
        spec = fast.get(fname, {})
        col = spec.get("column", fname)
        if value in (None, "", ALL) or not filter_applies(fname, spec, cols):
            continue
        cond = _where(spec, col, value, fname)
        if cond:
            where.append(cond[0])
            args.extend(cond[1])
    sql = f"SELECT * FROM {_source_sql(_path(name, m))}" + (f" WHERE {' AND '.join(where)}" if where else "")
    with LOCK.read():
        cur = _con.cursor()
        try:
            return cur.execute(sql, args).df()
        finally:
            cur.close()


def filter_options(m: dict | None = None) -> dict:
    """{filter: [All, ...distinct values across every table that has its column]}. By type: a date range or a search
    has only All (any value is allowed), a toggle All and on, a period switch its grains (m, q, y or the config's)."""
    m = m or manifest()
    out = {}
    with LOCK.read():
        con = _con.cursor()
        try:
            for fname, spec in specs("filters").items():
                col = spec.get("column", fname)
                t = filter_type(spec)
                if t in ("dates", "search", "range"):
                    out[fname] = [ALL]
                    continue
                if t == "toggle":
                    out[fname] = [ALL, "on"]
                    continue
                if t == "period":
                    out[fname] = [p for p in (spec.get("options") or list(PERIODS)) if p in PERIODS] or list(PERIODS)
                    continue
                values = set()
                for name, entry in m["tables"].items():
                    if col in entry.get("columns", {}):
                        rows = con.execute(f'SELECT DISTINCT "{col}" FROM {_source_sql(_path(name, m))}').fetchall()
                        values.update(str(r[0]) for r in rows if r[0] is not None)
                order = [str(v) for v in spec.get("order") or []]   # optional display order from the config
                out[fname] = [ALL, *[v for v in order if v in values], *sorted(values - set(order))]
        finally:
            con.close()
    return out


def filter_ranges(m: dict | None = None) -> dict:
    """{date-range filter: [first, last]}: the earliest and latest date of its column across the tables that have it
    (the date-range control counts its quick ranges back from the last). {range filter: [lowest, highest]}: the same
    for a number range, its column's or measure's values (the sliders' ends)."""
    m = m or manifest()
    out = {}
    with LOCK.read():
        con = _con.cursor()
        try:
            for fname, spec in specs("filters").items():
                if filter_type(spec) == "range":
                    lo = hi = None
                    for name, entry in m["tables"].items():
                        if filter_applies(fname, spec, entry.get("columns", {})):
                            e = range_expr(fname, spec)
                            a, b = con.execute(f"SELECT MIN({e}), MAX({e}) FROM {_source_sql(_path(name, m))}").fetchone()
                            lo = a if a is not None and (lo is None or a < lo) else lo
                            hi = b if b is not None and (hi is None or b > hi) else hi
                    out[fname] = [lo, hi]
                    continue
                if filter_type(spec) != "dates":
                    continue
                col = spec.get("column", fname)
                lo = hi = None
                for name, entry in m["tables"].items():
                    if col in entry.get("columns", {}):
                        a, b = con.execute(f'SELECT MIN(substr(CAST("{col}" AS VARCHAR), 1, 10)), MAX(substr(CAST("{col}" AS VARCHAR), 1, 10)) '
                                           f'FROM {_source_sql(_path(name, m))}').fetchone()
                        lo = a if a and (lo is None or a < lo) else lo
                        hi = b if b and (hi is None or b > hi) else hi
                out[fname] = [lo, hi]
        finally:
            con.close()
    return out


def filter_meta(name: str, spec: dict, options: dict, ranges: dict, only: list | None = None) -> dict:
    """What the page needs to draw one filter: label, column, options (or the report's subset `only`), where it lives,
    its type and control, and by type its date range, grain labels, switch text and starting value."""
    t = filter_type(spec)
    out = {"label": spec.get("label", name), "column": spec.get("column", name),
           "options": only if only is not None else options.get(name, [ALL]),
           "tab": spec.get("tab"), "section": spec.get("section"), "type": t, "control": filter_control(spec)}
    if spec.get("within"):   # its parent filter: choosing a value here sets the parent (Shared/cascade.py)
        out["within"] = str(spec["within"])
    if t == "dates":
        out["range"] = ranges.get(name) or [None, None]
        out["preset"] = str(spec.get("preset") or "")   # a quick range shown first: 3, 6, 12 or ytd; empty = all dates
    if t == "period":
        out["labels"] = {**{"m": "Month", "q": "Quarter", "y": "Year"}, **(spec.get("labels") or {})}
        out["default"] = spec.get("default") if spec.get("default") in out["options"] else out["options"][0]
    if t == "toggle":
        out["text"] = spec.get("text") or spec.get("label", name)
    if t == "search":
        out["placeholder"] = spec.get("placeholder") or ""
    if t == "range":
        out["range"] = ranges.get(name) or [None, None]
        out["step"] = spec.get("step")
        out["format"] = str(spec.get("format") or "")
        if spec.get("measure"):
            out["measure"] = str(spec["measure"])
    return out


def valid_value(spec: dict, value: str, options: list) -> bool:
    """Is this a value the filter can take? (a report's pinned value, a value in a link)"""
    t = filter_type(spec)
    if value in (None, "", ALL):
        return t != "period" or value in options
    if t == "multi":
        return all(v in options for v in str(value).split(SEP) if v)
    if t == "dates":
        return bool(re.fullmatch(r"(\d{4}-\d{2}-\d{2})?\.\.(\d{4}-\d{2}-\d{2})?", str(value)))
    if t == "search":
        return True
    if t == "range":
        return range_bounds(value) is not None
    return value in options


_MONTH = re.compile(r"^\d{4}-\d{2}$")
_DAY = re.compile(r"^\d{4}-\d{2}-\d{2}")


def describe(m: dict | None = None) -> dict:
    """Every table: rows, and per column its kind (number, date, month, text, boolean), a sample value, and the
    range of a date or month column. Works for dropped-in files too (no manifest needed)."""
    m = m or manifest()
    out = {}
    with LOCK.read():
        con = _con.cursor()
        try:
            for name, entry in m["tables"].items():
                src = _source_sql(_path(name, m))
                rows = con.execute(f"SELECT COUNT(*) FROM {src}").fetchone()[0]
                cols = {}
                for col, kind in (entry.get("columns") or {}).items():
                    q = f'"{col}"'
                    sample = con.execute(f"SELECT {q} FROM {src} WHERE {q} IS NOT NULL LIMIT 1").fetchone()
                    sample = None if sample is None else sample[0]
                    text = str(sample)[:24] if sample is not None else ""
                    k = "month" if _MONTH.match(text) else ("date" if kind == "date" or _DAY.match(text) else kind)
                    k = "text" if k == "string" else k
                    info = {"type": k, "sample": text}
                    if k == "text":   # how many different values: a near-unique id is no good to group by
                        info["distinct"] = con.execute(f"SELECT COUNT(DISTINCT {q}) FROM {src}").fetchone()[0]
                    if k in ("date", "month"):
                        lo, hi = con.execute(f"SELECT MIN({q}), MAX({q}) FROM {src}").fetchone()
                        info["range"] = [str(lo)[:10], str(hi)[:10]]
                    cols[col] = info
                out[name] = {"rows": rows, "columns": cols}
        finally:
            con.close()
    return out


class Tables:
    """What an analytic receives: t.<table> (filtered DataFrame), t.filters, t.params (slow parameters)."""

    def __init__(self, allowed: list[str], filters: dict, m: dict):
        self._allowed, self._m, self._cache = allowed, m, {}
        self.filters = dict(filters)
        self.params = dict(m.get("params") or {})

    def __getattr__(self, name: str):
        if name.startswith("_"):
            raise AttributeError(name)
        if name not in self._allowed:
            raise AttributeError(f'table "{name}" is not in this section\'s tables=[...] list')
        if name not in self._cache:
            self._cache[name] = load(name, self.filters, self._m)
        return self._cache[name]
