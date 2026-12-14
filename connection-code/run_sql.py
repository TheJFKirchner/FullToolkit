# Run one SQL query against a database through the guard that protects health information.
#
# Reads: connections/<database>.py (how to reach the database), connection-code/.env (its settings),
#        always-blocked.txt, and the data dictionaries in <wiki>/data/<database>/ of the team and
#        personal wikis (found from the "## Wikis" lines of CLAUDE.local.md, else CLAUDE.md).
# Writes: nothing, unless --save <path> is given; then the result goes to that file.
# Prints: "worked", the row count and the column names. Never a data value.
#
# Run:
#   python connection-code/run_sql.py --database <name> (--sql "<text>" | --file <path>)
#          [--param name=value ...] [--save <path>] [--run-anyway]
# Exit codes: 0 worked, 1 database error or time-out, 2 refused.
import argparse
import csv
import datetime
import importlib.util
import logging
import os
import re
import sys
import threading

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ROW_LIMIT = 1000
TIME_LIMIT = 120  # seconds


class Refused(Exception):
    """The guard said no. The message is the reason."""


# ---------- settings ----------

def read_env(path=None):
    """Return {KEY: value} from plain KEY=value lines in connection-code/.env. Sets no environment variables."""
    path = path or os.path.join(HERE, ".env")
    settings = {}
    if not os.path.isfile(path):
        return settings
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            settings[key.strip()] = value.strip().strip('"').strip("'")
    return settings


def load_connection(code_dir, name):
    if not re.fullmatch(r"[A-Za-z0-9_-]+", name):
        raise Refused("database name may hold only letters, digits, '-' and '_': %s" % name)
    path = os.path.join(code_dir, "connections", name + ".py")
    if not os.path.isfile(path):
        raise Refused("no connection file for database '%s' (expected connections/%s.py)" % (name, name))
    spec = importlib.util.spec_from_file_location("connection_" + name.replace("-", "_"), path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# ---------- wikis and dictionaries ----------

def wiki_lines(path):
    """Return {key: value} for the Personal wiki and Team wiki lines under ## Wikis (as brain/scripts does)."""
    found = {}
    if not os.path.isfile(path):
        return found
    in_section = False
    with open(path, encoding="utf-8") as f:
        for line in f.read().splitlines():
            if line.startswith("#"):
                in_section = line.strip().lower() == "## wikis"
                continue
            if not in_section:
                continue
            m = re.match(r"^\s*(?:[-*]\s+)?(Personal wiki|Team wiki)\s*:\s*(.*?)\s*$", line)
            if m:
                value = m.group(2).strip().strip("`").strip()
                if value:
                    found[m.group(1)] = value
    return found


def find_wikis(root):
    found = wiki_lines(os.path.join(root, "CLAUDE.local.md"))
    if not found:
        found = wiki_lines(os.path.join(root, "CLAUDE.md"))
    wikis = []
    for key in ("Team wiki", "Personal wiki"):
        if key in found:
            p = found[key]
            wikis.append(p if os.path.isabs(p) else os.path.join(root, p))
    return wikis


def front_matter(text):
    """Return {key: value} from the --- block at the top, or None when there is none."""
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return None
    out = {}
    for line in lines[1:]:
        if line.strip() == "---":
            return out
        if ":" in line:
            key, value = line.split(":", 1)
            out[key.strip().lower()] = value.strip()
    return None  # never closed


def split_row(line):
    line = line.strip().replace("\\|", "\x00")
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]
    return [c.replace("\x00", "|").strip() for c in line.split("|")]


def markdown_tables(lines):
    """Return each block of consecutive '|' lines as a list of lines."""
    tables, block = [], []
    for line in lines + [""]:
        if line.strip().startswith("|"):
            block.append(line)
        elif block:
            tables.append(block)
            block = []
    return tables


