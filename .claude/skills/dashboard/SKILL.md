---
name: dashboard
description: Make a new dashboard (tabs, filters and charts on live data) or change an existing one (a folder with dashboard.config.json), with every chart, table, hero card and text box copied from the design library by its id as a visual script, pointed at a section's rows and then edited. Also loading data, filters, the page frame, themes, swapping a visual, offline report files, hosting, converting older dashboards and saving a visual back to the library.
---

# Dashboard

A web page of tabs, sections and filters on tables of data. Python works out every figure; each section's visual script draws its rows.

## Folder

```
<dashboard>/
  dashboard.config.json        source line, python, server port, slow filters, library folder   edit
  PLAN.md                      who it is for, questions, tabs, sections                          edit
  Pipeline/sources.py          one line per input file                                           edit
  Pipeline/<table>.py          a table that needs preparing                                      edit
  Data/Current/                loaded tables                                                     never edit
  Analysis/<tab>.py            hand-written number functions                                     edit
  Src/Sections/index.js        tabs and section order                                            edit
  Src/Sections/sN_<name>.jsx   a section: meta (the numbers), headline, note, basis              edit
  Src/Sections/sN_<name>.visual.js   its visual script (chart, table, hero card or text box)     edit
  Src/Shell/frame.html         the page frame: shell + masthead, its words typed in              edit
  Src/Shell/masthead.visual.js the masthead's period box (file "meta"; any other frame box: Src/Shell/<name>.visual.js)  edit
  Src/Filters/<name>.filter.jsx   a filter: its header names column, label, type, place          edit
  Src/theme.css                the theme: a :root block from the library                         edit
  Src/custom.css               widths, spacing, chart height                                     edit
  Src/Controls/Library/        chips (CL-01), slow-filter dropdown (CL-05)                       edit
  Reports/<name>.json/.py      offline report files                                              edit
  Src/Lib, Src/Components, Src/Filters/*.js, Tools, Analysis/Shared   machinery                  never edit
```

## How it works

- A section's `meta` (table, x, y, agg ...) tells Python how to make its rows; they arrive filtered.
- Its `.visual.js` (`design-library/support/chart-scripts.md`) names `file` = the section id and the columns in its header, and returns an ECharts option, a draw function or HTML. It works out no figure.
- A text box is a section like any other: its `.visual.js` reads one row of figures and returns the sentences.
- Every filter change: new rows, the script runs again, the visual redraws.
- One pasted file per piece, its top saying where its data comes from: frame, period box, filters, theme, visuals.
- `Src/Lib/host-runtime.js` and `Src/host.css` are the library's; dev, build, export and check copy them in fresh. Never edit them.
- ECharts 6.1.0 (pinned in package.json).

## Rules

- Agree who it is for, the questions and the sections (one message, one yes) before building.
- Every visual starts from a library item (`--use <id>`) or a blank (`--own chart|html`); never from nothing.
- A section's title is its finding, a live sentence (`headline`), true under every filter. Switching words: `Src/Lib/words.js`.
- A chart has a bullet adding what the title does not; each tab opens with a summary (text section).
- Figures in words come from metrics, never typed. A visual takes every figure from a column.
- No chart empty or all zeros under any filter; at most 20 bars or 8 lines (`check` warns).
- Hover readouts name the thing, its value with units and the comparison: `npm run probe -- --hover-all`.
- No column names, codes or company names where readers see them.
- Never change the user's own files.
- Fix every `MANUAL:` line before showing the user.
- Pictures: `npm run shot -- <tab>`, once per tab changed, after all sections are in; twice at most; never filter states.
- Never build inside OneDrive or another synced folder.

## Read this

| To do this | Read |
| --- | --- |
| Make a new dashboard | `references/make-a-dashboard.md` |
| Load data, add filters | `references/add-data-and-filters.md` |
| Add a chart, table or hero card | `references/add-a-section.md` |
| Add a summary, findings list, callout or note beside a chart | `references/add-a-summary-or-note.md` |
| Change a section | `references/change-a-section.md` |
| A visual with no library item | `references/make-your-own-section.md` |
| Theme, frame (masthead, shell), widths, order | `references/change-theme-or-layout.md` |
| Swap a section's visual for another item | `references/change-a-section.md` |
| Offline report file | `references/export-an-offline-report.md` |
| Host it | `references/host-it.md` |
| Move notebooks, scripts or reports in | `references/port-existing-work.md` |
| Generated commentary | `references/add-generated-commentary.md` |
| Save a visual to the library | `references/save-a-visual-to-the-library.md` |
| Dev mode: labels, marks, source cards | `references/dev-mode.md` |
| An older dashboard (config title or filters, Themes/, Src/Shell/*.jsx, text templates, chart objects) | `references/older-dashboards.md` |
