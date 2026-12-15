"""Every file and folder WikiApp uses, in one list. Every path in the app comes from here.

WikiApp keeps everything private to one person in one folder named `.wiki`, always in the app's
own folder (the one holding WikiApp.cmd; .gitignore keeps it out of git). WIKIAPP_DATA_DIR, when
set, names another `.wiki` folder instead (developer and test runs).

Each entry in the list has a name ("settings", "wiki.team.templates"...), a path, a kind, a group
and a state ("ok", "missing", "not_created", "unset": see STATES). Most entries can be pointed
somewhere else (an override, kept in the folder's paths.json); by default they derive from the
`.wiki` folder. Entries:

    app folder      app_folder, path_list
    app data        settings, window_placement, instance, wiki_settings (each wiki's label: see
                    "Wiki labels" below)
    each wiki       wiki.<alias>.templates (its `templates` folder, when it has one)

Notes and note templates are not here: their places inside the notes wiki are fixed (notes.js).
Nothing here creates a folder the person didn't ask for: a configured path that is gone is
reported (exists = False), never made again. Files are only ever created inside the `.wiki`
folder, or where the person saves one.

Standard library only, Python 3.10+.
"""

from __future__ import annotations

import json
import os
import re
import threading
from pathlib import Path

APP_FILES = Path(__file__).resolve().parent.parent   # the app's own files (code and shipped defaults)
FOLDER_NAME = ".wiki"
PATHS_FILE = "paths.json"                             # in the .wiki folder: overrides
_lock = threading.Lock()


class PathMissing(Exception):
    """A path the app needs isn't there."""


# ---- The .wiki folder ---------------------------------------------------------------------------

def from_env() -> bool:
    """True when WIKIAPP_DATA_DIR decides the folder (developer and test runs)."""
    return bool(os.environ.get("WIKIAPP_DATA_DIR"))


def app_folder() -> Path:
    """The .wiki folder: WIKIAPP_DATA_DIR, else `.wiki` in the app's own folder. It is made on
    each start (appfolder.startup), so it exists unless something removed it since."""
    env = os.environ.get("WIKIAPP_DATA_DIR")
    return Path(_expand(env)) if env else APP_FILES.parent / FOLDER_NAME


def require_app_folder() -> Path:
    """The .wiki folder, or a clear error when it isn't there to write to."""
    folder = app_folder()
    if not folder.is_dir():
        raise PathMissing(f"WikiApp's settings folder is missing: {folder}. Restart WikiApp to make it again.")
    return folder


def ensure_parent(path: str | os.PathLike) -> None:
    """Makes sure a file's folder exists before it is written. Folders are only ever made inside
    the .wiki folder; anywhere else a missing folder is an error, never made again."""
    parent = Path(path).parent
    if parent.is_dir():
        return
    folder = app_folder()
    if folder.is_dir() and _inside(parent, folder):
        parent.mkdir(parents=True, exist_ok=True)
        return
    raise PathMissing(f"The folder {parent} doesn't exist any more. Restore it, or point this entry somewhere else.")


# ---- The entries --------------------------------------------------------------------------------
# App data: (name, label, kind, path inside the .wiki folder, can be pointed elsewhere).

APP_DATA = [
    ("settings", "Settings (open folders, colours, last view...)", "file", "settings.json", True),
    ("window_placement", "Window size and position", "file", "window.txt", True),
    ("instance", "Running copy (while the app is open)", "file", "instance.json", False),
    ("wiki_settings", "Wiki labels (personal, team, other)", "file", "wiki-settings.json", True),
]
_APP_DATA = {row[0]: row for row in APP_DATA}

# Optional entries with no default: "clear" empties them (instead of "back to default"). None now.
OPTIONAL: set[str] = set()

# Entries the app makes the first time it needs them; until then their state is "not_created",
# not "missing".
CREATED_ON_USE = {"settings", "window_placement", "instance", "path_list", "wiki_settings"}

# A row's state in the Paths window:
#   ok           it is there
#   missing      a path that should exist and doesn't (a configured path that has gone)
#   not_created  the app makes it the first time it's needed
#   unset        an optional entry with no value (or nothing chosen yet to derive it from)
STATES = ("ok", "missing", "not_created", "unset")

