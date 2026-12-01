"""Dependent ("cascading") filters: each filter's option list follows the other filters in force, worked out from the data.

Default for choice, multi and search filters whose columns share a table (no config needed):
  1. A choice or multi filter lists only the values that occur in at least one row together with the other filters'
     current values (its own value left out, so its list does not shrink to the one chosen). A multi-select keeps the
     values already ticked in its list until they are unticked. One exception, so a reader can still move to another
     region while a state is chosen: a filter whose every value sits in one value of another (state in region, seen
     in the data) does not narrow that other's list; nor does a "within" child narrow its parent's.
  2. A change that leaves another filter's value with no rows sets that filter back to All (a multi-select only when
     none of its ticked values is left; a search when its text matches no row). The page says so briefly. A page
     opened from a link is checked the same way, parents first, then config order.
  3. "within": "<filter>" on a filter (the child) names its parent: choosing a child value sets the parent to the one
     value it sits in (a multi parent: the values it sits in). Clearing the parent clears nothing.
A filter takes part with another only when it reaches every section the other reaches (dashboard-wide: all; a tab
filter: filters on its tab; a section filter: the filters of that section). Dates, toggles and number ranges take
no part: they narrow the sections' rows, never another filter's list (a range would make every list a query per
slider position for little gain). Results
are cached per filter state and data version, like section results (engine.py).
"""
from __future__ import annotations

import threading
from collections import OrderedDict

from . import tables
from .registry import section_tab

ALL, SEP = tables.ALL, tables.SEP
LISTED = ("choice", "multi")            # filters with an option list
CASCADE = ("choice", "multi", "search")  # filters that narrow, and are narrowed by, the others
_cache: "OrderedDict[tuple, object]" = OrderedDict()
_lock = threading.Lock()
CACHE_SIZE = 20000


def _version() -> tuple:
    """Changes with the data or the analysis code (engine.clear_cache() bumps its version) and with the config."""
    from . import engine
    cfg = tables.ROOT / "dashboard.config.json"
    files = tuple(sorted((f.name, f.stat().st_mtime) for f in tables.FILTERS.glob("*.filter.jsx"))) if tables.FILTERS.exists() else ()
    return engine.state["version"], cfg.stat().st_mtime if cfg.exists() else 0, files, str(tables.CURRENT)


def _cached(key: tuple, make):
    key = (*_version(), *key)
    with _lock:
        if key in _cache:
            _cache.move_to_end(key)
            return _cache[key]
    value = make()
    with _lock:
        _cache[key] = value
        while len(_cache) > CACHE_SIZE:
            _cache.popitem(last=False)
    return value


def specs() -> dict:
    """The filters that take part: choice, multi and search, in config order."""
    return {n: s for n, s in tables.specs("filters").items() if tables.filter_type(s) in CASCADE}


def in_force(value) -> bool:
    return value not in (None, "", ALL)


def column(name: str, spec: dict) -> str:
    return spec.get("column", name)


def covers(g: dict, f: dict) -> bool:
    """Does filter g reach every section filter f reaches? Then g may narrow f's list."""
    if g.get("section"):
        return f.get("section") == g["section"]
    if g.get("tab"):
        return f.get("tab") == g["tab"] or bool(f.get("section") and section_tab(f["section"]) == g["tab"])
    return True


def _cols(m: dict, table: str) -> dict:
    return m["tables"][table].get("columns") or {}


def _share(m: dict, a: str, b: str) -> bool:
    return any(a in _cols(m, t) and b in _cols(m, t) for t in m["tables"])


def relations(m: dict | None = None) -> dict:
    """{filter: [the other filters that can leave its value with no rows]} for the filters that take part."""
    m = m or tables.manifest()
    sp = specs()
    out = {}
    for f, fs in sp.items():
        out[f] = [g for g, gs in sp.items() if g != f and covers(gs, fs) and _share(m, column(f, fs), column(g, gs))]
    return out


def _sits_in(m: dict, finer: str, coarser: str) -> bool:
    """Does every value of column `finer` occur with one value of column `coarser` only (state in region)?"""
    def make():
        for t in m["tables"]:
            if finer in _cols(m, t) and coarser in _cols(m, t):
                src = tables._source_sql(tables._path(t, m))
                sql = (f'SELECT 1 FROM {src} WHERE "{finer}" IS NOT NULL GROUP BY "{finer}" '
                       f'HAVING COUNT(DISTINCT "{coarser}") > 1 LIMIT 1')
                if _query(sql, []):
                    return False
        return True
    return finer == coarser or _cached(("sits_in", finer, coarser), make)


