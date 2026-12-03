# Local dashboard server: serves this folder's files, runs each section's data.py, reloads the data on request.
# Reads: dashboard.config.json (port, dataSource), page-map.json (filters, tabs), sections/<id>/data.py and settings.json
#   ("ignores"), masthead.py (optional: run(db) -> {"data_through": ...}), data/app.duckdb (built by python load.py).
# Writes: only on a data reload: data/app.duckdb (swapped in from data/app.next.duckdb) and data/loaded.json (the slow
#   filters' values that data was loaded with). Run: python server.py, then open http://127.0.0.1:<port>/ (Ctrl+C stops it).
# Dev mode editing: python server.py --dev adds the /__dev/ routes the ?dev=1 page saves through (this machine only):
#   GET /__dev/ref, GET /__dev/checked; POST /__dev/note, /__dev/commentary, /__dev/section, /__dev/save-checked.
#   They write only commentary.json, sections/<id>/settings.json and dev-checked.json in this folder, named by a section
#   or note id that must exist (never a path). Without --dev they answer 404.
# Routes: GET /api/health; GET /api/meta -> {"source", "data_through", "updated"};
#   GET /api/filters?<name>=<value>&_changed=<name> -> {"filters": {name: {"choices"} | {"min", "max"} | {"choices", "value"}
#     | {}}, "values": {name: value or null}, "changes": [{name, from, to: null, because}]}: dependent filters. Each
#     dropdown and multi-select lists the values found with the other filters' values; a value left with no rows goes back
#     to All (the filter just changed, _changed, always stands). Values as in the address: multi-select the name once per value.
#   POST /api/section/<id> {"filters": {...}} -> {"rows", "figures"} (dropped: the filters its settings.json "ignores", and
#     those placed on another tab or section: a "tab:<id>" filter reaches that tab's sections, "section:<id>" that one).
#   Data reloads, one at a time, in the background: python load.py --out data/app.next.duckdb [--set name=value ...], then
#     the new file is swapped in (every open connection closed first: Windows cannot replace a file in use).
#     POST /api/slow-filter {"name", "value"}: a page-map filter with "reloads": true, a value among its "choices".
#     POST /api/load {}: the same data again with the slow filters' current values (--dev only; 404 without).
#     GET /api/load/status -> {"state": idle | running | failed, "elapsed", "error", "log", "set"}.
# Never served: data/, pylib/, any .py file, dashboard.config.json. No commentary.json: it is served as [] (no notes).
# A data.py that fails: the browser gets one plain line (pylib/dash.py plain_error), the console the full traceback.
import datetime as dt
import decimal
import importlib.util
import json
import math
import os
import re
import subprocess
import sys
import threading
import time
import traceback
from pathlib import Path

import duckdb
import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse

HERE = Path(__file__).resolve().parent
DB = HERE / "data" / "app.duckdb"
CONFIG = HERE / "dashboard.config.json"
PAGE_MAP = HERE / "page-map.json"
MASTHEAD = HERE / "masthead.py"
NEXT_DB = HERE / "data" / "app.next.duckdb"
LOADED = HERE / "data" / "loaded.json"
HIDDEN_DIRS = {"data", "pylib", "__pycache__"}
sys.path.insert(0, str(HERE))   # so a data.py can say: from pylib.dash import ...
from pylib.dash import columns, plain_error, reaches, where  # noqa: E402

app = FastAPI(title="Dashboard")


def fail(status, words):
    return JSONResponse({"error": words}, status_code=status)


def plain(v):
    """One value as JSON can carry it: NaN/NaT to null, dates to ISO strings, numpy numbers to plain numbers."""
    if v is None or isinstance(v, (str, bool)):
        return v
    if hasattr(v, "item") and not isinstance(v, (list, dict)):   # numpy scalar
        v = v.item()
    if isinstance(v, decimal.Decimal):
        v = float(v)
    if isinstance(v, float):
        return None if math.isnan(v) or math.isinf(v) else v
    if isinstance(v, int):
        return v
    if isinstance(v, (dt.datetime, dt.date)):
        return v.isoformat()
    if hasattr(v, "isoformat"):   # pandas Timestamp; NaT has no year
        return None if str(v) == "NaT" else v.isoformat()
    try:
        import pandas as pd
        if pd.isna(v):
            return None
    except (ImportError, TypeError, ValueError):
        pass
    return str(v)


