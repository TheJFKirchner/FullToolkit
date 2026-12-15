"""The first open's reading of the person's CLAUDE.local.md: their name and their wikis
(host/localfile.py). Every workspace here is a temporary folder (WIKIAPP_WORKSPACE_ROOT).

Run from App Files:  .venv/Scripts/python.exe -m unittest discover -s host/tests
"""
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

APP_FILES = Path(__file__).resolve().parents[2]
if str(APP_FILES / "host") not in sys.path:
    sys.path.insert(0, str(APP_FILES / "host"))

import localfile  # noqa: E402

LOCAL = """# About me

- Name: Ada Lovelace
- Role: Analyst. Looks after claims.

## What I produce

- Name: not this one (another section)

## Wikis

- Personal wiki: `{personal}`
- Team wiki: {team}
- Wiki templates: `wikis/team/templates`
"""


class LocalFileTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name) / "workspace"
        self.root.mkdir()
        self.env = mock.patch.dict(os.environ, {"WIKIAPP_WORKSPACE_ROOT": str(self.root)})
        self.env.start()

    def tearDown(self):
        self.env.stop()
        self.tmp.cleanup()

    def write(self, text):
        (self.root / "CLAUDE.local.md").write_text(text, encoding="utf-8")

    def test_name_and_both_wikis_with_a_relative_and_a_full_path(self):
        personal = Path(self.tmp.name) / "elsewhere" / "personal"
        personal.mkdir(parents=True)
        (self.root / "wikis" / "team").mkdir(parents=True)
        self.write(LOCAL.format(personal=personal, team="wikis/team"))
        info = localfile.first_open_info()
        self.assertEqual(info["name"], "Ada Lovelace")
        self.assertEqual(info["workspace_root"], str(self.root))
        self.assertEqual(info["wikis"], [
            {"label": "personal", "path": str(personal), "exists": True},
            {"label": "team", "path": str(self.root / "wikis" / "team"), "exists": True},   # relative: from the workspace
        ])

    def test_a_folder_that_does_not_exist_is_reported_as_missing(self):
        self.write(LOCAL.format(personal="wikis/personal", team="wikis/gone"))
        (self.root / "wikis" / "personal").mkdir(parents=True)
        info = localfile.first_open_info()
        self.assertEqual([(w["label"], w["exists"]) for w in info["wikis"]], [("personal", True), ("team", False)])

    def test_no_file_means_nothing_found_and_no_error(self):
        self.assertEqual(localfile.first_open_info(), {"name": "", "wikis": [], "workspace_root": str(self.root)})

    def test_no_wikis_section_means_no_wikis_but_the_name_still_reads(self):
        self.write("# About me\n\n- Name: `Grace Hopper`\n\n## Notes\n\n- Personal wiki: wikis/p\n")
        info = localfile.first_open_info()
        self.assertEqual((info["name"], info["wikis"]), ("Grace Hopper", []))

    def test_only_one_wiki_named(self):
        self.write("## Wikis\nTeam wiki: wikis/team\n")
        info = localfile.first_open_info()
        self.assertEqual(info["name"], "")
        self.assertEqual([w["label"] for w in info["wikis"]], ["team"])

    def test_heading_and_lines_are_read_as_the_filing_script_reads_them(self):
        lines = localfile.wiki_lines("## WIKIS\n* Personal wiki : `a/b` \n- Team wiki:\n### Other\nPersonal wiki: c\n")
        self.assertEqual(lines, {"Personal wiki": "a/b"})                   # empty value skipped; another heading ends it

    def test_the_shared_claude_md_is_never_read_for_wikis(self):
        (self.root / "CLAUDE.md").write_text("## Wikis\n- Personal wiki: `test-wiki/personal`\n", encoding="utf-8")
        (self.root / "test-wiki" / "personal").mkdir(parents=True)
        self.assertEqual(localfile.first_open_info()["wikis"], [])

    def test_outside_a_workspace_nothing_is_found(self):
        with mock.patch.dict(os.environ):
            os.environ.pop("WIKIAPP_WORKSPACE_ROOT")
            with mock.patch.object(localfile.pathlist, "APP_FILES", Path(self.tmp.name) / "a" / "wiki-app" / "App Files"):
                self.assertIsNone(localfile.workspace_root())
                self.assertEqual(localfile.first_open_info(), {"name": "", "wikis": [], "workspace_root": None})
            (Path(self.tmp.name) / "a" / ".claude").mkdir(parents=True)
            with mock.patch.object(localfile.pathlist, "APP_FILES", Path(self.tmp.name) / "a" / "wiki-app" / "App Files"):
                self.assertEqual(localfile.workspace_root(), Path(self.tmp.name) / "a")


if __name__ == "__main__":
    unittest.main()
