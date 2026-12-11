# Prints what one figure returns, as plain text, for an agent writing commentary or a builder checking numbers.
# Run from the dashboard or report folder: python tool/figure.py <table>.<function> [--filter name=value ...] [--by <filter name>]
# Reads the data folder's Parquet files and tables/*.py; no server. --filter narrows as the page would (a multi-select: name=a,b);
# --by prints the result once for all, then once per value of that filter. Unknown figure or filter: one line; exit 1.
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import core  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass

MAX_ROWS = 200


def every_figure() -> list:
    out = []
    for t in core.table_names():
        try:
            out += [f"{t}.{n}" for n in core.figures_of(core.load_table(t))]
        except core.Problem:
            continue
    return out


def cell(v) -> str:
    if v is None:
        return ""
    if isinstance(v, float):
        return repr(v)
    if isinstance(v, (dict, list)):
        return str(v)
    return str(v)


def is_rows(v) -> bool:
    return isinstance(v, list) and v and all(isinstance(r, dict) for r in v)


def table(rows: list, indent: str) -> list:
    cols = list(dict.fromkeys(k for r in rows for k in r))
    shown = rows[:MAX_ROWS]
    cells = [[cell(r.get(c)) for c in cols] for r in shown]
    width = [max([len(c)] + [len(x[i]) for x in cells]) for i, c in enumerate(cols)]
    num = [all(isinstance(r.get(c), (int, float)) or r.get(c) is None for r in shown) for c in cols]
    line = lambda xs: indent + "  ".join(x.rjust(w) if n else x.ljust(w) for x, w, n in zip(xs, width, num)).rstrip()  # noqa: E731
    out = [line(cols)] + [line(x) for x in cells]
    out.append(f"{indent}({len(rows)} row{'s' if len(rows) != 1 else ''}" + (f"; the first {MAX_ROWS} shown)" if len(rows) > MAX_ROWS else ")"))
    return out


def show(v, indent: str = "") -> list:
    """A figure's answer as lines: name: value for single values, an aligned table for a set of rows."""
    if is_rows(v):
        return table(v, indent)
    if isinstance(v, dict):
        out = []
        for k, x in v.items():
            if is_rows(x) or (isinstance(x, dict) and x):
                out.append(f"{indent}{k}:")
                out += show(x, indent + "  ")
            elif isinstance(x, list):
                out.append(f"{indent}{k}: " + (", ".join(cell(i) for i in x[:MAX_ROWS]) if x else "(empty)"))
            else:
                out.append(f"{indent}{k}: {cell(x)}")
        return out or [f"{indent}(empty)"]
    if isinstance(v, list):
        return [f"{indent}" + (", ".join(cell(i) for i in v[:MAX_ROWS]) if v else "(empty)")]
    return [f"{indent}{cell(v)}"]


def said(chosen: dict) -> str:
    on = {k: v for k, v in chosen.items() if v not in (None, "", [])}
    return ", ".join(f"{k}={','.join(v) if isinstance(v, list) else v}" for k, v in on.items()) or "none"


def main(argv=None) -> int:
    a = argparse.ArgumentParser(description="Print what one figure returns.")
    a.add_argument("figure", help="<table>.<function>, as the map names it")
    a.add_argument("--filter", action="append", default=[], metavar="NAME=VALUE", help="narrow as the page would; a multi-select: name=a,b")
    a.add_argument("--by", metavar="FILTER", help="print the result for all, then once per value of this filter")
    args = a.parse_args(argv)
    try:
        m = core.read_map()
    except core.Problem as e:
        print(f"PROBLEM: {e}")
        return 1
    import os
    os.chdir(core.ROOT)
    figs = every_figure()
    if args.figure not in figs:
        print(f"No figure {args.figure}: the figures are {', '.join(figs) or 'none (tables/ holds no figure function)'}")
        return 1
    fs = {f["name"]: f for f in core.filters(m)}
    names = f"the filters are {', '.join(fs)}" if fs else (f"a {core.KIND} has no filters" if core.IS_REPORT else f"{core.MAP_NAME} has no filters")
    chosen = {}
    for s in args.filter:
        k, eq, v = s.partition("=")
        k = k.strip()
        if not eq or k not in fs:
            print(f"No filter {k or s}: {names}" if eq else f"--filter {s}: write it as name=value; {names}")
            return 1
        chosen[k] = [x.strip() for x in v.split(",") if x.strip()] if fs[k]["control"] == "multi-select" else v.strip()
    if args.by and args.by not in fs:
        print(f"No filter {args.by}: {names}")
        return 1
    d = core.Data()
    runs = [(chosen, None)]
    if args.by:
        base = {k: v for k, v in chosen.items() if k != args.by}
        runs = [(base, "all")] + [(dict(base, **{args.by: v}), ",".join(v) if isinstance(v, list) else v)
                                  for v in d.cases(m, fs[args.by])]
    for i, (ch, head) in enumerate(runs):
        try:
            got = d.run(m, args.figure, ch)
        except core.Problem as e:
            print(f"PROBLEM: {e}")
            return 1
        except Exception as e:  # noqa: BLE001 - the figure's own error, with its file
            t, _, fn = args.figure.partition(".")
            print(f"PROBLEM: tables/{t}.py {fn}() failed ({said(ch)}): {type(e).__name__}: {e}")
            return 1
        if i:
            print()
        title = f"{args.figure}  (filters: {said(ch)})" if head is None else f"== {args.by}: {head}  ({args.figure}; filters: {said(ch)})"
        print(title)
        if got["ignores"] and any(ch.get(n) not in (None, "", []) for n in got["ignores"]):
            print(f"  (does not follow: {', '.join(n for n in got['ignores'] if ch.get(n) not in (None, '', []))})")
        print("\n".join(show(got["data"], "  ")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
