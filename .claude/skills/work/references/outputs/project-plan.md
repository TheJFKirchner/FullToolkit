# Output: project plan

For a new project or a rescope. Two things are written: `plan.md` and the `## Map` in the project's `CLAUDE.md`. Show the plan first; the user edits.

## plan.md

```markdown
# Plan: <project>
- For: <audience>. Success: <how we know it worked>
- Making: <deliverables>
- Rerun: <no | in place | yes, <how often>. Versions: <naming>>
## Goals
1. <question or goal>
## Choices
- <working choice: a period, threshold, assumption, live source, how scripts split>, because <reason>
- Open: <question>
```

- Rerun, settled in the interview (`grill.md`):
  - `no`: built once.
  - `in place`: rebuilt when inputs arrive; nothing handed out per period. No `versions/`, no results log by default: the figures live in the script's results block. A rebuild refreshes the project log's Checked dates.
  - `yes, <how often>. Versions: <naming>`: each period's hand-outs are kept in `versions/`. Period and naming come from the project, never assumed monthly (`yes, quarterly. Versions: YYYY-qN`). A rolling window is named by its last period. "A rerun project" in this skill means this value.
- Choices hold every rule the project applies, whoever set it, each with its reason. `Open:` lines have none.
- A Choice resting on a project log row cites the row instead of restating it: `- count the latest version per claim, because the file repeats a claim per adjustment (P1)`.
- A rule handed down names who and when: `- leave out capitation, because finance requires it (<name>, <date>)`.
- A rule overturned: rewrite the Choice in place with since and until, and rewrite the project log row it rests on: `- drop reversals since 2026-03 (netted until 2025-12), because <reason>`.
- The finding a report or deck leads with is a Choice: `- lead with finding 2, because <reason>`.

## Folders

Propose the fewest (table). The user edits.

| Making | Folders, at most |
| --- | --- |
| Report | `reports/` (one folder per report, made by `reports`) |
| Script | `analytics/` |
| Data asset, query results, tables a deck, report or dashboard is filled from | `data/`; a data asset's scripts always in `pipeline/` |
| Excel file or other table handed to people | `exports/` |
| Dashboard | `dashboard/` (inner folders are made by `dashboard`) |
| Deck | `decks/` (one folder per deck, made by `presentation`) |
| Rerun: yes | `versions/` (one folder per version: its `results.md` and copies of what was handed out) |

- A mix: join the rows. A data asset only when data must be joined or cleaned before more than one deliverable uses it. Other names only if the user asks.
- Create no folders except `inputs/`: files handed over go there now, unchanged. Live or large sources (a database, a shared file that updates) are not copied; name them in Choices.

## Map

Write the `## Map` section of `CLAUDE.md`, replacing only that section. No `CLAUDE.md`: create it as `# <plan title>`, then the map. A `CLAUDE.md` holding only a `Project page:` line counts as none: keep the line, add the title and the map.

```markdown
## Map
- Project plan: [plan.md](plan.md)
- Project log: [project-log.md](project-log.md)
- Results: versions/<period>/results.md. Latest: 2027-01
- Refresh order: `python pipeline/build_inventory.py`, then `python analytics/monthly.py --period <period>`, then the report `reports/review/`

| Folder or file | Holds |
| --- | --- |
| `inputs/` | `sales.csv` from finance, 2026-11-18: sales 2025-01 to 2026-10. Replaced 2026-12-01: adds 2026-11 |
| `reports/review/` | Report: Monthly review. Goal 1. = latest version; rebuilt each period. Refresh: new input files go where `report.py` SOURCES points (same names), then `python run.py report` in this folder |
| `analytics/monthly.py` | Script: monthly analytics, one period per run. Goal 1. Refresh: `python analytics/monthly.py --period <period>` |
| `exports/monthly.xlsx` | Export: sales, one row per month. Goal 1. = latest version; rebuilt each period. Refresh: written by `analytics/monthly.py` |
| `data/inventory.parquet` | Data asset: inventory, one row per member per month. Goal 2. Refresh: `python pipeline/build_inventory.py` |
| `versions/` | One folder per <period>: that period's results.md and copies of what was handed out |
```

- The lines above the table, in that order, each only once its file exists. Results line: `Rerun: no` writes `- Results: [results.md](results.md)`; a rerun project writes the form above, `Latest:` naming the newest version; `in place` has none unless the user asked for a results log (then as `no`).
- A row for each thing that is run or handed out (a script, a table, an export); a folder row for everything else (`inputs/`, a report's or deck's folder). Every other file is listed only in `index.md`, generated (workspace `CLAUDE.md`, "Project index").
- A row for something built says what it is, a table's grain, and the goal it serves, before any `Refresh:`.
- The `inputs/` row: each file's source, the date it came, and the window its data covers.
- A working file copied into `versions/` each period: its row says `= latest version; rebuilt each period`. A rerun project has one `versions/` row, as above; version folders are not listed one by one.
- The map lists only what exists. Planned deliverables go in Making; a row is added when its file or folder is made.
- Map and plan use relative or shared paths only, never one person's computer. One exception: a dashboard kept outside a synced project folder (`dashboard`).
- Anything run again (a report, a script, a dashboard): end its row with `Refresh: <one command or step>`.
- A deck, report or dashboard filled from a script's output: its Refresh names the skill and its page, not a command with a path to the toolkit (`Refresh: the presentation skill, refresh-the-data.md`).
- More than one thing to rerun: add `- Refresh order: <first>, then <next>` under the lines above the table, as above, so a new period is one line to follow.

## Later

- New kind of output: propose one map line and add it to the plan's Making line, when the user says yes.
- Rescope: rewrite `plan.md` in place. New goals continue the numbering; never reuse one, findings cite them. Add a dated line under `## History`: what changed, who asked, why, dropped goals with their old numbers.
- Then rewrite the map. A folder that leaves scope keeps its row as `Old since <date>: <what it held>, not maintained (<reason>)`. Never delete or move files. Match the `CLAUDE.md` title to the plan.
- A `Rerun: no` project rebuilt on new (not corrected) data: ask first whether it is now `in place` or `yes`.
  - `in place`: set the Rerun line. Its `results.md` stays where it is.
  - `yes`: move `results.md` into the first version folder, named by the one-off's last period, and retitle it `# Results: <period>`; copy the one-off's hand-outs there (`<name>-<period>.<ext>`); set the Rerun line and the map's lines (Results, `versions/` row, `= latest version` on copied rows).
