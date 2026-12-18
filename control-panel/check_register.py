# Checks register entries: can the control panel draw each one and run its buttons?
# Reads one item.json, or every item.json under a folder; changes nothing.
# Optional fields it checks: `hands_out` (files kept as finals) must sit in the project that holds `versions`.
# Run: python control-panel/check_register.py "<item.json or folder>"   (prints ok, or one line per problem)

import json
import re
import shlex
import shutil
import sys
from pathlib import Path

NEEDED = ["id", "name", "type", "project", "folder", "buttons"]
SCRIPT_ENDINGS = (".py", ".js", ".mjs", ".cjs")


def check_step(where, step, problems):
    if "run" not in step:
        problems.append(where + " has no `run` command.")
        return
    if not step.get("from") or not Path(step["from"]).is_dir():
        problems.append(where + " runs from a folder that does not exist: %s" % step.get("from"))
        return
    words = shlex.split(step["run"])
    program = words[0]
    if not shutil.which(program) and not (Path(step["from"]) / program).is_file():
        problems.append(where + " uses a program that is not found: %s" % program)
    # `python x.py`, `node x.js`: the script file must be there too.
    if len(words) > 1 and words[1].endswith(SCRIPT_ENDINGS) and not (Path(step["from"]) / words[1]).is_file():
        problems.append(where + " runs a script that does not exist: %s (from %s)" % (words[1], step["from"]))


def check(path):
    # Returns (the entry or None, a list of problem lines).
    path = Path(path)
    try:
        entry = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        return None, ["The file is not valid JSON: %s" % error]
    if not isinstance(entry, dict):
        return None, ["The file must hold one entry: a single { ... } object."]

    problems = []
    for field in NEEDED:
        if field not in entry:
            problems.append("The entry has no `%s`." % field)

    if path.parent.name != entry.get("id") or path.parent.parent.name != entry.get("project"):
        problems.append("The file should sit at register/%s/%s/item.json, to match its project and id."
                        % (entry.get("project"), entry.get("id")))

    if "folder" in entry and not Path(entry["folder"]).is_dir():
        problems.append("The item folder does not exist: %s" % entry["folder"])
    if "results" in entry and not Path(entry["results"]).is_dir():
        problems.append("The results folder does not exist: %s" % entry["results"])
    for recipe in entry.get("recipes", []):
        if not Path(recipe.get("file", "")).is_file():
            problems.append("A recipe file does not exist: %s" % recipe.get("file"))

    refreshes = 0
    for number, button in enumerate(entry.get("buttons", []), 1):
        name = "Button %d (%s)" % (number, button.get("label", "no label"))
        if "label" not in button:
            problems.append(name + " has no `label`.")
        if button.get("refresh"):
            refreshes += 1
        names = [field.get("name") for field in button.get("form", [])]
        texts = []
        if button.get("kind") == "no-ai":
            if not button.get("steps"):
                problems.append(name + " is no-ai but has no `steps`.")
            for step_number, step in enumerate(button.get("steps", []), 1):
                check_step("%s, step %d," % (name, step_number), step, problems)
                texts.append(step.get("run", ""))
        elif button.get("kind") == "ai":
            if "ask" not in button:
                problems.append(name + " is ai but has no `ask`.")
            texts.append(button.get("ask", ""))
        else:
            problems.append(name + " has `kind` %s; it must be no-ai or ai." % json.dumps(button.get("kind")))
        for text in texts:
            for placeholder in re.findall(r"\{(\w+)\}", text):
                if placeholder not in names:
                    problems.append(name + " uses {%s} but has no `form` field named %s." % (placeholder, placeholder))
    if refreshes > 1:
        problems.append("%d buttons are marked `\"refresh\": true`; at most one may be." % refreshes)

    state = entry.get("state")
    if not state:
        problems.append("The entry has no `state`: what its card shows so a person knows which period or version it is.")
    elif "file" in state:
        try:
            state_value(state)
        except (OSError, ValueError):
            problems.append("The `state` file does not exist or is not valid JSON: %s" % state["file"])
        except (KeyError, TypeError):
            problems.append("The `state` file has no key %s: %s" % (state.get("key"), state["file"]))
    else:
        if "run" not in state:
            problems.append("The `state` has neither a `file` and `key` nor a `run` command.")
        if not state.get("from") or not Path(state["from"]).is_dir():
            problems.append("The `state` runs from a folder that does not exist: %s" % state.get("from"))
        elif "run" in state:
            # The same check as a button's step: the program and its script file are there.
            check_step("state:", state, problems)

    # The state must be the item's own: not a file inside another registered item's folder.
    # A folder that holds this item's own folder (its project) does not count.
    if state and "folder" in entry:
        if "file" in state:
            place = Path(state["file"])
        else:
            place = Path(state.get("from", ""))
            words = shlex.split(state.get("run", ""))
            if len(words) > 1 and words[1].endswith(SCRIPT_ENDINGS):
                place = place / words[1]
        place = place.resolve()
        own = Path(entry["folder"]).resolve()
        for other_path in path.parent.parent.parent.rglob("item.json"):
            if other_path.resolve() == path.resolve():
                continue
            try:
                other = json.loads(other_path.read_text(encoding="utf-8"))
                other_folder = Path(other["folder"]).resolve()
            except (OSError, ValueError, KeyError, TypeError):
                continue
            if other_folder != own and not own.is_relative_to(other_folder) and place.is_relative_to(other_folder):
                problems.append("state: reads a file that belongs to another registered item (%s)" % other.get("name"))

    # Files kept as finals: each must sit in the project, the folder that holds `versions`. They need not exist yet.
    if "hands_out" in entry:
        if "versions" not in entry:
            problems.append("The entry has `hands_out` but no `versions`: the folder where kept finals go.")
        else:
            project = Path(entry["versions"]).resolve().parent
            for file in entry["hands_out"]:
                if not Path(file).resolve().is_relative_to(project):
                    problems.append("A `hands_out` file is outside the project folder %s: %s" % (project, file))

    # A file named for a period (2026-09.json, 2026-Q3.json) is out of date after the next refresh.
    if state and "file" in state:
        file_name = Path(state["file"]).name
        if re.search(r"20\d\d[-_]?(\d\d|Q\d)", file_name, re.IGNORECASE):
            problems.append("state: reads a file named for a period (%s); it will be out of date after the next refresh"
                            % file_name)
    return entry, problems


def state_value(state):
    # The value at `key` (dotted for a nested one, e.g. settings.period) in the state's JSON file.
    value = json.loads(Path(state["file"]).read_text(encoding="utf-8"))
    for part in state["key"].split("."):
        value = value[part]
    return value


def main():
    target = Path(sys.argv[1])
    paths = sorted(target.rglob("item.json")) if target.is_dir() else [target]
    if not paths:
        print("No item.json found under %s" % target)
        sys.exit(1)
    found = False
    for path in paths:
        entry, problems = check(path)
        for line in problems:
            # With a folder, each line says which entry it is about.
            print(("%s/%s: " % (path.parent.parent.name, path.parent.name) if len(paths) > 1 else "") + line)
            found = True
    if found:
        sys.exit(1)
    print("ok")


if __name__ == "__main__":
    main()