def narrowing(m: dict | None = None, rel: dict | None = None) -> dict:
    """{filter: [the other filters whose values narrow its list]}: the relations without a child's hold on its parent
    (a "within" child, or a column whose every value sits in one value of the filter's column)."""
    m = m or tables.manifest()
    rel = rel if rel is not None else relations(m)
    sp, w = specs(), within(m)
    return {f: [g for g in gs if w.get(g) != f and not _sits_in(m, column(g, sp[g]), column(f, sp[f]))]
            for f, gs in rel.items()}


def within_problems(m: dict | None = None) -> dict:
    """{child: why its "within" is not used} for every "within" that names no usable parent."""
    m = m or tables.manifest()
    every = tables.specs("filters")
    out = {}
    for f, fs in every.items():
        p = fs.get("within")
        if p is None:
            continue
        if tables.filter_type(fs) not in LISTED:
            out[f] = f'it is a {tables.filter_type(fs)} filter; "within" works on choice and multi filters'
        elif p not in every:
            out[f] = f'"{p}" is not a filter (no Src/Filters/{p}.filter.jsx)'
        elif p == f:
            out[f] = "it names itself"
        elif tables.filter_type(every[p]) not in LISTED:
            out[f] = f'"{p}" is a {tables.filter_type(every[p])} filter; a parent must be a choice or multi filter'
        elif not _share(m, column(f, fs), column(p, every[p])):
            out[f] = f'no table has both "{column(f, fs)}" and "{column(p, every[p])}"'
    return out


def within(m: dict | None = None) -> dict:
    """{child: parent} for the "within" keys that work."""
    m = m or tables.manifest()
    bad = within_problems(m)
    return {f: s["within"] for f, s in tables.specs("filters").items() if s.get("within") is not None and f not in bad}


def info(m: dict | None = None) -> dict:
    """The filters that take part (the page checks their changes), each child's parent, which filters narrow which
    lists ("narrowing", choice and multi only), and why a "within" is ignored ("problems")."""
    m = m or tables.manifest()
    rel, w = relations(m), within(m)
    names = [f for f in rel if rel[f] or f in w]
    listed = {f for f, s in specs().items() if tables.filter_type(s) in LISTED}
    nar = {f: g for f, g in narrowing(m, rel).items() if g and f in listed}
    return {"names": names, "within": w, "narrowing": nar, "problems": within_problems(m)}


def _full(m: dict) -> dict:
    return _cached(("full",), lambda: tables.filter_options(m))


def _query(sql: str, args: list) -> list:
    with tables.LOCK.read():
        cur = tables._con.cursor()
        try:
            return cur.execute(sql, args).fetchall()
        finally:
            cur.close()


def _conditions(m: dict, table: str, cons: dict, sp: dict) -> tuple[list, list]:
    where, args = [], []
    for g, v in sorted(cons.items()):
        col = column(g, sp[g])
        if col not in _cols(m, table):
            continue
        cond = tables._where(sp[g], col, v)
        if cond:
            where.append(cond[0])
            args.extend(cond[1])
    return where, args


def _tables_for(m: dict, col: str, cons: dict, sp: dict) -> tuple[list, bool, dict]:
    """The tables to read for a column under these constraints -> (tables, union?, the constraints that bear on it).
    The tables holding the column and every constraint's column are read and their values joined (union); when no
    table holds them all, each table holding the column and some of them is read and only values found in every
    one of those count (intersection)."""
    having = [t for t in m["tables"] if col in _cols(m, t)]
    rel = {g: v for g, v in cons.items() if any(column(g, sp[g]) in _cols(m, t) for t in having)}
    if not rel:
        return having, True, rel
    full = [t for t in having if all(column(g, sp[g]) in _cols(m, t) for g in rel)]
    if full:
        return full, True, rel
    return [t for t in having if any(column(g, sp[g]) in _cols(m, t) for g in rel)], False, rel


def _values(m: dict, f: str, cons: dict) -> set | None:
    """The values of filter f's column found together with the constraints, or None when nothing narrows it."""
    sp = specs()
    col = column(f, sp[f])
    use, union, rel = _tables_for(m, col, cons, sp)
    if not rel:
        return None

    def make():
        sets = []
        for t in use:
            where, args = _conditions(m, t, rel, sp)
            sql = f'SELECT DISTINCT "{col}" FROM {tables._source_sql(tables._path(t, m))} WHERE {" AND ".join(where)}'
            sets.append({str(r[0]) for r in _query(sql, args) if r[0] is not None})
        if not sets:
            return set()
        return set.union(*sets) if union else set.intersection(*sets)
    return _cached(("values", f, tuple(sorted(rel.items()))), make)


