"""List every file of one project with what it is, in 15 words at most.

Usage:  python project_index.py "<project folder>"
Writes: <project folder>/index.md  (and prints how many files it listed)

What a file "is" comes from the file itself, never from a hand-kept list:
  a script or query   its first comment line (or the first line of its docstring)
  a markdown file     its frontmatter description, else its first heading
  an HTML file        its <title>, else its first heading
  a CSV file          its column names
  an Excel file       its sheet names
  a parquet file      its column names (only when pyarrow is installed)
  a dashboard, report or deck  (a folder holding dashboard.json, report.json or deck.json):
    its map             the title and its counts (tabs or sections, sections or slides, filters)
    a section or slide  its line-1 comment (sections/<tab>/*.jsx, slides/<section>/*.jsx)
    a table file        its line-1 comment and its figure functions (tables/*.py)
    commentary/*.json   the pieces listed (shell.json) or the items written and their version
    tool/, data/        one line each: how many files (data/: the tables' names); never each file
Anything else is listed by path and size alone.
node_modules/ and dist/ are one line each (how many files), wherever they are.
Each folder directly under versions/ (a rerun project's periods) is one line: its name and its file names.

It also counts the rows of the project log and prints one VOLUME WARNING line
to the terminal (never into index.md) when it is over its limit:
  project-log.md   table rows, header excluded
Choices in plan.md are not counted.
All under their limits: nothing extra is printed.

It only lists what is there. It makes no decisions and changes no other file.
Standard library only.
"""
import os
import re
import sys
import zipfile

MAX_PROJECT_LOG = 10            # rows in project-log.md
WORDS = 15                     # longest description, in words
PER_FOLDER = 40                 # files listed per folder before "and N more"
SKIP_FOLDERS = ["__pycache__", "shots", "archive", "runs", "build"]
ONE_LINE = {"node_modules": "installed packages (npm install); never edited", "dist": "the built page (npm run build); never edited"}
OUTPUT_ONE_LINE = {"tool": "the shared tool, copied from the starter; never edited per output",
                   "data": "the tables python refresh.py writes"}
