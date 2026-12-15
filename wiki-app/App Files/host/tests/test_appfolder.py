"""Tests for the settings folder and the path list (host/pathlist.py, host/appfolder.py).
Every test works in a temporary folder: WIKIAPP_DATA_DIR and the shipped defaults are redirected
there.

Run from App Files:  .venv/Scripts/python.exe -m unittest discover -s host/tests
"""
import json
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

APP_FILES = Path(__file__).resolve().parents[2]
if str(APP_FILES / "host") not in sys.path:
    sys.path.insert(0, str(APP_FILES / "host"))

import appfolder  # noqa: E402
import pathlist  # noqa: E402


def snapshot(folder: Path) -> dict:
    """Every file under folder -> its bytes (and every folder -> None)."""
    out = {}
    if folder.exists():
        for p in sorted(folder.rglob("*")):
            out[p.relative_to(folder).as_posix()] = p.read_bytes() if p.is_file() else None
    return out


class FolderTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)
        self.folder = self.base / "data" / ".wiki"
        self.env = mock.patch.dict(os.environ, {"WIKIAPP_DATA_DIR": str(self.folder)})
        self.env.start()

    def tearDown(self):
        self.env.stop()
        self.tmp.cleanup()

    def start(self):
        return appfolder.startup()

    def make_wiki(self, name="team", templates=False):
        root = self.base / "wikis" / name
        (root / "Notes").mkdir(parents=True)
        (root / "Page.md").write_text("---\ndescription: A page\n---\n# Page\n", encoding="utf-8")
        if templates:
            (root / "templates" / "notes").mkdir(parents=True)
            (root / "templates" / "notes" / "Own.md").write_text("# Own\n", encoding="utf-8")
        return root

    def write_settings(self, folder, wikis):
        workspace = json.dumps([{"alias": a, "root": str(r)} for a, r in wikis])
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "settings.json").write_text(json.dumps({"workspace": workspace, "__rev": "3"}), encoding="utf-8")


class FixedFolderTest(FolderTest):
    def test_the_settings_folder_is_wiki_app_s_own_dot_wiki_folder(self):
        with mock.patch.dict(os.environ):
            os.environ.pop("WIKIAPP_DATA_DIR")
            self.assertEqual(pathlist.app_folder(), APP_FILES.parent / ".wiki")
        self.assertEqual(pathlist.app_folder(), self.folder)        # WIKIAPP_DATA_DIR wins (development)

    def test_no_pointer_file_and_no_choosing(self):
        for gone in ("pointer_file", "is_chosen", "suggested_folder", "folder_for", "POINTER_NAME"):
            self.assertFalse(hasattr(pathlist, gone), gone)
        for gone in ("first_run_state", "choose_location", "relocate"):
            self.assertFalse(hasattr(appfolder, gone), gone)
        home = Path.home()
        before = (home / ".wikiapp-location").exists()
        self.start()
        self.assertEqual((home / ".wikiapp-location").exists(), before)
        self.assertNotIn("pointer_file", [e["name"] for e in pathlist.list_paths()])

    def test_the_first_start_makes_an_empty_folder_and_copies_no_templates(self):
        self.assertFalse(self.folder.exists())
        self.start()
        self.assertTrue(self.folder.is_dir())
        self.assertEqual(snapshot(self.folder), {})               # note templates are read where they ship
        rows = pathlist.list_paths()
        names = [r["name"] for r in rows]
        for gone in ("template.daily", "template.weekly", "note_templates", "notes_folder"):
            self.assertNotIn(gone, names)
        self.assertTrue(all(r["tier"] == "main" and not r["can_reset"] for r in rows))
        for gone in ("reset_prompt", "read_prompt", "sync_slots", "NOTE_TEMPLATES_DIR"):
            self.assertFalse(hasattr(pathlist, gone), gone)

    def test_a_folder_that_has_files_keeps_them(self):
        (self.folder / "note-templates").mkdir(parents=True)
        mine = {"settings.json": '{"mine": "yes"}', "note-templates/Daily.md": "MY DAILY\n", "something-else.txt": "keep me"}
        for rel, text in mine.items():
            (self.folder / rel).write_text(text, encoding="utf-8")
        before = snapshot(self.folder)
        self.start()
        self.assertEqual(snapshot(self.folder), before)            # nothing added, nothing changed

    def test_the_project_folder_s_wiki_folder_is_git_ignored(self):
        ignored = (APP_FILES.parent / ".gitignore").read_text(encoding="utf-8").splitlines()
        self.assertIn(".wiki/", [line.strip() for line in ignored])


