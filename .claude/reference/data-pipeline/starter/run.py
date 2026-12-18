# Runs this data pipeline: its SQL steps, checks, backups, publish and log.
# Run: python run.py --mode show|load|replace|seed|use-seed [--load-id ID] [--test]
#   seed: --from ID [--to ID] [--replace].  use-seed: [--missing keep|drop].
#   --folder: this pipeline's folder; the job passes it, otherwise the folder run.py is in.
# Reads settings.json and the SQL files beside it. Writes only the tables `--mode show` lists.
# The same in every pipeline: never edit it for one asset.
import argparse
import json
import re
import sys
import traceback
from datetime import date, datetime, timedelta
from pathlib import Path

LOG_COLUMNS = ("run_id STRING, run_at TIMESTAMP, mode STRING, load_id STRING, status STRING, "
               "item STRING, name STRING, detail STRING, row_count BIGINT, version STRING")


class Stop(Exception):
    """One plain sentence: what happened and what to do."""


# ---------- one class per database: only the commands that differ ----------

class Databricks:
    """Runs SQL through the Spark session. Every table is a Delta table."""

    def __init__(self, settings, folder, schemas):
        from pyspark.sql import SparkSession
        self.spark = SparkSession.builder.getOrCreate()

    def run(self, sql):
        self.spark.sql(sql)

    def rows(self, sql):
        return [tuple(r) for r in self.spark.sql(sql).collect()]

    def exists(self, table):
        return self.spark.catalog.tableExists(table)

    def columns(self, table):
        return self.spark.table(table).columns

    def publish_load(self, final, select, load_id):
        self.spark.sql(f"INSERT INTO {final} REPLACE WHERE load_id = '{load_id}' {select}")

    def backup(self, table, backup):
        self.spark.sql(f"CREATE TABLE {backup} DEEP CLONE {table}")

    def source_version(self, source):
        try:
            return str(self.rows(f"DESCRIBE HISTORY {source} LIMIT 1")[0][0])
        except Exception:
            return "unknown"

    def append_log(self, table, rows):
        self.spark.createDataFrame(rows, LOG_COLUMNS).write.mode("append").saveAsTable(table)


class DuckDB:
    """A local DuckDB file, named by "duckdb_file" in settings.json. The example for adding a database."""

    def __init__(self, settings, folder, schemas):
        import duckdb
        self.con = duckdb.connect(str(folder / settings["duckdb_file"]))
        for schema in schemas:
            self.con.execute(f"CREATE SCHEMA IF NOT EXISTS {schema}")

    def run(self, sql):
        self.con.execute(sql)

    def rows(self, sql):
        return self.con.execute(sql).fetchall()

    def exists(self, table):
        try:
            self.con.execute(f"SELECT 1 FROM {table} LIMIT 0")
            return True
        except Exception:
            return False

    def columns(self, table):
        return [d[0] for d in self.con.execute(f"SELECT * FROM {table} LIMIT 0").description]

    def publish_load(self, final, select, load_id):
        self.con.execute("BEGIN TRANSACTION")
        try:
            self.con.execute(f"DELETE FROM {final} WHERE load_id = '{load_id}'")
            self.con.execute(f"INSERT INTO {final} {select}")
            self.con.execute("COMMIT")
        except Exception:
            self.con.execute("ROLLBACK")
            raise

    def backup(self, table, backup):
        self.con.execute(f"CREATE TABLE {backup} AS SELECT * FROM {table}")

    def source_version(self, source):
        return "unknown"

    def append_log(self, table, rows):
        self.con.executemany(f"INSERT INTO {table} VALUES ({', '.join(['?'] * 10)})", rows)


PLATFORMS = {"databricks": Databricks, "duckdb": DuckDB}


# ---------- names ----------

def final_name(s, table, prefix):
    schema = s["working_schema"] if prefix else s["final_schema"]
    return f"{schema}.{prefix}{table}"


def working_name(s, layer, name, prefix):
    return f"{s['working_schema']}.{prefix}wrk_{s['asset']}_{layer}_{name}"


def backup_name(s, table, prefix, stamp):
    schema = s["working_schema"] if prefix else s["backup_schema"]
    return f"{schema}.{prefix}bkp_{table}_{stamp}"


