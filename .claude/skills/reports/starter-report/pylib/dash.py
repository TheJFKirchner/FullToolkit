# Helpers a calculations/<topic>.py table may use: safe filters, grouped sums and counts, largest and smallest.
# Reads: the DuckDB connection the server passes to a table function (db, filters). Writes nothing.
# Filters: where() reads each filter's column and kind from page-map.json in the dashboard folder.
# Use: from pylib.dash import where, sum_by, count_by, one, extremes, grain, frame
# frame(db, table, filters, only): the loaded table as a pandas DataFrame, narrowed as where() narrows a query.
# only= (where, sum_by, count_by): a value, a list, (operator, value), None; only_words(only) says it in plain words.
# plain_error(e, file): a table's failure in plain words (server.py and run.py check use it).
# reaches(place, section, tab): does a filter at this page-map place reach the section (server, run.py, tools use it).
# TRACE: run.py and tools/ set it to a list while a table runs; columns(), where() and grain() add what it read to it
#   (a "grain" entry: the table follows a period filter).
import json
import re
import traceback
from pathlib import Path

NUMBER_TYPE = re.compile(r"^(TINYINT|SMALLINT|INTEGER|INT|BIGINT|HUGEINT|UTINYINT|USMALLINT|UINTEGER|UBIGINT|UHUGEINT|"
                         r"FLOAT|REAL|DOUBLE|DECIMAL|NUMERIC)", re.I)
TYPE_WORD = {"VARCHAR": "text", "DATE": "date", "TIMESTAMP": "date", "BOOLEAN": "true/false", "TIME": "time"}
TRACE = None   # None, or a list: ("table", name) for each table read, ("where", (its columns), {only}) for each where()


def _note(*what):
    if TRACE is not None:
        TRACE.append(what)


def columns(db, table):
    """The column names of a table in data/app.duckdb (an unknown table raises)."""
    _note("table", table)
    found = [r[0] for r in db.execute(
        "SELECT column_name FROM information_schema.columns WHERE table_name = ? ORDER BY ordinal_position",
        [table]).fetchall()]
    if not found:
        raise ValueError(f'no table "{table}" in the data (run python load.py)')
    return found


def column_types(db, table):
    """{column: DuckDB type} of a table in data/app.duckdb."""
    _note("table", table)
    return dict(db.execute("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = ? "
                           "ORDER BY ordinal_position", [table]).fetchall())


def _page_filters():
    """The page map's filters by name: {name: {column, kind, ...}} (page-map.json in the dashboard folder)."""
    f = Path(__file__).resolve().parent.parent / "page-map.json"
    found = json.loads(f.read_text(encoding="utf-8")).get("filters") if f.is_file() else None
    return {x["name"]: x for x in found if isinstance(x, dict) and x.get("name")} if isinstance(found, list) else {}


def _chosen(value):
    """False when a filter value means no filter: missing, empty, "All", false, a date range without both ends, a
    number range with neither end."""
    if value is None or value is False or value == "" or value == "All":
        return False
    if isinstance(value, dict):
        if "low" in value or "high" in value:
            return value.get("low") is not None or value.get("high") is not None
        return bool(value.get("from")) and bool(value.get("to"))
    return not (isinstance(value, (list, tuple)) and (not value or "All" in value))


def _kind(spec):
    """A filter line's kind without a copy's number: "dropdown-2" -> "dropdown"."""
    return re.sub(r"-\d+$", "", str(spec.get("kind") or "dropdown"))


PERIOD_SQL = {"m": "strftime({c}, '%Y-%m')", "q": "strftime({c}, '%Y') || '-Q' || CAST(quarter({c}) AS VARCHAR)",
              "y": "strftime({c}, '%Y')"}


def grain(filters):
    """The time grain a period filter sets: "m", "q" or "y" (its value, else its line's "default"; no period filter: "m")."""
    _note("grain")
    for name, spec in _page_filters().items():
        if _kind(spec) == "period":
            v = (filters or {}).get(name) or spec.get("default")
            return v if v in PERIOD_SQL else "m"
    return "m"