WIKI_PARTS = {
    "templates": ("Templates folder", "folder"),
}
_WIKI_NAME = re.compile(r"\Awiki\.(.+)\.(templates)\Z")


# ---- The folder's own record (paths.json) -------------------------------------------------------

def _record_file(folder: Path | None) -> Path | None:
    return folder / PATHS_FILE if folder else None


def load_record(folder: Path | None = None) -> dict:
    """{"overrides": {name: path}, "slots": {name: {"base", "override_base", "seeded"}}}"""
    folder = folder if folder is not None else app_folder()
    record = {}
    file = _record_file(folder)
    if file is not None:
        try:
            record = json.loads(file.read_text(encoding="utf-8-sig"))
        except (OSError, ValueError):
            record = {}
    if not isinstance(record, dict):
        record = {}
    record.setdefault("version", 1)
    record["overrides"] = record.get("overrides") if isinstance(record.get("overrides"), dict) else {}
    record["slots"] = record.get("slots") if isinstance(record.get("slots"), dict) else {}
    return record


def save_record(record: dict, folder: Path | None = None) -> None:
    folder = folder if folder is not None else require_app_folder()
    if not folder.is_dir():
        raise PathMissing(f"WikiApp's private folder is missing: {folder}")
    write_text_atomic(folder / PATHS_FILE, json.dumps(record, indent=1, ensure_ascii=False) + "\n")


# ---- Working out a path -------------------------------------------------------------------------

class Resolver:
    """Paths for one .wiki folder (the chosen one, or one being previewed) and one workspace."""

    def __init__(self, folder: Path | None = None, record: dict | None = None, workspace: list | None = None,
                 use_env: bool = True):
        self.folder = folder if folder is not None else app_folder()
        self.record = record if record is not None else load_record(self.folder)
        self._workspace = workspace
        self.use_env = use_env

    @property
    def workspace(self) -> list[dict]:
        if self._workspace is None:
            self._workspace = read_workspace(self.folder)
        return self._workspace

    def override(self, name: str) -> Path | None:
        value = self.record["overrides"].get(name)
        if not value:
            return None
        return Path(_expand(value))

    def default(self, name: str) -> Path | None:
        if name == "app_folder":
            return self.folder
        if name == "path_list":
            return _record_file(self.folder)
        if name in _APP_DATA:
            return self.folder / _APP_DATA[name][3] if self.folder else None
        match = _WIKI_NAME.match(name)
        if match:
            alias, part = match.groups()
            root = self.wiki_root(alias)
            return self.wiki_default(alias, root, part)
        raise ValueError(f"Unknown path: {name}")

    def wiki_default(self, alias: str, root: Path | None, part: str) -> Path | None:
        if part == "templates":
            if root is not None and (root / "templates").is_dir():
                return root / "templates"   # page templates directly in it, note templates in templates/notes
            return None
        return None

    def path(self, name: str) -> Path | None:
        return self.override(name) or self.default(name)

    def wiki_root(self, alias: str) -> Path | None:
        for wiki in self.workspace:
            if wiki.get("alias") == alias:
                return Path(wiki["root"])
        return None

    def is_overridden(self, name: str) -> bool:
        return bool(self.record["overrides"].get(name))

    def label(self, alias: str) -> str:
        return _labels_by_alias(self.folder, self.workspace).get(alias, "other")


def path(name: str) -> Path | None:
    """The path of one entry right now, or None when it can't be known (a wiki not open...)."""
    return Resolver().path(name)


# ---- The list, for the app's Paths window -------------------------------------------------------

