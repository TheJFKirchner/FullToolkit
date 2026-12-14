# Connection to the made-up claims warehouse: a SQLite file of invented data.
#
# Reads: CLAIMS_WAREHOUSE_PATH from connection-code/.env (a path; a relative one counts from connection-code/).
# Writes: nothing. The database is opened read-only.
# Used by run_sql.py (python connection-code/run_sql.py --database claims-warehouse ...); not run by itself.
import os
import sqlite3
import sys

CODE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, CODE_DIR)
from run_sql import read_env  # noqa: E402

DIALECT = "sqlite"


def _connect():
    path = read_env().get("CLAIMS_WAREHOUSE_PATH")
    if not path:
        raise RuntimeError("CLAIMS_WAREHOUSE_PATH is not set in connection-code/.env")
    if not os.path.isabs(path):
        path = os.path.join(CODE_DIR, path)
    if not os.path.isfile(path):
        raise RuntimeError("database file not found: %s" % path)
    uri = "file:" + os.path.abspath(path).replace("\\", "/") + "?mode=ro"
    return sqlite3.connect(uri, uri=True)


def describe(table):
    """Return [(column name, type, comment)]. SQLite keeps no comments, so each is ''."""
    conn = _connect()
    try:
        rows = conn.execute("SELECT name, type FROM pragma_table_info(?)", (table,)).fetchall()
    finally:
        conn.close()
    return [(name, typ, "") for name, typ in rows]


def run(sql):
    """Return (column names, an iterator of rows). The connection closes when the rows run out or are closed."""
    conn = _connect()
    try:
        cur = conn.execute(sql)
    except Exception:
        conn.close()
        raise
    names = [d[0] for d in cur.description or []]

    def rows():
        try:
            for row in cur:
                yield row
        finally:
            conn.close()

    return names, rows()