def as_rows(rows):
    if rows is None:
        return []
    if hasattr(rows, "to_dict"):   # a pandas DataFrame
        rows = rows.to_dict(orient="records")
    return [{str(k): plain(v) for k, v in r.items()} for r in rows]


def load_module(name, path):
    """A .py file in this folder, read fresh on every call so edits show without a restart."""
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def read_json(path):
    """A JSON file's contents, {} when it is missing."""
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}


def page_filters():
    """The page map's filters: [{name, label, kind, column, place, order?}, ...]."""
    found = read_json(PAGE_MAP).get("filters") or []
    return [f for f in found if isinstance(f, dict) and f.get("name")] if isinstance(found, list) else []


def base_kind(f):
    """A filter line's kind without a copy's number: "dropdown-2" -> "dropdown"."""
    return re.sub(r"-\d+$", "", str(f.get("kind") or "dropdown"))


# ------------------------------------------------------------------ the data file: open connections, and the swap
class Gate:
    """Every connection to data/app.duckdb is counted; a swap waits until none is open and lets no new one open meanwhile."""
    def __init__(self):
        self.cond = threading.Condition()
        self.open = 0
        self.swapping = False

    def enter(self):
        with self.cond:
            self.cond.wait_for(lambda: not self.swapping)
            self.open += 1

    def leave(self):
        with self.cond:
            self.open -= 1
            self.cond.notify_all()

    def swap(self, do):
        with self.cond:
            self.swapping = True
            self.cond.wait_for(lambda: self.open == 0)
        try:
            do()
        finally:
            with self.cond:
                self.swapping = False
                self.cond.notify_all()


GATE = Gate()


def open_db():
    """A read-only connection, or (None, the failure as a response). Give it back with release(db)."""
    if not DB.exists():
        return None, fail(503, "no data yet: run python load.py")
    GATE.enter()
    try:
        return duckdb.connect(str(DB), read_only=True), None
    except Exception as e:  # noqa: BLE001 - e.g. load.py is writing the file
        GATE.leave()
        return None, fail(503, f"the data cannot be opened: {e}")


def release(db):
    try:
        db.close()
    finally:
        GATE.leave()


def tables_with(db, column):
    """The tables in the data that have this column."""
    return [r[0] for r in db.execute(
        "SELECT DISTINCT table_name FROM information_schema.columns WHERE column_name = ? ORDER BY 1", [column]).fetchall()]


@app.get("/api/health")
def health():
    return {"ok": True}


# ------------------------------------------------------------------ filter choices, dependent filters
LISTED = ("dropdown", "multi-select")            # filters with a list of choices
CASCADE = ("dropdown", "multi-select", "search")  # filters that narrow, and are narrowed by, each other
PERIODS = {"m": "Month", "q": "Quarter", "y": "Year"}


def section_tabs():
    """{section id: tab id} from the page map's tabs (rows and ":N" shares included)."""
    out = {}
    for t in read_json(PAGE_MAP).get("tabs") or []:
        if not isinstance(t, dict):
            continue
        for e in t.get("sections") or []:
            for x in (e if isinstance(e, list) else [e]):
                if isinstance(x, str):
                    out[x.split(":")[0]] = t.get("id")
    return out


def covers(g, f, tabs):
    """May filter g narrow filter f's list? Only when g reaches every section f reaches (by their places)."""
    gp, fp = g.get("place", "dashboard"), f.get("place", "dashboard")
    if gp.startswith("section:"):
        return fp == gp
    if gp.startswith("tab:"):
        return fp == gp or (fp.startswith("section:") and tabs.get(fp[8:]) == gp[4:])
    return True


def in_force(v):
    return v not in (None, "", "All", []) and not (isinstance(v, list) and "All" in v)