def parse_table(block):
    """Return (header, rows) or raise ValueError saying what is broken."""
    if len(block) < 2:
        raise ValueError("table has no separator row")
    header = [h.strip("`").strip().lower() for h in split_row(block[0])]
    sep = split_row(block[1])
    if len(sep) != len(header) or not all(re.fullmatch(r":?-{1,}:?", c) for c in sep):
        raise ValueError("table separator row is broken")
    rows = []
    for n, line in enumerate(block[2:], start=3):
        cells = split_row(line)
        if len(cells) != len(header):
            raise ValueError("table row %d has %d cells, header has %d" % (n, len(cells), len(header)))
        rows.append(cells)
    return header, rows


def read_dictionary(path):
    """Return (flagged column names, problem). problem is None when the dictionary passes."""
    name = os.path.basename(path)
    try:
        with open(path, encoding="utf-8") as f:
            text = f.read()
    except (OSError, UnicodeDecodeError) as e:
        return set(), "%s cannot be read (%s)" % (name, e)
    fm = front_matter(text)
    if fm is None:
        return set(), "%s has no front matter" % name
    flagged, problem = set(), None
    tables = []
    for block in markdown_tables(text.splitlines()):
        first = [h.strip("`").strip().lower() for h in split_row(block[0])]
        if "column" in first and "phi" in first:
            tables.append(block)
    if not tables:
        problem = "%s has no table with Column and PHI columns" % name
    elif len(tables) > 1:
        problem = "%s has more than one table with Column and PHI columns" % name
    else:
        try:
            header, rows = parse_table(tables[0])
            ci, pi = header.index("column"), header.index("phi")
            for cells in rows:
                col = cells[ci].strip("`").strip().lower()
                if not col:
                    raise ValueError("a table row has no column name")
                if cells[pi].strip().lower() == "yes":
                    flagged.add(col)
        except ValueError as e:
            flagged, problem = set(), "%s: %s" % (name, e)
    if problem is None:
        reviewed = fm.get("phi_reviewed", "")
        try:
            datetime.date.fromisoformat(reviewed)
        except ValueError:
            problem = "%s has no phi_reviewed date (YYYY-MM-DD) in its front matter" % name
    return flagged, problem


def group_members(path):
    """Return the table names in the ## Versions table of a table-group page, or None if not a group page."""
    try:
        with open(path, encoding="utf-8") as f:
            text = f.read()
    except (OSError, UnicodeDecodeError):
        return None
    fm = front_matter(text)
    if not fm or fm.get("template", "").lower() != "table-group":
        return None
    lines = text.splitlines()
    start = None
    for i, line in enumerate(lines):
        if line.strip().lower() == "## versions":
            start = i + 1
        elif start is not None and line.startswith("#"):
            lines = lines[:i]
            break
    if start is None:
        return []
    blocks = markdown_tables(lines[start:])
    if not blocks:
        return []
    try:
        _, rows = parse_table(blocks[0])
    except ValueError:
        return []
    return [r[0].strip("`").strip().lower() for r in rows if r and r[0].strip("`").strip()]


def database_rules(wikis, database):
    """Read every dictionary of the database in both wikis, now. Return (onboarded, problems, flagged).

    onboarded: set of table names that pass. problems: {table: [reasons]} for those that do not.
    flagged: every column flagged PHI in any dictionary that could be read."""
    onboarded, problems, flagged = set(), {}, set()
    for wiki in wikis:
        folder = os.path.join(wiki, "data", database)
        if not os.path.isdir(folder):
            continue
        files = sorted(os.listdir(folder))
        results = {}
        for fname in files:
            if fname.lower().endswith("-dictionary.md"):
                cols, problem = read_dictionary(os.path.join(folder, fname))
                stem = fname[: -len("-dictionary.md")].lower()
                results[stem] = problem
                flagged |= cols
                if problem is None:
                    onboarded.add(stem)
                else:
                    problems.setdefault(stem, []).append(problem)
        for fname in files:
            if fname.lower().endswith(".md") and not fname.lower().endswith("-dictionary.md"):
                members = group_members(os.path.join(folder, fname))
                if members is None:
                    continue
                group = fname[:-3].lower()
                for table in members:
                    if group not in results:
                        problems.setdefault(table, []).append("group %s has no %s-dictionary.md" % (group, group))
                    elif results[group] is None:
                        onboarded.add(table)
                    else:
                        problems.setdefault(table, []).append("via group %s: %s" % (group, results[group]))
    return onboarded, problems, flagged