def list_paths(workspace: list | None = None) -> list[dict]:
    """Every entry the person can see: {name, label, path, exists, kind, group, tier, status,
    default, state, can_reset, can_customise, can_change, can_clear, overridden}. tier: "main".
    status: always None, can_reset and can_customise always False (kept for the page). state: one
    of STATES. can_clear: an optional entry (no default) that has a value.
    A wiki's rows (wiki.<alias>.*) also have wiki_label: "personal" | "team" | "other"."""
    resolver = Resolver(workspace=workspace)
    labels = {w["alias"]: resolver.label(w["alias"]) for w in resolver.workspace}
    out = [_entry(resolver, "app_folder", "WikiApp's settings folder", "folder", "App folder", False),
           _entry(resolver, "path_list", "This list's changes (paths.json)", "file", "App folder", False)]
    for name, label, kind, _, can_change in APP_DATA:
        out.append(_entry(resolver, name, label, kind, "App data", can_change))
    for wiki in resolver.workspace:
        for part, (label, kind) in WIKI_PARTS.items():
            out.append({**_entry(resolver, f"wiki.{wiki['alias']}.{part}", label, kind, f"Wiki: {wiki['alias']}", True),
                        "wiki_label": labels[wiki["alias"]]})
    return out


def describe(name: str, workspace: list | None = None) -> dict:
    """One entry, as list_paths() gives it."""
    for entry in list_paths(workspace):
        if entry["name"] == name:
            return entry
    resolver = Resolver(workspace=workspace)
    _check_name(name)
    match = _WIKI_NAME.match(name)
    label, kind = WIKI_PARTS[match.group(2)] if match else (name, "file")
    return _entry(resolver, name, label, kind, f"Wiki: {match.group(1)}" if match else "", True)


def _entry(resolver: Resolver, name: str, label: str, kind: str, group: str, can_change: bool) -> dict:
    found = resolver.path(name)
    default = resolver.default(name)
    if found is None:
        exists = False
    else:
        exists = found.is_dir() if kind == "folder" else found.is_file()
    return {
        "name": name, "label": label, "path": str(found) if found else "", "exists": bool(exists), "kind": kind,
        "group": group, "tier": "main",
        "status": None, "default": str(default) if default else "",
        "state": _state(resolver, name, found, bool(exists)),
        "can_reset": False,
        "can_customise": False,
        "can_change": can_change,
        "can_clear": name in OPTIONAL and resolver.is_overridden(name),
        "overridden": resolver.is_overridden(name),
    }


def _state(resolver: Resolver, name: str, found: Path | None, exists: bool) -> str:
    """"ok" | "missing" | "not_created" | "unset" (see STATES)."""
    if exists:
        return "ok"
    if found is None or not str(found):
        return "unset"
    if name in CREATED_ON_USE:
        folder = resolver.folder
        if (folder.is_dir() and _inside(found, folder)) or Path(found).parent.is_dir():
            return "not_created"
    return "missing"


# ---- Changing an entry --------------------------------------------------------------------------

def set_path(name: str, new_path: str | None) -> dict:
    """Points one entry somewhere else; an empty path puts it back to its default. -> the entry.
    A folder must point at a folder that exists; a file the app writes (settings...) at a place
    whose folder exists. The .wiki folder itself is fixed (WIKIAPP_DATA_DIR for developer runs)."""
    _check_name(name)
    if name in ("app_folder", "path_list", "instance"):
        raise ValueError("That one can't be changed here.")
    folder = require_app_folder()
    with _lock:
        record = load_record(folder)
        resolver = Resolver(folder, record)
        value = (new_path or "").strip()
        if not value:
            record["overrides"].pop(name, None)
        else:
            target = Path(_expand(value))
            if not target.is_absolute():
                raise ValueError(f"Give a full path: {value}")
            _validate(name, resolver, target)
            record["overrides"][name] = str(target)
        save_record(record, folder)
    return describe(name)


def _validate(name: str, resolver: Resolver, target: Path) -> None:
    kind = _kind_of(name)
    if kind == "folder":
        if not target.is_dir():
            raise ValueError(f"There's no folder at {target}.")
    elif not target.parent.is_dir():
        raise ValueError(f"The folder {target.parent} doesn't exist.")
    elif target.is_dir():
        raise ValueError(f"{target} is a folder; this needs a file.")


def _kind_of(name: str) -> str:
    if name in _APP_DATA:
        return _APP_DATA[name][2]
    match = _WIKI_NAME.match(name)
    if match:
        return WIKI_PARTS[match.group(2)][1]
    return "file"


def _check_name(name: str) -> None:
    if not isinstance(name, str) or not (name in ("app_folder", "path_list") or name in _APP_DATA
                                         or _WIKI_NAME.match(name)):
        raise ValueError(f"Unknown path: {name}")


