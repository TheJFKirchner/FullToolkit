# Refreshes the deck's own data: runs every build() in tables/ (a deck may have none), writes each data/<name>.parquet safely,
# names the outputs its borrowed figures come from (refreshed by their own steps, never here), then checks and builds the deck.
# With --no-check the deck is still built (<folder name>.html), just not checked.
# Called by refresh.py at the top level of the deck: python refresh.py [--set name=value ...] [--no-check]
import argparse
import inspect
import os
import sys
import time
import traceback

from tool import core


def covers(m: dict) -> list:
    """One line per table: its rows, and for each filter column it holds, its range or how many values."""
    import pandas as pd
    lines = []
    for t in core.table_names():
        p = core.data_dir(m) / f"{t}.parquet"
        if not p.is_file():
            lines.append(f"  {t}: no data")
            continue
        df = pd.read_parquet(p)
        bits = []
        for f in core.filters(m):
            if f["column"] in df.columns:
                vals = sorted(str(v) for v in df[f["column"]].dropna().unique())
                if not vals:
                    bits.append(f"{f['column']}: none")
                elif f["control"] == "period":
                    bits.append(f"{f['column']} {vals[0]} to {vals[-1]}")
                else:
                    bits.append(f"{f['column']} {len(vals)} values")
        lines.append(f"  {t}: {len(df):,} rows" + (f"; {', '.join(bits)}" if bits else "; follows no filter"))
    return lines


def main(argv=None) -> int:
    a = argparse.ArgumentParser(description=f"Refresh the {core.KIND}'s data, then check it.")
    a.add_argument("--set", action="append", default=[], metavar="NAME=VALUE", help="a named setting build() reads")
    a.add_argument("--no-check", action="store_true", help="write the data only; skip the check")
    args = a.parse_args(argv)
    os.chdir(core.ROOT)
    try:
        m = core.read_map()
    except core.Problem as e:
        print(f"PROBLEM: {e}")
        return 1
    over = {}
    for s in args.set:
        k, eq, v = s.partition("=")
        if not eq or not k.strip():
            print(f"PROBLEM: --set {s}: write it as --set name=value")
            return 1
        if k.strip() not in (m.get("settings") or {}):
            print(f"PROBLEM: --set {k.strip()}: no such setting; {core.MAP_NAME} \"settings\" has: {', '.join(m.get('settings') or {}) or 'none'}")
            return 1
        over[k.strip()] = v
    st = core.settings(m, over)
    out = core.data_dir(m)
    out.mkdir(parents=True, exist_ok=True)
    names, failed = core.table_names(), []
    if not names:
        print("Tables: none (every figure is borrowed, or the deck has none)")
    print("Settings: " + (", ".join(f"{k}={v}" for k, v in st.items()) or "none"))
    for t in names:
        t0 = time.time()
        try:
            mod = core.load_table(t)
            build = getattr(mod, "build", None)
            if not callable(build):
                raise core.Problem(f"tables/{t}.py has no build() function: add one that returns the table as a DataFrame")
            df = build(st) if inspect.signature(build).parameters else build()
            import pandas as pd
            if not isinstance(df, pd.DataFrame):
                raise core.Problem(f"tables/{t}.py build() returned {type(df).__name__}: return a pandas DataFrame")
            tmp = out / f"{t}.parquet.tmp"
            df.to_parquet(tmp, index=False)
            os.replace(tmp, out / f"{t}.parquet")
            print(f"  wrote {t}.parquet: {len(df):,} rows ({time.time() - t0:.1f}s)")
        except core.Problem as e:
            failed.append(t)
            print(f"PROBLEM: {e} (the old {t}.parquet is kept)")
        except Exception as e:  # noqa: BLE001 - the person sees the error, its file and line
            failed.append(t)
            tb = traceback.extract_tb(e.__traceback__)
            at = next((f"line {f.lineno}" for f in reversed(tb) if f.filename.endswith(f"{t}.py")), "")
            print(f"PROBLEM: tables/{t}.py build() failed{' at ' + at if at else ''}: {type(e).__name__}: {e} (the old {t}.parquet is kept)")
        finally:
            tmp = out / f"{t}.parquet.tmp"
            if tmp.exists():
                tmp.unlink()
    if names:
        print("The data now covers:")
        print("\n".join(covers(m)))
    froms = sorted({str(s["from"]) for s in core.slides(m) if s["from"]})
    if froms:
        print("Borrowed figures are read from " + ", ".join(froms) + " as their data is now: refresh those first (their own refresh steps)")
    code = 1 if failed else 0
    if not args.no_check:
        from tool import check
        code = check.main([]) or code
    else:
        from tool import build
        code = build.main([]) or code
    return code


if __name__ == "__main__":
    sys.exit(main())
