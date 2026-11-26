"""Find session documents waiting to be filed, and mark them filed.

Usage:
  python sessions.py list "<personal wiki>"
      Prints the path of every session document in <personal wiki>/raw/sessions/
      whose frontmatter says `filed: false`, one per line. Never unfiled.md.
  python sessions.py mark-filed "<path>" ["<path>" ...]
      Sets `filed: true` in the frontmatter of each document and prints one line each.

It only reads and flips the flag. It makes no decisions and changes no wiki page.
Standard library only.
"""
import os
import re
import sys

UNFILED = "unfiled.md"
FILED_LINE = re.compile(r"^(\s*filed\s*:\s*)(\S*)(\s*)$")


def frontmatter_bounds(lines):
    """Return (start, end) line numbers of the frontmatter body, or None."""
    if not lines or lines[0].strip() != "---":
        return None
    for number, line in enumerate(lines[1:], 1):
        if line.strip() == "---":
            return 1, number
    return None


def filed_value(lines):
    """Return the `filed` value in lower case, or None when there is none."""
    bounds = frontmatter_bounds(lines)
    if not bounds:
        return None
    for line in lines[bounds[0]:bounds[1]]:
        match = FILED_LINE.match(line.rstrip("\r\n"))
        if match:
            return match.group(2).strip().lower()
    return None


def read_lines(path):
    with open(path, encoding="utf-8", newline="") as f:
        return f.read().splitlines(keepends=True)


def list_unfiled(wiki):
    folder = os.path.join(wiki, "raw", "sessions")
    if not os.path.isdir(folder):
        return 0
    count = 0
    for name in sorted(os.listdir(folder)):
        path = os.path.join(folder, name)
        if not name.endswith(".md") or name == UNFILED or not os.path.isfile(path):
            continue
        value = filed_value(read_lines(path))
        if value is None:
            print("skipped (no filed: line): %s" % name, file=sys.stderr)
        elif value == "false":
            print(os.path.abspath(path).replace("\\", "/"))
            count += 1
    return count


def mark_filed(path):
    lines = read_lines(path)
    bounds = frontmatter_bounds(lines)
    if not bounds:
        return "not marked (no frontmatter): %s" % path
    for number in range(bounds[0], bounds[1]):
        line = lines[number]
        ending = line[len(line.rstrip("\r\n")):]
        match = FILED_LINE.match(line.rstrip("\r\n"))
        if match:
            lines[number] = match.group(1) + "true" + ending
            break
    else:
        ending = lines[0][len(lines[0].rstrip("\r\n")):] or "\n"
        lines.insert(bounds[1], "filed: true" + ending)
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write("".join(lines))
    return "marked filed: %s" % path.replace("\\", "/")


def main():
    args = sys.argv[1:]
    if len(args) == 2 and args[0] == "list" and os.path.isdir(args[1]):
        list_unfiled(args[1])
        return
    if len(args) >= 2 and args[0] == "mark-filed":
        failed = False
        for path in args[1:]:
            if not os.path.isfile(path):
                print("not marked (no such file): %s" % path, file=sys.stderr)
                failed = True
                continue
            result = mark_filed(path)
            if result.startswith("not marked"):
                print(result, file=sys.stderr)
                failed = True
            else:
                print(result)
        sys.exit(1 if failed else 0)
    sys.exit('usage: python sessions.py list "<personal wiki>"\n'
             '       python sessions.py mark-filed "<path>" ["<path>" ...]')


if __name__ == "__main__":
    main()
