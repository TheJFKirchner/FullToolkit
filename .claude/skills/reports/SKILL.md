---
name: reports
description: Build, change or rerun a report - a one-file HTML readout whose sections each hold a calculation, a chart, table, hero card or animation copied from the design library as a visual script, and words whose figures come from the data. Use for "write it up", "make a report on ...", a change to a report, a rerun on new data, or a report table out to Excel. Not for answering a question of the data without a report, and not for standing weekly or monthly views; that is a dashboard.
---

# Reports

A single HTML page: a headline answer, then a few sections, each proving one point with one visual from the design library.

## A report folder

```
reports/claims-review/
  page-map.json               what is on the page and where: title, theme, frame, masthead, controls, sections, texts   edit
  report.py                   brief, sources, answer                             edit
  sections/sN_<name>.py       a section's calculation and words                  edit
  sections/sN_<name>.visual.js  its visual: rows and columns at the top, then the script (a second box: .visual-2.js)   edit
  sections/sN_<name>.frame.html  only with a library layout round the visual: the layout's markup and words   edit the words
  sections/_shared.py         thresholds and helpers the sections share          edit
  texts/<name>.visual.js      a summary or note: one row of figures at the top, its sentences below (add-text)   edit
  texts/<name>.css            that text's own styles                             edit
  controls/<name>.html        a reader input: its options (add-control)          edit
  controls/<name>.js          what each value shows (`const shows`) at the top, then its script   edit the top
  controls/<name>.css         that control's own styles                          edit
  page/theme.css              the theme                                          edit
  page/settings.css           spacing, widths, the report's own look             edit
  page/frame.html             the frame: `{{masthead}}`, `{{controls}}`, `{{sections}}`, `{{footer}}` (its own .css and .js beside it; the answer box opens the sections)   rarely
  page/masthead.html          the page top: `{{title}}`, `{{description}}`, `{{prepared_by}}`, `{{date}}`, `{{logo}}`, `{{period}}` (its own .css beside it)   rarely
  page/masthead.visual.js     the masthead's period box, when it reads the data (any other masthead box: page/masthead.<spot>.visual.js)   edit
  host-runtime.js, host.css, host-motion.js   the shared drawing code and styles; copied from the library once, when the report is made   never edit
  run.py                      the tool                                          never edit
  claims-review.html          the report, rebuilt every time                    never edit
```

## The page map

What is on the page, and where. Move, drop, retitle: edit it. Never a long file.

```json
{
  "title": "Paid claims by month and claim type",
  "description": "", "prepared_by": "", "date": "", "logo": "",
  "theme": "page/theme.css",
  "frame": "page/frame.html",
  "masthead": "page/masthead.html",
  "controls": { "view": "masthead", "region": "s3_table" },
  "sections": ["text: summary", "s1_paid_by_month", "s2_paid_by_type", "text: notes", "s3_table"],
  "inside": { "caveat": "s3_table", "aside": "s2_paid_by_type" }
}
```

- `sections`: page order, top to bottom. A section: its file id. `"text: <name>"`: a full-width text box there. A summary listed first: under the masthead, in the answer box's place.
- Move: move the line. Drop: delete the line, and its name from any control's `shows` and any `inside` line (files stay; `python run.py list` names unlisted files). Add commands write the line.
- `inside`: a text box within a section: text name, then section.
- `text_kinds`: written by `add-text` (summary, beside, plain). Leave it.
- `controls`: control name, then `"masthead"` or a section id.
- `title`, `description`, `prepared_by`, `date`, `logo`: masthead words, filled every build. Empty: closes up. `title` is also the page's `<title>`.
- `theme`, `frame`, `masthead`: this report's own copies, in `page/`. Line 1 names the library item. Only the `theme`, `shell` and `masthead` commands take a library id; the map names the copied file.
- `fonts` (optional): `"fonts": "page/fonts.css"`, the font set for the whole page: headings and big figures, labels and text, aligned figures. `python run.py fonts <FS id>` copies it and writes the line. No line: the theme's fonts.
- `card_frame` (optional): `"card_frame": "page/card-frame.css"`, the outside of every hero card. `python run.py card-frame <CF id>` copies it and writes the line. No line: the standard card. One card in another frame: `"card_frames": { "s2_total": "page/card-frame-editorial.css" }` (`card-frame <CF id> --in s2_total`).
- A hero card's script and css never set a font, a border, a fill or a text size: change the font set or the frame.
- A listed name with no file, or a `{{...}}` unfilled: the build stops and names it.

