"""WikiApp's settings folder (.wiki): making it on each start, and opening an entry of it.

    startup()                    each start: makes the folder if needed
    open_path(name)              opens an entry in the system's default app or file manager

The folder is always `.wiki` in the app's own folder (the one holding WikiApp.cmd; .gitignore
keeps it out of git), or the folder WIKIAPP_DATA_DIR names. Nothing already in it is overwritten.
The paths themselves come from pathlist.py.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pathlist

APP_FILES = pathlist.APP_FILES


def startup() -> dict:
    """Each start: makes the folder if it isn't there. Nothing is copied into it: the note
    templates ship with the app and are read in place (notes.js). -> {"folder"}"""
    folder = pathlist.app_folder()
    folder.mkdir(parents=True, exist_ok=True)
    return {"folder": str(folder)}


# ---- Opening an entry in the system's own app ------------------------------------------------------

def open_path(name: str) -> dict:
    """Opens a path-list entry: a file in its default app, a folder in the file manager.
    -> {"ok": True} or {"ok": False, "error"}"""
    try:
        entry = pathlist.describe(name)
    except ValueError as error:
        return {"ok": False, "error": str(error)}
    if not entry["path"] or entry["kind"] == "relative_folder":
        return {"ok": False, "error": "That entry has no single place to open."}
    target = Path(entry["path"])
    if not target.exists():
        return {"ok": False, "error": f"{target} doesn't exist" + (" yet." if entry["state"] == "not_created" else ".")}
    try:
        system_open(target)
    except OSError as error:
        return {"ok": False, "error": str(error)}
    return {"ok": True}


def system_open(target: Path) -> None:
    """The system's default app for a file, the file manager for a folder. Tests replace this."""
    if os.name == "nt":
        os.startfile(str(target))
    else:
        import subprocess
        subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", str(target)])