def where(filters, table_columns, only=None):
    """A WHERE clause and its parameters from the filters whose column is one of table_columns. A filter's column and
    kind come from its page-map line (no line: the filter's name is the column, one value): dropdown = that value,
    multi-select = any of the values, date-range {"from", "to"} = those days and the days between, search = the
    text appears in the column (any case), toggle true = the column is true, range {"low", "high"} = the number lies
    between them (both included; either may be null). A period filter (a grain) and a line with "slow" (it picks
    the saved copy of the data the section reads) narrow nothing here.
    only: fixed conditions the section always applies, per column: a value (equals: {"status": "paid"}), a list (any
    of them: ["paid", "open"]), a pair (operator, value) with operator =, !=, >, >=, <, <=, "in" or "not in" (a list),
    "between" (a pair low, high, both included), None (empty) or ("!=", None) (not empty). A filter on a column in
    only narrows nothing. A column not in the table, or an unknown operator, raises. Values are never pasted into SQL."""
    _note("where", tuple(table_columns or ()), dict(only or {}))
    parts, params = [], []
    specs = _page_filters()
    for name, value in (filters or {}).items():
        spec = specs.get(name, {})
        col, kind = spec.get("column", name), _kind(spec)
        if kind == "period" or spec.get("slow"):
            continue
        if col not in table_columns or col in (only or {}) or not _chosen(value):   # a fixed condition wins
            continue
        if kind == "range" and isinstance(value, dict):
            for key, op in (("low", ">="), ("high", "<=")):
                if value.get(key) is not None:
                    parts.append(f'TRY_CAST("{col}" AS DOUBLE) {op} ?')
                    params.append(float(value[key]))
        elif kind == "date-range" and isinstance(value, dict):
            parts.append(f'CAST("{col}" AS DATE) BETWEEN CAST(? AS DATE) AND CAST(? AS DATE)')
            params.extend([value["from"], value["to"]])
        elif kind == "search":
            parts.append(f'contains(lower(CAST("{col}" AS VARCHAR)), lower(?))')
            params.append(str(value))
        elif kind == "toggle":
            parts.append(f'"{col}" = TRUE')
        elif isinstance(value, (list, tuple)):
            parts.append(f'"{col}" IN ({", ".join("?" for _ in value)})')
            params.extend(value)
        else:
            parts.append(f'"{col}" = ?')
            params.append(value)
    for col, value in (only or {}).items():
        if col not in table_columns:
            raise ValueError(f'only: no column "{col}" in the table (its columns: {", ".join(table_columns)})')
        sql, values = _only_part(col, value)
        if sql:
            parts.append(sql)
            params.extend(values)
    return ("WHERE " + " AND ".join(parts) if parts else ""), params


ONLY_OPS = ("=", "!=", ">", ">=", "<", "<=", "in", "not in", "between")


def _only_form(col, value):
    """One only= entry as (operator, value): a plain value "=", a list "in", a pair (operator, value) as written.
    An unknown operator, or a value of the wrong shape for its operator, raises one plain line."""
    if isinstance(value, list):
        return "in", value
    if isinstance(value, tuple):
        if len(value) != 2 or not isinstance(value[0], str):
            raise ValueError(f"only: {col} = {value!r} is not a form only= takes (a value, a list of values, "
                             f"or a pair (operator, value))")
        op, v = value[0].strip().lower(), value[1]
        if op not in ONLY_OPS:
            raise ValueError(f'only: "{value[0]}" for {col} is not an operator; use one of '
                             f'{", ".join(ONLY_OPS)} (a list, not a pair, means any of several values)')
        if op in ("in", "not in") and not isinstance(v, (list, tuple)):
            raise ValueError(f'only: ("{op}", ...) for {col} takes a list of values')
        if op == "between" and (not isinstance(v, (list, tuple)) or len(v) != 2):
            raise ValueError(f'only: ("between", ...) for {col} takes a pair (low, high)')
        if v is None and op not in ("=", "!="):
            raise ValueError(f'only: ("{op}", None) for {col}: empty can only be tested with "=" or "!="')
        return op, v
    return "=", value


