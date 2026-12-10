# One table of the dashboard, worked out as the server would for a reader's filter choices: its rows or its figures, as JSON.
# Reads: page-map.json (filters, tabs, "draws", "ignores"), calculations/<topic>.py (run in this process), one saved copy of
#   the data (data/app.duckdb, or with slow filters the copy --set picks: pylib/copies.py), read only.
# Writes nothing and starts no server. A deck's "draws" line ("dashboard::<topic>.<table>") reads a dashboard table through it.
# Run from the dashboard folder: python tools/data.py <topic>.<table> [figures] [--filter <name>=<value> ...]
#   [--set <slow filter>=<value> ...] [--json]   (or python run.py data ...)
#   figures: the figures the table returns, as one object; else its rows, a list. --json is the only output (accepted for
#   the same command line as a report's data command).
#   --filter: a fast filter's value, as a reader would choose it (a multi-select: values joined by commas; a date range or a
#   number range: <from>..<to>; a toggle: true or false). None given: no fast filter is set (each at All).
#   --set: the saved copy, by each slow filter's value (none given: the copy the page starts on, the newest).
#   As POST /api/section does, the filters the table "ignores" are dropped, and so are those placed on a tab or section that no
#   section drawing this table sits on (each named on a note line on stderr).
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common as c  # noqa: E402

USAGE = ("python tools/data.py <topic>.<table> [figures] [--filter <name>=<value> ...] [--set <slow filter>=<value> ...] "
         "[--json]")


def fail(msg: str) -> int:
    print(f"data: {msg}")
    return 1


def value_of(kind: str, raw: str):
    """A --filter value as the page sends it for that kind of filter."""
    if kind == "multi-select":
        return [v.strip() for v in raw.split(",") if v.strip()]
    if kind in ("date-range", "range"):
        lo, sep, hi = raw.partition("..")
        if not sep:
            raise c.Stop(f'a {kind} filter takes <from>..<to> (either end may be left empty), not "{raw}"')
        if kind == "date-range":
            return {"from": lo.strip() or None, "to": hi.strip() or None}
        try:
            return {"low": float(lo) if lo.strip() else None, "high": float(hi) if hi.strip() else None}
        except ValueError:
            raise c.Stop(f'a range filter takes numbers, <low>..<high>, not "{raw}"')
    if kind == "toggle":
        if raw.lower() not in ("true", "false"):
            raise c.Stop(f'a toggle filter takes true or false, not "{raw}"')
        return raw.lower() == "true"
    return raw


def main() -> int:
    ap = argparse.ArgumentParser(usage=USAGE)
    ap.add_argument("what", nargs="+")
    ap.add_argument("--filter", action="append", default=[])
    ap.add_argument("--set", action="append", default=[])
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    ref, rest = a.what[0], a.what[1:]
    if rest not in ([], ["figures"]):
        return fail(f"use: {USAGE}")
    from pylib import layout
    if not layout.split(ref):
        return fail(f'"{ref}" is not a table: write <topic>.<table>, as page-map.json "draws" names them '
                    f"(tables drawn: {', '.join(sorted(set(layout.draws(c.read_map()).values()))) or 'none'})")
    try:
        c.refuse_old()
        specs = c.filter_specs()
        slow = {n for n, f in specs.items() if f["type"] == "slow"}
        asked, chosen = {}, {}
        for kv in a.set:
            k, eq, v = kv.partition("=")
            if not eq or not k.strip():
                return fail(f"--set {kv}: write <slow filter>=<value> (e.g. --set as_of=2026-09)")
            asked[k.strip()] = v.strip()
        for kv in a.filter:
            k, eq, v = kv.partition("=")
            k = k.strip()
            if not eq or not k:
                return fail(f"--filter {kv}: write <filter>=<value> (e.g. --filter claim_type=facility)")
            if k not in specs:
                return fail(f"--filter {k}: the dashboard has no filter \"{k}\" (page-map.json filters: {', '.join(specs) or 'none'})")
            if k in slow:
                return fail(f"--filter {k}: {k} is a slow filter (it picks the saved copy): give it as --set {k}={v.strip()}")
            chosen[k] = value_of(specs[k]["type"], v.strip())
        pmap = c.read_map()
        topic, name = layout.split(ref)
        if not layout.calc_path(topic).is_file():
            return fail(f"{ref}: there is no {layout.calc_rel(topic)}")
        tables = layout.tables_of(layout.load_topic(topic), topic)
        fn = tables.get(name)
        if not callable(fn):
            return fail(f'{layout.calc_rel(topic)}: TABLES has no "{name}" (its tables: {", ".join(map(str, tables)) or "none"})')
        # the filters the server would pass on: not those the table ignores, not those placed where no section drawing it sits
        ignores = layout.table_ignores(pmap, ref)
        drawing = [s for s, r in layout.draws(pmap).items() if r == ref]
        filters = {}
        for k, v in chosen.items():
            if k in ignores:
                print(f"data: note: {ref} ignores {k} (page-map.json \"ignores\"): left out, as the page leaves it out",
                      file=sys.stderr)
            elif drawing and not any(k in c.reaching(s) for s in drawing):
                print(f"data: note: {k} is placed where no section drawing {ref} sits: left out, as the page leaves it out",
                      file=sys.stderr)
            else:
                filters[k] = v
        db = c.open_db(asked)
        try:
            out = fn(db, filters) or {}
        finally:
            db.close()
        if not isinstance(out, dict):
            return fail(f'{ref} must return {{"rows": [...], "figures": {{...}}}}')
    except (c.Stop, layout.Problem) as e:
        return fail(str(e))
    except Exception as e:   # noqa: BLE001 - said in plain words, as the server says it
        from pylib.dash import plain_error
        return fail(plain_error(e, layout.calc_rel(layout.split(ref)[0])))
    if rest == ["figures"]:
        body = {str(k): c.plain(v) for k, v in (out.get("figures") or {}).items()}
    else:
        rows = out.get("rows")
        if hasattr(rows, "to_dict"):
            rows = rows.to_dict(orient="records")
        body = [{str(k): c.plain(v) for k, v in r.items()} for r in rows or []]
    sys.stdout.write(json.dumps(body, indent=1, default=str) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