def stored_slow():
    """The slow filters' values the data was last loaded with (data/loaded.json), {} when it is missing or stale."""
    try:
        found = read_json(LOADED)
    except ValueError:
        return {}
    if not DB.exists() or abs(found.get("db_mtime", 0) - DB.stat().st_mtime) > 1:
        return {}   # loaded by hand since (python load.py): the lines' defaults stand
    return found.get("set") or {}


def slow_values():
    """{slow filter: the value the data is loaded with}: data/loaded.json, else the line's "default", else its first choice."""
    have = stored_slow()
    out = {}
    for f in page_filters():
        if f.get("reloads"):
            choices = [str(c) for c in f.get("choices") or []]
            v = str(have.get(f["name"], f.get("default", choices[0] if choices else "")))
            out[f["name"]] = v
    return out


class Cascade:
    """The dependent-filter rules over one connection; results kept for the one request."""
    def __init__(self, db, specs):
        self.db, self.memo = db, {}
        self.specs = {f["name"]: f for f in specs}
        self.cols = {}   # table -> its columns
        for t in db.execute("SELECT DISTINCT table_name FROM information_schema.columns").fetchall():
            self.cols[t[0]] = set(columns(db, t[0]))

    def col(self, n):
        return self.specs[n].get("column", n)

    def share(self, a, b):
        return any(a in c and b in c for c in self.cols.values())

    def sits_in(self, finer, coarser):
        """Does every value of column finer occur with one value of column coarser only (state in region)?"""
        if finer == coarser:
            return True
        key = ("sits", finer, coarser)
        if key not in self.memo:
            self.memo[key] = not any(self.db.execute(
                f'SELECT 1 FROM "{t}" WHERE "{finer}" IS NOT NULL GROUP BY "{finer}" HAVING count(DISTINCT "{coarser}") > 1 LIMIT 1'
            ).fetchall() for t, c in self.cols.items() if finer in c and coarser in c)
        return self.memo[key]

    def tables_for(self, col, cons):
        """(tables to read, union?, the constraints that bear on them) for a column under these constraints."""
        having = [t for t, c in self.cols.items() if col in c]
        rel = {g: v for g, v in cons.items() if any(self.col(g) in self.cols[t] for t in having)}
        if not rel:
            return having, True, rel
        full = [t for t in having if all(self.col(g) in self.cols[t] for g in rel)]
        if full:
            return full, True, rel
        return [t for t in having if any(self.col(g) in self.cols[t] for g in rel)], False, rel

    def values(self, n, cons):
        """The values of filter n's column found with the constraints, or None when nothing narrows it."""
        col = self.col(n)
        use, union, rel = self.tables_for(col, cons)
        if not rel:
            return None
        sets = []
        for t in use:
            w, p = where(rel, list(self.cols[t]))
            sets.append({str(r[0]) for r in self.db.execute(f'SELECT DISTINCT "{col}" FROM "{t}" {w}', p).fetchall() if r[0] is not None})
        return (set.union(*sets) if union else set.intersection(*sets)) if sets else set()

    def possible(self, n, v, cons):
        """Can filter n hold value v beside the constraints?"""
        if not in_force(v) or not cons:
            return True
        if base_kind(self.specs[n]) == "search":
            use, union, rel = self.tables_for(self.col(n), cons)
            hits = []
            for t in use:
                w, p = where({**rel, n: v}, list(self.cols[t]))
                hits.append(bool(self.db.execute(f'SELECT 1 FROM "{t}" {w} LIMIT 1', p).fetchall()))
            return (any(hits) if union else all(hits)) if hits else True
        found = self.values(n, cons)
        return found is None or any(str(x) in found for x in (v if isinstance(v, list) else [v]))


def full_choices(db, f):
    """A list filter's every value as text, those the line's "order" names first, then the rest sorted."""
    col = f.get("column", f["name"])
    values = set()
    for t in tables_with(db, col):
        values.update(str(r[0]) for r in db.execute(f'SELECT DISTINCT "{col}" FROM "{t}"').fetchall() if r[0] is not None)
    order = [str(v) for v in f.get("order") or []]
    return [v for v in order if v in values] + sorted(values - set(order))