class PathListTest(FolderTest):
    def test_open_path_opens_what_exists_and_says_why_not(self):
        self.start()
        opened = []
        (self.folder / "settings.json").write_text("{}", encoding="utf-8")
        with mock.patch.object(appfolder, "system_open", opened.append):
            self.assertEqual(appfolder.open_path("app_folder"), {"ok": True})
            self.assertEqual(appfolder.open_path("settings"), {"ok": True})
            self.assertFalse(appfolder.open_path("window_placement")["ok"])               # not made yet
            self.assertFalse(appfolder.open_path("notes_folder")["ok"])                   # no such entry any more
            self.assertFalse(appfolder.open_path("no-such-entry")["ok"])
        self.assertEqual(opened, [self.folder, self.folder / "settings.json"])

    def test_row_states(self):
        wiki = self.make_wiki("team")
        own = self.make_wiki("own", templates=True)
        self.write_settings(self.folder, [("team", wiki), ("own", own)])
        self.start()
        rows = {e["name"]: e for e in pathlist.list_paths()}
        self.assertTrue(all(e["state"] in pathlist.STATES for e in rows.values()))
        self.assertEqual(rows["settings"]["state"], "ok")
        self.assertEqual(rows["app_folder"]["path"], str(self.folder))
        self.assertEqual(rows["wiki.team.templates"]["state"], "unset")  # no templates folder: none
        self.assertEqual(rows["wiki.own.templates"]["path"], str(own / "templates"))
        for name in ("window_placement", "instance", "wiki_settings"):
            self.assertEqual(rows[name]["state"], "not_created", name)
        self.assertFalse(rows["settings"]["can_clear"])

    def test_the_notes_folder_and_template_entries_are_gone(self):
        self.start()
        for gone in ("notes_folder", "template.daily", "note_templates"):
            with self.assertRaises(ValueError):
                pathlist.set_path(gone, "Notes")
        with self.assertRaises(ValueError):
            pathlist.set_path("app_folder", str(self.base))

    def test_the_user_name_is_read_from_the_saved_settings(self):
        self.start()
        self.assertEqual(pathlist.user_name(), "")
        (self.folder / "settings.json").write_text(json.dumps({"userName": "  Ada Lovelace "}), encoding="utf-8")
        self.assertEqual(pathlist.user_name(), "Ada Lovelace")


class BridgeTest(FolderTest):
    """The page's commands, through the host's dispatch (no window is opened)."""

    def setUp(self):
        super().setUp()
        import wikiapp
        self.wikiapp = wikiapp
        self.start()
        self.host = wikiapp.Host([])

    def tearDown(self):
        self.host.server.server_close()
        super().tearDown()

    def test_paths_labels_and_open_commands(self):
        call = self.host.dispatch
        rows = call("listPaths", {})
        self.assertTrue(all({"state", "can_clear", "tier", "can_customise"} <= set(r) for r in rows))
        self.assertEqual(call("getWikiLabels", {})["labels"], {})
        wiki = self.make_wiki("mine")
        page = [{"alias": "mine", "root": str(wiki)}]                      # only the page knows it yet
        self.assertEqual(call("getWikiLabels", {"workspace": page})["labels"], {"mine": "other"})
        result = call("setWikiLabel", {"alias": "mine", "label": "personal", "root": str(wiki), "workspace": page})
        self.assertEqual((result["labels"], result["demoted"]), ({"mine": "personal"}, None))
        with mock.patch.object(appfolder, "system_open", lambda target: None):
            self.assertEqual(call("openPath", {"name": "app_folder"}), {"ok": True})
        for gone in ("firstRunState", "chooseFolder", "relocateFolder", "getWikiRoles", "setWikiRole",
                     "getEngineSettings", "testConnection", "agentlibStatus", "ingestInfo", "sessionsList",
                     "customisePrompt", "dismissLeftovers", "resetPrompt"):
            with self.assertRaises(ValueError):
                call(gone, {})

    def test_settings_are_saved_in_the_settings_folder(self):
        self.host.dispatch("saveSettings", {"settings": {"a": 1}})
        self.assertEqual(json.loads((self.folder / "settings.json").read_text(encoding="utf-8")), {"a": 1})
        self.assertIn("window.__savedSettings = {\"a\": 1}", self.wikiapp.settings_script())
        self.assertNotIn("FolderChosen", self.wikiapp.settings_script())

    def test_no_guard_port_and_a_second_start_finds_the_first_through_instance_json(self):
        for gone in ("guard_port", "start_guard", "GuardServer"):
            self.assertFalse(hasattr(self.wikiapp, gone), gone)
        self.assertFalse(self.wikiapp.ask_running_copy_to_focus())          # nothing running
        import threading
        threading.Thread(target=self.host.server.serve_forever, daemon=True).start()
        try:
            self.host.write_instance()
            brought = []
            self.host.bring_to_front = lambda: brought.append(True)
            self.assertTrue(self.wikiapp.ask_running_copy_to_focus())
            self.assertEqual(brought, [True])
        finally:
            self.host.server.shutdown()

    def test_hidden_comes_from_the_environment(self):
        for value, expected in (("", False), ("0", False), ("1", True)):
            with mock.patch.dict(os.environ, {"WIKIAPP_HIDDEN": value}):
                self.assertEqual(self.wikiapp.hidden(), expected, value)


