# Loads the dashboard's input files, then its prepared tables, into data/app.duckdb.
# Reads: the files listed in TABLES (paths relative to this folder; .csv .tsv .parquet .xlsx), then each prepare/<table>.py.
# Writes: data/app.duckdb (replaced whole, only when every table loads); data/settings.json (the values it ran with).
#   --out <file>: every table to that file instead; data/app.duckdb and data/settings.json are left alone (the server's
#   reload swaps the file in itself).
# Run: python load.py [--set name=value ...] [--out <file>]. Stop python server.py first: Windows will not replace a file in use.
import argparse
import importlib.util
import inspect
import json
import sys
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent

# One line per input file: table name (what sections call it) -> file. {name} in a path takes a setting:
#   "claims": "../inputs/claims_{as_of}.csv"
TABLES = {
    # "claims": "../inputs/claims.csv",
}

# Settings and their defaults; python load.py --set as_of=2026-09-30 overrides one for this load.
SETTINGS = {}

# A table made from tables already loaded: prepare/<table>.py, run after the files, in name order
# (or list names here to run those first, in this order). Example, prepare/claims_paid.py:
#   def build(db, settings):            # or def build(db):
#       return "SELECT * FROM claims WHERE status = 'paid'"
# build returns a SELECT, a DataFrame or a DuckDB relation, or creates the table itself and returns None.
ORDER = []


def load(con, name, path, settings):
    try:
        f = (HERE / path.format(**settings)).resolve()
    except KeyError as e:
        raise SystemExit(f"{name}: its path uses {e}, which is not in SETTINGS or --set")
    if not f.exists():
        raise SystemExit(f"{name}: {f.name} not found (paths are relative to the dashboard folder)")
    kind = f.suffix.lower()
    if kind in (".csv", ".tsv"):
        con.execute(f'CREATE TABLE "{name}" AS SELECT * FROM read_csv(?, delim=?, header=true)',
                    [str(f), "\t" if kind == ".tsv" else ","])
    elif kind == ".parquet":
        con.execute(f'CREATE TABLE "{name}" AS SELECT * FROM read_parquet(?)', [str(f)])
    elif kind in (".xlsx", ".xls"):
        import pandas as pd
        con.register("excel_sheet", pd.read_excel(f))
        con.execute(f'CREATE TABLE "{name}" AS SELECT * FROM excel_sheet')
        con.unregister("excel_sheet")
    else:
        raise SystemExit(f"{name}: unsupported file type {kind} (.csv .tsv .parquet .xlsx)")
    report(con, name, f"from {f.name}")


def prepare(con, script, settings):
    name = script.stem
    spec = importlib.util.spec_from_file_location(f"prepare_{name}", script)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if not hasattr(mod, "build"):
        raise SystemExit(f"prepare/{script.name}: no build(db) function")
    takes_settings = len(inspect.signature(mod.build).parameters) > 1
    try:
        out = mod.build(con, settings) if takes_settings else mod.build(con)
        if isinstance(out, str):
            con.execute(f'CREATE TABLE "{name}" AS {out}')
        elif out is not None:
            con.register("prepared", out)
            con.execute(f'CREATE TABLE "{name}" AS SELECT * FROM prepared')
            con.unregister("prepared")
    except Exception as e:
        raise SystemExit(f"prepare/{script.name}: {type(e).__name__}: {e}")
    if not con.execute("SELECT count(*) FROM duckdb_tables() WHERE table_name = ?", [name]).fetchone()[0]:
        raise SystemExit(f"prepare/{script.name}: build returned nothing and made no table {name}")
    report(con, name, f"prepared by prepare/{script.name}")


def report(con, name, how):
    rows = con.execute(f'SELECT count(*) FROM "{name}"').fetchone()[0]
    print(f"  {name}: {rows} rows {how}")


def main():
    ap = argparse.ArgumentParser(description="Load the input files and prepared tables into data/app.duckdb.")
    ap.add_argument("--set", action="append", default=[], metavar="name=value", help="a setting for this load (repeatable)")
    ap.add_argument("--out", help="write the tables to this file (from this folder) instead of data/app.duckdb")
    a = ap.parse_args()
    bad = [s for s in a.set if "=" not in s]
    if bad:
        raise SystemExit(f"--set wants name=value, got {', '.join(bad)}")
    settings = {**SETTINGS, **dict(s.split("=", 1) for s in a.set)}
    folder = HERE / "prepare"
    scripts = {p.stem: p for p in sorted(folder.glob("*.py")) if not p.name.startswith("_")} if folder.exists() else {}
    unknown = [n for n in ORDER if n not in scripts]
    if unknown:
        raise SystemExit(f"ORDER names {', '.join(unknown)}: no such file in prepare/")
    scripts = [scripts[n] for n in ORDER] + [p for n, p in scripts.items() if n not in ORDER]
    if not TABLES and not scripts:
        raise SystemExit("No input files yet: add a line to TABLES in load.py")
    if settings:
        print(f"Settings: {json.dumps(settings)}")
    out = HERE / (a.out or "data/app.duckdb")
    shown = a.out or "data/app.duckdb"
    tmp = out.with_suffix(".loading")
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp.unlink(missing_ok=True)
    con = duckdb.connect(str(tmp))
    sys.path.insert(0, str(HERE))   # a prepare script may import pylib
    try:
        for name, path in TABLES.items():
            load(con, name, path, settings)
        for script in scripts:
            prepare(con, script, settings)
    except BaseException as e:
        con.close()
        tmp.unlink(missing_ok=True)
        if isinstance(e, SystemExit):
            raise SystemExit(f"{e}\nNothing was replaced: {shown} is as it was.")
        raise
    con.close()
    try:
        tmp.replace(out)
    except PermissionError:
        tmp.unlink(missing_ok=True)
        raise SystemExit(f"{shown} is in use (stop python server.py), then run python load.py again; nothing was replaced")
    if not a.out:   # with --out the server records the values (data/loaded.json) once it swaps the file in
        (HERE / "data" / "settings.json").write_text(json.dumps(settings, indent=2) + "\n", encoding="utf-8")
    print(f"OK: {len(TABLES) + len(scripts)} table(s) in {shown}")


if __name__ == "__main__":
    main()