@app.get("/api/filters")
def filter_choices(request: Request):
    """Each page-map filter's choices given the other filters' values (the query string), and the values made consistent.
    dropdown, multi-select: the values found with the others (its own left out; ticked values stay); a filter whose every
    value sits in one value of another (state in region) does not narrow that other's list. date-range: first and last
    day. range: lowest and highest number. period: its grains. A line with "reloads": its "choices" and the loaded value.
    search, toggle: none. Changes: in _changed then page-map order, a value with no rows beside those kept goes back to All."""
    db, failed = open_db()
    if failed:
        return failed
    q = request.query_params
    changed = [c for c in q.get("_changed", "").split(",") if c]
    specs = page_filters()
    out, slow = {}, slow_values()
    try:
        for f in specs:
            name, kind = f["name"], base_kind(f)
            col = f.get("column", name)
            if f.get("reloads"):
                out[name] = {"choices": [str(c) for c in f.get("choices") or []], "value": slow.get(name)}
            elif kind in LISTED:
                out[name] = {"choices": full_choices(db, f)}
            elif kind == "date-range":
                lo = hi = None
                for t in tables_with(db, col):
                    a, b = db.execute(f'SELECT min(substr(CAST("{col}" AS VARCHAR), 1, 10)), '
                                      f'max(substr(CAST("{col}" AS VARCHAR), 1, 10)) FROM "{t}"').fetchone()
                    lo = a if a and (lo is None or a < lo) else lo
                    hi = b if b and (hi is None or b > hi) else hi
                out[name] = {"min": lo, "max": hi}
            elif kind == "range":
                lo = hi = None
                for t in tables_with(db, col):
                    a, b = db.execute(f'SELECT min(TRY_CAST("{col}" AS DOUBLE)), max(TRY_CAST("{col}" AS DOUBLE)) FROM "{t}"').fetchone()
                    lo = a if a is not None and (lo is None or a < lo) else lo
                    hi = b if b is not None and (hi is None or b > hi) else hi
                out[name] = {"min": plain(lo), "max": plain(hi), "step": f.get("step")}
            elif kind == "period":
                grains = [g for g in f.get("options") or list(PERIODS) if g in PERIODS] or list(PERIODS)
                out[name] = {"choices": grains, "labels": {**PERIODS, **(f.get("labels") or {})},
                             "default": f.get("default") if f.get("default") in grains else grains[0]}
            else:
                out[name] = {}
        # dependent filters: the list and search filters that share a table with another
        parts = [f for f in specs if base_kind(f) in CASCADE and not f.get("reloads")]
        c = Cascade(db, parts)
        tabs = section_tabs()
        rel = {f["name"]: [g["name"] for g in parts if g is not f and covers(g, f, tabs) and c.share(c.col(f["name"]), c.col(g["name"]))]
               for f in parts}
        vals = {}
        for f in parts:
            n = f["name"]
            v = q.getlist(n) if base_kind(f) == "multi-select" else q.get(n)
            vals[n] = v if in_force(v) else None
        first = [n for n in dict.fromkeys(changed) if n in vals]
        order = first + [n for n in vals if n not in first]
        kept, changes = {}, []
        for n in order:
            v = vals[n]
            cons = {g: kept[g] for g in rel[n] if in_force(kept.get(g))}
            if n in first[:1] or not in_force(v) or c.possible(n, v, cons):
                kept[n] = v
                continue
            because = next((g for g in order if g in cons), None)
            changes.append({"name": n, "from": v, "to": None, "because": because})
            vals[n] = kept[n] = None
        for f in parts:
            n = f["name"]
            if base_kind(f) not in LISTED or not rel[n]:
                continue
            narrowers = [g for g in rel[n] if in_force(vals.get(g)) and not c.sits_in(c.col(g), c.col(n))]
            found = c.values(n, {g: vals[g] for g in narrowers})
            if found is None:
                continue
            keep = set(found) | set(vals[n] if isinstance(vals[n], list) else [])   # ticked values stay listed
            out[n]["choices"] = [v for v in out[n]["choices"] if v in keep]
        return {"filters": out, "values": vals, "changes": changes}
    except Exception as e:  # noqa: BLE001
        traceback.print_exc()
        return fail(500, f"filter choices: {e}")
    finally:
        release(db)


