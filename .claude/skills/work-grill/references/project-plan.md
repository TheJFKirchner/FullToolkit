# Output: project plan

A new project. Show the plan; on yes write `plan.md`, the map and the interview's `project-log.md` rows.

## plan.md

```markdown
# Plan: <project>
- For: <audience>. Success: <how we know it worked>
- Making: <deliverables>
- Scope: <what the project covers; what is out>
- Rerun: <no | in place, <window> | yes, <how often>, <window>. Versions: <naming>>
## Goals
1. <question or goal>
## Choices
- <choice>, because <reason>
- Open: <question>
```

- Rerun:
  - `no`: built once.
  - `in place`: rebuilt when inputs arrive, nothing handed out per period.
  - `yes`: handed out each period. Period, window and naming come from the project.
  - A dashboard with a version filter, whatever the Rerun: `Versions:` says how its values are named and how many are kept.
- Scope: what defines the project (population, line of business, client, what is out). Also a rule on what may not be shown that changes no figure, with who and when. Never also a Choice.
- No P ids in the plan except inside Choices.
- `## Notes`: last, only once it has a line.

## Choices

- A Choice: a pick between real alternatives that changes a figure someone reads or what an output means. Not what For, Making, Scope, Rerun or Goals already say.
- Form: `- <choice>, because <reason>`.
- No reason given: `- <rule> (<who>, <date>)`. Never invent one.
- The standard method: ONE line naming its wiki pages.
  - `- the standard paid cost per member method (wiki: pmpm, member-months, trend-analysis, high-cost-claimants)`
  - Never one line per rule the pages hold ("enrolled on the 15th", "threshold 100,000").
  - Its own line only where the project departs from the pages, or picks between options they leave open.
- Rests on a project log row: cite it, `(P1)`.
- Who set it: `(<name>, <date>)`. The user, no name: `(the requester, <date>)`. Relayed, no name: ask once, else `(who: not given)`.
- Unconfirmed: ends `(assumed)`.
- A threshold or filter: only when it ends up in a kept table's column or a hand-out's figure. One line, rewritten in place.
- A Choice that changes from a period on: keep both lines, `since <period>` and `until <period>`.
- A quick-check number: only inside the reason it explains, `(quick check, <month year>)`.
- What an output leads with: `- lead with the like-for-like figure`.
- Not Choices: the request restated, how files are organised, a layout or order, a default nobody would do differently, scope.

## Folders

- Create only `inputs/`, and only once a file is handed over.
- A report, deck or dashboard is planned: the map gets `pipeline/` and `data/` rows when the first builder makes them. The refresh keeps `data/` out of git by itself. A `data/` made any other way: a `.gitignore` in it holding `*`.
- Propose the fewest the deliverables need. Workspace `CLAUDE.md`, "Project layout", is the default; the user's own names and places win.

## Map

The `## Map` section of the project's `CLAUDE.md`. Create the file as `# <plan title>`, then the map. A file holding only an `Updates and documentation:` line keeps that line.

```markdown
## Map
- Project plan: [plan.md](plan.md)
- Project log: [project-log.md](project-log.md)
- Every file: [index.md](index.md)
- Refresh steps: [refresh-steps.md](refresh-steps.md)

| Folder or key file | Holds |
| --- | --- |
| `inputs/` | `sales.csv` from finance, 2026-11-18: sales 2025-01 to 2026-10 |
| `docs/` | Saved briefs: one per interview, each with its run plan and updates |
| `pipeline/` | Makes every file in `data/`: one script each, and `refresh.py`, which runs them all |
| `data/` | `sales.parquet`: one row per month, region and product. Read by the report |
| `analytics/` | Scripts: the monthly analytics. Goal 1 |
| [analytics/monthly.py](analytics/monthly.py) | The monthly analytics: every figure the report and the export show |
| `exports/` | Excel hand-outs: sales, one row per month. Goal 1 |
| `reports/sales-review/` | The sales review report. Goal 1. Rerun: [refresh-steps.md](reports/sales-review/refresh-steps.md) |
```

- Lines above the table: each only once its file exists. A rerun project adds `- Latest version: <period>`.
- The run order is not on the map: it is in each `refresh-steps.md`, on its First line.
- A folder's row: what it holds, in a line, and its goal.
- A key file's row: the file as a link. A key file: the project cannot be understood without it (the three scripts of a data flow, a model's training script). Five at most.
- Every other file is in `index.md` or in its output's own map.
- Each report, deck, dashboard and data pipeline folder: its own row, ending `Rerun:` and a link to its `refresh-steps.md`.
- A new folder gets its row when its first file is made.
- The map is where a new thing's place is looked up: a row for every kind of thing the project keeps (inputs, queries, prep, scripts, tables, each output).
- `inputs/` row: each file's source, the date it came, the window it covers.
- Relative paths only.

## Project log

`project-log.md`, beside the plan. What the data or process does, true across versions. What a row may hold, and how one is kept up to date: the main rules, "Recording".

```markdown
| ID | Holds true | Plan item | Source | Checked |
| --- | --- | --- | --- | --- |
| P1 | The claims file has one row per adjustment, so a claim id repeats. | All | `inputs/claims.csv`, columns `claim_id`, `adjustment_no` | |
```

## Notes

`## Notes` in `plan.md`.

- A line only when the user says "note that", or an analysis ends with nothing built that shows its answer.
- `- YYYY-MM-DD: <one sentence, at most three figures, its period and basis> (<script and command, file and column, or who said it>)`.
- Already there: say so, add nothing. Never one per group or metric.
- A line later data proves wrong: rewrite or delete it; tell the user.
