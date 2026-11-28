# Output: project plan

For a new project or a rescope. Writes `plan.md`, the `## Map` in the project's `CLAUDE.md` and the interview's `project-log.md` rows. Show the plan first; the user edits.

The plan changes only when a goal or a rule (a Choice) changes. Nothing else touches it.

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
- <working choice: a period, basis, threshold, assumption, live source>, because <reason>
- Open: <question>
```

- Rerun, settled in the interview (`grill.md`), with the window each run covers:
  - `no`: built once.
  - `in place`: rebuilt when inputs arrive; nothing handed out per period. No `versions/`, no results log by default: figures live in the script's results block.
  - `yes`: each period's hand-outs are kept in `versions/`. Period, window and naming come from the project, never assumed monthly (`yes, every six months, trailing 12 months. Versions: YYYY-MM`). A rolling window is named by its last period. "A rerun project" in this skill means this value.
  - A run's dates are its results' As of; an input file's, the map's `inputs/` row; never the project log.
- Choices hold the rules the project applies, whoever set them, each with its reason. `Open:` lines have none.
- Scope holds what defines the project when it is set up: the population, the line of business, the client, what is out. "Medical claims only" is Scope. So is a rule about what may not be shown that changes no figure ("no customer names anywhere"), with who set it and when. A Scope line is never also a Choice.
- No count. A Choice is a pick between real alternatives, written only when choosing otherwise would change a figure someone reads or what an output means, and For, Making, Scope, Rerun and Goals do not already say it.
- Never join unrelated rules into one line; each rule someone handed down keeps its own line.
- The team's standard method is one line naming its wiki pages (`- the standard paid cost per member method (wiki: pmpm, member-months)`), not one line per rule it contains.
- A rule given with no reason: `- <rule> (<who>, <date>)`. Never invent a because.
- Not Choices: the request restated ("each claim counted once, because the user asked"), how scripts or files are organised, what a page or table shows or its layout (which months, which rows, an order), a default nobody would do differently, anything about scope (the Scope line).
- A threshold or filter is a Choice only when it ends up in something kept: a column of a saved table, a figure in a hand-out. One line each, rewritten in place, never a second. Values tried along the way: nothing.
- An unconfirmed assumption ends `(assumed)`; several sharing a reason share one line, marked once.
- A quick-check number is kept only inside the reason of the Choice it explains: `- report on product X only, because it is 70% of claims (quick check, November 2026)`. No list of checked numbers.
- A Choice resting on a project log row cites the row, not restating it: `- count the latest version per claim, because the file repeats a claim per adjustment (P1)`.
- A rule the user set: `(<their name>, <date>)`, name from the loaded `CLAUDE.md` or session, else `(the requester, <date>)`.
- A relayed rule: `- leave out capitation, because finance requires it (<name>, <date>)`. No name given: ask once, else `(who: not given)`.
- A rule overturned from a period on: only the Choice changes, as two short lines; the project log row it rests on stays.
  - `- since 2026-09: reversals shown as negative, because finance requires it (Priya Shah, 2026-11-26)`
  - `- until 2026-08: reversals left out`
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

- A mix: join the rows. A data asset only when data must be joined or cleaned before more than one deliverable uses it.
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
| `reports/review/` | Report: Monthly review. Goal 1. = latest version; rebuilt each period. Refresh: the reports skill, rerun-with-new-data.md |
| `analytics/monthly.py` | Script: monthly analytics, one period per run. Goal 1. Refresh: `python analytics/monthly.py --period <period>` |
| `exports/monthly.xlsx` | Export: sales, one row per month. Goal 1. = latest version; rebuilt each period. Refresh: written by `analytics/monthly.py` |
| `data/inventory.parquet` | Data asset: inventory, one row per member per month. Goal 2. Refresh: `python pipeline/build_inventory.py` |
| `versions/` | One folder per <period>: that period's results.md and copies of what was handed out |
```

- The lines above the table, in that order, each only once its file exists. Results line: `Rerun: no` writes `- Results: [results.md](results.md)`; a rerun project writes the form above, `Latest:` naming the newest version; `in place` has none unless the user asked for a results log (then as `no`).
- A row is added when a file is made, never before, from the builder's `built:` line, without judgement.
- A row for each thing that is run or handed out (a script, a table, an export); a folder row for everything else (`inputs/`, a report's or deck's folder). Other files: only in `index.md`.
- A row says what the thing is, a table's grain (not columns), and the goal it serves. Anything run again ends `Refresh: <one command or step>`.
- The `inputs/` row: each file's source, the date it came, and the window its data covers.
- A working file copied into `versions/` each period: its row says `= latest version; rebuilt each period`. One `versions/` row, not one per version.
- Map and plan use relative or shared paths only, never one person's computer. Except a dashboard kept outside a synced folder (`dashboard`).
- A deck, report or dashboard filled from a script's output: its Refresh names the skill and page (`Refresh: the presentation skill, refresh-the-data.md`), never a path to the toolkit. A finalized report: `Refresh: reports/<name>/production-guide.md`, the steps file that `finalize-a-report.md` writes.
- More than one thing to rerun: add `- Refresh order: <first>, then <next>` above the table.

## Later

- New kind of output: add it to Making on the user's yes.
- Rescope: rewrite `plan.md` in place. New goals continue the numbering; never reuse one.
- A change of grain to an existing table is not a rescope: correct its map row and the Choices that name the old grain. No History line.
- Under `## History`, one dated line of a handful of words per change to goals or deliverables: `2027-02-03: goal 2 dropped; goal 4, by region (Ana)`. Never a paragraph. Nothing else goes in History: not "plan made", not a new Choice, not what was built. A new plan has no `## History` heading; add it with its first line.
- Then rewrite the map. A folder that leaves scope keeps its row as `Old since <date>: <what it held>, not maintained (<reason>)`. Never delete or move files, with two exceptions: `results.md` at the change to `yes` below, and a table or script the user had replaced (remove it and drop its map row). Match the `CLAUDE.md` title to the plan.
- A `Rerun: no` project rebuilt on new (not corrected) data: ask first whether it is now `in place` or `yes`. An `in place` one that starts handing something out each rebuild: whether it is now `yes`.
  - `in place`: set the Rerun line. Its `results.md` stays where it is.
  - `yes`: copy the one-off's hand-outs into the first version folder, named by its last period, as `<name>-<period>.<ext>`; the working copies stay where they are. Move (not copy) `results.md` there, retitle it `# Results: <period>`, and add one line under the title: `Commands now take --period <period>` (the only change ever made to an earlier version's file). Set the Rerun line and the map's lines (Results, `versions/` row, `= latest version` on rows rebuilt each period).
