"""Move wiki pages into folders from an approved list of moves.

Usage:  python wiki_move.py "<wiki folder>" "<moves file>" [--dry-run]
Reads:  the moves file (one `<page name> -> <folder>` per line; `#` and blank lines ignored)
Writes: moves page files (and their <name>-dictionary.md) inside the wiki folder; never edits text.
        Prints one line per move, then a count line. On any problem it moves nothing,
        prints every problem and exits 1.
Standard library only.
"""
import os
import shutil
import sys

SKIP_FILES = ["rules.md", "tags.md", "folders.md"]
SKIP_FOLDERS = ["templates", "raw", "sources", "brain-work"]
MAX_DEPTH = 2


def skipped(name):
    return name in SKIP_FOLDERS or name.startswith(".")


def find_pages(root):
    """Return {page name: [relative paths]} for every page outside skipped folders."""
    found = {}
    for folder, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if not skipped(d)]
        for f in files:
            if f.endswith(".md") and f not in SKIP_FILES:
                rel = os.path.relpath(os.path.join(folder, f), root).replace(os.sep, "/")
                found.setdefault(f[:-3], []).append(rel)
    return found


def clean_folder(text):
    """Return (folder, problem). Folder is '' for the top level."""
    t = text.strip().replace("\\", "/")
    if t.startswith("/") or (len(t) > 1 and t[1] == ":"):
        return None, "target outside the wiki: " + text
    parts = [p for p in t.split("/") if p not in ("", ".")]
    if ".." in parts:
        return None, "target outside the wiki: " + text
    if parts and skipped(parts[0]) or any(skipped(p) for p in parts):
        return None, "target inside a skipped folder: " + text
    if len(parts) > MAX_DEPTH:
        return None, "target deeper than two levels: " + text
    return "/".join(parts), None


def plan(root, moves_path):
    """Return (list of (from, to) relative paths, list of problems)."""
    problems = []
    try:
        with open(moves_path, encoding="utf-8") as fh:
            lines = fh.read().splitlines()
    except OSError as e:
        return [], ["cannot read moves file: %s" % e]
    pages = find_pages(root)
    todo = []
    seen = set()
    for number, line in enumerate(lines, 1):
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        if s.count("->") != 1:
            problems.append("line %d cannot be parsed: %s" % (number, s))
            continue
        name, _, target = (x.strip() for x in s.partition("->"))
        if not name or not target:
            problems.append("line %d cannot be parsed: %s" % (number, s))
            continue
        if name.endswith(".md"):
            name = name[:-3]
        folder, err = clean_folder(target)
        if err:
            problems.append("line %d: %s" % (number, err))
            continue
        if name in seen:
            problems.append("page listed twice: " + name)
            continue
        seen.add(name)
        where = pages.get(name, [])
        if not where:
            problems.append("page not found: " + name)
            continue
        if len(where) > 1:
            problems.append("page found in two places: %s (%s)" % (name, ", ".join(where)))
            continue
        src = where[0]
        pairs = [src]
        dic = os.path.dirname(src)
        dic = (dic + "/" if dic else "") + name + "-dictionary.md"
        if os.path.isfile(os.path.join(root, dic)):
            pairs.append(dic)
        for p in pairs:
            dest = (folder + "/" if folder else "") + os.path.basename(p)
            todo.append((p, dest))
    dests = {}
    for src, dest in todo:
        key = dest.lower()
        if key in dests and dests[key] != src:
            problems.append("two moves to the same file: " + dest)
        dests[key] = src
    for src, dest in todo:
        if src != dest and os.path.exists(os.path.join(root, dest)):
            problems.append("target already exists: " + dest)
    return todo, problems


def remove_empty(root, folders):
    for folder in sorted(folders, key=len, reverse=True):
        cur = folder
        while cur and not skipped(cur.split("/")[0]):
            full = os.path.join(root, cur)
            if os.path.isdir(full) and not os.listdir(full):
                os.rmdir(full)
                cur = os.path.dirname(cur)
            else:
                break


def main(argv):
    dry = "--dry-run" in argv
    args = [a for a in argv if a != "--dry-run"]
    if len(args) != 2:
        print('usage: python wiki_move.py "<wiki folder>" "<moves file>" [--dry-run]')
        return 1
    root, moves = args
    if not os.path.isdir(root):
        print("wiki folder not found: " + root)
        return 1
    todo, problems = plan(root, moves)
    if problems:
        for p in problems:
            print("problem: " + p)
        print("nothing moved: %d problem(s)" % len(problems))
        return 1
    moved = there = 0
    emptied = set()
    for src, dest in todo:
        if src == dest:
            print("already there: " + dest)
            there += 1
            continue
        print("%s: %s -> %s" % ("would move" if dry else "moved", src, dest))
        moved += 1
        if not dry:
            os.makedirs(os.path.dirname(os.path.join(root, dest)), exist_ok=True)
            shutil.move(os.path.join(root, src), os.path.join(root, dest))
            emptied.add(os.path.dirname(src))
    if not dry:
        remove_empty(root, emptied)
    print("%d %s, %d already there%s" % (moved, "to move" if dry else "moved", there,
                                         " (dry run)" if dry else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