def _only_part(col, value):
    """The SQL and parameters of one only= entry ("" when a plain value means no filter: "", "All", false)."""
    op, v = _only_form(col, value)
    c = f'"{col}"'
    if op == "=" and v is None:
        return f"{c} IS NULL", []
    if op == "!=" and v is None:
        return f"{c} IS NOT NULL", []
    if op == "=" and not isinstance(value, tuple) and not _chosen(v):   # a plain value as before
        return "", []
    if op in ("in", "not in"):
        if not v:
            return ("FALSE", []) if op == "in" else ("", [])
        return f'{c} {op.upper()} ({", ".join("?" for _ in v)})', list(v)
    if op == "between":
        return f"{c} BETWEEN ? AND ?", list(v)
    return f"{c} {'<>' if op == '!=' else op} ?", [v]


def only_words(only):
    """only= in plain words: {"status": "paid", "paid_amount": (">=", 50)} -> "status = paid and paid_amount >= 50"."""
    out = []
    for col, value in (only or {}).items():
        op, v = _only_form(col, value)
        if v is None:
            out.append(f"{col} is {'empty' if op == '=' else 'not empty'}")
        elif op in ("in", "not in"):
            out.append(f"{col} {'is' if op == 'in' else 'is not'} one of {', '.join(map(str, v))}")
        elif op == "between":
            out.append(f"{col} between {v[0]} and {v[1]}")
        else:
            out.append(f"{col} {op} {v}")
    return " and ".join(out)


def rows(db, sql, params=()):
    """Every row of a query, as a list of dicts."""
    cur = db.execute(sql, list(params))
    names = [d[0] for d in cur.description]
    return [dict(zip(names, r)) for r in cur.fetchall()]


def one(db, sql, params=()):
    """The first row of a query, as a dict ({} when there is none)."""
    found = rows(db, sql, params)
    return found[0] if found else {}


def frame(db, table, filters=None, only=None):
    """The loaded table as a pandas DataFrame, in the order its rows were loaded, narrowed by the filters and only= exactly
    as where() narrows a query (so pandas code can move into a calculations file unchanged)."""
    cols = columns(db, table)
    w, params = where(filters, cols, only)
    return db.execute(f'SELECT * FROM "{table}" {w} ORDER BY rowid', list(params)).df()


def _group(db, table, by, measure, name, filters, only, month):
    cols = columns(db, table)
    if by not in cols:
        raise ValueError(f'no column "{by}" in table "{table}"')
    w, params = where(filters, cols, only)
    label = PERIOD_SQL[grain(filters)].format(c=f'"{by}"') if month else f'"{by}"'
    keep = f'WHERE "{by}" IS NOT NULL' if not w else f'{w} AND "{by}" IS NOT NULL'
    order = "1" if month else "2 DESC, 1"
    return rows(db, f'SELECT {label} AS "{by}", {measure} AS "{name}" FROM "{table}" {keep} GROUP BY 1 ORDER BY {order}', params)


def sum_by(db, table, by, value, filters=None, only=None, month=False):
    """value summed per by, largest first. month=True: by is a date, shown as 2026-05, in date order (a period filter
    set to quarter or year: 2026-Q2 or 2026)."""
    types = column_types(db, table)
    if value not in types:
        raise ValueError(f'no column "{value}" in table "{table}"')
    if not NUMBER_TYPE.match(types[value]):
        kind = TYPE_WORD.get(re.split(r"[ (]", types[value])[0].upper(), types[value].lower())
        raise ValueError(f"cannot sum the {kind} column {value} (use count_by, or pick a number column)")
    return _group(db, table, by, f'sum("{value}")', value, filters, only, month)


