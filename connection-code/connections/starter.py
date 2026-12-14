# Starter connection file: copy to connections/<database name>.py and fill in the placeholders.
#
# Reads: its settings from connection-code/.env (KEY=value lines). Never write a host, token or path here.
# Writes: nothing.
# Used by run_sql.py: python connection-code/run_sql.py --database <database name> ...
# The database name a caller passes is this file's name without ".py".
#
# Every connection file gives run_sql.py three things:
#   DIALECT          the sqlglot dialect name of the database ("sqlite", "databricks", "snowflake", ...)
#   describe(table)  -> [(column name, type, comment), ...]
#   run(sql)         -> (column names, an iterator of rows)
# The rows are only counted or saved by run_sql.py; it never prints them.
#
# Example for Databricks (pip install databricks-sql-connector). Put these lines in connection-code/.env:
#   DATABRICKS_HOST=<workspace host, e.g. adb-1234567890.12.azuredatabricks.net>
#   DATABRICKS_HTTP_PATH=<SQL warehouse HTTP path>
#   DATABRICKS_TOKEN=<personal access token>
# then replace the placeholder code below with:
#
#   from databricks import sql as dbsql
#
#   DIALECT = "databricks"
#
#   def _connect():
#       s = read_env()
#       return dbsql.connect(server_hostname=s["DATABRICKS_HOST"],
#                            http_path=s["DATABRICKS_HTTP_PATH"],
#                            access_token=s["DATABRICKS_TOKEN"])
#
#   def describe(table):
#       with _connect() as conn, conn.cursor() as cur:
#           cur.execute("DESCRIBE TABLE " + table)
#           return [(r[0], r[1], r[2] or "") for r in cur.fetchall()
#                   if r[0] and not r[0].startswith("#")]
#
#   def run(sql):
#       conn = _connect()
#       cur = conn.cursor()
#       cur.execute(sql)
#       names = [d[0] for d in cur.description or []]
#       def rows():
#           try:
#               while True:
#                   batch = cur.fetchmany(500)
#                   if not batch:
#                       return
#                   yield from batch
#           finally:
#               cur.close()
#               conn.close()
#       return names, rows()
import os
import sys

CODE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, CODE_DIR)
from run_sql import read_env  # noqa: E402

DIALECT = "<sqlglot dialect name>"  # placeholder: e.g. "databricks"


def describe(table):
    settings = read_env()  # noqa: F841  placeholder: connect with these settings
    raise NotImplementedError("starter.py is a template: copy it to connections/<database name>.py and fill it in")


def run(sql):
    settings = read_env()  # noqa: F841  placeholder: connect with these settings
    raise NotImplementedError("starter.py is a template: copy it to connections/<database name>.py and fill it in")
