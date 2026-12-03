---
name: dashboard
description: Make a new dashboard (tabs, filters and charts on live data) or change an existing one (a folder with dashboard.config.json), with every chart, table, hero card and text box copied from the design library by its id as a visual script, pointed at a section's rows and then edited. Also loading data, filters, the page frame, themes, swapping a visual, offline report files, hosting, converting older dashboards and saving a visual back to the library.
---

# Dashboard

A web page of tabs, sections and filters on tables of data. Python works out every figure; each section's visual script draws its rows.

## Two forms

- **Plain** (every new dashboard): no npm, Python only. Has `app.js` and `sections/<id>/` folders. Read `references/plain-dashboard.md` first. Of this page: "The page map" (its keys), "Notes" and "Rules" apply, except where that page says otherwise; every `npm run ...` here is `python run.py ...` there.
- **npm** (has `Src/` and `package.json`): the rest of this page and its other reference pages.
- An npm-form dashboard into the plain form: `python run.py convert`, in `references/plain-dashboard.md`.

## Folder

```
<dashboard>/
  page-map.json                what is on the page and where: title, theme, frame, masthead, tabs with their sections in order, each filter's place   edit
  dashboard.config.json        source line, python, server port, slow filters                    edit
  PLAN.md                      who it is for, questions, tabs, sections                          edit
  Pipeline/sources.py          one line per input file                                           edit
  Pipeline/<table>.py          a table that needs preparing                                      edit
  Data/Current/                loaded tables                                                     never edit
  Analysis/<tab>.py            hand-written number functions                                     edit
  Src/Sections/sN_<name>.jsx   a section: meta (the numbers, its width), headline, note, basis   edit
  Src/Sections/sN_<name>.visual.js   its visual: one file (chart, table, hero card or text box), its css inside   edit
  Src/Shell/frame.html         the frame: `{{masthead}}`, `{{controls}}` (the dashboard's filters), `{{sections}}`, `{{footer}}` (its `.css` beside it; the starter's own tab row has a `.js`)   rarely
  Src/Shell/masthead.html      the page top: `{{title}}`, `{{description}}`, `{{prepared_by}}`, `{{date}}`, `{{logo}}`, `{{period}}` (its `.css` beside it)   rarely
  Src/Shell/nav.html, nav.css  the tabs: across the top or a rail down the side (only after `npm run nav`)   rarely
  Src/Shell/masthead.visual.js the masthead's period box (file "meta"; any other masthead box: Src/Shell/<name>.visual.js)  edit
  Src/Filters/<name>.filter.jsx   a filter: its header names column, label, type                 edit
  Src/theme.css                the theme, copied from the library                                edit
  Src/fonts.css, card-frame.css   font set, hero-card frame (only after `npm run fonts`, `card-frame`)   rarely
  Src/custom.css               widths, spacing, chart height                                     edit
  Src/Motion/<name>.js         a motion (only after `npm run motion`)                            rarely
  Src/Controls/Library/        chips (CL-01), slow-filter dropdown (CL-05)                       edit
  Reports/<name>.json/.py      offline report files                                              edit
  Exports/                     offline HTML files                                                never edit
  Src/Sections/index.js, Src/App.jsx, Src/main.jsx, Src/Lib, Src/Components, Src/Controls/*.jsx, Src/Dev, Src/Filters/*.js, Src/*.css but the ones above, Tools, Analysis/Shared   machinery   never edit
```

## The page map

What is on the dashboard, and where. Move, drop, retitle: edit it. Never a section, a filter or the frame.

```json
{
  "title": "Claims watch",
  "description": "", "prepared_by": "", "date": "", "logo": "",
  "theme": "Src/theme.css",
  "frame": "Src/Shell/frame.html",
  "masthead": "Src/Shell/masthead.html",
  "filters": { "lob": "dashboard", "region": "tab:detail", "status": "section:s5_top_claimants" },
  "tabs": [
    { "id": "overview", "label": "Overview", "sections": ["s1_summary", "s2_paid_by_month"] },
    { "id": "detail", "label": "Detail", "sections": ["s3_detail_summary", ["s4_paid_by_type:2", "s5_top_claimants:1"]] }
  ]
}
```