def read_always_blocked(path):
    patterns = []
    if not os.path.isfile(path):
        raise Refused("always-blocked.txt is missing; nothing runs without it")
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.split("#", 1)[0].strip().lower()
            if line:
                patterns.append(re.compile("^" + ".*".join(re.escape(p) for p in line.split("*")) + "$"))
    return patterns


def blocked_names(names, flagged, patterns):
    out = []
    for n in names:
        low = (n or "").lower()
        if low in flagged or any(p.match(low) for p in patterns):
            if n not in out:
                out.append(n)
    return out


# ---------- reading the SQL ----------

def fill_params(sql, params):
    values = {}
    for p in params:
        if "=" not in p:
            raise Refused("--param needs name=value: %s" % p)
        k, v = p.split("=", 1)
        values[k.strip()] = v
    missing = []

    def sub(m):
        if m.group(1) in values:
            return values[m.group(1)]
        missing.append(m.group(1))
        return m.group(0)

    sql = re.sub(r"\{\{\s*(\w+)\s*\}\}", sub, sql)
    if missing:
        raise Refused("no value given for parameter(s): %s" % ", ".join(sorted(set(missing))))
    return sql


def read_statement(sqlglot, exp, sql, dialect):
    try:
        statements = [s for s in sqlglot.parse(sql, read=dialect) if s is not None]
    except sqlglot.errors.SqlglotError as e:
        msg = re.sub(r"\x1b\[[0-9;]*m", "", str(e)).splitlines()[0]
        raise Refused("the SQL cannot be read: %s" % msg)
    if not statements:
        raise Refused("no SQL statement given")
    if len(statements) > 1:
        raise Refused("only one statement at a time; %d were given" % len(statements))
    return statements[0]


CHANGING = ("Insert", "Update", "Delete", "Merge", "Create", "Drop", "Alter", "Command", "TruncateTable",
            "Into", "Copy", "Set", "Pragma", "Use", "Grant", "Revoke", "Transaction", "Commit", "Rollback",
            "Cache", "Uncache", "LoadData", "Analyze", "Refresh", "Kill", "Comment")


def check_read_only(exp, stmt):
    kinds = tuple(getattr(exp, n) for n in CHANGING if hasattr(exp, n))
    if isinstance(stmt, exp.Describe):
        if not isinstance(stmt.this, exp.Table) or not stmt.this.name:
            raise Refused("describe only works on one table")
        return "describe"
    if not isinstance(stmt, (exp.Select, exp.SetOperation)):
        raise Refused("only a SELECT or a describe of one table may run; this is a %s" % type(stmt).__name__.upper())
    for node in stmt.walk():
        if isinstance(node, kinds):
            raise Refused("only reading is allowed; the query holds %s" % type(node).__name__.upper())
    return "select"


def tables_touched(exp, stmt):
    cte_names = {c.alias_or_name.lower() for c in stmt.find_all(exp.CTE)}
    out = []
    for t in stmt.find_all(exp.Table):
        name = t.name.lower() if isinstance(t.this, exp.Identifier) else ""
        if not name:
            raise Refused("the query reads from something that is not a named table: %s" % t.sql()[:60])
        if name in cte_names and not t.args.get("db"):
            continue
        if name not in out:
            out.append(name)
    return out