# ------------------------------------------------------------------ reloading the data (load.py), one run at a time
LOAD = {"state": "idle", "started": None, "error": None, "log": "", "set": {}}
LOAD_LOCK = threading.Lock()


def load_public():
    elapsed = round(time.time() - LOAD["started"], 1) if LOAD["started"] else None
    return {"state": LOAD["state"], "elapsed": elapsed, "error": LOAD["error"], "log": LOAD["log"][-2000:], "set": LOAD["set"]}


def run_load(values):
    """python load.py --out data/app.next.duckdb --set name=value ...; then the new file replaces data/app.duckdb."""
    cmd = [sys.executable, "load.py", "--out", str(NEXT_DB.relative_to(HERE).as_posix())]
    for k, v in values.items():
        cmd += ["--set", f"{k}={v}"]
    try:
        NEXT_DB.unlink(missing_ok=True)
        done = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True)
        LOAD["log"] = (done.stdout or "") + (done.stderr or "")
        if done.returncode != 0:
            last = next((x for x in reversed(LOAD["log"].strip().splitlines()) if x.strip()), "")
            raise RuntimeError(f"load.py stopped: {last or 'exit code ' + str(done.returncode)}")
        if not NEXT_DB.is_file():
            raise RuntimeError("load.py wrote no data/app.next.duckdb (it needs to take --out <file>)")

        def swap():
            for tries in range(20):   # another program (a picture run) may hold the file a moment
                try:
                    os.replace(NEXT_DB, DB)
                    return
                except PermissionError:
                    if tries == 19:
                        raise
                    time.sleep(0.5)
        GATE.swap(swap)
        LOADED.write_text(json.dumps({"set": values, "db_mtime": DB.stat().st_mtime}, indent=2) + "\n", encoding="utf-8")
        print(f"[dashboard] data reloaded{' with ' + json.dumps(values) if values else ''}", flush=True)
        LOAD.update(state="idle", error=None)
    except Exception as e:  # noqa: BLE001 - the page shows the words, the console the log
        print(f"[dashboard] data reload failed: {e}\n{LOAD['log']}", file=sys.stderr, flush=True)
        NEXT_DB.unlink(missing_ok=True)
        LOAD.update(state="failed", error=str(e))
    finally:
        LOAD_LOCK.release()


def start_load(values):
    """Starts a reload with these slow values (the rest as loaded); a 409 when one is running."""
    if not LOAD_LOCK.acquire(blocking=False):
        return fail(409, "the data is already reloading; wait for it to finish")
    merged = {**slow_values(), **values}
    LOAD.update(state="running", started=time.time(), error=None, log="", set=merged)
    threading.Thread(target=run_load, args=(merged,), daemon=True).start()
    return load_public()


@app.post("/api/slow-filter")
async def slow_filter(request: Request):
    """{"name", "value"}: reload the data with this slow filter's value (a page-map line with "reloads": true)."""
    if not request.headers.get("content-type", "").startswith("application/json"):
        return fail(415, "refused: a JSON body is needed")
    body = await dev_body(request)
    spec = next((f for f in page_filters() if f["name"] == body.get("name") and f.get("reloads")), None)
    if spec is None:
        return fail(400, f'"{body.get("name")}" is not a filter with "reloads": true in page-map.json')
    value = str(body.get("value"))
    if value not in [str(c) for c in spec.get("choices") or []]:
        return fail(400, f'"{value}" is not one of the choices of {spec.get("label", spec["name"])}')
    return start_load({spec["name"]: value})


@app.post("/api/load")
async def reload_data(request: Request):
    """The same data loaded again with the slow filters' current values (--dev only)."""
    refused = dev_refused(request, True)
    if refused:
        return refused
    return start_load({})


@app.get("/api/load/status")
def load_status():
    return load_public()