## How it works

- Python (the section's calculation) works out every figure and returns a chart-ready table and metrics.
- The visual script reads that table's rows and returns an ECharts option, a draw function or HTML. It works out nothing a reader reads.
- Its top names where its rows come from: a table the calculation returns, `"<section id>::<table>"`, `"<section id>::metrics"` (one row), or a data file. Text boxes and the masthead's period box are visual scripts too.
- A control's own `.js` lists what each value shows (`const shows`).
- The build fills the frame's `{{...}}` places from the map: masthead, controls, then each section and text in the map's order.
- `python run.py report` puts each script and its rows into the page; the runtime draws them. No Node needed to build.
- Data changes need no edits, only a rebuild.
- A build reads nothing from the design library: every piece is this report's own copy, the shared files included. A library change never reaches a built report.
- `python run.py update-library`: replaces the shared files with the library's and says what changed. Only when asked, or when an add command says the report's shared files are older than the library's and the new item does not draw right.

## Notes

`commentary.json`, in the report folder: human-written notes that may need changing. Made when the first is needed.

```json
[ { "id": "C1", "commentary": "Professional claims drove most of the rise.", "source": "Trend review with finance, November 2026" } ]
```

- Show one: `[[C1]]` where a bullet or sentence goes (a section's `BULLETS`, a text box's sentences).
- Words only. A figure goes in a `{metric}` sentence beside it, never in a note. A sentence with both: split it, the figure sentence in the section, the judgement as a note.
- `source`: who said it and when, or the script that showed it. One line. Not shown to the reader.
- Never type a note's words into a `.py` or a `.visual.js`.
- Not a note: a label, an axis name, a definition, a basis line, a sentence built from figures.
- `check:` an id with no note; a note nothing shows; a `{...}` in a note.
- Dev mode: marked as written; hover shows `C1: <source>`; a click edits `commentary.json`.

## Where reports go

- `reports/<name>/` under the folder the work starts from, unless the project's map (`## Map` in its `CLAUDE.md`) names another folder.

## Rules

- Every figure in a section's words is a `{metric}` placeholder; in a text box, a `${...}` from its header's columns. A typed number is flagged.
- Every figure comes from data. A basis line is one line: what data, what period, what was left out. No log ids, script names or file paths on a page.
- A TITLE states the finding with a figure or a value from the data; a section with a visual has BULLETS or a note (a warning, not a stop).
- One visual per section, one purpose.
- Picking a visual to add:
  - Named: use it.
  - One or two, not named: builder picks from the type's index page. Reports the pick and the runner-up.
  - Wrong pick: swap.
  - Subject unclear: ask what it shows.
  - Three or more, or a new report: `design-advisor`.
  - Own design: only when asked, or nothing fits.
- No column names, codes or company names where the reader sees them.
- Never edit `run.py` or `host-runtime.js`.
- Pictures: `python run.py shot` (temporary folder), once after all sections are in; twice at most. `check: page error`, `check: failed request` and the visuals' run checks are things to fix.
- An old-form report stops the build and names `convert`: no `page-map.json`; a `page.html`; `SECTIONS`, `CONTROLS` or `TEXTS` in `report.py`; `FRAME` in a section's `.py`; CHART, HTML or SLOTS in a section's `.py`; `texts/*.html`; `TITLE`, `DESCRIPTION`, `PREPARED_BY`, `DATE`, `PERIOD` or `LOGO` in `report.py`; `WHEN` in a section or `data-when` in a visual.
- To convert: copy `<this skill>/template/run.py` over it, then `python run.py convert` (needs Node for sections). It writes `page-map.json` and `page/`. Asked for a small change to an old-form report: say it needs converting first, then convert. Replaced parts go to `*.visual.old.txt` (redo hand edits, then delete it).

## To do this | Read this

| To do this | Read this |
| --- | --- |
| Move or drop a section, text or control; change the title or the masthead's words | `page-map.json` ("The page map", above); then `python run.py report` |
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
