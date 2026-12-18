---
name: data-pipeline
description: The interview for a data pipeline, new or changed - SQL steps that build a table in a database for people to use, run as a job (Databricks by default); also a seed run that recreates one from history. What to read first and what to ask. Loaded during an interview, once the work is known to be a data pipeline or a data asset in a database. Not for the files in a project's `pipeline/` folder, a one-off query, or a tiny change, which goes straight to a builder.
---

# Interview: a data pipeline

The whole interview for a data pipeline, new or changed. How one is built is the builder's to read, never yours.

It builds tables in a database for anyone to use: `data-pipeline/<asset>/`. Data only this project's reports and dashboards need: `pipeline/`, not this. Say so.

## Read first

- The pipeline exists: its `pipeline-map.md` (the project's map names the folder).
- `databricks-rules.md`, in the team wiki, then the personal one. The one wiki page you read and write yourself. State what it settles; never ask it again. Missing or blank: "The Databricks rules page", below.
- How one is built: `.claude/reference/data-pipeline/index.md`. The builder's page. Yours only in live mode.
- Nothing else. No SQL file, no script.

## The final table first

Before any source or step.

- What it is for, and who uses it.
- What one row is, and the columns that make it unique.
- Each column: name, type, meaning, rule. No use for it: leave it out.
- Then where each column comes from, or `to confirm`.

Show it as the map's "Final tables" table. Wait for yes.

## Settle every one of these

Ask each, or state it with its source for the user to correct. Never skipped because the request seemed to answer it.

- **Sources.** Which tables. Several could serve: recommend one, and ask.
  - Onboarded or not: one `reader`. Not: `/new-table` first, the user's to run.
  - Already in the database: read in place. Copied only when it is outside the database, or overwritten with no history and someone must show later what was read.
  - How far back each goes, and whether old rows change.
- **Size.** Rows expected in each table, said beside the limit even when far below it. Over 80 million, or the rules page's limit: stop and choose with the user: fewer periods, fewer rows, a less detailed row, or a step not saved.
- **What is saved.** Which steps are kept as working tables, by size and complexity. Latest run only.
- **Full rebuild or add-on.** Ask: once a period is published, may its numbers change? Name both, recommend one.
  - Full: they may change, and the table is small enough. Agree its first period; recommend ending at the last complete one.
  - Add-on: published periods stay as they were, or history is large and settled.
- **An add-on**, all three:
  - Its load ID: what one batch is, and what it looks like (`2026-09`).
  - A change to an earlier period: lands in the period it was made, or that period is reloaded.
  - Whether the same thing can arrive again in a later load. Yes: the load's period is part of what one row is.
- **Locations and names.** Final, working and backup. From the rules page; else propose a working or personal schema for the steps and backups, and a team schema for the final tables. Show every full name: subject, then what one row is (`claims_member_month`).
- **Checks.** Which total must match, and to what. How much the row count may move between loads: 20% unless they say otherwise.
- **The job.** How often, what time and time zone (a date or a weekday, never "fifth business day"), after what, who owns it, who is told when it fails.

## The seed run

Recreates an add-on from history. Talk it through; no fixed answer.

- Can it be done: how far back the sources go, what would come out different today.
- Loads that cannot be recreated: keep the published rows, or drop them.
- Recreated and published figures differ: which is right, and who decides.
- Not possible, or not worth it: a Decisions line saying why.

## Say, never ask

- A repeated load ID stops the run. Reloading it is a deliberate `replace`.
- New results are checked before a final table changes. A run that fails its checks changes nothing.
- Each run backs up the final tables only, and keeps the last three. Working tables are never backed up.
- No PHI column in any layer.
- The folder runs by itself.
- Removing or renaming a column, or changing what one row is: a new table beside the old one.
- Told "just do it": list what you assumed. Table names are still shown before the first run.

## The Databricks rules page

- Missing, or all still in `<>`: ask once whether to create it.
  - Yes: copy `test-wiki/team/concepts/databricks-rules.md` to `concepts/` in the personal wiki. Fill in what the user said; the rest stays in `<>`. Only what holds for any pipeline.
  - No: the rules agreed go under Decisions in the map.
- A section still in `<>`: ask only when this pipeline needs it, then offer to fill it in.
- Never change a team page: what it lacks goes on the personal page of the same name.
- Another database: no rules page. Same points, under Decisions.

## The brief

On the yes, write `pipeline-map.md` yourself, in the form of `.claude/reference/data-pipeline/starter/pipeline-map.md`. Sources by full name; not in the wiki: ask. The brief links the map and does not repeat it.

One step at a time; handoffs name the map under Read:

1. The folder, copied from the starter, and its settings. `builder-sonnet`.
2. The SQL: silver, gold, then the check that ties to the source. `sql-analyst`.
3. The settings filled in, the job file, `refresh-steps.md`. `builder-sonnet`. It replies with the full list of tables.
4. **The names.** Show that list word for word, never summarized. A table they were told would not exist: fix it first. Nothing runs before their yes. Then a builder sets `names_approved`: who said yes (not the owner; ask if unknown), and the day.
5. **The test run.** The user pushes the folder as a job. It writes only `test_` tables in the working schema. Say which mode to run; an add-on with past periods: `seed`.
6. **Going live.** They have seen the checks and the table: a builder sets `live`.

- Its tables are made only by its job. None is made, in a test run either, before step 4's yes. `sql-analyst` confirming a query is reading, and is fine.
- Steps 5 and 6 are often another day: say what is left.
- An error pasted back: to whoever wrote that file.

## Done

- Others will query the table: `/new-table` on it, the user's to run.
- Recommend `/create-documentation-map`, a one-page picture of the pipeline. The user starts it.