def log_name(s, prefix):
    return f"{s['working_schema']}.{prefix}log_{s['asset']}"


def step_files(s):
    """Each step as (layer, file name): the bronze and silver steps, then the gold files."""
    steps = [(Path(p).parent.name, Path(p).stem) for p in s["steps"]]
    return steps + [("gold", t) for t in s["final_tables"]]


def table_names(s, prefix):
    """What each {{<layer>_<name>}} in the SQL stands for."""
    return {f"{layer}_{name}": working_name(s, layer, name, prefix) for layer, name in step_files(s)}


# ---------- load IDs and their dates ----------

def id_of(s, day):
    if s["load"] == "month":
        return day.strftime("%Y-%m")
    if s["load"] == "week":
        year, week, _ = day.isocalendar()
        return f"{year}-W{week:02d}"
    return day.isoformat()


def last_ended(s, today):
    if s["load"] == "month":
        return id_of(s, today.replace(day=1) - timedelta(days=1))
    if s["load"] == "week":
        return id_of(s, today - timedelta(days=7))
    if s["load"] == "day":
        return id_of(s, today - timedelta(days=1))
    ended = [i for i, d in s["loads"].items() if date.fromisoformat(d["end_date"]) < today]
    if not ended:
        raise Stop("No load listed in settings.json has ended yet; give --load-id or add the load to \"loads\".")
    return ended[-1]


def load_dates(s, load_id):
    """The first and last day of a load, both included."""
    try:
        if s["load"] == "month":
            start = date.fromisoformat(load_id + "-01")
            return start, (start + timedelta(days=32)).replace(day=1) - timedelta(days=1)
        if s["load"] == "week":
            year, week = load_id.split("-W")
            start = date.fromisocalendar(int(year), int(week), 1)
            return start, start + timedelta(days=6)
        if s["load"] == "day":
            return date.fromisoformat(load_id), date.fromisoformat(load_id)
        listed = s["loads"][load_id]
        return date.fromisoformat(listed["start_date"]), date.fromisoformat(listed["end_date"])
    except (ValueError, KeyError):
        raise Stop(f"Load ID {load_id} is not a {s['load']} load ID (a month is 2026-09, a week 2026-W38, "
                   "a day 2026-09-15, a listed load one of \"loads\" in settings.json); correct it and run again.")


def load_ids_between(s, first, last):
    if s["load"] == "listed":
        ids = list(s["loads"])
        if first not in ids or last not in ids:
            raise Stop(f"--from {first} or --to {last} is not in \"loads\" in settings.json; use listed load IDs.")
        return ids[ids.index(first):ids.index(last) + 1]
    ids = []
    load_id = first
    while load_dates(s, load_id)[0] <= load_dates(s, last)[0]:
        ids.append(load_id)
        load_id = id_of(s, load_dates(s, load_id)[1] + timedelta(days=1))
    return ids


# ---------- small helpers ----------

def fill(folder, path, values):
    """The SQL file with each {{name}} replaced, as connection-code/run_sql.py does it."""
    sql = (folder / path).read_text(encoding="utf-8").strip().rstrip(";")

    def value(m):
        if m.group(1) not in values:
            raise Stop(f"{path} uses {{{{{m.group(1)}}}}}, which is neither a table this pipeline makes "
                       "nor a value in settings.json; correct the name or add it to \"values\".")
        return str(values[m.group(1)])

    return re.sub(r"\{\{\s*(\w+)\s*\}\}", value, sql)


def check_sql(s, folder):
    """Every source in settings.json is read by its full name; every date value is in quotes. Comments aside."""
    files = {p: re.sub(r"--[^\n]*", "", p.read_text(encoding="utf-8")) for p in folder.glob("*/*.sql")}
    for path, text in files.items():
        for m in re.finditer(r"\{\{\s*(load_id|start_date|end_date|run_date)\s*\}\}", text):
            if text[m.start() - 1:m.start()] != "'" or text[m.end():m.end() + 1] != "'":
                raise Stop(f"{path.parent.name}/{path.name} has {{{{{m.group(1)}}}}} without quotes around it; "
                           f"write '{{{{{m.group(1)}}}}}', so it is a date or text and not a sum.")
    sql = " ".join(files.values())
    for source in s["sources"]:
        if not re.search(rf"(?<![\w.]){re.escape(source)}(?!\w)", sql):
            raise Stop(f"Source {source} is in settings.json but no SQL file reads it by that full name; "
                       "write the same full name in the SQL and in \"sources\".")


