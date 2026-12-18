# Keeps a final copy of an item's handed-out files in its project's versions folder.
# Reads one register item.json, its runs.json and state.txt, and the files in its `hands_out` list;
# writes only into <versions>/<name>/: the kept copies and kept.json, one record per kept file.
# Run: python control-panel/keep.py "<item.json>" [--name "<name>"] [--file "<file name>"]... [--note "<text>"] [--replace]
# The name defaults to the item's state value; no --file keeps every hands_out file.
# Exit 3 with `already kept in <name>: <files>` when a file being kept is in that version already.

import argparse
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import time
from pathlib import Path

from check_register import state_value

# On Windows, the state command opens no console window.
NO_WINDOW = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}
# The time format runs.json uses; kept.json uses it too, so the two compare as text.
TIME = "%Y-%m-%dT%H:%M:%S"


def default_name(entry):
    # The item's current period: the state's JSON value, or the first line its state command prints.
    state = entry["state"]
    if "file" in state:
        return str(state_value(state))
    args = shlex.split(state["run"])
    args[0] = shutil.which(args[0]) or args[0]
    done = subprocess.run(args, cwd=state["from"], capture_output=True, text=True, stdin=subprocess.DEVNULL, **NO_WINDOW)
    return done.stdout.strip().splitlines()[0]


def built_time(file):
    # When the file was last written, in the runs.json format; None when it does not exist yet.
    if not Path(file).is_file():
        return None
    return time.strftime(TIME, time.localtime(os.path.getmtime(file)))


def last_run(entry, folder):
    # The latest run of the refresh button if it has one, otherwise the latest run; None when the panel ran nothing.
    path = Path(folder) / "runs.json"
    runs = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else []
    refresh = [button["label"] for button in entry.get("buttons", []) if button.get("refresh")]
    of_refresh = [run for run in runs if run["button"] in refresh]
    return (of_refresh or runs or [None])[-1]


def state_line(entry, folder):
    # What the card shows for the item's state: "Period: 2026-11", or the line its state command last printed.
    state = entry["state"]
    if "file" in state:
        return "%s: %s" % (state["does"], state_value(state))
    path = Path(folder) / "state.txt"
    return path.read_text(encoding="utf-8") if path.is_file() else None


def keep(entry, folder, name, replace=False, files=None, note=""):
    # Copies the chosen hands_out files to <versions>/<name>/<stem>-<name><ext> and records each in kept.json.
    # folder: the register folder that holds the item.json. files: base names to keep (None or empty = all).
    # Returns (exit code, lines to print).
    if not entry.get("hands_out") or not entry.get("versions"):
        return 1, ["This entry has no `hands_out` or no `versions`, so there is nothing to keep or nowhere to keep it."]
    name = name.strip()
    if name in ("", ".", "..") or "/" in name or "\\" in name:
        return 1, ["Nothing kept: the name must not be empty, . or .., or hold a / or \\: %s" % name]
    # Other characters Windows forbids in a file name become a dash.
    name = re.sub(r'[<>:"|?*]', "-", name)

    hands_out = entry["hands_out"]
    if files:
        unknown = [file for file in files if file not in [Path(each).name for each in hands_out]]
        if unknown:
            return 1, ["Nothing kept: this item does not hand out a file named " + file for file in unknown]
        hands_out = [each for each in hands_out if Path(each).name in files]
    missing = [file for file in hands_out if not Path(file).is_file()]
    if missing:
        return 1, ["Nothing kept: this file to keep does not exist: " + file for file in missing]

    version = Path(entry["versions"]) / name
    targets = [version / (Path(file).stem + "-" + name + Path(file).suffix) for file in hands_out]
    already = [target.name for target in targets if target.exists()]
    if already and not replace:
        return 3, ["already kept in %s: %s" % (name, ", ".join(already))]

    run = last_run(entry, folder)
    if run is not None:
        run = {"button": run["button"], "kind": run["kind"], "values": run.get("values", {}),
               "when": run["started"], "result": run["result"]}
    state = state_line(entry, folder)
    record_file = version / "kept.json"
    records = json.loads(record_file.read_text(encoding="utf-8")) if record_file.is_file() else {}
    now = time.strftime(TIME)

    version.mkdir(parents=True, exist_ok=True)
    for source, target in zip(hands_out, targets):
        record = {"item": {"id": entry["id"], "name": entry["name"]}, "source": str(Path(source).resolve()),
                  "built": built_time(source), "kept": now, "state": state, "note": note, "run": run}
        if run is not None and record["built"] < run["when"]:
            record["built_before_last_run"] = True
        shutil.copyfile(source, target)
        records[target.name] = record
    record_file.write_text(json.dumps(records, indent=2), encoding="utf-8")
    return 0, ["kept: " + name] + [str(target) for target in targets]


def main():
    parser = argparse.ArgumentParser(description="Keep a final copy of an item's handed-out files.")
    parser.add_argument("item", help="the item's item.json in the register")
    parser.add_argument("--name", help="the version's name (default: the item's state value)")
    parser.add_argument("--file", action="append",
                        help="the file name of one hands_out file to keep; repeat for more (default: all of them)")
    parser.add_argument("--note", default="", help="a note kept with the files")
    parser.add_argument("--replace", action="store_true", help="replace files already kept under that name")
    options = parser.parse_args()
    entry = json.loads(Path(options.item).read_text(encoding="utf-8"))
    name = options.name if options.name is not None else default_name(entry)
    code, lines = keep(entry, Path(options.item).parent, name, options.replace, options.file, options.note)
    for line in lines:
        print(line)
    sys.exit(code)


if __name__ == "__main__":
    main()