- `tabs`: left to right. Each tab's `sections`: top to bottom, by section id. A section's file holds no tab.
- Rows: a nested list is one row, its sections side by side, left to right. `"id:N"` is a width share (`:2` and `:1` = two thirds, one third); no number = equal. Any count per row; a one-entry row is fine; a row inside a row is an error.
- Row shapes: cards across `["s2_total", "s3_claims", "s4_members"]`; two equal `["s5_a", "s6_b"]`; wide plus narrow `["s7_trend:2", "s8_table:1"]`.
- In a row the shares win over `meta` size. A plain id outside a row: its `meta` size, as before. Narrow window, print: a row stacks to one column. The offline export keeps rows. In a row the visuals start level and the cards share one height.
- `"no_title": ["s2_total", "s3_claims"]` (top level, beside `tabs`): those sections show no headline (a hero card that repeats it). In a row or alone. Kept for dev mode, screen readers and the export. A name with no section: `npm run check` error. In a row the visuals start level and the cards share one height.
- Other placement: `Src/custom.css`. Hooks: `[data-section="s7_trend"]` (every section), `[data-row]` (every row; `data-row="<tab id>:<position>"`), the row's columns `--row-cols`. E.g. `[data-row="overview:2"] { --row-cols: 1fr 3fr; }`. Theme tokens only.
- Move: move the line, within a tab or to another tab's list. Drop: delete the line (files stay; `npm run status` names unlisted sections). New tab: add a `{ "id", "label", "sections" }` entry. `new-section` writes the line.
- `nav`: `"nav": "Src/Shell/nav.html"` (its `.css` beside it): how the tabs look. `npm run nav -- NV-01` (across the top) or `NV-02` (a rail down the side) copies it. No line: the starter's own tab row.
- `motion` (optional): `{ "s2_paid_by_month": "grow" }`: section, then the motion. The file `Src/Motion/<name>.js`, copied by `npm run motion -- <MO id>`. Plays once; a filter change does not replay it. Motions: draw-in, grow, count-up, focus (`{ "kind": "focus", "on": "West" }`). A motion never brings a chart.
- `filters`: filter name, then `"dashboard"` (under the masthead), `"tab:<tab id>"` (top of that tab) or `"section:<section id>"` (that section's header). `new-filter` writes the line.
- `title`, `description`, `prepared_by`, `date`, `logo`: masthead words. Empty: closes up.
- `theme`, `frame`, `masthead`: this dashboard's own copies. Line 1 names the library item. `npm run theme`, `shell` (SH-01 only), `masthead` and `nav` copy a library piece; the map names the copied file.
- `fonts` (optional): `"fonts": "Src/fonts.css"`, the font set for the whole dashboard. `npm run fonts -- <FS id>` copies it and writes the line. No line: the theme's fonts.
- `card_frame` (optional): `"card_frame": "Src/card-frame.css"`, the outside of every hero card. `npm run card-frame -- <CF id>` copies it and writes the line. No line: the standard card. One section's card in another frame: `"card_frames": { "s1_summary": "Src/card-frame-editorial.css" }` (`npm run card-frame -- <CF id> --in s1_summary`).
- A hero card never sets a font, a border, a fill or a text size: change the font set or the frame.
- `npm run check` errors: a listed name with no file, a section listed twice, a filter file with no place, a `{{...}}` unfilled, a share that is not a positive whole number, a row inside a row.
- Width: in a row, `:N`; outside one, the section's `meta` (`size: 'half'`).
- Parallel workers: `new-section ... --files-only` (map untouched); whoever assigned the sections lists them in the map, then `check`.

## Notes

`commentary.json`, at the dashboard root: human-written notes that may need changing. Made when the first is needed.

```json
[ { "id": "C1", "commentary": "Professional claims drove most of the rise.", "source": "Trend review with finance, November 2026" } ]
```

- Show one: `[[C1]]` as a line of a section's `note` (in its `.jsx`), or among a text section's sentences.
- Words only. A figure goes in a `{metric|format}` sentence beside it, never in a note. A sentence with both: split it, the figure sentence in the section, the judgement as a note.
- `source`: who said it and when, or the script that showed it. One line. Not shown to the reader.
- Shown under every filter. Words that must change with a filter: generated commentary (`dashboard-commentary` skill).
- One file with generated commentary: a generated item carries `filters` and `generated`; a note carries neither. Ids never repeat between the two.
- Never type a note's words into a `.jsx` or a `.visual.js`.
- Not a note: a label, an axis name, a definition, a basis line, a sentence built from figures.
- `npm run check`: an id with no note (error); a note nothing shows, a `{...}` in a note (warnings).
- Dev mode: marked as written; hover shows `C1: <source>`; a click edits `commentary.json`.

## How it works

- A section's `meta` (table, x, y, agg ...) tells Python how to make its rows; they arrive filtered.
- Its `.visual.js` (`design-library/support/chart-scripts.md`) names `file` = the section id and the columns in its header, and returns an ECharts option, a draw function or HTML. It works out no figure.
- A text box is a section like any other: its `.visual.js` reads one row of figures and returns the sentences.
- Every filter change: new rows, the script runs again, the visual redraws.
- One small file per piece (frame, masthead, nav, period box, each filter, theme, each visual), its top saying what it was copied from and, where it shows data, where the data comes from. The map says where each piece sits. A project never links to the library: pieces are copied in.
- `Src/Lib/host-runtime.js` and `Src/host.css` (shared drawing code and styles): copied from the library once, when the dashboard is made. Never edit them. Dev, build, export and check read nothing from the library: a library change never reaches a built dashboard.
- `npm run update-library`: replaces them with the library's and says what changed. Only when asked, or when `new-section` says the dashboard's shared files are older than the library's and the new visual does not draw right.
- ECharts 6.1.0 (pinned in package.json).

## Rules

- Agree who it is for, the questions and the sections (one message, one yes) before building.
- Every visual starts from a library item (`--use <id>`) or a blank (`--own chart|html`); never from nothing.
- Picking a visual to add:
  - Named: use it.
  - One or two, not named: builder picks from the type's index page. Reports the pick and the runner-up.
  - Wrong pick: swap.
  - Subject unclear: ask what it shows.
  - Three or more, or a new dashboard: `design-advisor`.
  - Own design: only when asked, or nothing fits.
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

- A new dashboard, or any plain-form dashboard: everything is in `references/plain-dashboard.md`. Of the pages below, only these also apply to it: `add-a-summary-or-note.md` (which text items), `make-your-own-section.md` (how a visual is written), `save-a-visual-to-the-library.md`, `add-generated-commentary.md`.
- The table below: npm-form dashboards.

| To do this | Read |
| --- | --- |
| Move or drop a section, add or reorder tabs, move a filter, change the title or the masthead's words | `page-map.json` ("The page map", above); then `npm run check` |
| Make a new dashboard | `references/make-a-dashboard.md` |
| Load data, add filters | `references/add-data-and-filters.md` |
| Add a chart, table or hero card | `references/add-a-section.md` |
| Add a summary, findings list, callout or note beside a chart | `references/add-a-summary-or-note.md` |
| Change a section | `references/change-a-section.md` |
| A visual with no library item | `references/make-your-own-section.md` |
| Another theme, frame, tab look (nav) or masthead; widths, spacing | `references/change-theme-or-layout.md` |
| Swap a section's visual for another item | `references/change-a-section.md` |
| Offline report file | `references/export-an-offline-report.md` |
| Host it | `references/host-it.md` |
| Move notebooks, scripts or reports in | `references/port-existing-work.md` |
| Generated commentary | `references/add-generated-commentary.md` |
| Save a visual to the library | `references/save-a-visual-to-the-library.md` |
| Dev mode: labels, marks, source cards | `references/dev-mode.md` |
| An older dashboard (no `page-map.json`, `tab:` in a section's meta, `place` in a filter, config title or filters, Themes/, Src/Shell/*.jsx, text templates, chart objects) | `references/older-dashboards.md` |
