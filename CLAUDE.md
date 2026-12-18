# Workspace instructions

Read by every session and sub-agent here, so only what all of them need. The main conversation's own rules: `.claude/output-styles/main-agent-instructions.md`.

## Wikis
- Your own wikis: `CLAUDE.local.md`, made by `cosmo-setup`, never shared. The lines below are the sample wiki, used only when that file has none.
- Team wiki: `test-wiki/team`
- Personal wiki: `test-wiki/personal`
- Wiki templates: `test-wiki/team/templates`

## Terms
- Takeaway: what a figure means for the project. It lives in the report, deck, dashboard or export that shows it and is recorded nowhere else in the project. The session document's work entry keeps the ones that answer the ask. "Note that" puts one line in the plan's Notes.
- Built: a durable thing created or changed, and what it is for.
- Decision: a choice made for this work, and why.
- An item can be more than one; routine activity and small changes are none of them.
- Record little: a table supports one or two takeaways, never one per group, metric or combination.

## Always
- Never open a file that holds fonts (`fonts.css`, `theme-fonts.css`, any `.css` in a font set): they are huge. Copy them.
- The one way to a database: `python connection-code/run_sql.py`, on a table that has been onboarded (`new-table`). Never open `connection-code/.env`. The one exception: a data pipeline's own job, once the user has approved its table names.
- Never pull from a database again unless the user asks for new data or a change to the query. To rerun one pipeline script: `python pipeline/refresh.py --only <name>`.
- Making the data and analyzing it are separate. `pipeline/` makes the project's data files, when new data arrives. An output's `analysis/` works out what it shows from them: in a dashboard, again on every filter change.

## Project layout
- A project's own map (the `## Map` in its `CLAUDE.md`) says where its things are and where a new one goes. No row for that kind of thing: the table below, and the folder gets a map row.
- Inside a report, deck or dashboard folder nothing is moved or renamed: its tool reads those files by name.

| Folder | Holds |
| --- | --- |
| `inputs/` | Files handed over, or pulled once by hand and not rerun. Unchanged, even when one output uses them. A replacement keeps the name; add `Replaced <date>: <what changed>` to the map's `inputs/` row, which also states the data's window |
| `docs/` | Saved briefs: one file per interview, with its run plan and updates |
| `reports/`, `decks/` | One folder per report, per deck |
| `dashboard/` | One dashboard |
| `exports/` | Files handed out to people: Excel files and other tables. Nothing a script or another output reads |
| `data/` | Every table a script or query writes for something else to read: query results (parquet), a data asset, the data files every report, deck and dashboard shares. Never in git |
| `pipeline/` | Every script and query that makes a file in `data/`, one script per data file, and `refresh.py`, which runs them all in order |
| `data-pipeline/` | One folder per data asset: the SQL steps and the job that build its tables in a database, for anyone to use. Runs by itself: nothing in it uses a file outside it, so nothing it needs goes in `analytics/`. Not `pipeline/`, which makes this project's own data files |
| `analytics/` | Scripts and one-off queries, one per purpose, and code shared by more than one output |
| `versions/` | Finals the user chose to keep. One folder per period, or per name a final was kept under: copies of what was handed out, named `<name>-<period>.<ext>`. Written only by keeping a final, never by a rerun. Working copies stay in their own folders |

- Never anywhere: an empty folder, query results that no kept script or query writes, intermediate tables, scratch files.

## Scripts
- One script per purpose: the thing someone asks to have run (the monthly analytics, the weekly analytics). In `pipeline/`: one per data file.
- A script may write several outputs or exports.
- Split when two parts serve different purposes, run on different schedules, or one would be run without the other.
- Never split by calculation: not one script for the mean, one for the minimum, one for the maximum.
- Code two scripts or two outputs share goes in `analytics/` and both import it.
- Name a script for its purpose.
- A rerun project's script takes the period as an argument from the first build.
- The script is the record of its figures. A figure a page or a note needs is one more metric in the kept script; no script is written just to record something.
- Line 1 of every script and query: a comment saying what it is for, 15 words at most. Reads, writes and how to run go on the lines under it.