MAPS = {"dashboard.json": "dashboard", "report.json": "report", "deck.json": "deck"}
SKIP_FILES = ["index.md"]
VERSIONS = "versions"           # top-level folder of a rerun project: one line per folder in it
HASH = [".py", ".r", ".sh", ".ps1", ".yml", ".yaml", ".toml"]
SLASH = [".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".css"]
DASH = [".sql"]
BATCH = [".cmd", ".bat"]
SCRIPTS = [".py", ".r", ".sql", ".sh", ".ps1", ".js", ".mjs", ".cjs", ".ts"]   # must open with a comment
TOOL_FILES = ["host-runtime.js", "host-motion.js"]      # copied-in libraries: no comment expected


def head(path, size=8192):
    with open(path, "rb") as f:
        return f.read(size).decode("utf-8", errors="replace").lstrip("﻿")


def shorten(text):
    words = re.sub(r"\s+", " ", text).strip().split(" ")
    if words == [""]:
        return ""
    return " ".join(words[:WORDS]) + (" ..." if len(words) > WORDS else "")


def first_comment(text, ext):
    """The first comment line of a script, or the first line of its docstring."""
    lines = text.splitlines()
    for number, raw in enumerate(lines):
        line = raw.strip()
        if not line or line.startswith("#!") or re.match(r"#.*coding[:=]", line):
            continue
        if ext == ".py" and line[:3] in ('"""', "'''"):
            rest = line[3:].replace('"""', "").replace("'''", "").strip()
            if rest:
                return rest
            for later in lines[number + 1:]:
                if later.strip():
                    return later.strip().replace('"""', "").replace("'''", "")
            return ""
        if ext in HASH and line.startswith("#"):
            return line.lstrip("#").strip()
        if ext in DASH and line.startswith("--"):
            return line.lstrip("-").strip()
        if ext in BATCH and re.match(r"(?i)(rem\s|::)", line):
            return re.sub(r"(?i)^(rem\s|::)\s*", "", line)
        if ext in BATCH and line.lower().startswith("@echo"):
            continue
        if ext in SLASH and line.startswith("//"):
            return line.lstrip("/").strip()
        if ext in SLASH and line.startswith("/*"):
            rest = line.lstrip("/*").replace("*/", "").strip()
            if rest:
                return rest
            for later in lines[number + 1:]:
                later = later.strip().lstrip("*").replace("*/", "").strip()
                if later:
                    return later
            return ""
        return ""          # the first real line is code: no opening comment
    return ""


RUN_EXTS = [".py", ".sql", ".js", ".mjs", ".sh", ".cmd"]
MARKER = re.compile(r"(?i)^(?:#+|//+|--+|/\*+|\*+|rem\s|::)\s*")


def run_command(text, ext):
    """The command on a `Run:` line in the header comment (before any code), else ''."""
    block = False                      # inside a docstring or /* */ comment
    for raw in text.splitlines():
        line = raw.strip()
        if block:
            closed = '"""' in line or "'''" in line or "*/" in line
            body = line.replace('"""', "").replace("'''", "").replace("*/", "").strip()
            found = re.match(r"(?i)^\*?\s*run:\s*(.*)$", body)
            if found:
                return found.group(1).replace("`", "").strip()
            if closed:
                block = False
            continue
        if not line or line.startswith("#!") or (ext == ".cmd" and line.lower().startswith("@echo")):
            continue
        if ext == ".py" and line[:3] in ('"""', "'''"):
            rest = line[3:]
            closed = '"""' in rest or "'''" in rest
            body = rest.replace('"""', "").replace("'''", "").strip()
            found = re.match(r"(?i)^run:\s*(.*)$", body)
            if found:
                return found.group(1).replace("`", "").strip()
            block = not closed
            continue
        if ext in (".js", ".mjs") and line.startswith("/*"):
            rest = line[2:]
            closed = "*/" in rest
            found = re.match(r"(?i)^\*?\s*run:\s*(.*)$", rest.replace("*/", "").strip())
            if found:
                return found.group(1).replace("`", "").strip()
            block = not closed
            continue
        if MARKER.match(line):
            found = re.match(r"(?i)^run:\s*(.*)$", MARKER.sub("", line, count=1))
            if found:
                return found.group(1).replace("`", "").strip()
            continue
        return ""                      # code: the header is over
    return ""


def describe(path, ext):
    try:
        if ext in HASH + SLASH + DASH + BATCH:
            return first_comment(head(path), ext)
        if ext == ".md":
            lines = head(path).splitlines()
            if lines and lines[0].strip() == "---":
                for line in lines[1:]:
                    if line.strip() == "---":
                        break
                    key, _, value = line.partition(":")
                    if key.strip() == "description" and value.strip():
                        return value.strip()
            for line in lines:
                if line.startswith("# "):
                    return line[2:].strip()
            return ""
        if ext in [".html", ".htm"]:
            text = head(path, 65536)
            for pattern in [r"<title[^>]*>(.*?)</title>", r"<h[123][^>]*>(.*?)</h[123]>"]:
                match = re.search(pattern, text, re.S | re.I)
                found = re.sub(r"<[^>]+>", "", match.group(1)).strip() if match else ""
                if found and not re.fullmatch(r"__\w+__", found):      # a template's placeholder
                    return found
            return ""
        if ext in [".csv", ".tsv", ".txt"] and ext != ".txt":
            if not os.path.getsize(path):
                return "(empty file)"
            first = head(path).splitlines()[0]
            names = [n.strip().strip('"') for n in first.split("\t" if ext == ".tsv" else ",")]
            return "columns: " + ", ".join(names[:WORDS]) + (" ..." if len(names) > WORDS else "")
        if ext in [".xlsx", ".xlsm"]:
            with zipfile.ZipFile(path) as z:
                names = re.findall(r'<sheet[^>]*\sname="([^"]+)"', z.read("xl/workbook.xml").decode("utf-8"))
            return "sheets: " + ", ".join(names[:WORDS]) + (" ..." if len(names) > WORDS else "")
        if ext == ".parquet":
            try:
                import pyarrow.parquet as pq
            except ImportError:
                return ""
            names = pq.read_schema(path).names
            return "columns: " + ", ".join(names[:WORDS]) + (" ..." if len(names) > WORDS else "")
    except Exception as problem:                      # an unreadable file is still listed
        return "(could not read: %s)" % type(problem).__name__
    return ""


def is_output(folder):
    """A dashboard, report or deck folder: it holds its map and its tool/."""
    return os.path.isdir(os.path.join(folder, "tool")) and any(os.path.isfile(os.path.join(folder, m)) for m in MAPS)


def describe_map(path, name):
    """A dashboard, report or deck map: its title and counts."""
    import json
    with open(path, encoding="utf-8") as f:
        m = json.load(f)
    kind = MAPS[name]
    title = str(m.get("title") or "(no title)")
    if kind == "deck":
        n = len(m.get("slides") or [])
        parts = ["%d slides in %d sections" % (n, len(m.get("sections") or {}))]
    else:
        tabs = m.get("tabs") or []
        secs = sum(len(t.get("sections") or []) for t in tabs) if tabs else len(m.get("sections") or [])
        parts = ["%d sections" % secs + (" on %d tabs" % len(tabs) if tabs else " on one page")]
    if m.get("filters"):
        parts.append("%d filters" % len(m["filters"]))
    if m.get("version"):
        parts.append("version %s" % m["version"])
    return '%s map: "%s"; %s' % (kind, title, ", ".join(parts))


def figures_in(path):
    """A table file's figure functions: every public top-level function but build()."""
    names = re.findall(r"^def ([A-Za-z]\w*)\(", "\n".join(read_lines(path)), re.M)
    return [n for n in names if n != "build"]


def describe_words(path, name):
    """A commentary file: the pieces (shell.json), or how many items are written and for which version."""
    import json
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    if name == "shell.json" and isinstance(d, list):
        return "commentary pieces: " + ", ".join(str(x.get("id")) for x in d if isinstance(x, dict))
    if isinstance(d, dict) and isinstance(d.get("items"), list):
        v = (d.get("written_for") or {}).get("version") if isinstance(d.get("written_for"), dict) else None
        return "commentary words: %d items%s" % (len(d["items"]), " for %s" % v if v else "")
    return ""


def count_files(folder):
    return sum(len(files) for _, _, files in os.walk(folder))


def size_of(path):
    size = os.path.getsize(path)
    if size < 1024:
        return "%d B" % size
    if size < 1024 * 1024:
        return "%d KB" % round(size / 1024)
    return "%.1f MB" % (size / 1024 / 1024)


def files_in(folder):
    """Every file under one version folder, by path relative to it."""
    names = []
    for inner, subfolders, files in os.walk(folder):
        subfolders[:] = sorted(d for d in subfolders if d not in SKIP_FOLDERS and not d.startswith("."))
        rel = os.path.relpath(inner, folder).replace("\\", "/")
        names += [f if rel == "." else rel + "/" + f for f in sorted(files) if not f.startswith("~$")]
    return names


def read_lines(path):
    with open(path, "rb") as f:
        return f.read().decode("utf-8", errors="replace").lstrip("﻿").splitlines()


def table_rows(path):
    """Rows of the markdown tables in a file: header rows and separator rows not counted."""
    lines = [line.strip() for line in read_lines(path)]
    separator = re.compile(r"^\|[\s:|-]+\|?$")
    rows = 0
    for number, line in enumerate(lines):
        if not line.startswith("|") or separator.match(line):
            continue
        following = lines[number + 1] if number + 1 < len(lines) else ""
        if not separator.match(following):        # a header row is followed by its separator
            rows += 1
    return rows


def volume_warnings(root):
    """One line per record file over its limit, for the terminal only."""
    checks = [("project-log.md", table_rows, MAX_PROJECT_LOG, "project log rows")]
    lines = []
    for rel, counter, limit, what in checks:
        path = os.path.join(root, rel)
        if os.path.isfile(path):
            found = counter(path)
            if found > limit:
                lines.append("VOLUME WARNING: %s has %d %s, more than %d" % (rel, found, what, limit))
    return lines


def main():
    if len(sys.argv) != 2 or not os.path.isdir(sys.argv[1]):
        sys.exit('usage: python project_index.py "<project folder>"')
    root = os.path.abspath(sys.argv[1])
    out = ["# Project index: %s" % os.path.basename(root), "",
           "Every file in this project: path | size | what it is (%d words at most, read from the file)." % WORDS,
           "Paths are relative to the project folder. Generated by `project_index.py`; never edited by hand.",
           "Not listed: " + ", ".join("`%s/`" % d for d in SKIP_FOLDERS) + ", folders starting with a dot. One line each: "
           + ", ".join("`%s/`" % d for d in ONE_LINE) + ", and a dashboard's, report's or deck's `tool/` and `data/`.", ""]
    if os.path.isdir(os.path.join(root, VERSIONS)):
        out.insert(-2, "Each folder in `%s/`: one line, its files by name." % VERSIONS)
    count = 0
    unnamed = []
    outputs = set()
    for folder, subfolders, files in os.walk(root):
        subfolders[:] = sorted(d for d in subfolders if d not in SKIP_FOLDERS and not d.startswith("."))
        if is_output(folder):
            outputs.add(folder)
        summed = []                     # folders listed as one line each: their files are not walked
        for d in list(subfolders):
            what = ONE_LINE.get(d) or (OUTPUT_ONE_LINE.get(d) if folder in outputs else None)
            if not what:
                continue
            sub = os.path.join(folder, d)
            n = count_files(sub)
            if d == "data":
                tables = sorted(os.path.splitext(f)[0] for f in os.listdir(sub) if f.endswith(".parquet"))
                what += ": " + (", ".join(tables) if tables else "none yet")
            summed.append("- `%s/` | %d files | %s" % (os.path.relpath(sub, root).replace("\\", "/"), n, what))
            subfolders.remove(d)
        files = sorted(f for f in files if not (folder == root and f in SKIP_FILES) and not f.startswith("~$"))
        rel_folder = os.path.relpath(folder, root).replace("\\", "/")
        versions = []
        if rel_folder == VERSIONS:
            for name in subfolders:
                inside = files_in(os.path.join(folder, name))
                if inside:
                    versions.append("- `%s/%s/` | %d files | %s" % (VERSIONS, name, len(inside), ", ".join(inside)))
                    count += len(inside)
            subfolders[:] = []
        if not files and not versions and not summed:
            continue
        out.append("## %s" % ("(project folder)" if rel_folder == "." else rel_folder + "/"))
        out += versions + summed
        for name in files[:PER_FOLDER]:
            path = os.path.join(folder, name)
            ext = os.path.splitext(name)[1].lower()
            rel = os.path.relpath(path, root).replace("\\", "/")
            owner = next((o for o in outputs if os.path.commonpath([o, path]) == o), None)
            try:
                if owner == folder and name in MAPS:
                    what = shorten(describe_map(path, name))
                elif owner and os.path.basename(folder) == "commentary" and ext == ".json":
                    what = shorten(describe_words(path, name))
                else:
                    what = shorten(describe(path, ext))
                if owner and os.path.basename(folder) == "tables" and ext == ".py" and not name.startswith("_"):
                    figs = figures_in(path)
                    what += " | figures: " + (", ".join(figs) if figs else "none")
            except Exception as problem:                  # an unreadable file is still listed
                what = "(could not read: %s)" % type(problem).__name__
            if not what and ext in SCRIPTS and name not in TOOL_FILES:
                what = "(no opening comment)"
                unnamed.append(rel)
            run = run_command(head(path), ext) if ext in RUN_EXTS else ""
            out.append("- `%s` | %s%s%s" % (rel, size_of(path), " | " + what if what else "",
                                            " | run: " + run if run else ""))
            count += 1
        if len(files) > PER_FOLDER:
            out.append("- and %d more files" % (len(files) - PER_FOLDER))
        out.append("")
    target = os.path.join(root, "index.md")
    with open(target, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(out))
    print("index written: %s (%d files)" % (target.replace("\\", "/"), count))
    if unnamed:
        print("no opening comment (%d): %s" % (len(unnamed), ", ".join(unnamed)))
    for line in volume_warnings(root):
        print(line)


if __name__ == "__main__":
    main()
