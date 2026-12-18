# A data pipeline

SQL steps that build tables in a database for anyone to use, run as a job. Databricks unless the pipeline's map says otherwise.

A project's own local data files are something else: `../pipeline/index.md`.

## On disk

```
<project>/data-pipeline/<asset>/
  pipeline-map.md     the approved design; follow it, never edit it
  settings.json       every location, name and run setting
  bronze/<name>.sql   only for a source the map says to copy
  silver/<name>.sql   one per cleaned or joined table
  gold/<name>.sql     one per final table, named as the table
  checks/<name>.sql   this asset's own checks
  run.py              runs everything
  databricks.yml      the job
  refresh-steps.md    how to run it again
```

- New: copy `starter/`, from the workspace root:
  `python -c "import shutil; shutil.copytree('.claude/reference/data-pipeline/starter', '<project>/data-pipeline/<asset>', dirs_exist_ok=True, ignore=shutil.ignore_patterns('pipeline-map.md', '__pycache__'))"`
- Then `cmp .claude/reference/data-pipeline/starter/run.py <project>/data-pipeline/<asset>/run.py`. No output: the copy is exact.
- The copy fails: stop, `not done:`. Never type `run.py` out.
- Delete the example SQL files and their lines in `settings.json`. Leave no stubs.
- Nothing in the folder reads a file outside it.
- `run.py` is the same in every pipeline. Never edit it for one asset; never add a second script.

## The layers

- Each reads only the one before it. Silver may read a silver table listed earlier.
- **Bronze**: source data as it arrived. Already in the database: read it there, never copy it.
- **Silver**: cleaned, only the columns and rows needed. Filter here.
- **Gold**: the final tables, exactly as the map describes them.
- Every bronze and silver file becomes a saved table. A step the map marks not saved: a `WITH` in the file that uses it.

## A SQL file

One `SELECT`, nothing else: `run.py` adds the `CREATE` or `INSERT`. A plain file name (`claims.sql`): `run.py` adds the asset and the layer.

```sql
-- Claims by member and paid month: claim count and paid.
-- Reads: silver_claims
-- One row: one member, one paid month
SELECT member_id, paid_month, COUNT(*) AS claims, SUM(paid_amt) AS paid_amt
FROM {{silver_claims}}
GROUP BY member_id, paid_month
```

- The SQL of the map's platform, never of a local or test database.
- A source: its full name (`catalog.schema.table`), the same here and in `sources`.
- A table this pipeline makes: `{{<layer>_<file name>}}`, never its real name.
- A value that changes by run, always in quotes (`DATE '{{run_date}}'`): `{{load_id}}`, `{{start_date}}`, `{{end_date}}` (an add-on; both days included), `{{run_date}}`, or a name under `values`.
- A full rebuild that ends at the last complete period works it out from `{{run_date}}`.
- Columns by name, never `SELECT *`. No PHI column in any layer: nothing else would stop one in a job.
- Never write `load_id`, `run_id` or `loaded_at`: `run.py` adds them to final tables.

## settings.json

| Setting | Holds |
| --- | --- |
| `asset` | The folder's name, with underscores |
| `platform` | `databricks`, or another that has a class in `run.py` |
| `names_approved` | Who approved the table names, and the day: `Ana Ruiz, 2026-12-16`. Never an email address. Blank: only `show` works |
| `live` | `false`: every run is a test run |
| `final_schema`, `working_schema`, `backup_schema` | Where each kind of table goes |
| `load` | `full`; or an add-on: `month`, `week`, `day`, or `listed` (IDs of its own) |
| `loads` | For `listed`: `{"2026-renewal": {"start_date": "2026-01-01", "end_date": "2026-03-31"}}` |
| `values` | Other values the SQL uses, such as a full rebuild's first day |
| `row_limit` | The most rows a table may have. 80,000,000 unless the map says otherwise |
| `backups_kept` | 3 unless the map says otherwise |
| `sources` | Each source's full name |
| `steps` | The bronze and silver files, in order: `["silver/claims.sql"]` |
| `final_tables` | Each gold file: its `key` columns, `rows_may_change_by` (0.2 is 20%), the number columns to `compare` in a seed run |

- `names_approved` and `live` change only when the handoff says the user agreed to that very thing.

## Names

| Table | Name |
| --- | --- |
| Final | `<final schema>.<gold file's name>` |
| Working | `<working schema>.wrk_<asset>_<layer>_<file name>` |
| Backup | `<backup schema>.bkp_<table>_<run date and time>` |
| Log | `<working schema>.log_<asset>` |
| Test run, seed run | `test_` or `seed_` in front, always in the working schema |

- A final table: its subject and what one row is (`claims_member_month`). Never a date, initials, `final` or `v2`.

## Running it

`python run.py --mode <mode>`, from the pipeline's folder, or as the job.

| Mode | What it does |
| --- | --- |
| `show` | The default. Lists every table it would read or change. Connects to nothing |
| `load` | One load. A load ID already there stops it |
| `replace` | Swaps the rows of a load ID already there |
| `seed` | Rebuilds from history beside the live table and prints the differences. `--from`, `--to`: first and last load ID |
| `use-seed` | Puts the seeded table in place of the live one |

- `--load-id 2026-09` (a week `2026-W38`, a day `2026-09-05`). Left out: the last period that has ended.
- `--test`: a test run of a live pipeline.

A load, in order. Any problem stops it there:

1. The load ID is new.
2. The steps, then the gold tables, in the working schema, each within `row_limit`.
3. The checks.
4. A full copy of each final table, and only those. Backups past `backups_kept` are dropped.
5. Each final table, published in one statement.
6. The log: every run, failed ones too, with row counts and source versions.

- It fails between two final tables: `replace` that load ID.

## Checks

- Built in: no repeated key (in the load, or against earlier loads), no blank key, at least one row, a row count within `rows_may_change_by`.
- `checks/<name>.sql`: one check a file, never a built-in one. It returns what is wrong; no rows is a pass. It reads `{{gold_<name>}}`: an add-on's holds this load only.
- Every pipeline has one that ties a total to its source.
- An add-on's key holds the load's own period (`paid_month`). A snapshot, the same things in every load: `load_id` is in its key.

## Changing a live pipeline

- A test run first.
- A new column: `full` takes it. An add-on needs a seed run.
- Removing or renaming a column, or changing what one row is: a new final table beside the old one, and only when the handoff says the user agreed.

## The seed run

- Add-ons only: a `full` pipeline is rebuilt on every load.
- The first load of history: `seed`, look at it, `use-seed`. Then `load`.
- Never touches the live table. Carries on where it stopped; `--replace` starts over.
- `use-seed` only when the handoff says the user agreed. IDs only the live table has: `--missing keep` or `--missing drop`, as they decided.

## The job

- `databricks.yml`: one job, one task, one run at a time, no retry, its schedule paused until the user turns it on.
- Fill in the schedule, and the address told of a failed run.
- You never push or start it.

## Another database

- `run.py` holds one class per database: add one, and its name as `platform`. The one edit allowed. Its own settings go in `settings.json`, never a password.
- `databricks.yml` goes; `refresh-steps.md` says how it is scheduled.

## Your reply

- The output of `--mode show`, word for word: the user approves the names from it. It does not count toward your reply's lines.
- A table in it and not in the map, or the other way round: a `concern:`.
