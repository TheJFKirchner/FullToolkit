# A throwaway workspace (sample project, design library, starters) to run one scenario in.
# Reads:  the sample project (default ../Toolkit Samples/sample-project beside the repo), the repo's
#         design-library/ and .claude/reference/; runs work-build's project_index.py on the copy.
# Writes: <run folder>/<scenario id>/ holding sample-project/, design-library/ and .claude/reference/
#         (the library's build finds the starters there); output node_modules are junctions to the
#         originals; a small .copied-from.json lets --remove check the folder is a copy.
# Run:    python fresh_copy.py <run folder> <scenario id> [--sample <folder>] [--library <folder>]
#         python fresh_copy.py --remove <run folder>/<scenario id>
# Standard library only, Python 3.10+.

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[4]  # .claude/skills/test-scenarios/scripts -> repo root
DEFAULT_SAMPLE = REPO.parent / "Toolkit Samples" / "sample-project"
DEFAULT_LIBRARY = REPO / "design-library"
REFERENCE = REPO / ".claude" / "reference"   # pages, the three starters, the Excel scripts
INDEX_SCRIPT = REPO / ".claude" / "skills" / "work-build" / "scripts" / "project_index.py"
MARKER = ".copied-from.json"

# The sample project's current-form parts; everything else there is an older form.
SAMPLE_PARTS = ["CLAUDE.md", "plan.md", "inputs", "analytics", "pipeline", "data", "dashboard-jsx",
                "reports/claims-review-jsx", "decks/claims-readout-jsx",
                "refresh-steps.md", "project-log.md"]
SKIP_DIRS = {".build", "dist", "__pycache__"}


class Copier:
    def __init__(self) -> None:
        self.bytes = 0
        self.files = 0
        self.junctions: list[Path] = []
        self.copied_modules: list[Path] = []

    def copy_tree(self, src: Path, dst: Path, modules: bool = True) -> None:
        """Copy a folder as bytes (never read as text), without build output or node_modules;
        each node_modules becomes a junction to the original (modules=False: left out)."""
        for root, dirs, files in os.walk(src):
            rel = Path(root).relative_to(src)
            out = dst / rel
            out.mkdir(parents=True, exist_ok=True)
            keep = []
            for d in dirs:
                if d == "node_modules":
                    if modules:
                        self.link_modules(Path(root) / d, out / d)
                elif d not in SKIP_DIRS:
                    keep.append(d)
            dirs[:] = keep
            for f in files:
                self.copy_file(Path(root) / f, out / f)

    def copy_file(self, src: Path, dst: Path) -> None:
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)  # byte copy: font files and fonts.css are never opened as text
        self.bytes += dst.stat().st_size
        self.files += 1

    def link_modules(self, target: Path, link: Path) -> None:
        if os.name == "nt":
            r = subprocess.run(["cmd", "/c", "mklink", "/J", str(link), str(target)],
                               capture_output=True, text=True)
            ok = r.returncode == 0 and link.exists()
        else:
            try:
                os.symlink(target, link, target_is_directory=True)
                ok = True
            except OSError:
                ok = False
        if ok:
            self.junctions.append(link)
            return
        print(f"Junction failed for {link}; copying node_modules instead (slow).")
        shutil.copytree(target, link, symlinks=True)
        self.copied_modules.append(link)
        for p in link.rglob("*"):
            if p.is_file():
                self.bytes += p.stat().st_size
                self.files += 1


# ---------------------------------------------------------------- CLAUDE.md of the copy

LINK = re.compile(r"\[[^\]]*\]\(([^)#\s]+)[^)]*\)")
CODE = re.compile(r"`([^`]+)`")


def first_path(cell: str) -> str | None:
    m = LINK.search(cell) or CODE.search(cell)
    if not m:
        return None
    p = m.group(1).strip()
    return None if re.match(r"^[a-z]+://", p) else p


def fix_claude_md(project: Path, library: Path) -> list[str]:
    """Point the Design library line at the copied library; drop map rows and links to what
    was not copied. Returns what was removed."""
    md = project / "CLAUDE.md"
    if not md.exists():
        return []
    text = md.read_text(encoding="utf-8")
    rel = os.path.relpath(library, project).replace("\\", "/")
    out, removed, in_map = [], [], False
    for line in text.splitlines():
        if line.startswith("## "):
            in_map = line.strip().lower() == "## map"
        if re.match(r"^\s*-\s*Design library:", line):
            out.append(f"- Design library: `{rel}`")
            continue
        if in_map:
            target = None
            if line.startswith("|") and not re.match(r"^\|\s*-{3}", line):
                cells = line.strip().strip("|").split("|")
                target = first_path(cells[0]) if cells else None
            elif re.match(r"^\s*-\s", line):
                m = LINK.search(line)
                target = m.group(1) if m else None
            if target and target != "index.md" and not (project / target.rstrip("/")).exists():
                removed.append(line.strip())
                continue
        out.append(line)
    md.write_text("\n".join(out) + ("\n" if text.endswith("\n") else ""), encoding="utf-8")
    return removed


# ---------------------------------------------------------------- removing a copy