@app.get("/api/meta")
def meta():
    """The masthead's and footer's words: the source line (config dataSource), the last day of data (masthead.py),
    and the day data/app.duckdb was last loaded."""
    source = read_json(CONFIG).get("dataSource") or None
    updated = dt.date.fromtimestamp(DB.stat().st_mtime).isoformat() if DB.exists() else None
    through = None
    if MASTHEAD.is_file() and DB.exists():
        db, failed = open_db()
        if failed:
            return failed
        try:
            through = plain((load_module("masthead", MASTHEAD).run(db) or {}).get("data_through"))
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            return fail(500, f"masthead.py: {e}")
        finally:
            release(db)
    return {"source": source, "data_through": through, "updated": updated}


@app.post("/api/section/{sid}")
async def section(sid: str, request: Request):
    if not re.fullmatch(r"[A-Za-z0-9_-]+", sid) or not (HERE / "sections" / sid / "data.py").is_file():
        return fail(404, f'no section "{sid}"')
    try:
        body = await request.json()
    except ValueError:
        body = {}
    filters = body.get("filters") if isinstance(body, dict) else None
    if not isinstance(filters, dict):
        filters = {}
    try:
        ignores = read_json(HERE / "sections" / sid / "settings.json").get("ignores") or []
    except ValueError as e:
        return fail(500, f"sections/{sid}/settings.json is not valid JSON: {e}")
    places, tab = {f["name"]: f.get("place") for f in page_filters()}, section_tabs().get(sid)
    filters = {k: v for k, v in filters.items() if k not in ignores and reaches(places.get(k), sid, tab)}
    db, failed = open_db()
    if failed:
        return failed
    try:
        out = load_module(f"section_{sid}", HERE / "sections" / sid / "data.py").run(db, filters) or {}
        if not isinstance(out, dict):
            raise ValueError('run must return {"rows": [...], "figures": {...}}')
        return {"rows": as_rows(out.get("rows")),
                "figures": {str(k): plain(v) for k, v in (out.get("figures") or {}).items()}}
    except Exception as e:  # noqa: BLE001 - the browser gets the message, the console the traceback
        print(f"[section {sid}] failed with filters {json.dumps(filters)}", file=sys.stderr)
        traceback.print_exc()
        return fail(500, plain_error(e, f"sections/{sid}/data.py"))
    finally:
        release(db)


# ------------------------------------------------------------------ dev mode editing (python server.py --dev only)
DEV = False
COMMENTARY = HERE / "commentary.json"
CHECKED = HERE / "dev-checked.json"
SID = re.compile(r"[A-Za-z0-9_-]+")
CID = re.compile(r"C\d+")


def dev_refused(request: Request, post: bool):
    """None when the request may go on; else the answer: 404 without --dev, 403 from another host or origin."""
    if not DEV:
        return fail(404, f"not found: {request.url.path}")
    host = request.headers.get("host", "")
    if re.sub(r":\d+$", "", host) not in ("127.0.0.1", "localhost", "[::1]"):
        return fail(403, "refused: not a local host")
    origin = request.headers.get("origin")
    if (origin != f"http://{host}") if (origin or post) else False:
        return fail(403, "refused: another origin")
    if post and not request.headers.get("content-type", "").startswith("application/json"):
        return fail(415, "refused: a JSON body is needed")
    return None


def write_json(path, old_text, data, old_value=None, new_value=None):
    """Write data back. When the old string value appears once in the file as written, only it is replaced (the rest of
    the file stays as it was); otherwise the whole file is written with two-space indents."""
    if isinstance(old_value, str) and isinstance(new_value, str):
        token = json.dumps(old_value, ensure_ascii=False)
        if old_text.count(token) == 1:
            path.write_text(old_text.replace(token, json.dumps(new_value, ensure_ascii=False)), encoding="utf-8")
            return
    end = "\n" if old_text.endswith("\n") else ""
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + end, encoding="utf-8")


def read_for_edit(path):
    """(text, data) of a JSON file to change, or (None, the failure)."""
    if not path.is_file():
        return None, fail(404, f"{path.name} not found")
    text = path.read_text(encoding="utf-8")
    try:
        return text, json.loads(text.lstrip("﻿"))
    except ValueError as e:
        return None, fail(409, f"{path.name} is not valid JSON ({e}); not changed")