def names_in_query(exp, stmt):
    """Every column, alias and USING name the query writes out. Table and table-alias names are left out."""
    names = []
    for ident in stmt.find_all(exp.Identifier):
        parent = ident.parent
        if isinstance(parent, exp.Table):
            continue
        if isinstance(parent, exp.TableAlias) and parent.args.get("this") is ident:
            continue
        if isinstance(parent, exp.Column) and parent.args.get("this") is not ident:
            continue  # the table part of t.col
        names.append(ident.name)
    return names


def expand_stars(sqlglot, exp, stmt, conn, dialect):
    """Return the query with every * replaced by the columns it covers, so renamed or
    UNION-shifted columns behind a * are still seen by name. Refuses when that cannot be worked out."""
    if not any(not isinstance(s.parent, exp.Count) for s in stmt.find_all(exp.Star)):
        return stmt
    from sqlglot.optimizer.qualify import qualify
    cte_names = {c.alias_or_name.lower() for c in stmt.find_all(exp.CTE)}
    schema = {}
    for t in stmt.find_all(exp.Table):
        if t.name.lower() in cte_names and not t.args.get("db"):
            continue
        full = ".".join(p.name for p in t.parts)
        try:
            cols = conn.describe(full)
        except Exception as e:
            raise Refused("cannot see the columns of %s to check what * covers (%s)" % (full, e))
        if not cols:
            raise Refused("cannot see the columns of %s to check what * covers" % full)
        level = schema
        for p in t.parts[:-1]:
            level = level.setdefault(p.name, {})
        level[t.name] = {c[0]: str(c[1] or "text") for c in cols}
    try:
        expanded = qualify(stmt.copy(), schema=schema, dialect=dialect, expand_stars=True)
    except Exception as e:
        raise Refused("cannot work out which columns * covers here, so it cannot be checked (%s)" % e)
    if any(not isinstance(s.parent, exp.Count) for s in expanded.find_all(exp.Star)):
        raise Refused("cannot work out which columns * covers here, so it cannot be checked")
    return expanded


# ---------- running ----------

def run_confirm(conn, sql, flagged, patterns):
    """Run in a thread. Return (state, names, count, blocked, error)."""
    box = {}

    def work():
        try:
            names, rows = conn.run(sql)
            box["names"] = list(names)
            bad = blocked_names(box["names"], flagged, patterns)
            if bad:
                box["blocked"] = bad
            else:
                n = 0
                for _ in rows:
                    n += 1
                    if n >= ROW_LIMIT:
                        break
                box["count"] = n
            if hasattr(rows, "close"):
                rows.close()
        except Exception as e:  # the database's own error
            box["error"] = e

    t = threading.Thread(target=work, daemon=True)
    t.start()
    t.join(TIME_LIMIT)
    if t.is_alive():
        return "timeout", box
    return "done", box


