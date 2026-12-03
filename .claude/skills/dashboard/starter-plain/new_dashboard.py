# Makes a new plain dashboard folder from this starter: the frame, server, data load and run.py.
# Reads: this starter folder; the design library (the theme), via run.py theme.
# Writes: <target folder>/ with the starter's files (data.export.js, tools/ and lib/react/ too when the starter has them),
#   page-map.json (one tab, no sections), theme.css, dashboard.config.json,
#   commentary.json ([], no notes), masthead.py (its MANUAL line names the "Data through" table and date column),
#   an empty sections/. Refuses a folder that already holds a dashboard.
# Run: python <skill>/starter-plain/new_dashboard.py <target folder> --title "..." [--theme TH-01] [--library <folder>]
import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# The machinery every dashboard holds; its own content (page-map.json, theme.css, sections/) is written below.
COPY = ["index.html", "app.js", "data.local.js", "data.hosted.js", "styles.css", "lib", "server.py", "load.py", "pylib",
        "run.py", "masthead.py"]
OPTIONAL = ["data.export.js", "tools"]   # copied when the starter has them (data.export.js: the offline report's data source;
#   tools/: run.py export, probe, tables, wording, convert run its scripts). lib/react/ (React for an offline report with no
#   internet) comes inside lib/ when the starter holds it.


def main() -> int:
    ap = argparse.ArgumentParser(description="Make a new plain dashboard folder.")
    ap.add_argument("target")
    ap.add_argument("--title", required=True)
    ap.add_argument("--theme", default="TH-01")
    ap.add_argument("--library")
    a = ap.parse_args()
    out = Path(a.target).expanduser().resolve()
    if out == HERE or HERE in out.parents:
        print("STOP: the target is inside the starter itself: give a folder in your project")
        return 1
    if any((out / f).exists() for f in ("page-map.json", "dashboard.config.json", "sections")):
        print(f"STOP: {out} already holds a dashboard (page-map.json, dashboard.config.json or sections/): nothing was written")
        return 1
    missing = [f for f in COPY if not (HERE / f).exists()]
    if missing:
        print(f"STOP: the starter is missing {', '.join(missing)}: nothing was written")
        return 1
    library = None
    if a.library:
        library = Path(a.library).expanduser()
        library = str(library if library.is_absolute() else Path.cwd() / library)
    out.mkdir(parents=True, exist_ok=True)
    copied = COPY + [f for f in OPTIONAL if (HERE / f).exists()]
    for f in copied:
        src, dst = HERE / f, out / f
        if src.is_dir():
            shutil.copytree(src, dst, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        else:
            shutil.copyfile(src, dst)
    cfg = json.loads((HERE / "dashboard.config.json").read_text(encoding="utf-8"))
    cfg["project"] = out.name
    (out / "dashboard.config.json").write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")
    page_map = {"title": a.title, "description": "", "theme": "theme.css", "filters": [],
                "tabs": [{"id": "main", "label": "Overview", "sections": []}]}
    (out / "page-map.json").write_text(json.dumps(page_map, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (out / "commentary.json").write_text("[]\n", encoding="utf-8")
    (out / "sections").mkdir()
    cmd = [sys.executable, str(out / "run.py"), "theme", a.theme] + (["--library", library] if library else [])
    r = subprocess.run(cmd, cwd=out, capture_output=True, text=True, encoding="utf-8")
    print(f"Made {out}: {', '.join(copied)}, dashboard.config.json, page-map.json (one tab, main), commentary.json (no notes), sections/ (empty).")
    print("  " + "\n  ".join((r.stdout or r.stderr).strip().splitlines()))
    if r.returncode:
        print("  The theme was not copied: fix what it says, then from the folder: python run.py theme TH-01 [--library <folder>]")
    else:
        made = json.loads((out / "page-map.json").read_text(encoding="utf-8"))
        if made.get("fonts"):
            said = next((ln.split(",")[0].replace("fonts:", "").strip() for ln in (r.stdout or "").splitlines() if ln.startswith("fonts:")), "")
            print(f"Theme {a.theme} applied with its paired font set{f' ({said})' if said else ''}: fonts.css, named in page-map.json. "
                  "Another: python run.py fonts <FS id>; the theme's own fonts: python run.py theme <TH id> --no-fonts.")
        else:
            print(f"Theme {a.theme} applied (no paired font set).")
    print("Next, from that folder:")
    print("  1. name the input files in load.py's TABLES, then: python load.py; in masthead.py name the table and date column "
          "whose last day is \"Data through\"")
    print("  2. python run.py new-section <name> --use <library id> --tab main --table <table> --slot label=<column> "
          "--slot value=<number column> (value=rows counts rows; one total: give only --slot value=<column>; "
          "--only COLUMN=VALUE keeps only those rows)")
    print("  3. python run.py check (no server needed), then python run.py shot (a picture of each tab)")
    print("  4. python server.py, and open the address it prints")
    if (out / "tools" / "export.py").is_file():
        print("  5. an offline file to hand out: reports/<name>.json (tabs, filters), then python run.py export <name> "
              "(writes exports/<name>.html)" + ("" if (out / "lib" / "react").is_dir() else "; it loads React from the web"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