async def dev_body(request: Request):
    try:
        body = await request.json()
    except ValueError:
        body = None
    return body if isinstance(body, dict) else {}


def clean(words):
    return re.sub(r"\s*\n\s*", " ", words).strip() if isinstance(words, str) else None


@app.get("/__dev/ref")
def dev_ref(request: Request):
    """What a copied reference names: the dashboard (page map title, else its folder) and the folder as the project sees
    it (from the nearest folder above holding a CLAUDE.md, else the folder's own name)."""
    refused = dev_refused(request, False)
    if refused:
        return refused
    project = next((d for d in HERE.parents if (d / "CLAUDE.md").is_file()), None)
    base = HERE.relative_to(project).as_posix() if project else HERE.name
    try:
        title = read_json(PAGE_MAP).get("title") or ""
    except ValueError:
        title = ""
    return {"name": title or HERE.name, "base": base}


@app.post("/__dev/note")
async def dev_note(request: Request):
    """A hand-written note's words: {id, commentary, was} -> that item's "commentary" string in commentary.json."""
    refused = dev_refused(request, True)
    if refused:
        return refused
    body = await dev_body(request)
    nid, words = body.get("id"), clean(body.get("commentary"))
    if not isinstance(nid, str) or not CID.fullmatch(nid) or not words:
        return fail(400, "bad request: id (C2) and commentary words are needed")
    text, data = read_for_edit(COMMENTARY)
    if text is None:
        return data
    items = data if isinstance(data, list) else data.get("items") if isinstance(data, dict) else None
    item = next((it for it in items or [] if isinstance(it, dict) and it.get("id") == nid and isinstance(it.get("commentary"), str)
                 and not it.get("filters") and not it.get("generated")), None)
    if item is None:
        return fail(404, f"no note {nid} in commentary.json")
    if item["commentary"] != body.get("was"):
        return fail(409, "commentary.json changed on disk since the page read it; reload the page")
    old, item["commentary"] = item["commentary"], words
    write_json(COMMENTARY, text, data, old, words)
    return {"ok": True}


@app.post("/__dev/commentary")
async def dev_commentary(request: Request):
    """A commentary unit's bullets: {id, filters, commentary: [...], was: [...]} -> that item's list in commentary.json."""
    refused = dev_refused(request, True)
    if refused:
        return refused
    body = await dev_body(request)
    nid, lines = body.get("id"), body.get("commentary")
    if not isinstance(nid, str) or not CID.fullmatch(nid) or not isinstance(lines, list) or not all(isinstance(x, str) for x in lines):
        return fail(400, "bad request: id (C1) and a list of bullets are needed")
    lines = [clean(x) for x in lines if clean(x)]
    text, data = read_for_edit(COMMENTARY)
    if text is None:
        return data
    items = data if isinstance(data, list) else data.get("items") if isinstance(data, dict) else None
    want = body.get("filters") or {}
    item = next((it for it in items or [] if isinstance(it, dict) and it.get("id") == nid and isinstance(it.get("commentary"), list)
                 and (it.get("filters") or {}) == want), None)
    if item is None:
        return fail(404, f"no commentary unit {nid} for those filters in commentary.json")
    if [x for x in item["commentary"] if isinstance(x, str) and x.strip()] != body.get("was"):
        return fail(409, "commentary.json changed on disk since the page read it; reload the page")
    item["commentary"] = lines
    write_json(COMMENTARY, text, data)
    return {"ok": True}


