# Local dashboard server: serves this folder's files and works out each section's table on the saved copy of the data asked for.
# Reads: dashboard.config.json (port, dataSource), page-map.json (filters, tabs, "draws", "ignores"), calculations/<topic>.py
#   (each section's table: pylib/layout.py finds it), masthead.py (optional: run(db) -> {"data_through": ...}), the data:
#   data/app.duckdb, or with slow filters ("slow": true in page-map.json) the copies in data/copies/ (pylib/copies.py), all
#   written by python load.py. The page reads words/<topic>.json as a plain file, and each section's picture through
#   GET /api/picture/<id>: the server cuts its block out of visuals/<topic>.visual.js (pylib/layout.py, pylib/blocks.py).
# Writes nothing but, in dev mode, the files below. Never starts a load: a slow filter's value picks a saved copy, per request.
# Run: python server.py, then open http://127.0.0.1:<port>/ (Ctrl+C stops it).
# Dev mode editing: python server.py --dev adds the /__dev/ routes the ?dev=1 page saves through (this machine only):
#   GET /__dev/ref, GET /__dev/checked; POST /__dev/note, /__dev/commentary, /__dev/section, /__dev/save-checked.
#   They write only one value of the commentary file in use (commentary/<name>.json, named by the page, never shell.json),
#   one value of a section's entry in words/<topic>.json (in both, the rest of the file byte for byte as it was, line ends
#   included) and dev-checked.json in this folder, named by a section or note id that must exist. Without --dev they
#   answer 404.
#   dev-checked.json keys: words/<topic>.json#<section id>, visuals/<topic>.visual.js#<section id> (a text section's
#   picture; an older key sections/<id>.visual.js is still read, and moved to the new key on the next tick there),
#   commentary/<name>.json#C1.
# Routes: GET /api/health; GET /api/picture/<id> -> {"ref": "visuals/<file>.visual.js#<id>", "text": the picture it draws
#     (a same-as block's put together; null when there is none), "same_as", "drawn_by": [ids], "error": why there is none};
#   GET /api/meta?<slow filter>=<value> -> {"source", "data_through", "updated"} of that copy;
#   GET /api/filters?<name>=<value>&_changed=<name> -> {"filters": {name: {"choices"} | {"min", "max"} | {"choices", "value",
#     "default"} | {}}, "values": {name: value or null}, "changes": [{name, from, to: null, because}]}: dependent filters, on
#     the copy the slow filters' values pick. Each dropdown and multi-select lists the values found with the other filters'
#     values; a value left with no rows goes back to All (the filter just changed, _changed, always stands). A slow filter:
#     the values that have a saved copy (newest first), the value in force and the default (the newest by first saved,
#     else its line's "default"). Values as in the address: multi-select the name once per value.
#   POST /api/section/<id> {"filters": {...}} -> {"rows", "figures"}: the table the section draws (page-map.json "draws"),
#     worked out on the copy the slow filters' values pick (they are not passed on); dropped: the filters its table
#     "ignores", and those placed on another tab or section. Two sections drawing the same table under the same filters on
#     the same copy: worked out once (kept CACHE_SECONDS; any change to calculations/, pylib/, page-map.json or the copy
#     starts afresh).
# Never served: data/, pylib/, calculations/, any .py file, dashboard.config.json. A commentary/<name>.json that is not there:
#   null (none).
# Old layout: commentary.json or commentary-shell.json loose here is not read; a page-map "reloads" line is not read;
#   each is said once at start (pylib/copies.py words). A folder per section (sections/<id>/data.py) or a picture file per
#   section (sections/<id>.visual.js): the server does not start, and every section answers the one message.
# A table that fails: the browser gets one plain line naming the file (pylib/dash.py plain_error), the console the traceback.
import datetime as dt
import decimal
import importlib.util
import json
import math
import re
import sys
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
HIDDEN_DIRS = {"data", "pylib", "calculations", "__pycache__"}
sys.path.insert(0, str(HERE))   # so a calculations file can say: from pylib.dash import ...
from pylib import copies, layout  # noqa: E402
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
    return [f for f in found if isinstance(f, dict) and f.get("name") and "reloads" not in f] if isinstance(found, list) else []