def _rows_exist(m: dict, f: str, value: str, cons: dict) -> bool:
    """Is there a row with filter f at this value and the constraints? (for a search box, which has no list)"""
    sp = specs()
    col = column(f, sp[f])
    use, union, rel = _tables_for(m, col, cons, sp)
    if not rel:
        return True

    def make():
        hits = []
        for t in use:
            where, args = _conditions(m, t, {**rel, f: value}, sp)
            sql = f'SELECT 1 FROM {tables._source_sql(tables._path(t, m))} WHERE {" AND ".join(where)} LIMIT 1'
            hits.append(bool(_query(sql, args)))
        return any(hits) if union else all(hits)
    return _cached(("exists", f, value, tuple(sorted(rel.items()))), make)


def _constraints(f: str, values: dict, rel: dict) -> dict:
    return {g: values[g] for g in rel.get(f, []) if in_force(values.get(g))}


def possible(m: dict, f: str, value: str, values: dict, rel: dict) -> bool:
    """Can filter f hold this value with the others in `values`?"""
    if not in_force(value):
        return True
    t = tables.filter_type(specs()[f])
    cons = _constraints(f, values, rel)
    if t == "search":
        return _rows_exist(m, f, value, cons)
    found = _values(m, f, cons)
    if found is None:
        return True
    picked = [v for v in str(value).split(SEP) if v and v != ALL] if t == "multi" else [value]
    return any(v in found for v in picked)


def options(m: dict, f: str, values: dict, rel: dict) -> list:
    """[All, ...the values filter f may take now], in the order of its full list; ticked multi values stay."""
    full = _full(m).get(f, [ALL])
    found = _values(m, f, _constraints(f, values, rel))
    if found is None:
        return full
    keep = set(found)
    if tables.filter_type(specs()[f]) == "multi":
        keep |= {v for v in str(values.get(f) or "").split(SEP) if v and v != ALL}
    return [ALL, *[v for v in full if v != ALL and v in keep]]


def _parents(m: dict, child: str, value: str, parent: str) -> list:
    """The parent values the rows with this child value sit in, in the parent's list order."""
    found = _values(m, parent, {child: value}) if parent in specs() else None
    full = _full(m).get(parent, [ALL])
    return [v for v in full if v != ALL and found is not None and v in found]


def _order(names: list, w: dict) -> list:
    """Config order, with every parent ahead of its children."""
    out, seen = [], set()

    def add(n, depth=0):
        if n in seen or depth > len(names):
            return
        if w.get(n) in names:
            add(w[n], depth + 1)
        seen.add(n)
        out.append(n)
    for n in names:
        add(n)
    return out


def reconcile(values: dict, changed: list | None = None, m: dict | None = None) -> dict:
    """The filter state made consistent, and each filter's list for it.
    values: {filter: value}; changed: the filters just changed, latest first ([] when a page opens from a link).
    -> {"values": {filter: value}, "options": {filter: [All, ...]}, "changes": [{name, from, to, kind, because}]}
       kind "within": a parent set to follow its child; kind "reset": a value with no rows set back to All."""
    m = m or tables.manifest()
    sp = specs()
    rel, w = relations(m), within(m)
    vals = {n: str(values.get(n) if values.get(n) not in (None, "") else ALL) for n in sp}
    changes = []
    first = [c for c in dict.fromkeys(changed or []) if c in sp]
    queue, derived = list(first), []
    while queue:   # rule 3: a child value sets its parent (and that parent's parent)
        c = queue.pop(0)
        p = w.get(c)
        if not p or not in_force(vals[c]) or p in first or p in derived:
            continue
        found = _parents(m, c, vals[c], p)
        new = None
        if tables.filter_type(sp[p]) == "choice" and len(found) == 1:
            new = found[0]
        elif tables.filter_type(sp[p]) == "multi" and found:
            new = SEP.join(found)
        if new and new != vals[p]:
            changes.append({"name": p, "from": vals[p], "to": new, "kind": "within", "because": c})
            vals[p] = new
            derived.append(p)
            queue.append(p)
    order = [*first, *derived, *[n for n in _order(list(sp), w) if n not in first and n not in derived]]
    trusted = set(first[:1]) | set(derived)   # the reader's latest choice and the parents it set always stand
    kept: dict = {}
    for n in order:   # rule 2: in that order, a value with no rows beside the ones kept goes back to All
        v = vals[n]
        if n in trusted or not in_force(v) or possible(m, n, v, kept, rel):
            kept[n] = v
            continue
        because = next((g for g in order if g in rel.get(n, []) and in_force(kept.get(g))), None)
        changes.append({"name": n, "from": v, "to": ALL, "kind": "reset", "because": because})
        vals[n] = kept[n] = ALL
    nar = narrowing(m, rel)
    opts = {n: options(m, n, vals, nar) for n in sp if tables.filter_type(sp[n]) in LISTED and rel.get(n)}
    return {"values": vals, "options": opts, "changes": changes}


def clear_cache():
    with _lock:
        _cache.clear()
