# Loads the report's input files, then its prepared tables, into the database its calculations read.
# Reads: the files listed in TABLES (paths relative to this folder; .csv .tsv .parquet .xlsx), then each prepare/<table>.py.
# Writes nothing: every run.py command that needs data loads them itself, into memory, each time it runs (no data/ folder).
# Run: python load.py [--set name=value ...] loads them once and prints each table's rows, to try a change here.
#   python run.py report --set name=value passes a setting the same way.
import argparse
import importlib.util
import inspect
import json
import sys
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent

# One line per input file: table name (what calculations read) -> file. {name} in a path takes a setting:
#   "claims": "../../inputs/claims_{as_of}.csv"
TABLES = {
    # "claims": "../../inputs/claims.csv",
}

# Settings and their defaults (a period or version supplied each run); python run.py report --set as_of=2026-09-30
# overrides one for this run.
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
        raise SystemExit(f"{name}: {f.name} not found (paths are relative to the report folder)")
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


def scripts():
    """The prepare/ scripts in the order they run: ORDER first, then the rest by name."""
    folder = HERE / "prepare"
    found = {p.stem: p for p in sorted(folder.glob("*.py")) if not p.name.startswith("_")} if folder.exists() else {}
    unknown = [n for n in ORDER if n not in found]
    if unknown:
        raise SystemExit(f"ORDER names {', '.join(unknown)}: no such file in prepare/")
    return [found[n] for n in ORDER] + [p for n, p in found.items() if n not in ORDER]


def settings_of(given):
    """SETTINGS with each --set name=value on top."""
    bad = [s for s in given if "=" not in s]
    if bad:
        raise SystemExit(f"--set wants name=value, got {', '.join(bad)}")
    return {**SETTINGS, **dict(s.split("=", 1) for s in given)}


def connect(settings):
    """A new in-memory database holding every table: the files in TABLES, then the prepare/ scripts."""
    sys.path.insert(0, str(HERE))   # pylib (a prepare script may import it)
    con = duckdb.connect(":memory:")
    try:
        for name, path in TABLES.items():
            load(con, name, path, settings)
        for script in scripts():
            prepare(con, script, settings)
    except BaseException:
        con.close()
        raise
    return con


def main():
    ap = argparse.ArgumentParser(description="Load the input files and prepared tables once, into memory, and say what loaded.")
    ap.add_argument("--set", action="append", default=[], metavar="name=value", help="a setting for this load (repeatable)")
    settings = settings_of(ap.parse_args().set)
    if not TABLES and not scripts():
        raise SystemExit("No input files yet: add a line to TABLES in load.py")
    if settings:
        print(f"Settings: {json.dumps(settings)}")
    con = connect(settings)
    n = con.execute("SELECT count(*) FROM duckdb_tables()").fetchone()[0]
    con.close()
    print(f"OK: {n} table(s) loaded; nothing written (run.py loads them itself each time)")


if __name__ == "__main__":
    main()
