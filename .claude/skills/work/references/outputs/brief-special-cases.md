# Brief: special cases

The brief's format and core rules: `build.md`, "The brief". Read this page only for:

- A report, deck or dashboard.
- A deck of more than 10 slides, or changes to several slides.
- A rerun project: a period's hand-outs, a new period, new inputs, one changed Choice.

## A report, deck or dashboard

- Its row names its skill and the reference pages the builder needs. A new report always gets `make-a-report.md`, `add-a-chart.md` and `change-a-section.md`.
- Words on a page state figures. A cause, an explanation or a start date goes on a page only when a project log row, a Notes line or the user gives it; say which in the row.
- Built from a project script: its Edits cell also names that script, "add only".
  - The builder may add a function that writes a table in the shape a chart needs.
  - It may not change the analysis.
  - No lookups beforehand about what shape a chart needs: the builder that needs the shape adds it.

### What it draws on

Any mix of these; ask which when the request does not say.

| Draws on | Taken from | Rule |
| --- | --- | --- |
| Figures | The project's script: its results block, or a table it writes to `data/` | The builder runs the script and writes the words from what it prints. A report its script rebuilds: same brief, its row after the script's |
| Notes | `plan.md`, `## Notes` | In words |
| What holds true | `project-log.md`: definitions, data basis, causes that hold across versions | In words |
| The plan | `plan.md`: goals, choices, scope, open questions | In the plan's words. A goal with no result yet is shown as planned, never as a result |
| What was done | The map, `index.md` (each script's first line), the plan's Choices | Steps taken, data used, checks made. A step with no file or line behind it is left out |
| A file handed over | The file itself, in `inputs/` or where it sits | A brief is enough (**No project**, below). Figures are filled from the file by the skill |

- This table is for the builder, not the page.
- A page's source note is one line: what data, what period, what was left out. `Comes from claims data, January to December 2026; denied claims left out.`
- No `P` ids, script or metric names or file paths on any page, for any reader.
- A new version compares with, at most, the period before it, from the script run for that period; an earlier version's hand-out is opened only when asked about it.
- A figure with no script, table or named source is not used.
- **Worked out or not.**
  - A sum, count or average by one column: the report, deck or dashboard does it itself.
  - Anything else (a ratio, growth against another period, two files joined): analysis first, its own row with a script; the output reads that script's table.
- **No project** (a file handed over, nothing else):
  - The output goes in the folder the session is open in, under the usual name (`reports/`, `decks/`), or where the user says; the file stays put.
  - No map, `index.md`, logs or `braincite.md`. Columns come from the user's words or one data lookup, given the file's folder.
  - It grows into ongoing work (a second output, a rerun, a script): offer a project plan then.

### Before the brief

- A report, dashboard or deck gets its own brief, or rows in its script's brief when the script rebuilds it.
- A new one, or a new addition to one: its purpose is agreed first (`interviews/deliverable.md`, "Purpose"). Its brief is written on that yes.
- **A new visual** the user picked: its row says "new visual" and names the skill's make-your-own page (`make-your-own-slide.md`, `make-your-own-section.md`) beside the usual pages (`build.md` asks about saving it).

## Decks: many slides

- **A deck of more than 10 slides** is split so workers can add slides side by side:
  - One row makes the empty deck first.
  - One row for every slide that needs a table from the script (the chart slides); that row alone edits the script, add only.
  - The other slides in one or more rows, grouped by storyline section.
  - Each row names the slide files it owns and adds each slide with `add --files-only`: the map is not touched and the deck is not rebuilt. It edits only its own slide files and takes no picture.
  - One last row, after them all, lists every new slide in `page-map.json` in storyline order, then builds the deck, runs its check and takes the one picture.
- **Changes to several slides of an existing deck:** rows by storyline section, each naming the slide files it owns and told `--no-build` (`change-a-slide.md`); one last row builds, checks and takes the one picture.
- Changes to one or two slides: one row, which builds.

## Rerun projects

- **Handing out a period's outputs:** one last row, `builder-haiku`, after the rows that make them, copies each file handed out (the report page, the deck, Excel exports) into `versions/<period>/` as `<name>-<period>.<ext>`.
  - The same version rerun, or a small change to the latest version's page: overwrites that version's copies.
  - An earlier version's copies are never changed.
- A small change to the latest version's page: the row that makes it also overwrites that version's copy.

### A new period

Also new inputs, or one changed Choice (`SKILL.md`). The period or change is stated above the table. "The run's row": the row that runs the project's script for the period. Rows, in order:

- A changed Choice: the row that changes the script, or the output the Choice touches, at its place in the run order.
- Corrected inputs for a rerun project: the run's row also runs each delivered period, the latest last, and reports whether its headline figure moved.
- An `in place` project: the run's row notes the old table's totals before rebuilding and gives them beside the new.
- The project has a `workflow.md` and nothing but the period or inputs changed: no brief; the `workflow` skill, "Run one".
- Else one row per step, in the run order: `workflow.md`'s Steps; none: from the plan and each script's `run:` in `index.md`.
- A rerun project: the copy row, last.
- The run's row also reports on each project log row with a Checked date: `checked: P2 holds`, or what it found.