def is_link(p: Path) -> bool:
    try:
        st = os.lstat(p)
    except OSError:
        return False
    if stat.S_ISLNK(st.st_mode):
        return True
    return bool(getattr(st, "st_file_attributes", 0) & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0))


def unlink_links(top: Path) -> int:
    """Remove every junction or symlink under top without following it."""
    n = 0
    for root, dirs, files in os.walk(top):
        keep = []
        for d in dirs:
            p = Path(root) / d
            if is_link(p):
                os.rmdir(p) if os.name == "nt" else os.unlink(p)  # removes the link only
                n += 1
            else:
                keep.append(d)
        dirs[:] = keep
        for f in files:
            p = Path(root) / f
            if is_link(p):
                os.unlink(p)
                n += 1
    return n


def remove_copy(folder: Path) -> None:
    folder = folder.resolve()
    if not (folder / MARKER).exists():
        raise SystemExit(f"Refusing: {folder} has no {MARKER}, so it was not made by fresh_copy.py.")
    for original in (DEFAULT_SAMPLE.resolve(), DEFAULT_LIBRARY.resolve(), REFERENCE.resolve(), REPO.resolve()):
        if folder == original or original.is_relative_to(folder) or folder.is_relative_to(original):
            raise SystemExit(f"Refusing: {folder} overlaps {original}.")
    links = unlink_links(folder)
    if any(is_link(p) for p in folder.rglob("*")):
        raise SystemExit("Refusing: a link is still in the copy after unlinking; nothing deleted.")

    def onerror(func, path, _exc):
        os.chmod(path, stat.S_IWRITE)
        func(path)

    if sys.version_info >= (3, 12):
        shutil.rmtree(folder, onexc=onerror)
    else:
        shutil.rmtree(folder, onerror=onerror)
    print(f"Removed {folder} ({links} links removed first; originals untouched).")


# ---------------------------------------------------------------- making a copy

def make_copy(run: Path, scenario: str, sample: Path, library: Path) -> None:
    sample, library = sample.resolve(), library.resolve()
    for p, what in ((sample, "sample project"), (library, "design library")):
        if not p.is_dir():
            raise SystemExit(f"No {what} at {p}")
    dest = run.resolve() / scenario
    if dest.exists():
        raise SystemExit(f"Refusing: {dest} exists. Remove it first: python fresh_copy.py --remove \"{dest}\"")
    proj, lib, ref = dest / "sample-project", dest / "design-library", dest / ".claude" / "reference"
    started = time.time()
    c = Copier()
    proj.mkdir(parents=True)
    (dest / MARKER).write_text(json.dumps({"sample": str(sample), "library": str(library),
                                           "made": time.strftime("%Y-%m-%d %H:%M:%S")}, indent=2),
                               encoding="utf-8")
    for part in SAMPLE_PARTS:
        src = sample / part
        if src.is_dir():
            c.copy_tree(src, proj / part)
        elif src.is_file():
            c.copy_file(src, proj / part)
    c.copy_tree(library, lib)
    if REFERENCE.is_dir():   # the library's build and react-draw.js look for <library>/../.claude/reference
        c.copy_tree(REFERENCE, ref, modules=False)
    else:
        print(f"No {REFERENCE}: the copied library cannot draw React items or refresh starters.")
    removed = fix_claude_md(proj, lib)

    index_note = "index script not found; index.md not made"
    if INDEX_SCRIPT.exists():
        r = subprocess.run([sys.executable, str(INDEX_SCRIPT), str(proj)], capture_output=True, text=True)
        index_note = "index.md made" if r.returncode == 0 else \
            f"index script FAILED (exit {r.returncode}): {(r.stderr or r.stdout).strip()[-300:]}"

    print(f"Project: {proj}")
    print(f"Design library: {lib}")
    print(f"Starters and reference pages: {ref}")
    print(f"Copied {c.files} files, {c.bytes / 1_048_576:.1f} MB, in {time.time() - started:.0f} s; "
          f"{len(c.junctions)} node_modules linked to the originals"
          + (f", {len(c.copied_modules)} copied in full (junction failed)" if c.copied_modules else ""))
    print(f"Index: {index_note}")
    if removed:
        print("Map lines dropped (not copied): " + "; ".join(l[:60] for l in removed))


def main(argv=None) -> None:
    p = argparse.ArgumentParser(description="A throwaway copy of the sample project to run one scenario in.")
    p.add_argument("run", nargs="?", help="run folder")
    p.add_argument("scenario", nargs="?", help="scenario id, e.g. 01")
    p.add_argument("--sample", default=str(DEFAULT_SAMPLE), help="sample project folder")
    p.add_argument("--library", default=str(DEFAULT_LIBRARY), help="design library folder")
    p.add_argument("--remove", metavar="FOLDER", help="delete a copy made here: <run folder>/<scenario id>")
    a = p.parse_args(argv)
    if a.remove:
        remove_copy(Path(a.remove))
    elif a.run and a.scenario:
        make_copy(Path(a.run), a.scenario, Path(a.sample), Path(a.library))
    else:
        p.error("give <run folder> <scenario id>, or --remove <folder>")


if __name__ == "__main__":
    main()