def write_result(path, names, rows):
    """Write every row to path. Return (rows written, path written). A failed write leaves no file."""
    as_parquet = False
    if path.lower().endswith(".parquet"):
        try:
            import pandas
            import pyarrow  # noqa: F401
            as_parquet = True
        except ImportError:
            path = path[: -len(".parquet")] + ".csv"
            print("pandas/pyarrow not installed; writing CSV instead")
    try:
        if as_parquet:
            data = list(rows)
            pandas.DataFrame(data, columns=names).to_parquet(path, index=False)
            return len(data), path
        n = 0
        with open(path, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(names)
            for row in rows:
                w.writerow(row)
                n += 1
        return n, path
    except Exception:
        if os.path.isfile(path):
            os.remove(path)
        raise


def count_text(n):
    return "1,000 or more" if n >= ROW_LIMIT else "{:,}".format(n)


def main(argv, root=ROOT, code_dir=HERE):
    try:
        import sqlglot
        from sqlglot import exp
    except ImportError:
        print("sqlglot is not installed, so nothing can be checked or run. Install it: pip install sqlglot")
        return 1
    logging.getLogger("sqlglot").setLevel(logging.ERROR)

    ap = argparse.ArgumentParser(description="Run one SQL query through the PHI guard.")
    ap.add_argument("--database", required=True)
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--sql")
    src.add_argument("--file")
    ap.add_argument("--param", action="append", default=[])
    ap.add_argument("--save")
    ap.add_argument("--run-anyway", action="store_true")
    args = ap.parse_args(argv)

    try:
        if args.file:
            with open(args.file, encoding="utf-8") as f:
                sql = f.read()
        else:
            sql = args.sql
        conn = load_connection(code_dir, args.database)
        sql = fill_params(sql, args.param)
        stmt = read_statement(sqlglot, exp, sql, conn.DIALECT)
        kind = check_read_only(exp, stmt)

        if kind == "describe":
            table = ".".join(p.name for p in stmt.this.parts)
            try:
                cols = conn.describe(table)
            except Exception as e:
                print("Database error: %s" % e)
                return 1
            if not cols:
                print("Database error: no columns found for table %s" % table)
                return 1
            print("worked")
            for name, typ, comment in cols:
                print("\t".join([str(name), str(typ or ""), str(comment or "")]).rstrip())
            return 0

        wikis = find_wikis(root)
        onboarded, problems, flagged = database_rules(wikis, args.database)
        patterns = read_always_blocked(os.path.join(code_dir, "always-blocked.txt"))

        not_onboarded = [t for t in tables_touched(exp, stmt) if t not in onboarded]
        if not_onboarded and not args.run_anyway:
            reasons = []
            for t in not_onboarded:
                why = problems.get(t) or ["no %s-dictionary.md or group page in data/%s/" % (t, args.database)]
                reasons.append("%s (%s)" % (t, "; ".join(why)))
            raise Refused("not onboarded: " + "; ".join(reasons))

        named = names_in_query(exp, stmt)
        bad = blocked_names(named, flagged, patterns)
        # A * in a plain one-level SELECT keeps the table's column names, so the result check catches it.
        # Anywhere else (subquery, WITH, UNION) a * can rename columns, so it is expanded and checked now.
        plain = isinstance(stmt, exp.Select) and not any(stmt.find_all(exp.Subquery, exp.CTE, exp.SetOperation))
        if not bad and not plain:
            expanded = expand_stars(sqlglot, exp, stmt, conn, conn.DIALECT)
            if expanded is not stmt:
                bad = blocked_names(names_in_query(exp, expanded), flagged, patterns)
                if bad:
                    raise Refused("the query reads blocked fields through *: %s" % ", ".join(bad))
        if bad:
            raise Refused("the query names blocked fields: %s" % ", ".join(bad))

        if args.save:
            try:
                names, rows = conn.run(sql)
                names = list(names)
                bad = blocked_names(names, flagged, patterns)
                if bad:
                    if hasattr(rows, "close"):
                        rows.close()
                    raise Refused("the result holds blocked fields, so it was discarded: %s" % ", ".join(bad))
                n, written = write_result(args.save, names, rows)
            except Refused:
                raise
            except Exception as e:
                print("Database error: %s" % e)
                return 1
            print("worked")
            if not_onboarded:
                print("not onboarded (run anyway): %s" % ", ".join(not_onboarded))
            print("rows: {:,}".format(n))
            print("columns: %s" % ", ".join(names))
            print("saved: %s" % written)
            return 0

        state, box = run_confirm(conn, sql, flagged, patterns)
        if state == "timeout":
            print("timed out after %d seconds; stopped reading" % TIME_LIMIT)
            return 1
        if "error" in box:
            print("Database error: %s" % box["error"])
            return 1
        if "blocked" in box:
            raise Refused("the result holds blocked fields, so it was discarded: %s" % ", ".join(box["blocked"]))
        print("worked")
        if not_onboarded:
            print("not onboarded (run anyway): %s" % ", ".join(not_onboarded))
        print("rows: %s" % count_text(box["count"]))
        print("columns: %s" % ", ".join(box["names"]))
        return 0
    except Refused as e:
        print("REFUSED: %s" % e)
        return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