def base_kind(f):
    """A filter line's kind without a copy's number: "dropdown-2" -> "dropdown"."""
    return re.sub(r"-\d+$", "", str(f.get("kind") or "dropdown"))


# ------------------------------------------------------------------ the data: the saved copy a request asks for
def slow_specs():
    return [f for f in page_filters() if f.get("slow")]


def slow_asked(source):
    """{slow filter: the value asked} from a query string or a request's filters (missing ones left out)."""
    out = {}
    for f in slow_specs():
        v = source.get(f["name"]) if hasattr(source, "get") else None
        if v not in (None, "", "All") and not isinstance(v, (list, dict)):
            out[f["name"]] = str(v)
    return out


def pick(asked=None):
    """(the copy for these slow values: {"set", "db", "saved"}, None) or (None, the failure as a response)."""
    specs = slow_specs()
    if not specs:
        if not DB.exists():
            return None, fail(503, "no data yet: run python load.py")
        return {"set": {}, "db": DB, "saved": dt.datetime.fromtimestamp(DB.stat().st_mtime).isoformat()}, None
    found = copies.usable(copies.saved(HERE), specs)
    if not found:
        return None, fail(503, "no saved copy of the data yet: run python load.py "
                          + " ".join(f"--set {f['name']}=<value>" for f in specs) + " (once per value the page should offer)")
    return copies.resolve(specs, found, asked or {}), None


def open_db(asked=None):
    """(a read-only connection to the copy these slow values pick, None, the copy), or (None, the failure, None)."""
    copy, failed = pick(asked)
    if failed:
        return None, failed, None
    try:
        return duckdb.connect(str(copy["db"]), read_only=True), None, copy
    except Exception as e:  # noqa: BLE001 - e.g. load.py is writing the file
        return None, fail(503, f"the data cannot be opened: {e}"), None


def release(db):
    db.close()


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
    day. range: lowest and highest number. period: its grains. A slow line: the values saved, the one in force, the default.
    search, toggle: none. Changes: in _changed then page-map order, a value with no rows beside those kept goes back to All."""
    q = request.query_params
    db, failed, copy = open_db(slow_asked(q))
    if failed:
        return failed
    changed = [c for c in q.get("_changed", "").split(",") if c]
    specs = page_filters()
    out = {}
    sspecs = slow_specs()
    found = copies.usable(copies.saved(HERE), sspecs) if sspecs else []
    first = copies.default_copy(sspecs, found) if found else None
    slow_lists = copies.choices(sspecs, found, copy["set"]) if found else {}
    try:
        for f in specs:
            name, kind = f["name"], base_kind(f)
            col = f.get("column", name)
            if f.get("slow"):
                out[name] = {"choices": slow_lists.get(name, []), "value": copy["set"].get(name),
                             "default": (first or {}).get("set", {}).get(name)}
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
        parts = [f for f in specs if base_kind(f) in CASCADE and not f.get("slow")]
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


def meta_for(asked=None):
    """The masthead's and footer's words for the copy these slow values pick: the source line (config dataSource), the last
    day of data (masthead.py on that copy) and the day that copy was saved. A dict, or a failure response."""
    source = read_json(CONFIG).get("dataSource") or None
    db, failed, copy = open_db(asked)
    if failed:
        return {"source": source, "data_through": None, "updated": None}
    try:
        through = plain((load_module("masthead", MASTHEAD).run(db) or {}).get("data_through")) if MASTHEAD.is_file() else None
    except Exception as e:  # noqa: BLE001
        traceback.print_exc()
        return fail(500, f"masthead.py: {e}")
    finally:
        release(db)
    return {"source": source, "data_through": through, "updated": (copy.get("saved") or "")[:10] or None}


@app.get("/api/meta")
def meta(request: Request):
    return meta_for(slow_asked(request.query_params))


CACHE = {}           # (table, filters, copy, file times) -> (when, answer): a table two sections draw, worked out once
CACHE_SECONDS = 10   # an answer is reused this long at most (one click's requests), and only while nothing it reads changed
CACHE_MAX = 64


def stamp(*paths):
    """The newest modified time among these files and the .py files in these folders (0 when none)."""
    out = 0
    for p in paths:
        for f in (p.glob("*.py") if p.is_dir() else [p] if p.is_file() else []):
            out = max(out, f.stat().st_mtime_ns)
    return out


@app.get("/api/picture/{sid}")
def picture(sid: str):
    """A section's picture, its block cut out of visuals/<topic>.visual.js; a block that is broken fails alone."""
    old = layout.old_form()
    if old:
        return fail(409, old)
    pmap = layout.page_map()
    if not re.fullmatch(r"[A-Za-z0-9_-]+", sid) or sid not in layout.section_ids(pmap):
        return fail(404, f'no section "{sid}": no tab lists it and page-map.json "draws" has no line for it')
    return layout.picture_answer(pmap, sid)