# ---- File entries -------------------------------------------------------------------------------

def write_file(name: str, text: str, expect: str | None = None) -> dict:
    """Saves the text of a file entry.
    expect: the text the caller last read; if the file changed since, nothing is written."""
    if _kind_of(name) != "file":
        raise ValueError("That entry isn't a text file.")
    resolver = Resolver()
    target = resolver.path(name)
    if target is None:
        raise PathMissing("No file is set for it.")
    if expect is not None:
        current = _normalise(target.read_text(encoding="utf-8-sig")) if target.is_file() else None
        if current is not None and current != _normalise(expect):
            raise ValueError("The file changed on disk since it was opened. Reopen it to see the change.")
    ensure_parent(target)
    write_text_atomic(target, _normalise(text))
    return describe(name)


def read_file(name: str) -> dict:
    """{name, path, exists, text (None when missing)}."""
    resolver = Resolver()
    target = resolver.path(name)
    exists = bool(target) and target.is_file()
    return {"name": name, "path": str(target) if target else "", "exists": exists,
            "text": _normalise(target.read_text(encoding="utf-8-sig")) if exists else None}


# ---- Wiki labels --------------------------------------------------------------------------------
# Each open wiki has a label, kept in the settings folder (wiki_settings: wiki-settings.json),
# never in a file inside the wiki: personal (one at most), team (one at most) or other. Labels
# restrict nothing; they say which wiki is which. They are keyed by the wiki's folder, so
# renaming its alias keeps its label. A wiki with no stored label is "other", whatever its alias.
# Older files stored {"roles": {key: {"role": ...}}} with "view" for other; they are read as such.

LABELS = ("personal", "team", "other")
_OLD_LABELS = {"view": "other"}


def root_key(root: str | os.PathLike) -> str:
    """A wiki folder as a key: absolute, resolved, case as the system compares it."""
    return _norm_path(Path(_expand(str(root))))


def load_wiki_settings(folder: Path | None = None) -> dict:
    """wiki-settings.json: {"version": 2, "labels": {root key: {label, root, alias}}}, or {}."""
    file = Resolver(folder).path("wiki_settings")
    data = {}
    if file is not None:
        try:
            data = json.loads(file.read_text(encoding="utf-8-sig"))
        except (OSError, ValueError):
            data = {}
    return data if isinstance(data, dict) else {}


def _save_wiki_settings(data: dict) -> None:
    file = Resolver(require_app_folder()).path("wiki_settings")
    ensure_parent(file)
    write_text_atomic(file, json.dumps(data, indent=1, ensure_ascii=False) + "\n")


def _clean_label(value) -> str | None:
    value = _OLD_LABELS.get(value, value)
    return value if value in LABELS else None


def _stored_labels(folder: Path | None = None) -> dict:
    """{root key: {label, root, alias}}: the saved labels (an older file's roles read as labels)."""
    data = load_wiki_settings(folder)
    saved = data.get("labels") if isinstance(data.get("labels"), dict) else data.get("roles")
    out = {}
    for key, entry in (saved.items() if isinstance(saved, dict) else []):
        if isinstance(entry, dict):
            label = _clean_label(entry.get("label", entry.get("role")))
            if label:
                out[key] = {"label": label, "root": entry.get("root", ""), "alias": entry.get("alias", "")}
    return out


def _labels_by_alias(folder: Path | None, workspace: list[dict]) -> dict:
    stored = _stored_labels(folder)
    return {w["alias"]: (stored.get(root_key(w["root"])) or {}).get("label", "other") for w in workspace}


def _workspace_arg(workspace) -> list[dict] | None:
    """The page may send its own list of open wikis ([{alias, root}]): it is newer than the saved
    settings, which reach the file a moment after each change."""
    if not isinstance(workspace, list):
        return None
    return [{"alias": w["alias"], "root": w["root"]} for w in workspace
            if isinstance(w, dict) and isinstance(w.get("alias"), str) and isinstance(w.get("root"), str)]


def wiki_labels(workspace: list | None = None) -> dict:
    """{"labels": {alias: "personal" | "team" | "other"}} for the open wikis (the saved settings'
    list, or `workspace`). A wiki not seen before is "other", whatever its alias."""
    folder = app_folder()
    workspace = _workspace_arg(workspace)
    workspace = read_workspace(folder) if workspace is None else workspace
    return {"labels": _labels_by_alias(folder, workspace)}


