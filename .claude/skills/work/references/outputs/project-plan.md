# Output: project plan

New project or rescope. Show the plan; on yes write `plan.md`, the map and the interview's `project-log.md` rows. A change to an existing plan: `plan-later.md`.

A new project: on that yes, also write the session document's `## Project page` lines (`project-update.md`, "A new project"). The wiki page is made from them at the next filing; it is separate from this plan.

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
  - `in place`: rebuilt when inputs arrive, nothing handed out per period. No `versions/`.
  - `yes`: each period's hand-outs kept in `versions/`. Period, window and naming come from the project.
- Scope: what defines the project (population, line of business, client, what is out), and a rule on what may not be shown that changes no figure, with who and when. Never also a Choice.
- A Choice: a pick between real alternatives that changes a figure someone reads or what an output means, and that For, Making, Scope, Rerun and Goals do not already say.
  - Form: `- <choice>, because <reason>`. No reason given: `- <rule> (<who>, <date>)`. Never invent one.
  - The standard method is ONE line naming its wiki pages: `- the standard paid cost per member method (wiki: pmpm, member-months, trend-analysis, high-cost-claimants)`. Never one line per rule the pages hold.
    - Wrong: separate lines for "enrolled on the 15th", "latest version per claim", "threshold 100,000", "12 months against 12". Those are inside the pages.
    - Its own line only: where this project departs from the pages, or picks between options the pages leave open.
  - Rests on a project log row: cite it, `(P1)`.
  - Who set it: `(<name>, <date>)`; the user with no name: `(the requester, <date>)`; relayed with no name: ask once, else `(who: not given)`.
  - Unconfirmed: ends `(assumed)`.
  - A threshold or filter: only when it ends up in a kept table's column or a hand-out's figure. One line, rewritten in place.
  - A quick-check number: only inside the reason it explains.
  - What an output leads with: `- lead with the like-for-like figure` (add `, because <reason>` only when one was given).
  - Not Choices: the request restated, how files are organised, a layout or order, a default nobody would do differently, scope.
- No P ids anywhere in the plan except inside Choices.
- `## Notes`, last, only once it has a line (`recording.md`, "Notes"). Takeaways and figures are not kept in the plan.

## Folders

Create only `inputs/`. Propose the fewest:

| Making | Folder |
| --- | --- |
| Report | `reports/` |
| Script | `analytics/` |
| Data asset; tables an output is filled from | `data/`; a data asset's scripts in `pipeline/` |
| Excel or other table handed out | `exports/` |
| Dashboard | `dashboard/` |
| Deck | `decks/` |
| Rerun: yes | `versions/` |

## Map

The `## Map` section of the project's `CLAUDE.md` (create the file as `# <plan title>` then the map; a file holding only an `Updates and documentation:` line keeps that line).

```markdown
## Map
- Project plan: [plan.md](plan.md)
- Project log: [project-log.md](project-log.md)
- Every file: [index.md](index.md)
- Workflow: [workflow.md](workflow.md)

| Folder or key file | Holds |
| --- | --- |
| `inputs/` | `sales.csv` from finance, 2026-11-18: sales 2025-01 to 2026-10 |
| `analytics/` | Scripts: the monthly analytics. Goal 1 |
| `exports/` | Excel hand-outs: sales, one row per month. Goal 1 |
```

- Lines above the table: each only once its file exists. A rerun project adds `- Latest version: <period>`.
- The order things are run in is not on the map: it is the Steps of `workflow.md` (the `workflow` skill), once the project has one.
- One row per folder: what it holds, in a line, and its goal. Each report, deck and dashboard folder gets its own, ending `Refresh: <one command or step>`.
- No row per script, table or export. `index.md` lists every file with what it is and, for a script, how to run it.
- A key file gets its own row: the project cannot be understood without it (the three scripts of a data flow, a model's training script). One row each, five in all at most; a sixth replaces one or stays in the index.
- A new folder gets its row when its first file is made.
- `inputs/` row: each file's source, date it came, the window it covers.
- Relative paths only.
- An output filled from a script: `Refresh: the <skill> skill, <page>.md`.