@app.post("/api/section/{sid}")
async def section(sid: str, request: Request):
    old = layout.old_form()
    if old:
        return fail(409, old)
    pmap = layout.page_map()
    if not re.fullmatch(r"[A-Za-z0-9_-]+", sid) or not layout.drawn(pmap, sid):
        return fail(404, f'no section "{sid}": page-map.json "draws" has no line for it')
    try:
        body = await request.json()
    except ValueError:
        body = {}
    filters = body.get("filters") if isinstance(body, dict) else None
    if not isinstance(filters, dict):
        filters = {}
    ref = layout.drawn(pmap, sid)
    ignores = layout.ignores(pmap, sid)
    asked = slow_asked(filters)   # the slow filters pick the copy; the table never sees them
    slow = {f["name"] for f in slow_specs()}
    places, tab = {f["name"]: f.get("place") for f in page_filters()}, section_tabs().get(sid)
    filters = {k: v for k, v in filters.items() if k not in ignores and k not in slow and reaches(places.get(k), sid, tab)}
    copy, failed = pick(asked)
    if failed:
        return failed
    topic = (layout.split(ref) or ("",))[0]
    key = (ref, json.dumps(filters, sort_keys=True, default=str), str(copy["db"]),
           stamp(layout.CALCULATIONS, HERE / "pylib", PAGE_MAP, copy["db"]))
    now = time.monotonic()
    hit = CACHE.get(key)
    if hit and now - hit[0] <= CACHE_SECONDS:
        return hit[1]
    db, failed, _ = open_db(asked)
    if failed:
        return failed
    try:
        fn, _ = layout.table(pmap, sid)
        out = fn(db, filters) or {}
        if not isinstance(out, dict):
            raise ValueError(f'{ref} must return {{"rows": [...], "figures": {{...}}}}')
        answer = {"rows": as_rows(out.get("rows")),
                  "figures": {str(k): plain(v) for k, v in (out.get("figures") or {}).items()}}
    except layout.Problem as e:   # the topic file cannot be read, or has no such table: one plain line naming the file
        print(f"[section {sid}] {e}", file=sys.stderr)
        return fail(500, str(e))
    except Exception as e:  # noqa: BLE001 - the browser gets the message, the console the traceback
        print(f"[section {sid}] {ref} failed with filters {json.dumps(filters)}", file=sys.stderr)
        traceback.print_exc()
        return fail(500, plain_error(e, layout.calc_rel(topic)))
    finally:
        release(db)
    for k in [k for k, (t, _) in CACHE.items() if now - t > CACHE_SECONDS]:
        CACHE.pop(k, None)
    if len(CACHE) >= CACHE_MAX:
        CACHE.clear()
    CACHE[key] = (now, answer)
    return answer


# ------------------------------------------------------------------ dev mode editing (python server.py --dev only)
DEV = False
CHECKED = HERE / "dev-checked.json"
SID = re.compile(r"[A-Za-z0-9_-]+")
CID = re.compile(r"C\d+")


