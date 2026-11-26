# Set up

Write what the interview agreed: a map in the project's `CLAUDE.md` and a plan. Show the plan first; the user edits.

## New item

1. Propose the fewest folders (table below). The user edits.
2. Write `plan.md` and the `## Map` section of `CLAUDE.md`, replacing only that section. No `CLAUDE.md`: create it as `# <plan title>`, then the map. A `CLAUDE.md` holding only a `Project page:` line counts as none: keep the line, add the title and the map.

| Making | Folders, at most |
| --- | --- |
| Analysis report | `reports/` (one folder per report, made by `analysis`) |
| Script | `analytics/` |
| Data asset | `pipeline/`, `data/` |
| Excel file | `exports/` |
| Dashboard | `dashboard/` (inner folders are made by `dashboard`) |
| Deck | `deck/` |

- A mix: join the rows. `pipeline/` only when data must be joined or cleaned before more than one deliverable uses it. Other names only if the user asks.
- Create no folders except `inputs/`: files handed over go there now, unchanged. Live or large sources (a database, a shared file that updates) are not copied; name them in Choices.

## Files

```markdown
## Map
- Project plan: [plan.md](plan.md)

| Folder or file | Holds |
| --- | --- |
| `inputs/` | `sales.csv` from finance, 2026-11-18. Replaced 2026-12-01: adds December |
| `reports/review/` | Report: Quarterly review. Refresh: new input files go where `report.py` SOURCES points (same names), then `python run.py report` in this folder |
| `analytics/monthly.py` | Script: monthly analytics. Writes `exports/monthly.xlsx`. Refresh: `python analytics/monthly.py` |
```

- The map lists only what exists. Planned deliverables go in Making; whoever makes a file or folder adds its row then (Findings, Design library).
- Map and plan use relative or shared paths only, never one person's computer. One exception: a dashboard kept outside a synced project folder (`dashboard`).
- Anything run again (a report, a script, a dashboard): end its row with `Refresh: <one command or step>`.

```markdown
# Plan: <project>
- For: <audience>. Success: <how we know it worked>
- Making: <deliverables>
## Goals
1. <question or goal>
## Choices
- <working choices: date basis, periods, thresholds, assumptions, live sources, how scripts split; Open: <question>>
```

## Later

- New kind of output: propose one map line and add it to the plan's Making line, when the user says yes.
- Rescope: rewrite `plan.md` in place. New goals continue the numbering; never reuse one, findings cite them. Add a dated line under `## History`: what changed, who asked, why, dropped goals with their old numbers.
- Then rewrite the map. A folder that leaves scope keeps its row as `Old since <date>: <what it held>, not maintained (<reason>)`. Never delete or move files. Match the `CLAUDE.md` title to the plan.