def one(db, sql):
    return db.rows(sql)[0][0]


def check_size(s, table, rows):
    if rows > s["row_limit"]:
        raise Stop(f"{table} would have {rows:,} rows, past row_limit {s['row_limit']:,}; "
                   "filter earlier in the steps, or raise row_limit only if the map allows it.")


def make_table(db, s, table, sql, count_first, log):
    if count_first:
        check_size(s, table, one(db, f"SELECT COUNT(*) FROM (\n{sql}\n) AS q"))
    db.run(f"CREATE OR REPLACE TABLE {table} AS\n{sql}")
    rows = one(db, f"SELECT COUNT(*) FROM {table}")
    check_size(s, table, rows)
    log.append(("table", table, "made", rows, ""))


def with_run_columns(sql, add_on, load_id, run_id, now):
    added = f"'{run_id}' AS run_id, CAST('{now:%Y-%m-%d %H:%M:%S}' AS TIMESTAMP) AS loaded_at"
    if add_on:
        added = f"'{load_id}' AS load_id, " + added
    return f"SELECT q.*, {added} FROM (\n{sql}\n) AS q"


def write_log(db, s, prefix, run_id, mode, load_id, status, items):
    table = log_name(s, prefix)
    db.run(f"CREATE TABLE IF NOT EXISTS {table} ({LOG_COLUMNS})")
    at = datetime.now()
    db.append_log(table, [(run_id, at, mode, load_id, status) + tuple(item) for item in items])


# ---------- a load ----------

def check(db, s, folder, prefix, finals, tables, values, add_on):
    """Every check; returns each final table's columns, in the order they are published."""
    columns = {}
    for t, rules in s["final_tables"].items():
        wrk = tables["gold_" + t]
        rows = one(db, f"SELECT COUNT(*) FROM {wrk}")
        if rows == 0:
            raise Stop(f"{t} has no rows for this load; check the load's dates and the steps' filters, then run again.")
        keys = ", ".join(rules["key"])
        if one(db, f"SELECT COUNT(*) FROM (SELECT {keys} FROM {wrk} GROUP BY {keys} HAVING COUNT(*) > 1) AS q"):
            raise Stop(f"{t} has rows that repeat its key ({keys}); fix the step that makes them, then run again.")
        blank = " OR ".join(f"{k} IS NULL OR TRIM(CAST({k} AS STRING)) = ''" for k in rules["key"])
        if one(db, f"SELECT COUNT(*) FROM {wrk} WHERE {blank}"):
            raise Stop(f"{t} has a blank in a key column ({keys}); fix the step that makes it, then run again.")
        if add_on and "load_id" not in rules["key"] and db.exists(finals[t]):
            same_key = " AND ".join(f"f.{k} = g.{k}" for k in rules["key"])
            found = db.rows(f"SELECT f.load_id, COUNT(*) FROM {finals[t]} AS f JOIN {wrk} AS g ON {same_key} "
                            "WHERE f.load_id <> g.load_id GROUP BY f.load_id ORDER BY f.load_id")
            if found:
                raise Stop(f"{sum(n for _, n in found):,} keys ({keys}) of this load are already in {finals[t]} "
                           f"under load IDs {', '.join(i for i, _ in found)}; put the load's own period in the key, "
                           "or load_id if the table holds each thing once per load.")
        last = None
        if db.exists(log_name(s, prefix)):
            found = db.rows(f"SELECT row_count FROM {log_name(s, prefix)} WHERE item = 'table' AND name = '{finals[t]}' "
                            "AND status = 'ok' ORDER BY run_at DESC LIMIT 1")
            last = found[0][0] if found else None
        if last and abs(rows - last) > rules["rows_may_change_by"] * last:
            raise Stop(f"{t} has {rows:,} rows against {last:,} in the last load, more change than "
                       f"rows_may_change_by allows; find out why before loading it.")
        columns[t] = publish_columns(db, finals[t], wrk, add_on)
    for path in sorted((folder / "checks").glob("*.sql")):
        sql = fill(folder, f"checks/{path.name}", values)
        wrong = one(db, f"SELECT COUNT(*) FROM (\n{sql}\n) AS q")
        if wrong:
            raise Stop(f"Check checks/{path.name} found {wrong} wrong rows, so nothing was published; "
                       "run its SELECT to see them, fix the step or the data, then run again.")
    return columns