def commentary_file(name):
    """(the path of commentary/<name>.json the page reads, None) or (None, the failure): a file directly in commentary/,
    never shell.json, that exists."""
    m = re.fullmatch(r"commentary/([^/\\]+)\.json", name or "") if isinstance(name, str) else None
    if not m or m.group(1) in ("shell", ".", "..") or re.search(r'[<>:"|?*\x00-\x1f]', m.group(1)):
        return None, fail(400, "bad request: file must be the commentary file in use, commentary/<name>.json")
    path = HERE / "commentary" / f"{m.group(1)}.json"
    if not path.is_file():
        return None, fail(404, f"{name} not found")
    return path, None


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


def write_value(path, old_text, at, new_value):
    """Write one value back into a JSON file: the value at `at` (keys and list indexes), a string or a list of strings.
    Only its characters change (pylib/layout.py edit_value, edit_list); every other byte of the file, each line's own
    ending included, stays. -> None when written, else the failure."""
    out = (layout.edit_list(old_text, at, new_value) if isinstance(new_value, list)
           else layout.edit_value(old_text, at, new_value))
    if out is None:
        return fail(409, f"{path.name} changed on disk since the page read it; reload the page")
    path.write_bytes(out.encode("utf-8"))
    return None


def read_for_edit(path):
    """(text, data) of a JSON file to change, or (None, the failure)."""
    if not path.is_file():
        return None, fail(404, f"{path.name} not found")
    text = path.read_bytes().decode("utf-8")   # as written: CRLF stays CRLF when one value is replaced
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
    """A hand-written note's words: {file, id, commentary, was} -> that item's "commentary" string in that file."""
    refused = dev_refused(request, True)
    if refused:
        return refused
    body = await dev_body(request)
    nid, words = body.get("id"), clean(body.get("commentary"))
    if not isinstance(nid, str) or not CID.fullmatch(nid) or not words:
        return fail(400, "bad request: id (C2) and commentary words are needed")
    path, failed = commentary_file(body.get("file"))
    if failed:
        return failed
    text, data = read_for_edit(path)
    if text is None:
        return data
    items = data.get("items") if isinstance(data, dict) else None
    k = next((k for k, it in enumerate(items or []) if isinstance(it, dict) and it.get("id") == nid
              and isinstance(it.get("commentary"), str) and not it.get("filters") and not it.get("generated")), None)
    if k is None:
        return fail(404, f"no note {nid} in {body.get('file')}")
    if items[k]["commentary"] != body.get("was"):
        return fail(409, f"{body.get('file')} changed on disk since the page read it; reload the page")
    return write_value(path, text, ("items", k, "commentary"), words) or {"ok": True}


@app.post("/__dev/commentary")
async def dev_commentary(request: Request):
    """A commentary unit's bullets: {file, id, filters, commentary: [...], was: [...]} -> that item's list in that file
    (the rest of the file, its written_for included, as it was)."""
    refused = dev_refused(request, True)
    if refused:
        return refused
    body = await dev_body(request)
    nid, lines = body.get("id"), body.get("commentary")
    if not isinstance(nid, str) or not CID.fullmatch(nid) or not isinstance(lines, list) or not all(isinstance(x, str) for x in lines):
        return fail(400, "bad request: id (C1) and a list of bullets are needed")
    lines = [clean(x) for x in lines if clean(x)]
    path, failed = commentary_file(body.get("file"))
    if failed:
        return failed
    text, data = read_for_edit(path)
    if text is None:
        return data
    items = data.get("items") if isinstance(data, dict) else None
    want = body.get("filters") or {}
    k = next((k for k, it in enumerate(items or []) if isinstance(it, dict) and it.get("id") == nid
              and isinstance(it.get("commentary"), list) and (it.get("filters") or {}) == want), None)
    if k is None:
        return fail(404, f"no commentary unit {nid} for those filters in {body.get('file')}")
    if [x for x in items[k]["commentary"] if isinstance(x, str) and x.strip()] != body.get("was"):
        return fail(409, f"{body.get('file')} changed on disk since the page read it; reload the page")
    return write_value(path, text, ("items", k, "commentary"), lines) or {"ok": True}


