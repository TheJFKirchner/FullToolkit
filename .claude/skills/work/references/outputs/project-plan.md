# Output: project plan

For a new project or a rescope. Two things are written: `plan.md` and the `## Map` in the project's `CLAUDE.md`. Show the plan first; the user edits.

## plan.md

```markdown
# Plan: <project>
- For: <audience>. Success: <how we know it worked>
- Making: <deliverables>
## Goals
1. <question or goal>
## Choices
- <working choices: periods, thresholds, assumptions, live sources, how scripts split; Open: <question>>
```

## Folders

Propose the fewest (table). The user edits.

| Making | Folders, at most |
| --- | --- |
| Report | `reports/` (one folder per report, made by `reports`) |
| Script | `analytics/` |
| Data asset, query results, tables a deck, report or dashboard is filled from | `data/` (a data asset's scripts in `pipeline/`) |
| Excel file or other table handed to people | `exports/` |
| Dashboard | `dashboard/` (inner folders are made by `dashboard`) |
| Deck | `decks/` (one folder per deck, made by `presentation`) |

- A mix: join the rows. `pipeline/` only when data must be joined or cleaned before more than one deliverable uses it. Other names only if the user asks.
- Create no folders except `inputs/`: files handed over go there now, unchanged. Live or large sources (a database, a shared file that updates) are not copied; name them in Choices.

## Map

Write the `## Map` section of `CLAUDE.md`, replacing only that section. No `CLAUDE.md`: create it as `# <plan title>`, then the map. A `CLAUDE.md` holding only a `Project page:` line counts as none: keep the line, add the title and the map.

```markdown
## Map
- Project plan: [plan.md](plan.md)

| Folder or file | Holds |
| --- | --- |
| `inputs/` | `sales.csv` from finance, 2026-11-18. Replaced 2026-12-01: adds December |
| `reports/review/` | Report: Quarterly review. Refresh: new input files go where `report.py` SOURCES points (same names), then `python run.py report` in this folder |
| `analytics/monthly.py` | Script: monthly analytics. Writes `exports/monthly.xlsx`. Refresh: `python analytics/monthly.py` |
```

- The map says what each folder is for and how to refresh it. The file-by-file list is `index.md`, generated (workspace `CLAUDE.md`, "Project index"); never list single files in the map that the index already shows.
- The map lists only what exists. Planned deliverables go in Making; a row is added when its file or folder is made.
- Map and plan use relative or shared paths only, never one person's computer. One exception: a dashboard kept outside a synced project folder (`dashboard`).
- Anything run again (a report, a script, a dashboard): end its row with `Refresh: <one command or step>`.
- A deck, report or dashboard filled from a script's output: its Refresh names the skill and its page, not a command with a path to the toolkit (`Refresh: the presentation skill, refresh-the-data.md`).
- More than one thing to rerun: add `- Refresh order: <first>, then <next>` under the "Project plan" line (`python analytics/monthly.py`, then the deck `decks/review/`), so a new quarter is one line to follow.

## Later

- New kind of output: propose one map line and add it to the plan's Making line, when the user says yes.
- Rescope: rewrite `plan.md` in place. New goals continue the numbering; never reuse one, findings cite them. Add a dated line under `## History`: what changed, who asked, why, dropped goals with their old numbers.
- Then rewrite the map. A folder that leaves scope keeps its row as `Old since <date>: <what it held>, not maintained (<reason>)`. Never delete or move files. Match the `CLAUDE.md` title to the plan.
