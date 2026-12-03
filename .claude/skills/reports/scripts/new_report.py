#!/usr/bin/env python3
"""Create a report folder from the template, and add one line to the project's map.

Usage:
  new_report.py [<parent folder>] <name> --title "Report title" --question "The question"
                [--for "who reads it"] [--source NAME=FILE ...] [--map <project CLAUDE.md>]
                [--theme TH-02] [--masthead MH-03] [--shell SH-01] [--library <design library folder>]

No parent folder: reports/<name>/ under the folder you run this from.
Creates <parent>/<name>/ with page-map.json, report.py, run.py, page/ and sections/_shared.py.
--source: fill SOURCES (FILE as seen from where you run this; stored relative to the report folder).
--map: add a row for the new folder to the "| Folder or file | Holds |" table in that file.
--theme: a design-library theme for the page; default the library's TH-01.
--masthead: the page top (default MH-03, a report cover); the title, the question (as its description) and today's
date are written to page-map.json, where they are edited and filled into the masthead at every build.
--shell: the page frame (default SH-01, one column; SH-02 a side menu; SH-03 tabs), built round the sections.
The design library (for --theme and later add-section) is found: --library; the map's `Design library:`
line; design-library beside .claude; Toolkit Update/design-library (a library folder holds support/item.js).
page/ holds the theme (default TH-01), masthead and shell copied from the library, and settings.css; host-runtime.js, host.css and
host-motion.js are copied beside run.py (the report's own copies).
"""
from __future__ import annotations

import argparse
import datetime as dt
import difflib
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

TEMPLATE = Path(__file__).resolve().parent.parent / "template"
MAP_HEAD = "| Folder or file | Holds |"


def add_map_line(claude_md: Path, folder: Path, title: str) -> str:
    if not claude_md.exists():
        return f"note: {claude_md.name} not found; add the map line yourself"
    lines = claude_md.read_text(encoding="utf-8").splitlines()
    rel = Path(os.path.relpath(folder, claude_md.parent)).as_posix()
    row = f"| `{rel}/` | Report: {title.replace('|', '/')}. Refresh: the reports skill, rerun-with-new-data.md |"
    start = next((i for i, l in enumerate(lines) if l.strip().startswith(MAP_HEAD)), None)
    if start is not None:
        end = start + 1
        while end < len(lines) and lines[end].strip().startswith("|"):
            end += 1

        def path_of(line):
            return line.strip().strip("|").split("|")[0].strip().strip("`").rstrip("/")
        placeholder = [i for i in range(start + 2, end) if "not yet created" in lines[i].lower()
                       and path_of(lines[i]) in (rel, Path(rel).parent.as_posix())]
        if placeholder:
            lines[placeholder[0]] = row
            what = f"map: replaced the placeholder row with {row}"
        elif any(f"`{rel}/`" in l for l in lines[start:end]):
            return "map line already there"
        else:
            lines.insert(end, row)
            what = f"map: added {row}"
    else:
        # no table yet: add it, in the work skill's format, at the end of "## Map" (or a new "## Map")
        table = [MAP_HEAD, "| --- | --- |", row]
        head = next((i for i, l in enumerate(lines) if l.strip().lower() == "## map"), None)
        if head is None:
            while lines and not lines[-1].strip():
                lines.pop()
            lines += ["", "## Map", "", *table]
        else:
            end = next((i for i in range(head + 1, len(lines)) if lines[i].startswith("#")), len(lines))
            while end > head + 1 and not lines[end - 1].strip():
                end -= 1
            lines[end:end] = ["", *table] + ([""] if end < len(lines) and lines[end].strip() else [])
        what = f"map: added the map table with {row}"
    claude_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return what


def find_library(given, claude_md):
    """First that exists: --library; the map's `Design library:` line; design-library beside .claude;
    Toolkit Update/design-library."""
    cands = [Path(given)] if given else []
    if claude_md and Path(claude_md).is_file():
        m = re.search(r"Design library:\**\s*`?([^`\n|]+?)`?\s*(?:\||$)", Path(claude_md).read_text(encoding="utf-8"), re.M)
        if m:
            p = Path(m.group(1).strip()).expanduser()
            cands.append(p if p.is_absolute() else Path(claude_md).resolve().parent / p)
    home = Path(__file__).resolve().parents[4]          # the folder holding .claude
    cands += [home / "design-library", home / "Toolkit Update" / "design-library"]
    return next((c.resolve() for c in cands if (c / "support" / "item.js").is_file()), None)