class NoteFilesTest(FolderTest):
    """The only code that writes notes (host/notefiles.py): it refuses lines that changed on disk."""

    def test_edit_lines_refuses_changed_text_and_keeps_line_endings(self):
        import notefiles
        root = self.make_wiki("team")
        note = root / "Notes" / "Day.md"
        note.write_bytes(b"# Day\r\n- [ ] a line\r\n")
        notefiles.edit_lines(str(root), "Notes/Day.md", 1, ["- [ ] a line"], ["- [ ] a line", "more"])
        self.assertEqual(note.read_bytes(), b"# Day\r\n- [ ] a line\r\nmore\r\n")
        with self.assertRaises(Exception):
            notefiles.edit_lines(str(root), "Notes/Day.md", 1, ["not what is there"], ["x"])
        self.assertEqual(note.read_bytes(), b"# Day\r\n- [ ] a line\r\nmore\r\n")
        notefiles.create_note(str(root), "Notes/New.md", ["# New", ""])
        self.assertTrue((root / "Notes" / "New.md").is_file())

    def test_move_note_moves_a_note_inside_its_folder_and_makes_the_folder_on_first_use(self):
        import notefiles
        root = self.make_wiki("mine")
        open_dir = root / "raw" / "notes" / "open"
        open_dir.mkdir(parents=True)
        (open_dir / "Day.md").write_bytes(b"---\r\nstatus: wrapped\r\n---\r\n# Day\r\n")
        moved = notefiles.move_note(str(root), "raw/notes/open/Day.md", "raw/notes/Day.md")
        self.assertEqual(moved, "raw/notes/Day.md")
        self.assertFalse((open_dir / "Day.md").exists())
        self.assertEqual((root / "raw" / "notes" / "Day.md").read_bytes(), b"---\r\nstatus: wrapped\r\n---\r\n# Day\r\n")
        back = notefiles.move_note(str(root), "raw/notes/Day.md", "raw/notes/open/Day.md")
        self.assertEqual(back, "raw/notes/open/Day.md")
        self.assertEqual(notefiles.move_note(str(root), "Page.md", "elsewhere/Page.md"), "elsewhere/Page.md")
        self.assertTrue((root / "elsewhere" / "Page.md").is_file())

    def test_move_note_never_overwrites_and_picks_a_free_name(self):
        import notefiles
        root = self.make_wiki("mine")
        (root / "raw" / "notes" / "open").mkdir(parents=True)
        (root / "raw" / "notes" / "Day.md").write_text("ALREADY THERE\n", encoding="utf-8")
        (root / "raw" / "notes" / "Day 2.md").write_text("ALSO THERE\n", encoding="utf-8")
        (root / "raw" / "notes" / "open" / "Day.md").write_text("MINE\n", encoding="utf-8")
        moved = notefiles.move_note(str(root), "raw/notes/open/Day.md", "raw/notes/Day.md")
        self.assertEqual(moved, "raw/notes/Day 3.md")
        self.assertEqual((root / "raw" / "notes" / "Day.md").read_text(encoding="utf-8"), "ALREADY THERE\n")
        self.assertEqual((root / "raw" / "notes" / "Day 2.md").read_text(encoding="utf-8"), "ALSO THERE\n")
        self.assertEqual((root / "raw" / "notes" / "Day 3.md").read_text(encoding="utf-8"), "MINE\n")
        with self.assertRaises(FileNotFoundError):                           # gone already (filed by a script)
            notefiles.move_note(str(root), "raw/notes/open/Day.md", "raw/notes/Day.md")

    def test_move_note_stays_inside_the_folder_and_moves_notes_only(self):
        import notefiles
        root = self.make_wiki("mine")
        outside = self.base / "outside.md"
        for source, target in (("Page.md", "../outside.md"), ("Page.md", str(outside)), ("../x.md", "Page2.md"),
                               ("Page.md", "Page.txt")):
            with self.assertRaises(PermissionError, msg=(source, target)):
                notefiles.move_note(str(root), source, target)
        self.assertTrue((root / "Page.md").is_file())
        self.assertFalse(outside.exists())

    def test_move_note_removes_the_folder_it_left_only_when_that_is_now_empty(self):
        import notefiles
        root = self.make_wiki("mine")
        notes = root / "raw" / "notes"
        open_dir = notes / "open"
        open_dir.mkdir(parents=True)
        for name in ("A.md", "B.md"):
            (open_dir / name).write_text("# " + name + "\n", encoding="utf-8")
        notefiles.move_note(str(root), "raw/notes/open/A.md", "raw/notes/A.md")
        self.assertTrue(open_dir.is_dir())                                   # B is still open
        notefiles.move_note(str(root), "raw/notes/open/B.md", "raw/notes/B.md")
        self.assertFalse(open_dir.exists())                                  # the last one left
        self.assertTrue(notes.is_dir())                                      # never a parent
        self.assertEqual(sorted(p.name for p in notes.iterdir()), ["A.md", "B.md"])
        # Reopening makes the folder again; a new note too.
        notefiles.move_note(str(root), "raw/notes/A.md", "raw/notes/open/A.md")
        self.assertTrue((open_dir / "A.md").is_file())
        self.assertTrue(notes.is_dir())                                      # still holds B.md and open/
        notefiles.create_note(str(root), "raw/notes/open/C.md", ["# C", ""])
        self.assertTrue((open_dir / "C.md").is_file())
        # A hidden file, a non-note file or a subfolder keeps the folder.
        for keep in (".hidden", "picture.png", "sub"):
            kept = root / ("kept-" + keep.strip("."))
            kept.mkdir()
            (kept / "Day.md").write_text("# Day\n", encoding="utf-8")
            if keep == "sub":
                (kept / "sub").mkdir()
            else:
                (kept / keep).write_text("x", encoding="utf-8")
            notefiles.move_note(str(root), f"{kept.name}/Day.md", "elsewhere/" + kept.name + ".md")
            self.assertTrue(kept.is_dir(), keep)
        # A note at the top of the folder: the connected folder itself is never removed.
        lone = self.base / "lone"
        lone.mkdir()
        (lone / "Only.md").write_text("# Only\n", encoding="utf-8")
        notefiles.move_note(str(lone), "Only.md", "sub/Only.md")
        self.assertTrue((lone / "sub" / "Only.md").is_file())

    def test_move_note_through_the_host(self):
        import wikiapp
        root = self.make_wiki("mine")
        (root / "raw" / "notes" / "open").mkdir(parents=True)
        (root / "raw" / "notes" / "open" / "Day.md").write_text("# Day\n", encoding="utf-8")
        host = wikiapp.Host([])
        try:
            result = host.dispatch("moveNote", {"root": str(root), "path": "raw/notes/open/Day.md", "to": "raw/notes/Day.md"})
        finally:
            host.server.server_close()
        self.assertEqual(result, {"path": "raw/notes/Day.md"})


if __name__ == "__main__":
    unittest.main()