@app.post("/__dev/section")
async def dev_section(request: Request):
    """A section's words: {id, field: headline | basis | note, index (note), text, was} -> its settings.json."""
    refused = dev_refused(request, True)
    if refused:
        return refused
    body = await dev_body(request)
    sid, field, words = body.get("id"), body.get("field"), clean(body.get("text"))
    if not isinstance(sid, str) or not SID.fullmatch(sid) or field not in ("headline", "basis", "note") or words is None:
        return fail(400, "bad request: id, field (headline, basis or note) and text are needed")
    path = HERE / "sections" / sid / "settings.json"
    if not words and field != "basis":
        return fail(400, f"the {field} cannot be empty")
    text, data = read_for_edit(path)
    if text is None:
        return data
    if not isinstance(data, dict):
        return fail(409, f"sections/{sid}/settings.json is not an object; not changed")
    if field == "note":
        notes = data.get("note")
        notes = [notes] if isinstance(notes, str) else notes
        i = body.get("index")
        if not isinstance(notes, list) or not isinstance(i, int) or not 0 <= i < len(notes):
            return fail(404, f"no note line {i} in sections/{sid}/settings.json")
        old = notes[i]
        if old != body.get("was"):
            return fail(409, "settings.json changed on disk since the page read it; reload the page")
        notes[i] = words
        data["note"] = notes
    else:
        old = data.get(field)
        if (old or "") != (body.get("was") or ""):
            return fail(409, "settings.json changed on disk since the page read it; reload the page")
        data[field] = words
    write_json(path, text, data, old if old else None, words)
    return {"ok": True}


@app.get("/__dev/checked")
def dev_checked(request: Request):
    """dev-checked.json as {"checked": {key: {"checked": [fingerprints]}}} (empty when there is none)."""
    refused = dev_refused(request, False)
    if refused:
        return refused
    try:
        found = read_json(CHECKED)
    except ValueError:
        return fail(409, "dev-checked.json is not valid JSON")
    return {"checked": found if isinstance(found, dict) else {}}


def checked_key_ok(key):
    """sections/<id>/settings.json or visual.js of a section that exists, or commentary.json#C1."""
    m = re.fullmatch(r"sections/([A-Za-z0-9_-]+)/(settings\.json|visual\.js)", key)
    if m:
        return (HERE / "sections" / m.group(1) / m.group(2)).is_file()
    return bool(re.fullmatch(r"commentary\.json#C\d+", key))


@app.post("/__dev/save-checked")
async def dev_save_checked(request: Request):
    """One check or uncheck: {key, fp, on} -> dev-checked.json; answers the whole file. A damaged file is never overwritten."""
    refused = dev_refused(request, True)
    if refused:
        return refused
    body = await dev_body(request)
    key, fp, on = body.get("key"), body.get("fp"), body.get("on")
    if not isinstance(key, str) or not checked_key_ok(key) or not isinstance(fp, str) or not re.fullmatch(r"[0-9a-f]{8}", fp):
        return fail(400, "bad request: key (a section file or commentary.json#C1) and fp are needed")
    try:
        found = read_json(CHECKED)
    except ValueError:
        return fail(409, "dev-checked.json is not valid JSON; not changed")
    if not isinstance(found, dict):
        return fail(409, "dev-checked.json is not an object; not changed")
    keep = [f for f in (found.get(key) or {}).get("checked") or [] if f != fp]
    if on:
        keep.append(fp)
    if keep:
        found[key] = {"checked": keep}
    else:
        found.pop(key, None)
    CHECKED.write_text(json.dumps(found, indent=2) + "\n", encoding="utf-8")
    return {"checked": found}


@app.get("/{path:path}")
def static(path: str):
    if path == "commentary.json" and not COMMENTARY.is_file():
        return JSONResponse([])   # a dashboard with no notes yet
    target = (HERE / (path or "index.html")).resolve()
    parts = target.relative_to(HERE).parts if target.is_relative_to(HERE) else None
    if (not parts or parts[0] in HIDDEN_DIRS or target.suffix == ".py" or target == CONFIG
            or any(p.startswith(".") for p in parts) or not target.is_file()):
        return fail(404, f"not found: /{path}")
    return FileResponse(target)


def main():
    global DEV
    DEV = "--dev" in sys.argv[1:]
    port = int((json.loads(CONFIG.read_text(encoding="utf-8")).get("server") or {}).get("port", 8766))
    print(f"[dashboard] http://127.0.0.1:{port}/", flush=True)
    if DEV:
        print(f"[dashboard] dev mode, editing on: http://127.0.0.1:{port}/?dev=1", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__":
    main()