def publish_columns(db, final, wrk, add_on):
    new = db.columns(wrk)
    if not db.exists(final):
        return new
    old = db.columns(final)
    missing = [c for c in old if c not in new]
    extra = [c for c in new if c not in old]
    if add_on and (missing or extra):
        raise Stop(f"This load's columns differ from {final}'s (new: {', '.join(extra) or 'none'}; "
                   f"missing: {', '.join(missing) or 'none'}); a new column needs a seed run, a removed one the user's agreement.")
    if missing:
        raise Stop(f"This rebuild lacks columns {final} has ({', '.join(missing)}); "
                   "removing a column needs the user's agreement and a new final table.")
    return old + extra


def take_backups(db, s, finals, prefix, stamp, log):
    for t, final in finals.items():
        if db.exists(final):
            backup = backup_name(s, t, prefix, stamp)
            db.backup(final, backup)
            log.append(("backup", backup, final, None, ""))
            drop_old_backups(db, s, final, prefix, log)


def drop_old_backups(db, s, final, prefix, log):
    """Drops backups past backups_kept, only ones this pipeline's log says it made."""
    made, dropped = [], []
    log_table = log_name(s, prefix)
    if db.exists(log_table):
        for item, name in db.rows(f"SELECT item, name FROM {log_table} WHERE detail = '{final}' "
                                  "AND item IN ('backup', 'dropped') ORDER BY run_at"):
            (made if item == "backup" else dropped).append(name)
    made += [item[1] for item in log if item[0] == "backup" and item[2] == final]
    alive = [b for b in made if b not in dropped]
    while len(alive) > s["backups_kept"]:
        backup = alive.pop(0)
        db.run(f"DROP TABLE IF EXISTS {backup}")
        log.append(("dropped", backup, final, None, ""))


def run_load(db, s, folder, mode, load_id, prefix, run_id, now, log):
    add_on = s["load"] != "full"
    finals = {t: final_name(s, t, prefix) for t in s["final_tables"]}
    tables = table_names(s, prefix)
    values = {**s.get("values", {}), **tables, "run_date": now.date()}
    if add_on:
        start, end = load_dates(s, load_id)
        values.update(load_id=load_id, start_date=start, end_date=end)
    if mode == "load" and add_on:
        for final in finals.values():
            when = db.exists(final) and one(db, f"SELECT MAX(loaded_at) FROM {final} WHERE load_id = '{load_id}'")
            if when:
                raise Stop(f"Load ID {load_id} was already loaded into {final} at {when}; "
                           f"to load it again, run --mode replace --load-id {load_id}.")
    for source in s["sources"]:
        log.append(("source", source, f"read {datetime.now():%Y-%m-%d %H:%M:%S}", None, db.source_version(source)))
    for layer, name in step_files(s):
        sql = fill(folder, f"{layer}/{name}.sql", values)
        if layer == "gold":
            sql = with_run_columns(sql, add_on, load_id, run_id, now)
        make_table(db, s, tables[f"{layer}_{name}"], sql, prefix != "", log)
    columns = check(db, s, folder, prefix, finals, tables, values, add_on)
    if mode != "seed":
        take_backups(db, s, finals, prefix, run_id, log)
    for t, final in finals.items():
        wrk = tables["gold_" + t]
        select = f"SELECT {', '.join(columns[t])} FROM {wrk}"
        if add_on and db.exists(final):
            db.publish_load(final, select, load_id)
        else:
            db.run(f"CREATE OR REPLACE TABLE {final} AS {select}")
        log.append(("table", final, "published", one(db, f"SELECT COUNT(*) FROM {wrk}"), ""))
    return f"Done: load {load_id} is in {', '.join(finals.values())}."


# ---------- the seed run ----------

