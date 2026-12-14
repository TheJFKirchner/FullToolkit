# Tests for run_sql.py: the PHI guard refuses what it should and never prints a data value.
#
# Reads/writes: only a temporary folder (its own wiki, CLAUDE.md, connection file and SQLite database).
# Run: python -m unittest discover -s connection-code/tests
import contextlib
import io
import os
import shutil
import sqlite3
import sys
import tempfile
import textwrap
import unittest

CODE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, CODE_DIR)
import run_sql  # noqa: E402

# Every data value in the test database. None may ever appear in the output.
SECRETS = ["Zelda Quarrington", "12 Nowhere Lane", "555-0199", "zq@example.invalid", "M000777", "M000888",
           "Q9999", "R1234", "4321.5", "Yorvik", "N"]

DICT_OK = """\
---
description: test dictionary
phi_reviewed: 2026-11-01
---

# {table} dictionary

| Column | Type | PHI |
|---|---|---|
{rows}
"""


class GuardTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        root = self.root = os.path.join(self.tmp, "root")
        code = self.code = os.path.join(root, "connection-code")
        os.makedirs(os.path.join(code, "connections"))
        shutil.copy(os.path.join(CODE_DIR, "always-blocked.txt"), code)
        with open(os.path.join(root, "CLAUDE.md"), "w", encoding="utf-8") as f:
            f.write("# x\n\n## Wikis\n- Team wiki: `wiki/team`\n- Personal wiki: `wiki/personal`\n")
        self.data = os.path.join(root, "wiki", "team", "data", "testdb")
        os.makedirs(self.data)
        os.makedirs(os.path.join(root, "wiki", "personal", "data", "testdb"))

        db = os.path.join(self.tmp, "test.sqlite")
        conn = sqlite3.connect(db)
        conn.executescript("""
            CREATE TABLE claims (claim_id text, member_id text, diag_code text, paid_amt real);
            INSERT INTO claims VALUES ('C1', 'M000777', 'Q9999', 4321.5), ('C2', 'M000888', 'R1234', 4321.5);
            CREATE TABLE contacts (member_id text, member_name text, street_address text, phone text, email text);
            INSERT INTO contacts VALUES ('M000777', 'Zelda Quarrington', '12 Nowhere Lane', '555-0199', 'zq@example.invalid');
            CREATE TABLE places (member_id text, member_city text);
            INSERT INTO places VALUES ('M000777', 'Yorvik');
            CREATE TABLE x_0001 (claim_id text, paid_amt real);
            INSERT INTO x_0001 VALUES ('C1', 4321.5);
            CREATE TABLE x_0002 (claim_id text, paid_amt real, flag text);
            INSERT INTO x_0002 VALUES ('C1', 4321.5, 'N');
        """)
        conn.commit()
        conn.close()
        with open(os.path.join(code, "connections", "testdb.py"), "w", encoding="utf-8") as f:
            f.write(textwrap.dedent("""\
                import sqlite3
                DIALECT = "sqlite"
                DB = %r
                def describe(table):
                    c = sqlite3.connect(DB)
                    rows = c.execute("SELECT name, type FROM pragma_table_info(?)", (table,)).fetchall()
                    c.close()
                    return [(n, t, "") for n, t in rows]
                def run(sql):
                    c = sqlite3.connect(DB)
                    try:
                        cur = c.execute(sql)
                        return [d[0] for d in cur.description], iter(cur.fetchall())
                    finally:
                        c.close()
                """ % db))

        self.write_dict("claims", "| claim_id | text | no |\n| member_id | text | no |\n"
                                  "| diag_code | text | yes |\n| paid_amt | real |  |")
        self.write_dict("places", "| member_id | text | no |\n| member_city | text | no |")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write_dict(self, table, rows, text=None):
        with open(os.path.join(self.data, table + "-dictionary.md"), "w", encoding="utf-8") as f:
            f.write(text if text is not None else DICT_OK.format(table=table, rows=rows))

    def call(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = run_sql.main(["--database", "testdb"] + list(args), root=self.root, code_dir=self.code)
        text = out.getvalue()
        for value in SECRETS:
            self.assertNotIn(value, text, "a data value reached the output")
        return code, text

    def test_not_onboarded_table_refused_by_name(self):
        code, out = self.call("--sql", "SELECT member_id FROM contacts")
        self.assertEqual(code, 2)
        self.assertIn("REFUSED", out)
        self.assertIn("contacts", out)

    def test_run_anyway_lets_it_through_and_says_so(self):
        os.remove(os.path.join(self.data, "places-dictionary.md"))
        code, out = self.call("--sql", "SELECT member_id, member_city FROM places", "--run-anyway")
        self.assertEqual(code, 0, out)
        self.assertIn("worked", out)
        self.assertIn("not onboarded (run anyway): places", out)

    def test_flagged_column_in_query_refused(self):
        code, out = self.call("--sql", "SELECT claim_id, diag_code FROM claims")
        self.assertEqual(code, 2)
        self.assertIn("diag_code", out)

    def test_select_star_refused_on_result(self):
        code, out = self.call("--sql", "SELECT * FROM claims")
        self.assertEqual(code, 2)
        self.assertIn("result holds blocked fields", out)
        self.assertIn("diag_code", out)

    def test_star_renamed_through_with_or_union_refused(self):
        code, out = self.call("--sql", "WITH t(a, b, c, d) AS (SELECT * FROM claims) SELECT a, c FROM t")
        self.assertEqual(code, 2)
        self.assertIn("diag_code", out)
        code, out = self.call("--sql", "SELECT 1 a, 2 b, 3 c, 4 d UNION ALL SELECT * FROM claims")
        self.assertEqual(code, 2)
        self.assertIn("diag_code", out)

    def test_always_blocked_name_refused_without_dictionary_flag(self):
        self.write_dict("contacts", "| member_id | text | no |\n| member_name | text | no |\n"
                                    "| street_address | text | no |\n| phone | text | no |\n| email | text | no |")
        code, out = self.call("--sql", "SELECT member_id, phone FROM contacts")
        self.assertEqual(code, 2)
        self.assertIn("phone", out)

    def test_dictionary_without_review_date_not_onboarded(self):
        text = DICT_OK.format(table="places", rows="| member_id | text | no |").replace("phi_reviewed: 2026-11-01\n", "")
        self.write_dict("places", None, text)
        code, out = self.call("--sql", "SELECT member_id FROM places")
        self.assertEqual(code, 2)
        self.assertIn("places", out)
        self.assertIn("phi_reviewed", out)

    def test_dictionary_with_broken_table_not_onboarded(self):
        self.write_dict("places", "| member_id | text |\n| member_city | text | no |")
        code, out = self.call("--sql", "SELECT member_id FROM places")
        self.assertEqual(code, 2)
        self.assertIn("places", out)
        self.assertIn("cells", out)

    def test_versioned_table_allowed_through_group_page(self):
        with open(os.path.join(self.data, "x-ext.md"), "w", encoding="utf-8") as f:
            f.write("---\ntemplate: table-group\n---\n\n# x-ext\n\n## Versions\n\n"
                    "| Table | Cut |\n|---|---|\n| `x_0001` | first |\n| `x_0002` | second |\n")
        self.write_dict("x-ext", "| claim_id | text | no |\n| paid_amt | real | no |\n| flag | text | no |")
        code, out = self.call("--sql", "SELECT claim_id, paid_amt FROM x_0002")
        self.assertEqual(code, 0, out)
        self.assertIn("rows: 1", out)
        code, out = self.call("--sql", "SELECT claim_id FROM contacts")
        self.assertEqual(code, 2)

    def test_write_statement_refused(self):
        code, out = self.call("--sql", "DELETE FROM claims")
        self.assertEqual(code, 2)
        self.assertIn("REFUSED", out)
        code, out = self.call("--sql", "CREATE TABLE t2 AS SELECT claim_id FROM claims")
        self.assertEqual(code, 2)

    def test_two_statements_refused(self):
        code, out = self.call("--sql", "SELECT claim_id FROM claims; SELECT paid_amt FROM claims")
        self.assertEqual(code, 2)
        self.assertIn("one statement", out)

    def test_describe_returns_names_and_types_only(self):
        code, out = self.call("--sql", "DESCRIBE contacts")
        self.assertEqual(code, 0, out)
        self.assertEqual([line.lower() for line in out.splitlines()],
                         ["worked", "member_id\ttext", "member_name\ttext", "street_address\ttext",
                          "phone\ttext", "email\ttext"])

    def test_clean_query_returns_worked_count_and_columns(self):
        code, out = self.call("--sql", "SELECT claim_id, paid_amt FROM claims")
        self.assertEqual(code, 0, out)
        self.assertEqual(out.splitlines(), ["worked", "rows: 2", "columns: claim_id, paid_amt"])

    def test_save_writes_file_and_prints_no_value(self):
        path = os.path.join(self.tmp, "out.csv")
        code, out = self.call("--sql", "SELECT claim_id, member_id FROM claims", "--save", path)
        self.assertEqual(code, 0, out)
        self.assertIn("rows: 2", out)
        with open(path, encoding="utf-8") as f:
            self.assertIn("M000777", f.read())
        blocked = os.path.join(self.tmp, "blocked.csv")
        code, out = self.call("--sql", "SELECT * FROM claims", "--save", blocked)
        self.assertEqual(code, 2)
        self.assertFalse(os.path.exists(blocked), "a blocked result was left on disk")

    def test_params_filled_before_checking(self):
        code, out = self.call("--sql", "SELECT claim_id, {{col}} FROM {{tbl}}",
                              "--param", "col=paid_amt", "--param", "tbl=claims")
        self.assertEqual(code, 0, out)
        self.assertIn("columns: claim_id, paid_amt", out)
        code, out = self.call("--sql", "SELECT claim_id, {{col}} FROM claims", "--param", "col=diag_code")
        self.assertEqual(code, 2)
        self.assertIn("diag_code", out)


if __name__ == "__main__":
    unittest.main()
