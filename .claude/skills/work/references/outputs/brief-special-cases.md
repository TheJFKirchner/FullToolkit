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

### Steps, in this order

A report, dashboard or deck gets its own brief, or rows in its script's brief when the script rebuilds it.

1. Load its skill.
2. **Storyline.** Show the user, then wait for their yes:
   - Who it is for, the one message, and the sections.
   - Each section: its purpose, how many slides or visuals.
   - Each slide or visual: its purpose and what it draws on (the table above).
   - Each slide or visual: what it is expected to state, a sentence with its figure left open ("the Southeast trends above national, by how much").
   - A report or dashboard: the summary each page or tab opens with.
   - A piece planned without findings is built without them. No chart types yet.
3. **Advisor.** Send `design-advisor` the agreed storyline and the data fields on hand, table by table; for each field that could become a filter, roughly how many values it holds (from `index.md`, the plan or one data lookup).
4. **Visuals.** Show the user, in this order, and wait for their answer:
   - One line per slide or visual with the recommended library item.
   - Each "You could also" option, as a choice to take or leave. Never build one unasked, and never drop one because the recommendation looks good enough.
   - The "Words" lines: the summary and note items that would suit, for the user to pick.
   - The "Linking" lines: each control with the field it would use and the visuals it would change, and for a report or dashboard the mastheads and nav (tabs or rail) that would suit, and any motion. The user picks which controls, which masthead and nav, and which visuals go on which page or tab; the advisor does not decide that.
   - Each "We do not have" line for a slide or section in the agreed storyline, with its starting point. Always show those. One for a visual nobody asked for: leave it out. The user picks per line: the starting point as it is, or a new visual built from it.
5. A dashboard: its plan (`dashboard-plan.md`), shown with the brief.
6. The brief (`build.md`, "The brief"), on their yes.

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

- A changed Choice: the row that changes the script, or the output the Choice touches, at its place in the Refresh order.
- Corrected inputs for a rerun project: the run's row also runs each delivered period, the latest last, and reports whether its headline figure moved.
- An `in place` project: the run's row notes the old table's totals before rebuilding and gives them beside the new.
- One row per step of the map's Refresh order.
- A rerun project: the copy row, last.
- The run's row also reports on each project log row with a Checked date: `checked: P2 holds`, or what it found.