def page_tool(dest: Path):
    """The new folder's own run.py, loaded: its map writer and its settings.css text (one source for both)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("report_tool", dest / "run.py")
    tool = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(tool)
    return tool


def write_page(dest: Path, lib, words: dict, theme: str, masthead: str, shell: str) -> str:
    """page-map.json with the masthead's words, then page/: settings.css, and the library's theme, masthead and shell copied in
    by run.py's own commands (each writes its map line); host-runtime.js, host.css and host-motion.js beside run.py."""
    tool = page_tool(dest)
    m = {k: words.get(k, "") for k in ("title", "description", "prepared_by", "date", "logo")}
    m.update({"controls": {}, "sections": [], "inside": {}})
    (dest / "page-map.json").write_text(tool.map_text(m), encoding="utf-8")
    (dest / "page").mkdir()
    (dest / "page" / "settings.css").write_text(tool.SETTINGS_CSS, encoding="utf-8")
    for n in ("host-runtime.js", "host.css", "host-motion.js"):   # the report's own copies; builds read only these
        shutil.copy2(lib / "support" / n, dest / n)
    out = []
    for cmd, iid in (("theme", theme), ("masthead", masthead), ("shell", shell)):
        r = subprocess.run([sys.executable, str(dest / "run.py"), cmd, iid, "--library", str(lib)],
                           capture_output=True, text=True, encoding="utf-8", cwd=dest)
        said = r.stdout.strip().splitlines()
        if r.returncode:
            out.append(f"note: {cmd} {iid} not set: " + " ".join(said).replace("STOP: ", ""))
        elif said:
            out.append(said[0])
    return "\n".join(out)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("where", nargs="+", metavar="[parent] name",
                    help="short name, e.g. may-claims-spike; a parent folder before it (default: reports)")
    ap.add_argument("--title", required=True)
    ap.add_argument("--question", required=True)
    ap.add_argument("--map", help="the project's CLAUDE.md")
    ap.add_argument("--source", action="append", default=[], help="NAME=FILE, repeatable")
    ap.add_argument("--for", dest="reader", default="", help="who reads it, from the brief")
    ap.add_argument("--theme", help="a design-library theme id, e.g. TH-02")
    ap.add_argument("--masthead", default="MH-03", help="the page top: a design-library masthead id (default MH-03)")
    ap.add_argument("--shell", default="SH-01", help="the page frame: a design-library shell id (default SH-01: one "
                                                     "column; SH-02 side menu; SH-03 tabs)")
    ap.add_argument("--library", help="the design library folder, when it is not found by itself")
    args = ap.parse_args(argv)

    if len(args.where) > 2:
        print("STOP: give at most a parent folder and a name")
        return 2
    parent, raw = (args.where if len(args.where) == 2 else ["reports", args.where[0]])
    name = re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")
    if not name:
        print("STOP: the name needs letters or digits")
        return 2
    dest = Path(parent).resolve() / name
    if dest.exists():
        print(f"STOP: {dest} already exists")
        return 2
    sources = {}
    for s in args.source:
        key, _, path = s.partition("=")
        if not re.match(r"^[a-z][a-z0-9_]*$", key) or not path or not Path(path).exists():
            print(f"STOP: --source {s}: use name=file, a lower_snake_case name and a file that exists")
            return 2
        sources[key] = Path(os.path.relpath(Path(path).resolve(), dest)).as_posix()
    lib = find_library(args.library, args.map)
    if lib is None:
        print("STOP: the design library is not found (it holds the theme, masthead and shell a report copies): give --library <folder>")
        return 2
    try:
        rel_lib = Path(os.path.relpath(lib, dest)).as_posix() if lib else ""
    except ValueError:                                   # another drive: search for it each time instead
        rel_lib = ""
    dest.mkdir(parents=True)
    shutil.copy2(TEMPLATE / "run.py", dest / "run.py")
    (dest / "sections").mkdir()
    shutil.copy2(TEMPLATE / "_shared.py", dest / "sections" / "_shared.py")

    one = lambda s: " ".join(s.split())  # noqa: E731
    esc = lambda s: one(s).replace("\\", "\\\\").replace('"', '\\"')  # noqa: E731
    norm = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower())  # noqa: E731
    same = difflib.SequenceMatcher(None, norm(args.title), norm(args.question)).ratio() >= 0.7
    text = (TEMPLATE / "report.py").read_text(encoding="utf-8")
    text = (text.replace('"__QUESTION__"', f'"{esc(args.question)}"')
                .replace('"__FOR__"', f'"{esc(args.reader)}"')
                .replace("__TITLE__", one(args.title)).replace("__QUESTION__", one(args.question))
                .replace("__FOR__", one(args.reader))
                .replace("SOURCES = {}", "SOURCES = " + (repr(sources) if sources else "{}"))
                .replace('LIBRARY = ""', "LIBRARY = " + json.dumps(rel_lib))
                .replace("__DATE__", dt.date.today().isoformat()))
    (dest / "report.py").write_text(text, encoding="utf-8")

    today = dt.date.today()
    print(f"Created {dest}")
    said = write_page(dest, lib, {"title": one(args.title), "description": "" if same else one(args.question),
                                  "date": f"{today.day} {today:%B %Y}"},   # the question, unless it repeats the title
                      args.theme or "TH-01", args.masthead, args.shell)
    if said:
        print(said)
    if args.map:
        print(add_map_line(Path(args.map).resolve(), dest, one(args.title)))
    print("Next: python run.py list (sources and columns), then python run.py add-section NAME --use <id> ... per section.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