def run_seed(db, s, folder, args, prefix, run_id, now, log):
    if s["load"] == "full":
        raise Stop("This pipeline's load is full, so every load already rebuilds it; there is nothing to seed.")
    if not args.first:
        raise Stop("A seed run needs --from, the first load ID to build (--to, the last, defaults to the last ended).")
    seed = prefix + "seed_"
    finals = [final_name(s, t, seed) for t in s["final_tables"]]
    if args.replace:
        for table in finals + [log_name(s, seed)]:
            db.run(f"DROP TABLE IF EXISTS {table}")
    done = set()
    if db.exists(finals[-1]):
        done = {r[0] for r in db.rows(f"SELECT DISTINCT load_id FROM {finals[-1]}")}
    for load_id in load_ids_between(s, args.first, args.last or last_ended(s, now.date())):
        if load_id in done:
            print(f"  {load_id}: already in the seed table, skipped")
            continue
        run_load(db, s, folder, "seed", load_id, seed, run_id, now, log)
        write_log(db, s, seed, run_id, "seed", load_id, "ok", log)
        log.clear()
        print(f"  {load_id}: built")
    print_differences(db, s, prefix, seed)
    return "Done: the seed tables are built beside the live ones; the differences are above."


def show_number(x):
    if x is None:
        return "-"
    return f"{x:,}" if isinstance(x, int) else f"{float(x):,.2f}"


def print_differences(db, s, prefix, seed):
    for t, rules in s["final_tables"].items():
        live, seeded = final_name(s, t, prefix), final_name(s, t, seed)
        what = ["rows"] + rules.get("compare", [])
        sql = "SELECT load_id, COUNT(*)" + "".join(f", SUM({c})" for c in rules.get("compare", [])) + " FROM {} GROUP BY load_id"
        seed_totals = {r[0]: r[1:] for r in db.rows(sql.format(seeded))}
        live_totals = {r[0]: r[1:] for r in db.rows(sql.format(live))} if db.exists(live) else {}
        print(f"\n{t}: load ID | what | live | seed | difference")
        for load_id in sorted(seed_totals):
            for i, name in enumerate(what):
                new = seed_totals[load_id][i]
                old = live_totals[load_id][i] if load_id in live_totals else None
                gap = None if old is None or new is None else new - old
                print(f"  {load_id} | {name} | {show_number(old)} | {show_number(new)} | {show_number(gap)}")
        if not db.exists(live):
            print(f"  There is no live table {live} yet; use-seed creates it.")
        else:
            only_live = sorted(set(live_totals) - set(seed_totals))
            print(f"  Only in the live table: {', '.join(only_live) or 'none'}")


def use_seed(db, s, args, prefix, run_id, log):
    seed = prefix + "seed_"
    finals = {t: final_name(s, t, prefix) for t in s["final_tables"]}
    for t, live in finals.items():
        seeded = final_name(s, t, seed)
        if not db.exists(seeded):
            raise Stop(f"There is no seed table {seeded}; run --mode seed first.")
        if db.exists(live) and not args.missing:
            only_live = db.rows(f"SELECT DISTINCT load_id FROM {live} WHERE load_id NOT IN (SELECT load_id FROM {seeded})")
            if only_live:
                raise Stop(f"Load IDs {', '.join(sorted(r[0] for r in only_live))} are only in {live}; "
                           "run again with --missing keep or --missing drop, as the user decided.")
    take_backups(db, s, finals, prefix, run_id, log)
    for t, live in finals.items():
        seeded = final_name(s, t, seed)
        columns = db.columns(seeded)
        select = f"SELECT {', '.join(columns)} FROM {seeded}"
        if args.missing == "keep" and db.exists(live):
            old = db.columns(live)
            kept = ", ".join(c if c in old else f"NULL AS {c}" for c in columns)
            select += f" UNION ALL SELECT {kept} FROM {live} WHERE load_id NOT IN (SELECT load_id FROM {seeded})"
        db.run(f"CREATE OR REPLACE TABLE {live} AS {select}")
        log.append(("seeded", live, "from seed", one(db, f"SELECT COUNT(*) FROM {live}"), ""))
    return f"Done: {', '.join(finals.values())} now hold the seeded rows; any old ones are backed up."


# ---------- show ----------

