"""List every page of one wiki with its description and section headings.

Usage:  python wiki_index.py "<wiki folder>"
Reads:  every page under the wiki folder, subfolders included
Writes: <wiki folder>/brain-work/index.md: warnings (if any), a Folders list, then one block per page.
        Prints the warnings and how many pages it listed.

One wiki per run: the team wiki or the personal wiki. A skill that needs both
runs it twice. Page paths in the index are relative to the wiki folder.
Warnings: two pages sharing a file name, a folder holding over MAX_PAGES_PER_FOLDER pages.
It only lists what is there. It makes no decisions and changes no page.
Standard library only.
"""
import fnmatch
import os
import re
import sys

SKIP_FILES = ["rules.md", "tags.md", "folders.md"]   # not pages
MAX_PAGES_PER_FOLDER = 40
SKIP_FOLDERS = ["templates", "raw", "sources", "brain-work"]
DICTIONARY_PATTERNS = ["*-dictionary.md", "*.dictionary.md"]   # never listed
TEAM_PAGE_LINE = re.compile(r"^Team page:\s*\[\[([^\]|]+)")     # twin page's top line


def describe(lines):
    """Return (description, twin_of) from the frontmatter and the twin line, if any."""
    desc = twin = ""
    body_start = 0
    if lines and lines[0].strip() == "---":
        for number, line in enumerate(lines[1:], 1):
            if line.strip() == "---":
                body_start = number + 1
                break
            key, _, value = line.partition(":")
            if key.strip() == "description":
                desc = value.strip()
            elif key.strip() == "twin_of":
                twin = value.strip()
    if not twin:
        for line in lines[body_start:body_start + 6]:
            match = TEAM_PAGE_LINE.match(line.strip())
            if match:
                twin = match.group(1).strip()
                break
    return desc, twin


def main():
    if len(sys.argv) != 2 or not os.path.isdir(sys.argv[1]):
        sys.exit('usage: python wiki_index.py "<wiki folder>"')
    root = os.path.abspath(sys.argv[1])
    if os.path.isdir(os.path.join(root, "team")) and os.path.isdir(os.path.join(root, "personal")):
        sys.exit("this folder holds both team/ and personal/: pass one wiki folder at a time")
    out = ["# Wiki index: %s" % os.path.basename(root), "",
           "One block per page: path | lines | description. Under it, each section heading and its line number.",
           "Paths are relative to this wiki folder.",
           "Data dictionaries, rules, tags, folders, templates and raw documents are not pages and are not listed.", ""]
    blocks = []
    folder_counts = {}
    names = {}
    count = 0
    for folder, subfolders, files in os.walk(root):
        subfolders[:] = sorted(d for d in subfolders if d not in SKIP_FOLDERS and not d.startswith("."))
        for name in sorted(files):
            if not name.endswith(".md") or name in SKIP_FILES:
                continue
            if any(fnmatch.fnmatch(name, p) for p in DICTIONARY_PATTERNS):
                continue
            path = os.path.join(folder, name)
            with open(path, encoding="utf-8") as f:
                lines = f.read().splitlines()
            desc, twin = describe(lines)
            rel = os.path.relpath(path, root).replace("\\", "/")
            parent = rel.rpartition("/")[0] or "(top level)"
            folder_counts[parent] = folder_counts.get(parent, 0) + 1
            names.setdefault(name, []).append(rel)
            head = "%s | %d lines | %s" % (rel, len(lines), desc or "(no description)")
            if twin:
                head += " | personal additions to team page '%s'" % twin
            blocks.append(head)
            for number, line in enumerate(lines, 1):
                if line.startswith("## "):
                    blocks.append("  %s (line %d)" % (line[3:].strip(), number))
            blocks.append("")
            count += 1
    warnings = []
    for name in sorted(names):
        if len(names[name]) > 1:
            warnings.append("WARNING: name clash: %s in %s" % (name, ", ".join(sorted(names[name]))))
    for folder in sorted(folder_counts, key=lambda f: (f != "(top level)", f)):
        if folder_counts[folder] > MAX_PAGES_PER_FOLDER:
            warnings.append("WARNING: folder %s holds %d pages (over %d)"
                            % (folder, folder_counts[folder], MAX_PAGES_PER_FOLDER))
    if warnings:
        out += ["## Warnings", ""] + warnings + [""]
        for w in warnings:
            print(w)
    out += ["## Folders", ""]
    for folder in sorted(folder_counts, key=lambda f: (f != "(top level)", f)):
        out.append("- %s | %d pages" % (folder, folder_counts[folder]))
    out.append("")
    out += blocks
    target = os.path.join(root, "brain-work", "index.md")
    os.makedirs(os.path.dirname(target), exist_ok=True)
    with open(target, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(out))
    print("index written: %s (%d pages)" % (target.replace("\\", "/"), count))


if __name__ == "__main__":
    main()
