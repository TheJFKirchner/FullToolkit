# Lists pointers in the toolkit's instruction pages that lead to missing files, skills or agents.
# Reads:  every .md under .claude/ (skipping node_modules, starter/, test-wiki/, plans/, Archive/),
#         plus the repo's root CLAUDE.md and README.md.
# Writes: nothing; prints one line per problem as <page>:<line>: <what is wrong>: <the pointer>,
#         then a summary line. Exit code 1 when there are problems.
# Run:    python .claude/skills/test-scenarios/scripts/link_check.py [repo root]   (default: current folder)

import re
import sys
from pathlib import Path
from urllib.parse import unquote

SKIP_PARTS = {"node_modules", "starter", "test-wiki", "plans", "Archive"}

# Backticked paths starting with these are example project folders, not repo files.
EXAMPLE_FOLDERS = (
    "inputs/", "exports/", "analytics/", "reports/", "decks/", "dashboard/", "data/",
    "pipeline/", "docs/", "versions/", "tool/", "theme/", "sections/", "slides/", "analysis/",
    "commentary/", "support/", "items/", "raw/",
    "brain-work/",  # a folder inside each wiki, not in this repo
)
REPO_PREFIXES = (".claude/", "design-library/", "test-wiki/")
FILE_ENDINGS = (".md", ".py", ".js", ".jsx", ".json", ".css")
PLACEHOLDER_MARKS = ("<", ">", "*", "{", " ", "...")

REMOVED_NAMES = {"design-plus", "excel-work", "design-librarian", "builder-analysis.md"}
REMOVED_SKILL_WORDS = re.compile(r"\b(reports|presentation|dashboard) skill\b", re.IGNORECASE)

SKILL_AGENTS = {"brain-cite", "brain-file", "brain-ingest", "brain-promote"}  # skills, not agents
AGENT_LOOK = re.compile(
    r"builder-[a-z0-9-]+|[a-z0-9-]+-reader|reader|design-advisor|commentary-generator"
    r"|commentary-auditor|brain-[a-z0-9-]+|security-review|git-shipper|factory-[a-z0-9-]*"
)
OUTSIDE_REPO_AGENTS = re.compile(r"security-review|git-shipper|factory-[a-z0-9-]*")

MD_LINK = re.compile(r"\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
CODE_SPAN = re.compile(r"`([^`\n]+)`")
# "`work-build`'s `x`" or "the `commentary` skill's `x`": x lives in that skill's folder.
OWNER_SKILL = re.compile(r"`([a-z0-9-]+)`(?:\s+skill)?'s\s+$")
SKILL_NAMED = re.compile(r"`([a-z0-9-]+)`\s+skill\b")


def find_pages(root):
    pages = [p for p in (root / ".claude").rglob("*.md")
             if not SKIP_PARTS & set(p.relative_to(root).parts)]
    pages += [root / name for name in ("CLAUDE.md", "README.md") if (root / name).exists()]
    return sorted(pages)


def skill_folder(page, root):
    """The folder holding the page's SKILL.md, or None."""
    for folder in page.parents:
        if (folder / "SKILL.md").exists():
            return folder
        if folder == root:
            return None
    return None


def looks_like_repo_path(text):
    if any(mark in text for mark in PLACEHOLDER_MARKS):
        return False
    if text.startswith(EXAMPLE_FOLDERS) or "://" in text:
        return False
    if text.startswith(REPO_PREFIXES):
        return True
    return "/" in text and text.endswith(FILE_ENDINGS)


def path_exists(text, page, root, owner=None):
    bases = [root, page.parent, skill_folder(page, root), root / ".claude" / "reference"]
    if owner:
        bases.append(root / ".claude" / "skills" / owner)
    return any(base is not None and (base / text).exists() for base in bases)


def check_line(line, page, root):
    """Yields (what is wrong, pointer) for each problem; counts every pointer checked."""
    global checked
    seen = set()

    def problem(kind, pointer):
        if pointer not in seen:
            seen.add(pointer)
            return [(kind, pointer)]
        return []

    found = []
    # 1. Markdown links (outside code spans).
    for target in MD_LINK.findall(CODE_SPAN.sub("", line)):
        if target.startswith(("http:", "https:", "mailto:", "#")) or "<" in target:
            continue
        checked += 1
        path = unquote(target.split("#")[0])
        if path and not (page.parent / path).exists():
            found += problem("link target missing", target)

    for match in CODE_SPAN.finditer(line):
        text = match.group(1).strip()
        owner = OWNER_SKILL.search(line[:match.start()])
        owner = owner.group(1) if owner else None
        # 3a. Removed names, wherever they appear.
        if text in REMOVED_NAMES:
            checked += 1
            found += problem("removed name", text)
            continue
        # 2. Repo paths.
        if looks_like_repo_path(text):
            checked += 1
            if not path_exists(text.rstrip("/"), page, root, owner):
                found += problem("file missing", text)
            continue
        # 2b. Repo paths inside a command ("python .claude/.../x.py <arg>").
        if " " in text:
            for token in text.split():
                token = token.strip("\"'")
                if token.startswith(REPO_PREFIXES) and looks_like_repo_path(token):
                    checked += 1
                    if not path_exists(token.rstrip("/"), page, root):
                        found += problem("file missing", token)
            continue
        # 4. Agents.
        if AGENT_LOOK.fullmatch(text) and not OUTSIDE_REPO_AGENTS.fullmatch(text):
            checked += 1
            if text in SKILL_AGENTS:
                if not (root / ".claude" / "skills" / text / "SKILL.md").exists():
                    found += problem("skill missing", text)
            elif not (root / ".claude" / "agents" / f"{text}.md").exists():
                found += problem("agent missing", text)

    # 3b. Skills named in backticks next to the word "skill".
    for name in SKILL_NAMED.findall(line):
        if name in REMOVED_NAMES:
            continue
        checked += 1
        if not (root / ".claude" / "skills" / name / "SKILL.md").exists():
            found += problem("skill missing", name)

    # 3c. Plain words naming removed skills.
    for match in REMOVED_SKILL_WORDS.finditer(CODE_SPAN.sub("", line)):
        checked += 1
        found += problem("removed skill", match.group(0))
    return found


checked = 0


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    pages = find_pages(root)
    problems = []
    for page in pages:
        in_fence = False
        lines = page.read_text(encoding="utf-8", errors="replace").splitlines()
        for number, line in enumerate(lines, 1):
            if line.lstrip().startswith(("```", "~~~")):
                in_fence = not in_fence
                continue
            if in_fence:
                continue
            for kind, pointer in check_line(line, page, root):
                name = page.relative_to(root).as_posix()
                problems.append(f"{name}:{number}: {kind}: {pointer}")

    for line in problems:
        print(line)
    if problems:
        bad_pages = len({p.split(":")[0] for p in problems})
        print(f"{len(problems)} problem(s) in {bad_pages} pages "
              f"({len(pages)} pages, {checked} pointers checked)")
        return 1
    print(f"OK: {len(pages)} pages, {checked} pointers checked")
    return 0


if __name__ == "__main__":
    sys.exit(main())
