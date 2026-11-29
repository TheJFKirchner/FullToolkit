---
name: reports
description: Build, change or rerun a report - a one-file HTML readout whose sections each hold a calculation, a chart, table, hero card or animation copied from the design library, and words whose figures come from the data. Use for "write it up", "make a report on ...", a change to a report, a rerun on new data, or a report table out to Excel. Not for answering a question of the data without a report, and not for standing weekly or monthly views; that is a dashboard.
---

# Reports

Builds a report: a single HTML page with a headline answer, then one to a few sections, each proving one point with one visual taken from the design library.

## A finished report folder

```
reports/claims-review/
  report.py              the brief, the sources, the answer and the order of sections   edit
  sections/s1_<name>.py  one section: its calculation, wiring, words and copied visual  edit
  sections/_shared.py    thresholds and helpers shared by the sections                  edit
  controls/<name>.html   a reader input copied from the library (add-control)           edit
  texts/<name>.html      a summary or note copied from the library (add-text)           edit
  page.html              the page: theme, masthead and shell (copied from the library),
                         spacing settings, library runtime                              edit the settings only
  run.py                 the tool that builds the report                                never edit
  claims-review.html     the report itself, rebuilt every time                          never edit
```

## How it works

1. Pick a visual from the design library (its lists of charts, tables, hero cards and animations).
2. Copy it into the report: the tool writes one section file holding the visual and a calculation.
3. Point it at the data: the section's wiring says which column fills which part of the visual.
4. Edit that one file to change words, series, axes, formats or colours.
5. Build the report; when every section is in, look at its one screenshot. Data changes need no edits, only a rebuild.
6. A visual you like can be saved back to the library.

## Where reports go

- By default in `reports/<name>/` under the folder the work starts from.
- A project's map (the `## Map` section the work skill writes into a project's `CLAUDE.md`) may name a reports folder; that overrides the default. A project without a map works fine.

## Rules

- Every figure in the text is a placeholder filled from the data; a typed number is flagged.
- Every figure comes from data, never from memory. A section's source note (its basis line) is one simple line: what data, what period, what was left out ("Comes from claims data, January to December 2026; denied claims left out"). One note covers a whole table or set of figures, never one per figure or cell. No finding numbers, log ids, script names or file paths go on a page. A figure with no source is not used.
- A section's TITLE states its finding with a figure or a value from the data, and a section with a visual has BULLETS or a note; the build warns otherwise (a warning, to judge, not a stop).
- The build also warns on wording from the library's list (long dashes, filler phrases, unfilled text); "check this is supported" lines name words such as "significant" that need evidence.
- One visual per section, with one purpose: a result, part of the plan, a step of the work, or a view of a file someone handed over.
- No column names, codes or company names where the reader sees them.
- Never edit `run.py`.
- Pictures: `python run.py shot` (written to the temporary folder, never the report folder), once, after all the sections are in. Twice at most. It uses Chrome, then Edge; `check: page error` and `check: failed request` lines are things to fix.

## To do this | Read this

| To do this | Read this |
| --- | --- |
| Start a new report | `references/make-a-report.md` |
| Add a chart, table or hero card | `references/add-a-chart.md` |
| Add an animation | `references/add-an-animation.md` |
| Change a section (words, series, axes, formats) | `references/change-a-section.md` |
| Draw a visual the library does not have | `references/make-your-own-section.md` |
| Change the theme, the page top (masthead), the frame (one column, side menu, tabs), spacing or where a visual sits | `references/change-theme-or-layout.md` |
| Add an executive summary, a findings list, a callout or a note beside a chart | `references/add-a-summary-or-note.md` |
| Add a reader input (dropdown, switch, search) that shows or hides parts of the page | `references/add-a-control.md` |
| Open a report in dev mode: labels, marked text, reword by clicking | `references/dev-mode.md` |
| Rebuild with new data | `references/rerun-with-new-data.md` |
| Finalize a report: write its production guide | `references/finalize-a-report.md` |
| Get a section's numbers out (CSV, Excel) | `references/get-numbers-out.md` |
| Save a visual to the design library | `references/save-a-visual-to-the-library.md` |
| Send it as one file that opens with no internet | The `offline-html` skill: `pack` on the report's `.html`; send the `-offline.html` copy |
