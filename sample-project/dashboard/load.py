# Loads the dashboard's input files, then its prepared tables, into one saved copy of the data.
# Reads: page-map.json (its slow filters), the files listed in TABLES (paths relative to this folder; .csv .tsv .parquet
#   .xlsx), then each prepare/<table>.py.
# Writes: no slow filter: data/app.duckdb and data/settings.json (the values it ran with). Slow filters ("slow": true in
#   page-map.json): data/copies/<name>=<value>/app.duckdb and copy.json, the copy for that value only (others untouched);
#   with "keep": N on the version filter, copies beyond the newest N versions are then deleted (data only).
#   A copy is replaced only when every table loads.
# Run: python load.py [--set name=value ...]. A slow filter's value: --set <name>=<value>, else its SETTINGS default.
import argparse
import datetime as dt
import importlib.util
import inspect
import json
import shutil
import sys
import time
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent

# One line per input file: table name (what sections call it) -> file. {name} in a path takes a setting:
#   "claims": "../inputs/claims_{as_of}.csv"
TABLES = {
    "claims": "../inputs/claims.csv",
}

# Settings and their defaults; python load.py --set as_of=2026-09-30 overrides one for this load.
SETTINGS = {"as_of": "2026-09"}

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


def replace(tmp, out, shown):
    """The new file over the old; a moment's retry while the server has the old one open."""
    for tries in range(20):
        try:
            tmp.replace(out)
            return
        except PermissionError:
            if tries == 19:
                tmp.unlink(missing_ok=True)
                raise SystemExit(f"{shown} is in use by another program (stop python server.py), then run python load.py "
                                 "again; nothing was replaced")
            time.sleep(0.5)


def target(copies, specs, settings):
    """(folder, copy.json as it was or {}) of the copy these settings make; stops when a slow filter has no value."""
    missing = [f["name"] for f in specs if settings.get(f["name"]) in (None, "")]
    if missing:
        raise SystemExit(f"{', '.join(missing)} {'are slow filters' if len(missing) > 1 else 'is a slow filter'} in page-map.json: "
                         "name the copy to save: python load.py " + " ".join(f"--set {n}=<value>" for n in missing)
                         + " (or give it a default in SETTINGS)")
    values = {f["name"]: str(settings[f["name"]]) for f in specs}
    have = next((c for c in copies.usable(copies.saved(HERE), specs) if c["set"] == values), None)
    if have:
        return have["folder"], json.loads((have["folder"] / "copy.json").read_text(encoding="utf-8")), values
    folder = HERE / "data" / "copies" / copies.folder_name(values, specs)
    info = folder / "copy.json"
    if info.is_file():
        try:
            other = json.loads(info.read_text(encoding="utf-8")).get("set")
        except (ValueError, AttributeError):
            other = None
        if other != values:
            raise SystemExit(f"data/copies/{folder.name} already holds the copy for {copies.describe(other or {})}, whose name "
                             f"reads the same once characters a file name cannot hold are replaced: choose a value without them")
    return folder, {}, values


def prune(copies, specs, keep):
    """Deletes the copies whose version is not among the newest keep versions (by when each was first saved)."""
    version = next((f for f in specs if f.get("version")), None)
    if version is None or not isinstance(keep, int) or isinstance(keep, bool) or keep < 1:
        return
    found = copies.usable(copies.saved(HERE), specs)
    kept = list(copies.value_ages(found, version["name"]))[:keep]
    for c in found:
        if c["set"].get(version["name"]) in kept:
            continue
        try:
            shutil.rmtree(c["folder"])
            print(f"  deleted the copy for {copies.describe(c['set'])} (keep {keep}: the newest {keep} {version['name']} values stay)")
        except OSError as e:
            print(f"  could not delete data/copies/{c['folder'].name} ({e}); stop python server.py and delete it by hand")


def main():
    ap = argparse.ArgumentParser(description="Load the input files and prepared tables into one saved copy of the data.")
    ap.add_argument("--set", action="append", default=[], metavar="name=value", help="a setting for this load (repeatable)")
    a = ap.parse_args()
    bad = [s for s in a.set if "=" not in s]
    if bad:
        raise SystemExit(f"--set wants name=value, got {', '.join(bad)}")
    settings = {**SETTINGS, **dict(s.split("=", 1) for s in a.set)}
    sys.path.insert(0, str(HERE))   # pylib (and a prepare script may import it)
    from pylib import copies
    pmap = copies.page_map(HERE)
    if copies.old_reloads(pmap):
        raise SystemExit(f"page-map.json: {copies.rename_line(copies.old_reloads(pmap))}. Nothing was loaded.")
    specs = copies.slow_specs(pmap)
    folder = HERE / "prepare"
    scripts = {p.stem: p for p in sorted(folder.glob("*.py")) if not p.name.startswith("_")} if folder.exists() else {}
    unknown = [n for n in ORDER if n not in scripts]
    if unknown:
        raise SystemExit(f"ORDER names {', '.join(unknown)}: no such file in prepare/")
    scripts = [scripts[n] for n in ORDER] + [p for n, p in scripts.items() if n not in ORDER]
    if not TABLES and not scripts:
        raise SystemExit("No input files yet: add a line to TABLES in load.py")
    if specs:
        place, before, values = target(copies, specs, settings)
        out = place / "app.duckdb"
        shown = f"the copy for {copies.describe(values)} (data/copies/{place.name})"
    else:
        out, before, values = HERE / "data" / "app.duckdb", {}, {}
        shown = "data/app.duckdb"
    if settings:
        print(f"Settings: {json.dumps(settings)}")
    fresh = not out.parent.exists()
    tmp = out.with_suffix(".loading")
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp.unlink(missing_ok=True)
    con = duckdb.connect(str(tmp))
    try:
        for name, path in TABLES.items():
            load(con, name, path, settings)
        for script in scripts:
            prepare(con, script, settings)
    except BaseException as e:
        con.close()
        tmp.unlink(missing_ok=True)
        if fresh and specs:
            shutil.rmtree(out.parent, ignore_errors=True)
        if isinstance(e, SystemExit):
            raise SystemExit(f"{e}\nNothing was replaced: {shown} is as it was.")
        raise
    con.close()
    replace(tmp, out, shown)
    now = dt.datetime.now().isoformat(timespec="microseconds")
    if specs:   # first_saved stays as it was when this value is pulled again: a re-pull never makes it the newest
        info = {"set": values, "settings": settings, "first_saved": before.get("first_saved") or now, "saved": now}
        (out.parent / "copy.json").write_text(json.dumps(info, indent=2) + "\n", encoding="utf-8")
    else:
        (HERE / "data" / "settings.json").write_text(json.dumps(settings, indent=2) + "\n", encoding="utf-8")
    print(f"OK: {len(TABLES) + len(scripts)} table(s) in {shown}")
    version = copies.version_spec(pmap)
    if specs and version is not None and "keep" in version:
        prune(copies, specs, version.get("keep"))


if __name__ == "__main__":
    main()