def set_wiki_label(alias: str, label: str, root: str | None = None, workspace: list | None = None) -> dict:
    """Labels a wiki. root: the wiki's folder (needed when it was only just opened); otherwise it
    is looked up by alias. Labelling a wiki personal or team makes the wiki that had that label
    "other". -> wiki_labels() plus "demoted": the alias of the wiki that lost the label, or None."""
    label = _clean_label(label)
    if label is None:
        raise ValueError("Unknown label. Choose personal, team or other.")
    folder = require_app_folder()
    workspace = _workspace_arg(workspace)
    workspace = read_workspace(folder) if workspace is None else workspace
    if not root:
        wiki = next((w for w in workspace if w["alias"] == alias), None)
        if wiki is None:
            raise ValueError(f"{alias} isn't one of the open wikis.")
        root = wiki["root"]
    if not any(w["alias"] == alias for w in workspace):
        workspace = [*workspace, {"alias": alias, "root": root}]
    with _lock:
        labels = _stored_labels(folder)
        key = root_key(root)
        demoted = None
        aliases = {root_key(w["root"]): w["alias"] for w in workspace}
        if label in ("personal", "team"):
            for other, entry in labels.items():
                if other != key and entry["label"] == label:
                    entry["label"] = "other"
                    demoted = demoted or aliases.get(other) or entry.get("alias")
        labels[key] = {"label": label, "root": str(root), "alias": alias}
        _save_wiki_settings({"version": 2, "labels": labels})
    return {**wiki_labels(workspace), "demoted": demoted}


# ---- Settings and workspace ---------------------------------------------------------------------

def read_settings(folder: Path | None = None) -> dict:
    """The page's saved settings (settings.json), or {}."""
    resolver_folder = folder if folder is not None else app_folder()
    record = load_record(resolver_folder)
    value = record["overrides"].get("settings")
    file = Path(_expand(value)) if value else resolver_folder / "settings.json"
    try:
        data = json.loads(file.read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def read_workspace(folder: Path | None = None) -> list[dict]:
    """The open wikis, from the saved settings: [{"alias", "root"}]."""
    raw = read_settings(folder).get("workspace")
    try:
        items = json.loads(raw) if isinstance(raw, str) else raw
    except ValueError:
        return []
    out = []
    for item in items if isinstance(items, list) else []:
        if isinstance(item, dict) and isinstance(item.get("alias"), str) and isinstance(item.get("root"), str):
            out.append({"alias": item["alias"], "root": item["root"]})
    return out


def user_name(folder: Path | None = None) -> str:
    """The person's name as they gave it on the first open or in Settings (settings.json
    "userName", which the page keeps), or ""."""
    value = read_settings(folder).get("userName")
    return value.strip() if isinstance(value, str) else ""


# ---- Helpers ------------------------------------------------------------------------------------

def write_text_atomic(file: str | os.PathLike, text: str) -> None:
    """Written to a temporary file first, so a crash mid-write never leaves half a file."""
    file = Path(file)
    temp = file.with_name(f"{file.name}.{os.getpid()}-{threading.get_ident()}.tmp")
    temp.write_text(text, encoding="utf-8", newline="\n")
    with _replace_lock:   # Windows refuses two replaces of one file at the same moment
        os.replace(temp, file)


_replace_lock = threading.Lock()


def safe_name(alias: str) -> str:
    """A wiki alias as a file name."""
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", alias).strip(" .") or "wiki"


def _normalise(text: str) -> str:
    return text.replace("\r\n", "\n").lstrip("﻿")


def _expand(value: str) -> str:
    return os.path.expanduser(os.path.expandvars(value.strip()))


def _norm_path(path: Path) -> str:
    try:
        path = path.resolve()
    except OSError:
        pass
    return os.path.normcase(str(path))


def _inside(path: Path, folder: Path) -> bool:
    child, parent = _norm_path(Path(path)), _norm_path(Path(folder))
    return child == parent or child.startswith(parent.rstrip("\\/") + os.sep)