def show(s, prefix, load_id, test):
    print(f"Pipeline {s['asset']} on {s['platform']}" + (", as a test run." if test else "."))
    print(f"Names approved: {s['names_approved'] or 'not yet, so only show runs'}")
    if s["load"] == "full":
        print("Load: full, the whole table every run.")
    else:
        start, end = load_dates(s, load_id)
        print(f"Load: {s['load']}, load ID {load_id}, {start} to {end}.")
    print("Reads:")
    for source in s["sources"]:
        print(f"  {source}")
    print("Makes again every run:")
    for table in table_names(s, prefix).values():
        print(f"  {table}")
    print("Changes:")
    for t in s["final_tables"]:
        print(f"  {final_name(s, t, prefix)}")
        print(f"  {backup_name(s, t, prefix, '<run date and time>')}  (its backup)")
    print(f"  {log_name(s, prefix)}  (the log)")
    print(f"A seed run makes the same tables with {prefix}seed_ in front, in {s['working_schema']}.")


# ---------- main ----------

def main(argv=None):
    a = argparse.ArgumentParser(description="Run this data pipeline.")
    a.add_argument("--mode", default="show", choices=["show", "load", "replace", "seed", "use-seed"])
    a.add_argument("--load-id", default="", help="which load; left out or blank: the last one ended")
    a.add_argument("--test", action="store_true", help="a test run: test_ tables in the working schema")
    a.add_argument("--from", dest="first", default="", help="seed: the first load ID")
    a.add_argument("--to", dest="last", default="", help="seed: the last load ID")
    a.add_argument("--replace", action="store_true", help="seed: start over")
    a.add_argument("--missing", default="", help="use-seed: keep or drop the load IDs only the live table has")
    a.add_argument("--folder", default="", help="this pipeline's folder")
    args = a.parse_args(argv)

    folder = Path(args.folder) if args.folder else Path(__file__).resolve().parent
    s = json.loads((folder / "settings.json").read_text(encoding="utf-8"))
    test = args.test or not s["live"]
    prefix = "test_" if test else ""
    now = datetime.now().replace(microsecond=0)
    try:
        if s["load"] == "full":
            load_id = "full"
        else:
            load_id = args.load_id or last_ended(s, now.date())
        check_sql(s, folder)
        if args.mode == "show":
            show(s, prefix, load_id, test)
            return 0
        if not s["names_approved"]:
            raise Stop("The table names are not approved yet (names_approved in settings.json is blank), "
                       "so only --mode show runs; show the user its list first.")
        if args.missing not in ("", "keep", "drop"):
            raise Stop(f"--missing {args.missing} is not keep or drop; run again with one of them.")
        if s["platform"] not in PLATFORMS:
            raise Stop(f"platform {s['platform']} has no class in run.py; use one of {', '.join(PLATFORMS)}.")
    except Stop as e:
        print(f"STOPPED: {e}")
        return 1

    schemas = [s["working_schema"]] if test else [s["final_schema"], s["working_schema"], s["backup_schema"]]
    db = PLATFORMS[s["platform"]](s, folder, schemas)
    run_id = now.strftime("%Y%m%d_%H%M%S")
    log = []
    log_prefix = prefix + "seed_" if args.mode == "seed" else prefix
    try:
        if args.mode in ("load", "replace"):
            message = run_load(db, s, folder, args.mode, load_id, prefix, run_id, now, log)
        elif args.mode == "seed":
            load_id = f"{args.first} to {args.last or load_id}"
            message = run_seed(db, s, folder, args, prefix, run_id, now, log)
        else:
            load_id = ""
            message = use_seed(db, s, args, prefix, run_id, log)
        status = "ok"
    except Stop as e:
        status, message = "failed", f"STOPPED: {e}"
    except Exception as e:
        traceback.print_exc()
        status = "failed"
        message = (f"STOPPED: the run hit an error ({type(e).__name__}: {e}); fix it and run again, "
                   "with --mode replace if the log shows a final table was already published.")
    log.append(("run", s["asset"], message, None, ""))
    write_log(db, s, log_prefix, run_id, args.mode, load_id, status, log)
    print(message)
    return 0 if status == "ok" else 1


if __name__ == "__main__":
    code = main()
    if code:
        sys.exit(code)
