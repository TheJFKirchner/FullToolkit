"""What the person's own CLAUDE.local.md says about them, for the first open: their name and
where their wikis are. Read only, never written.

    workspace_root()          the workspace folder (the one holding wiki-app and a .claude folder), or None
    first_open_info()         {"name", "wikis": [{label, path, exists}], "workspace_root"}

Only CLAUDE.local.md is read. The workspace's shared CLAUDE.md is never read for wikis: it names
a sample wiki that is not the person's own. No file, no section, or no workspace at all is not an
error: the answer is simply empty, and the page asks instead.

The `## Wikis` lines are read exactly as brain/scripts/filing.py (find_wikis) reads them: the
heading exactly `## Wikis` (any case), lines `Label: value` with an optional bullet, backticks
stripped, a relative path resolved against the workspace root. Keep the two in step.
WIKIAPP_WORKSPACE_ROOT overrides the workspace folder (tests).
"""

from __future__ import annotations

import os
import re
from pathlib import Path

import pathlist

LOCAL_FILE = "CLAUDE.local.md"
_WIKI_LINE = re.compile(r"^\s*(?:[-*]\s+)?(Personal wiki|Team wiki|Wiki templates)\s*:\s*(.*?)\s*$")
_NAME_LINE = re.compile(r"^\s*(?:[-*]\s+)?Name\s*:\s*(.*?)\s*$")
_LABELS = (("Personal wiki", "personal"), ("Team wiki", "team"))


def workspace_root() -> Path | None:
    """WIKIAPP_WORKSPACE_ROOT, else the folder holding the app's folder when it also holds a
    .claude folder; None when the app is not inside a workspace."""
    env = os.environ.get("WIKIAPP_WORKSPACE_ROOT")
    if env:
        return Path(os.path.expanduser(env.strip()))
    root = pathlist.APP_FILES.parent.parent
    return root if (root / ".claude").is_dir() else None


def _read(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8-sig")
    except (OSError, UnicodeDecodeError):
        return ""


def wiki_lines(text: str) -> dict:
    """{key: value} for the Personal wiki, Team wiki and Wiki templates lines under ## Wikis."""
    found = {}
    in_section = False
    for line in text.splitlines():
        if line.startswith("#"):
            in_section = line.strip().lower() == "## wikis"
            continue
        if not in_section:
            continue
        match = _WIKI_LINE.match(line)
        if match:
            value = match.group(2).strip().strip("`").strip()
            if value:
                found[match.group(1)] = value
    return found


def name_line(text: str) -> str:
    """The `Name:` line under the `# About me` heading, or ""."""
    in_section = False
    for line in text.splitlines():
        if line.startswith("#"):
            in_section = line.strip().lower() == "# about me"
            continue
        match = _NAME_LINE.match(line) if in_section else None
        if match:
            return match.group(1).strip().strip("`").strip()
    return ""


def first_open_info() -> dict:
    """{"name": "" or the Name line, "wikis": [{"label": "personal" | "team", "path", "exists"}],
    "workspace_root": str or None}. Empty when there is no workspace or no CLAUDE.local.md."""
    root = workspace_root()
    text = _read(root / LOCAL_FILE) if root is not None else ""
    found = wiki_lines(text)
    wikis = []
    for key, label in _LABELS:
        if key in found:
            value = found[key]
            path = Path(value) if os.path.isabs(value) else root / value
            path = Path(os.path.abspath(path))
            wikis.append({"label": label, "path": str(path), "exists": path.is_dir()})
    return {"name": name_line(text), "wikis": wikis, "workspace_root": str(root) if root is not None else None}
