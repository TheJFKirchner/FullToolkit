"""Wiki labels (personal, team, other), kept in the settings folder (host/pathlist.py).
Everything is in a temporary folder.

Run from App Files:  .venv/Scripts/python.exe -m unittest discover -s host/tests
"""
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

APP_FILES = Path(__file__).resolve().parents[2]
if str(APP_FILES / "host") not in sys.path:
    sys.path.insert(0, str(APP_FILES / "host"))

import pathlist  # noqa: E402


class LabelsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)
        self.data = self.base / ".wiki"
        self.data.mkdir()
        self.env = mock.patch.dict(os.environ, {"WIKIAPP_DATA_DIR": str(self.data)})
        self.env.start()
        self.roots = {}

    def tearDown(self):
        self.env.stop()
        self.tmp.cleanup()

    def open_wikis(self, *aliases):
        """Saves the open wikis as the page does (settings.json), making each folder."""
        workspace = []
        for alias in aliases:
            root = self.roots.get(alias) or self.base / "wikis" / alias.lower()
            root.mkdir(parents=True, exist_ok=True)
            self.roots[alias] = root
            workspace.append({"alias": alias, "root": str(root)})
        (self.data / "settings.json").write_text(json.dumps({"workspace": json.dumps(workspace)}), encoding="utf-8")

    def stored(self):
        return json.loads((self.data / "wiki-settings.json").read_text(encoding="utf-8"))

    def test_every_wiki_starts_as_other_whatever_its_alias(self):
        self.open_wikis("personal", "team")
        self.assertEqual(pathlist.wiki_labels(), {"labels": {"personal": "other", "team": "other"}})
        self.assertFalse((self.data / "wiki-settings.json").exists())          # nothing written by reading

    def test_one_personal_and_one_team_at_most_the_earlier_one_turns_other(self):
        self.open_wikis("A", "B", "C")
        result = pathlist.set_wiki_label("A", "personal")
        self.assertEqual((result["labels"]["A"], result["demoted"]), ("personal", None))
        result = pathlist.set_wiki_label("B", "team")
        self.assertEqual(result["labels"], {"A": "personal", "B": "team", "C": "other"})
        result = pathlist.set_wiki_label("C", "team")                                  # a second team wiki
        self.assertEqual((result["labels"], result["demoted"]), ({"A": "personal", "B": "other", "C": "team"}, "B"))
        result = pathlist.set_wiki_label("C", "personal")                              # the team wiki made personal
        self.assertEqual((result["labels"], result["demoted"]), ({"A": "other", "B": "other", "C": "personal"}, "A"))
        self.assertEqual(set(result), {"labels", "demoted"})
        self.assertEqual(sorted(e["label"] for e in self.stored()["labels"].values()), ["other", "other", "personal"])
        with self.assertRaises(ValueError):
            pathlist.set_wiki_label("C", "owner")
        with self.assertRaises(ValueError):
            pathlist.set_wiki_label("Nope", "other")

    def test_an_older_file_s_view_only_is_read_as_other(self):
        self.open_wikis("Mine", "Shared", "Old")
        old = {"version": 1, "roles": {pathlist.root_key(self.roots["Mine"]): {"role": "personal", "root": str(self.roots["Mine"]), "alias": "Mine"},
                                       pathlist.root_key(self.roots["Old"]): {"role": "view", "root": str(self.roots["Old"]), "alias": "Old"}}}
        (self.data / "wiki-settings.json").write_text(json.dumps(old), encoding="utf-8")
        self.assertEqual(pathlist.wiki_labels()["labels"], {"Mine": "personal", "Shared": "other", "Old": "other"})
        rows = {r["name"]: r for r in pathlist.list_paths()}
        self.assertEqual(rows["wiki.Old.templates"]["wiki_label"], "other")
        pathlist.set_wiki_label("Shared", "team")                                      # saved in the new form
        stored = self.stored()
        self.assertNotIn("roles", stored)
        self.assertEqual(sorted(e["label"] for e in stored["labels"].values()), ["other", "personal", "team"])
        self.assertEqual(pathlist.set_wiki_label("Old", "view")["labels"]["Old"], "other")   # the old word still works

    def test_a_wiki_only_the_page_knows_yet_can_be_labelled(self):
        self.open_wikis("A")
        pathlist.set_wiki_label("A", "personal")
        fresh = self.base / "wikis" / "fresh"
        fresh.mkdir(parents=True)
        page = [{"alias": "A", "root": str(self.roots["A"])}, {"alias": "fresh", "root": str(fresh)}]
        result = pathlist.set_wiki_label("fresh", "personal", root=str(fresh), workspace=page)
        self.assertEqual((result["labels"], result["demoted"]), ({"A": "other", "fresh": "personal"}, "A"))

    def test_a_label_survives_an_alias_change_and_is_never_written_in_the_wiki(self):
        self.open_wikis("Work", "Team")
        pathlist.set_wiki_label("Work", "personal")
        self.roots["Mine"] = self.roots.pop("Work")
        self.open_wikis("Mine", "Team")                                                 # renamed in the app
        self.assertEqual(pathlist.wiki_labels()["labels"]["Mine"], "personal")
        self.assertEqual(sorted(p.name for p in self.roots["Mine"].iterdir()), [])        # nothing in the wiki

    def test_wiki_rows_carry_their_label(self):
        self.open_wikis("Mine", "Team", "Northwind")
        pathlist.set_wiki_label("Mine", "personal")
        pathlist.set_wiki_label("Team", "team")
        rows = {r["name"]: r for r in pathlist.list_paths()}
        self.assertEqual(rows["wiki.Mine.templates"]["wiki_label"], "personal")
        self.assertEqual(rows["wiki.Team.templates"]["wiki_label"], "team")
        self.assertEqual(rows["wiki.Northwind.templates"]["wiki_label"], "other")
        self.assertEqual(rows["wiki_settings"]["state"], "ok")


if __name__ == "__main__":
    unittest.main()
