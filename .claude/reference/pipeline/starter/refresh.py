# Makes the project's data files: runs each step below in order, saving each to data/.
# Run: python pipeline/refresh.py [--set name=value ...] [--only name,name], from the project folder.
# A script step: pipeline/<name>.py's build(settings) is saved as data/<name>.parquet.
# A pull step: a query run through connection-code/run_sql.py, saved where "save" says; named by its query's file stem.
# Stops at the first step that fails; the data files already there are kept.
import argparse
import importlib.util
import os
import subprocess
import sys
import time
import traceback
from pathlib import Path

# Named values the steps read: an input file's path, dates.
SETTINGS = {
    "groups": 3,
}

# The steps, in order.
STEPS = [
    "example",
    # {"query": "pipeline/paid_claims.sql", "database": "claims-warehouse", "save": "data/claims_pull.parquet",
    #  "params": ["start_date", "end_date"]},
]

PROJECT = Path(__file__).resolve().parent.parent
PIPELINE = PROJECT / "pipeline"
DATA = PROJECT / "data"


class Failed(Exception):
    """A step failed: the message names the step, the file and the line."""


def step_name(step) -> str:
    return Path(step["query"]).stem if isinstance(step, dict) else step


def as_value(v: str):
    for kind in (int, float):
        try:
            return kind(v)
        except ValueError:
            pass
    return v


def run_script(name: str, settings: dict) -> Path:
    path = PIPELINE / f"{name}.py"
    if not path.is_file():
        raise Failed(f"step {name}: pipeline/{name}.py is missing")
    out = DATA / f"{name}.parquet"
    tmp = DATA / f"{name}.parquet.tmp"
    try:
        spec = importlib.util.spec_from_file_location(f"pipeline_{name}", path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        df = mod.build(settings)
        df.to_parquet(tmp, index=False)
    except Exception as e:  # noqa: BLE001 - the person sees the error, its file and line
        tmp.unlink(missing_ok=True)
        frames = [f for f in traceback.extract_tb(e.__traceback__) if Path(f.filename).resolve() == path]
        line = f" line {frames[-1].lineno}" if frames else ""
        raise Failed(f"step {name}: pipeline/{name}.py{line}: {type(e).__name__}: {e}")
    os.replace(tmp, out)
    return out


def find_run_sql() -> Path:
    for up in [PROJECT] + list(PROJECT.parents):
        if (up / "connection-code" / "run_sql.py").is_file():
            return up
    raise Failed("no connection-code/run_sql.py in the project folder or any folder above it: a pull runs only through it")


def run_pull(step: dict, settings: dict) -> Path:
    name = step_name(step)
    workspace = find_run_sql()
    out = PROJECT / step["save"]
    tmp = out.with_name(out.stem + ".tmp.parquet")
    cmd = [sys.executable, "connection-code/run_sql.py", "--database", step["database"],
           "--file", str(PROJECT / step["query"]), "--save", str(tmp)]
    for p in step.get("params", []):
        if p not in SETTINGS:
            raise Failed(f"step {name}: param {p} is not in SETTINGS at the top of pipeline/refresh.py")
        cmd += ["--param", f"{p}={settings[p]}"]
    done = subprocess.run(cmd, cwd=workspace, capture_output=True, text=True)
    if done.returncode != 0 or not tmp.is_file():
        tmp.unlink(missing_ok=True)
        said = (done.stdout + done.stderr).strip()
        raise Failed(f"step {name}: {step['query']} failed in connection-code/run_sql.py:\n{said}")
    os.replace(tmp, out)
    return out


def main(argv=None) -> int:
    a = argparse.ArgumentParser(description="Make the project's data files.")
    a.add_argument("--set", action="append", default=[], metavar="NAME=VALUE", help="change a setting for this run")
    a.add_argument("--only", metavar="NAMES", help="run only these steps, comma separated")
    args = a.parse_args(argv)
    settings = dict(SETTINGS)
    for s in args.set:
        k, eq, v = s.partition("=")
        if not eq or k not in SETTINGS:
            print(f"PROBLEM: --set {s}: write it as --set name=value; the settings are {', '.join(SETTINGS) or 'none'}")
            return 1
        settings[k] = as_value(v)
    steps = STEPS
    if args.only:
        want = [x.strip() for x in args.only.split(",") if x.strip()]
        names = [step_name(s) for s in STEPS]
        wrong = [x for x in want if x not in names]
        if wrong:
            print(f"PROBLEM: --only {', '.join(wrong)}: no such step; the steps are {', '.join(names)}")
            return 1
        steps = [s for s in STEPS if step_name(s) in want]
    DATA.mkdir(exist_ok=True)
    (DATA / ".gitignore").write_text("*\n", encoding="utf-8")
    import pandas as pd
    for step in steps:
        t0 = time.time()
        try:
            out = run_pull(step, settings) if isinstance(step, dict) else run_script(step, settings)
        except Failed as e:
            print(f"PROBLEM: {e}")
            print("Stopped here; the data files already there are kept.")
            return 1
        df = pd.read_parquet(out)
        print(f"  {out.relative_to(PROJECT).as_posix()}: {len(df):,} rows, {len(df.columns)} columns, {time.time() - t0:.1f} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
