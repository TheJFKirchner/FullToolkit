"""Filter choices to test a dashboard's words under (npm run wording, through python Analysis/check.py --scenarios).

Worked out from dashboard.config.json and the data, so a sentence that reads well with nothing chosen is also seen
with a region, a state, two categories, the quarter grain or a narrow range:
  - nothing chosen;
  - a choice filter: a spread of its values (a "within" child: each with its parent's value, as the page sets it);
  - a multi-select: some values alone, and two together;
  - a toggle: on; a period switch: each grain but the first; a number range: its middle third and its lower half;
  - a date range: its last three months;
  - one mixed choice: the first value of every choice filter that fits with the others.
At most PER values per filter and LIMIT choices in all, spread evenly. Each section gets only the filters that reach
it, as on the page (check.py does that).
"""
from __future__ import annotations

import datetime as dt

from . import tables

PER = 6
LIMIT = 48


def _spread(values: list, n: int = PER) -> list:
    """n values spread evenly over the list (all of them when there are n or fewer)."""
    if len(values) <= n:
        return list(values)
    step = (len(values) - 1) / (n - 1)
    return [values[round(i * step)] for i in range(n)]


def _pairs(m: dict, child_col: str, parent_col: str) -> dict:
    """{child value: parent value} from the first table holding both columns."""
    for name, entry in m["tables"].items():
        cols = entry.get("columns") or {}
        if child_col in cols and parent_col in cols:
            cur = tables._con.cursor()
            try:
                rows = cur.execute(f'SELECT DISTINCT CAST("{child_col}" AS VARCHAR), CAST("{parent_col}" AS VARCHAR) '
                                   f'FROM {tables._source_sql(tables._path(name, m))} WHERE "{child_col}" IS NOT NULL').fetchall()
            finally:
                cur.close()
            return {str(c): str(p) for c, p in rows}
    return {}


def _num(x: float) -> str:
    return f"{float(f'{x:.4g}'):.10f}".rstrip("0").rstrip(".") if x is not None else ""


def scenarios(options: dict | None = None, m: dict | None = None) -> list[dict]:
    """[{filter: value}], the first one {} (nothing chosen)."""
    m = m or tables.manifest()
    options = options or tables.filter_options(m)
    ranges = tables.filter_ranges(m)
    specs = tables.specs("filters")
    out: list[dict] = [{}]
    mixed: dict = {}
    for name, spec in specs.items():
        t = tables.filter_type(spec)
        values = [v for v in options.get(name, []) if v != tables.ALL]
        if t == "choice":
            parent = spec.get("within")
            pairs = _pairs(m, spec.get("column", name), specs[parent].get("column", parent)) if parent in specs else {}
            for v in _spread(values):
                out.append({parent: pairs[v], name: v} if v in pairs else {name: v})
            if values and not parent:
                mixed[name] = values[0]
        elif t == "multi":
            out += [{name: v} for v in _spread(values, max(2, PER // 2))]
            if len(values) >= 2:
                out.append({name: f"{values[0]}{tables.SEP}{values[1]}"})
        elif t == "toggle":
            out.append({name: "on"})
        elif t == "period":
            out += [{name: v} for v in values[1:]]
        elif t == "range":
            lo, hi = (ranges.get(name) or [None, None])[:2]
            if lo is not None and hi is not None and hi > lo:
                third = (hi - lo) / 3
                out.append({name: f"{_num(lo + third)}..{_num(hi - third)}"})
                out.append({name: f"..{_num(lo + (hi - lo) / 2)}"})
        elif t == "dates":
            lo, hi = (ranges.get(name) or [None, None])[:2]
            try:
                end = dt.date.fromisoformat(str(hi)[:10])
                start = max(dt.date.fromisoformat(str(lo)[:10]), end - dt.timedelta(days=91))
                out.append({name: f"{start.isoformat()}..{end.isoformat()}"})
            except (TypeError, ValueError):
                pass
    if len(mixed) >= 2:
        out.append(mixed)
    seen, unique = set(), []
    for s in out:
        key = tuple(sorted(s.items()))
        if key not in seen:
            seen.add(key)
            unique.append(s)
    if len(unique) > LIMIT:
        unique = [unique[0], *_spread(unique[1:], LIMIT - 1)]
    return unique


def label(choice: dict) -> str:
    return ", ".join(f"{k}={v}" for k, v in choice.items()) or "nothing chosen"
