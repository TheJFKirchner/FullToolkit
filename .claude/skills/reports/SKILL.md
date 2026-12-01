---
name: reports
description: Build, change or rerun a report - a one-file HTML readout whose sections each hold a calculation, a chart, table, hero card or animation copied from the design library as a visual script, and words whose figures come from the data. Use for "write it up", "make a report on ...", a change to a report, a rerun on new data, or a report table out to Excel. Not for answering a question of the data without a report, and not for standing weekly or monthly views; that is a dashboard.
---

# Reports

A single HTML page: a headline answer, then a few sections, each proving one point with one visual from the design library.

## A report folder

```
reports/claims-review/
  report.py                   brief, sources, answer, order of sections, places of controls and texts   edit
  sections/sN_<name>.py       a section's calculation and words                  edit
  sections/sN_<name>.visual.js  its visual: rows and columns at the top, then the script (a second box: .visual-2.js)   edit
  sections/_shared.py         thresholds and helpers the sections share          edit
  texts/<name>.visual.js      a summary or note: one row of figures at the top, its sentences below (add-text)   edit
  texts/<name>.css            that text's own styles                             edit
  controls/<name>.html        a reader input and its data-shows list (add-control)   edit
  page.html                   theme, masthead (its words typed here), shell, page settings   edit the words and settings
  masthead.visual.js          the masthead's period box, when it reads the data  edit
  host-runtime.js             draws the visuals; copied from the library at every build   never edit
  run.py                      the tool                                          never edit
  claims-review.html          the report, rebuilt every time                    never edit
```

## How it works

- Python (the section's calculation) works out every figure and returns a chart-ready table and metrics.
- The visual script reads that table's rows and returns an ECharts option, a draw function or HTML. It works out nothing a reader reads.
- Its top names where its rows come from: a table the calculation returns, `"<section id>::<table>"`, `"<section id>::metrics"` (one row), or a data file. Text boxes and the masthead's period box are visual scripts too.
- A control's own file lists what each value shows (`data-shows`).
- `python run.py report` puts each script and its rows into the page; the runtime draws them. No Node needed to build.
- Data changes need no edits, only a rebuild.

## Where reports go

- `reports/<name>/` under the folder the work starts from, unless the project's map (`## Map` in its `CLAUDE.md`) names another folder.

## Rules

- Every figure in a section's words is a `{metric}` placeholder; in a text box, a `${...}` from its header's columns. A typed number is flagged.
- Every figure comes from data. A basis line is one line: what data, what period, what was left out. No finding numbers, log ids, script names or file paths on a page.
- A TITLE states the finding with a figure or a value from the data; a section with a visual has BULLETS or a note (a warning, not a stop).
- One visual per section, one purpose.
- No column names, codes or company names where the reader sees them.
- Never edit `run.py` or `host-runtime.js`.
- Pictures: `python run.py shot` (temporary folder), once after all sections are in; twice at most. `check: page error`, `check: failed request` and the visuals' run checks are things to fix.
- An old-form report stops the build and names `convert`: CHART, HTML or SLOTS in a section's `.py`; `texts/*.html`; `TITLE`, `DESCRIPTION`, `PREPARED_BY`, `DATE`, `PERIOD` or `LOGO` in `report.py`; `WHEN` in a section or `data-when` in a visual.
- To convert: copy the template's `run.py` over it, then `python run.py convert` (needs Node for sections). Replaced parts go to `*.visual.old.txt` (redo hand edits, then delete it).

## To do this | Read this

| To do this | Read this |
| --- | --- |
| Start a new report | `references/make-a-report.md` |
| Add a chart, table or hero card | `references/add-a-chart.md` |
| Add an animation | `references/add-an-animation.md` |
| Change a section (words, columns, series, axes, formats), or swap its visual for another item | `references/change-a-section.md` |
| Draw a visual the library does not have | `references/make-your-own-section.md` |
| Change the theme, page top (masthead), frame, spacing, layout or where a visual sits | `references/change-theme-or-layout.md` |
| Add a summary, findings list, callout or note beside a chart | `references/add-a-summary-or-note.md` |
| Add a reader input that shows or hides parts of the page | `references/add-a-control.md` |
| Open a report in dev mode: labels, marked text, reword by clicking | `references/dev-mode.md` |
| Rebuild with new data | `references/rerun-with-new-data.md` |
| Finalize a report: its production guide | `references/finalize-a-report.md` |
| Get a section's numbers out (CSV, Excel) | `references/get-numbers-out.md` |
| Save a visual to the design library | `references/save-a-visual-to-the-library.md` |
| Send it as one file that opens with no internet | The `offline-html` skill: `pack` on the report's `.html` |