@app.post("/__dev/section")
async def dev_section(request: Request):
    """A section's words: {id, field: headline | basis | note, index (note), text, was} -> that one value in the section's
    entry of words/<topic>.json (the topic it draws); every other byte of the file stays as it was."""
    refused = dev_refused(request, True)
    if refused:
        return refused
    body = await dev_body(request)
    sid, field, words = body.get("id"), body.get("field"), clean(body.get("text"))
    if not isinstance(sid, str) or not SID.fullmatch(sid) or field not in ("headline", "basis", "note") or words is None:
        return fail(400, "bad request: id, field (headline, basis or note) and text are needed")
    if not words and field != "basis":
        return fail(400, f"the {field} cannot be empty")
    status, why = layout.set_words(layout.page_map(), sid, field, body.get("index"), words, body.get("was"))
    return fail(status, why) if status else {"ok": True}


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


OLD_PICTURE_KEY = "sections/{}.visual.js"   # a text section's ticks as the earlier form kept them


def checked_key_ok(key):
    """words/<topic>.json#<section id> of a section whose words sit there, visuals/<file>.visual.js#<section id> of a block
    that is there, or commentary/<name>.json#C1 (marks per version)."""
    m = re.fullmatch(r"words/([A-Za-z0-9_]+)\.json#([A-Za-z0-9_-]+)", key)
    if m:
        return layout.topic_of(layout.page_map(), m.group(2)) == m.group(1) and layout.words_path(m.group(1)).is_file()
    m = re.fullmatch(r"(visuals/[A-Za-z0-9_.-]+\.visual\.js)#([A-Za-z0-9_-]+)", key)
    if m:
        b = layout.pictures().find(m.group(2))
        return b is not None and b.ref == key
    m = re.fullmatch(r"(commentary/[^/\\#]+\.json)#C\d+", key)
    return bool(m) and commentary_file(m.group(1))[0] is not None


@app.post("/__dev/save-checked")
async def dev_save_checked(request: Request):
    """One check or uncheck: {key, fp, on} -> dev-checked.json; answers the whole file. A damaged file is never overwritten."""
    refused = dev_refused(request, True)
    if refused:
        return refused
    body = await dev_body(request)
    key, fp, on = body.get("key"), body.get("fp"), body.get("on")
    if not isinstance(key, str) or not checked_key_ok(key) or not isinstance(fp, str) or not re.fullmatch(r"[0-9a-f]{8}", fp):
        return fail(400, "bad request: key (words/<topic>.json#<section id>, visuals/<topic>.visual.js#<section id> or "
                    "commentary/<name>.json#C1) "
                    "and fp are needed")
    try:
        found = read_json(CHECKED)
    except ValueError:
        return fail(409, "dev-checked.json is not valid JSON; not changed")
    if not isinstance(found, dict):
        return fail(409, "dev-checked.json is not an object; not changed")
    m = re.fullmatch(r"visuals/[^#]+#([A-Za-z0-9_-]+)", key)
    older = found.pop(OLD_PICTURE_KEY.format(m.group(1)), None) if m else None   # the earlier form's key: moved here
    keep = [f for f in (found.get(key) or {}).get("checked") or [] if f != fp]
    keep += [f for f in (older or {}).get("checked") or [] if f != fp and f not in keep]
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
    if re.fullmatch(r"commentary/[^/\\]+\.json", path) and not (HERE / path).is_file():
        return JSONResponse(None)   # no commentary for this version: the page shows none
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
    old = layout.old_form()
    if old:
        print(f"[dashboard] STOP: {old}", flush=True)
        sys.exit(1)
    pmap = copies.page_map(HERE)
    for words in [copies.old_layout(HERE), copies.rename_line(copies.old_reloads(pmap)) if copies.old_reloads(pmap) else None]:
        if words:
            print(f"[dashboard] {words}", flush=True)
    print(f"[dashboard] http://127.0.0.1:{port}/", flush=True)
    if DEV:
        print(f"[dashboard] dev mode, editing on: http://127.0.0.1:{port}/?dev=1", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__":
    main()