def count_by(db, table, by, name="rows", filters=None, only=None, month=False):
    """Rows counted per by, largest first, in a column called name."""
    return _group(db, table, by, "count(*)", name, filters, only, month)


def extremes(found, label, value):
    """Figures for grouped rows: total, largest (and its label and share of the total), smallest (and its label)."""
    if not found:
        return {"total": 0, "largest": None, "largest_label": None, "largest_share": None,
                "smallest": None, "smallest_label": None}
    total = sum(r[value] for r in found)
    big = max(found, key=lambda r: r[value])
    small = min(found, key=lambda r: r[value])
    return {"total": total, "largest": big[value], "largest_label": big[label],
            "largest_share": big[value] / total if total else None,
            "smallest": small[value], "smallest_label": small[label]}


def _caret_column(msg):
    """The column inside the part of the query DuckDB points at (LINE 1: ... with ^^^ under it), or None."""
    lines = msg.split("\n")
    for i, ln in enumerate(lines[:-1]):
        m = re.match(r"LINE \d+: ", ln)
        caret = re.search(r"\^+", lines[i + 1])
        if m and caret:
            part = ln[caret.start():caret.end()]
            found = re.search(r'\(\s*(?:DISTINCT\s+)?"?([A-Za-z_][\w ]*?)"?\s*\)', part, re.I)
            return found.group(1) if found else None
    return None


def reaches(place, sid, tab):
    """Does a filter at this page-map place reach section sid (on tab; None: on no tab)? "dashboard" (or none): every
    section; "tab:<id>": that tab's sections only; "section:<id>": that section only. A section's "ignores" is apart."""
    place = str(place or "dashboard")
    if place.startswith("section:"):
        return place[8:] == sid
    if place.startswith("tab:"):
        return tab is not None and place[4:] == tab
    return True


def plain_error(e, where=None):
    """A table's failure as one line: the common DuckDB type errors in plain words, anything else the exception's own
    first line (and its line in the file when known). where: the file, put first ("calculations/paid.py: ...")."""
    msg = str(e)
    head = next((x.strip() for x in msg.split("\n") if x.strip()), "")
    words = None
    m = re.search(r"argument types '(\w+)\((\w+)[^']*\)'", msg)
    if m and m.group(2).upper() in TYPE_WORD:
        fn, kind, col = m.group(1).lower(), TYPE_WORD[m.group(2).upper()], _caret_column(msg)
        verb = {"sum": "sum", "avg": "average", "mean": "average", "median": "take the median of"}.get(fn, f"use {fn}() on")
        what = f"the {kind} column {col}" if col else f"a {kind} column"
        words = f"cannot {verb} {what} ({'use count_by, or pick a number column' if fn == 'sum' else 'pick a number column'})"
    elif (m := re.search(r'Referenced column "([^"]+)" not found', msg)):
        words = f"no column {m.group(1)} in the table (python run.py status lists the columns)"
    elif (m := re.search(r"Could not convert string '([^']*)' to (\w+)(?:.*?source column (\w+))?", msg)):
        col = f"the column {m.group(3)}" if m.group(3) else "a column"
        words = f"{col} holds text such as '{m.group(1)[:30]}', which cannot be read as a number"
    elif (m := re.search(r"Table with name (\S+) does not exist", msg)):
        words = f"no table {m.group(1)} in the data (load.py's TABLES names the tables)"
    line = None
    if words is None:
        if isinstance(e, SyntaxError):
            line, head = e.lineno, e.msg
        elif where:
            line = next((f.lineno for f in reversed(traceback.extract_tb(e.__traceback__))
                         if Path(f.filename).as_posix().endswith(where)), None)
        words = head if isinstance(e, ValueError) and head else f"{type(e).__name__}: {head}" if head else type(e).__name__
    at = f"{where} line {line}" if where and line else where
    return f"{at}: {words}" if at else words
