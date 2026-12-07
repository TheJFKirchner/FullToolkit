---
name: reports
description: Build, change or rerun a report - a one-file HTML readout whose sections each hold a calculation, a chart, table or hero card copied from the design library as one visual file, and words whose figures come from the data. Use for "write it up", "make a report on ...", a change to a report, or a rerun on new data. Not for an Excel hand-out (that is excel-work), not for answering a question of the data without a report, and not for standing weekly or monthly views; that is a dashboard.
---

# Reports

A single HTML page: a headline answer, then a few sections, each proving one point with one visual from the design library.

## A report folder

```
reports/claims-review/
  page-map.json               the page: title, theme, fonts, frame, masthead, tabs, nav, controls, sections, motion   edit
  report.py                   brief, sources, answer                             edit
  sections/sN_<name>.py       a section's calculation and words                  edit
  sections/sN_<name>.visual.js  its visual, one file: rows and columns at the top, its own css inside, then the script (a second box: .visual-2.js)   edit
  sections/_shared.py         thresholds and helpers the sections share          edit
  texts/<name>.visual.js      a summary or note: one row of figures at the top, its sentences below (add-text)   edit
  texts/<name>.css            that text's own styles, if it has any              edit
  controls/<kind>.js          a kind of reader input (dropdown, buttons, show-hide): one file per kind (markup, styles, script), reads its options from the map   rarely
  motion/<name>.js            a motion (draw-in, grow, count-up, focus); one file per motion   never edit
  page/theme.css              the theme                                          edit
  page/fonts.css              the font set, with its licence files               rarely
  page/settings.css           spacing, widths, the report's own look             edit
  page/frame.html             the frame: `{{masthead}}`, `{{controls}}`, `{{sections}}`, `{{footer}}` (its own .css and .js beside it; the answer box opens the sections)   rarely
  page/masthead.html          the page top: `{{title}}`, `{{description}}`, `{{prepared_by}}`, `{{date}}`, `{{logo}}`, `{{period}}` (its own .css beside it)   rarely
  page/nav.js                 the tabs: across the top or a rail down the side (markup, styles, script in one file); only with `tabs`   rarely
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
  "controls": [ { "kind": "show-hide", "label": "detail", "place": "s3_table", "shows": ["s3_table.body"] } ],
  "sections": ["text: summary", "s1_paid_by_month", "s2_paid_by_type", "text: notes", "s3_table"],
  "inside": { "caveat": "s3_table", "aside": "s2_paid_by_type" }
}
```

- `sections`: page order, top to bottom. A section: its file id. `"text: <name>"`: a full-width text box there. A summary listed first: under the masthead, in the answer box's place.
- Rows: a nested list is one row, its entries side by side, left to right. `:N` after a name is a width share (N a positive whole number); none = equal. A plain name is full width. A `"text: <name>"` may sit in a row. Same form inside a tab's `sections`. Narrow window and print: a row stacks. A one-entry row is full width. A bad share or a row inside a row stops the build.
  - Cards across: `["s1_total", "s2_claims", "s3_members", "s4_denied"]`
  - Two equal: `["s5_east", "s6_west"]`
  - Wide plus narrow: `["s5_trend:2", "s6_table:1"]`
  - Custom placement: `page/settings.css`. Hooks: `data-section="<id>"` on each section and text, `data-row="<n>"` and `data-row-count="<k>"` on each row, `--row-cols` on a row. Example: `[data-row="2"] { align-items: stretch; }`
  - Add commands append a plain full-width line at the end; move it into a row by hand.
  - Undo a row: put the names back as plain lines.
  - A section's own `LAYOUT` in a row of 2+: `side` and `flip` stack text above visual; `above` and `below` are unchanged.
- `no_title`: a list of section ids that show no title and no number on the page (a hero card that repeats its title). Numbering skips it: titled sections read 01, 02 ... The title stays for dev mode and checks; "How this was made" lists it without a number; "In this report" leaves it out. An id with no section stops the build. In a row, visuals line up across the row (title and body rows are shared) and cards stretch to equal height.
- Move: move the line. Drop: delete the line, and its name from any control's `shows` and any `inside` line (files stay; `python run.py list` names unlisted files). Add commands write the line.
- `tabs` (optional): `[ { "label": "Paid", "sections": ["s1_paid_by_month", "s3_table"] }, { "label": "Denied", "sections": ["s2_denied"] } ]`. One tab per entry, in order. A section in no tab: above the tabs, always shown. No `tabs`: one page. Every tab section must also be in top-level `sections` (the build stops otherwise); that list sets the order.
- `nav`: `"nav": "page/nav.js"` (one file): how the tabs look. `python run.py nav <NV id>` copies it: tabs across the top, or a rail down the side. `tabs` with no `nav`: the build stops and names the command.
- Move a section to another tab: move its name. New tab: add an entry.
- `inside`: a text box within a section: text name, then section.
- `text_kinds`: written by `add-text` (summary, beside, plain). Leave it.
- `controls`: a list, one line per control: `{ "kind": "dropdown", "label": "Region", "place": "masthead", "options": { "East": ["s1_east"], "West": ["s2_west"] } }`.
  - `kind`: the file `controls/<kind>.js`. One per kind, however many controls use it. `python run.py control <CL id>` copies a kind.
  - `place`: `"masthead"` or a section id.
  - `options`: option, then what it shows: section ids, `<section>.body`, text names. An option shows what it lists and hides every other target the control names; `"All": []` hides everything, so an "all" option lists every target.
  - A section hidden in a row takes no space; the rest of the row fills it.
  - Show/hide: `{ "kind": "show-hide", "label": "detail table", "place": "s3_table", "shows": ["s3_table.body"], "start": "closed" }`.
  - Another look: copy `controls/<kind>.js` as `<kind>-2.js`, edit, `"kind": "<kind>-2"`.
  - Older reports (`<kind>.html`, `.css`, `.js`; `page/nav.html`): still build.
- `motion`: `{ "s1_paid_by_month": "draw-in" }`: section, then the motion. The file `motion/<name>.js`, copied by `python run.py motion <MO id>`. Motions: draw-in (lines), grow (bars), count-up (figures), focus (`{ "kind": "focus", "on": "West" }`).
- A control or a motion is never a new command or a new file per use: a line here.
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
- The build fills the frame's `{{...}}` places from the map: masthead, controls, then each section and text in the map's order.
- `python run.py report` puts each script and its rows into the page; the runtime draws them. No Node needed to build.
- Data changes need no edits, only a rebuild.
- A build reads nothing from the design library: every piece is this report's own copy, the shared files included. A library change never reaches a built report.
- `python run.py update-library`: replaces the shared files with the library's and says what changed. Only when asked, or when an add command says the report's shared files are older than the library's and the new item does not draw right.

## Commentary

- Written words that are not filled from the data: the `commentary` skill. Files `commentary-shell.json` and `commentary.json`, in the report folder.
- Show a piece: `[[C1]]` where a bullet or sentence goes (a section's `BULLETS`, a text box's sentences).
- A sentence with a figure and a judgement: split it. The figure sentence is a `{metric}` sentence in the section; the judgement is commentary.
- The build stops on an id with no item. It warns on an item nothing shows, and on a `{...}` in one.
- Dev mode: marked as written; hover shows `C1: <source>`; a click edits `commentary.json`.

## Where reports go

- `reports/<name>/` under the folder the work starts from, unless the project's map (`## Map` in its `CLAUDE.md`) names another folder.

- Handed out: opened here, or as one file that opens with no internet. A table wanted in Excel: the `excel-work` skill.
- A final report can carry a production guide.

## Before a new report or a change

- What is asked: the `work` skill's `references/interviews/deliverable.md`. No question list here: this page says what can be chosen.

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
  - Three or more, a large change, or a new report with many visuals: offer `design-advisor`. Optional; the user decides.
  - Own design: only when asked, or nothing fits.
- No column names, codes or company names where the reader sees them.
- Never edit `run.py` or `host-runtime.js`.
- Pictures: `python run.py shot` (temporary folder), once after all sections are in; twice at most. `check: page error`, `check: failed request` and the visuals' run checks are things to fix.
- An old-form report (no `page-map.json`, or words and pieces in `report.py` and the section files) stops the build and names `convert`.
- To convert: copy `<this skill>/template/run.py` over it, then `python run.py convert` (needs Node for sections). It writes `page-map.json` and `page/`. Asked for a small change to an old-form report: say it needs converting first, then convert. Replaced parts go to `*.visual.old.txt` (redo hand edits, then delete it).

## To do this | Read this

| To do this | Read this |
| --- | --- |
| Move or drop a section, text or control; change the title or the masthead's words | `page-map.json` ("The page map", above); then `python run.py report` |
| Start a new report | `references/make-a-report.md` |
| Add a chart, table or hero card | `references/add-a-chart.md` |
| Add a motion to a chart | `references/add-an-animation.md` |
| Change a section (words, columns, series, axes, formats), or swap its visual for another item | `references/change-a-section.md` |
| Draw a visual the library does not have | `references/make-your-own-section.md` |
| Change the theme, page top (masthead), tabs, spacing or where a visual sits | `references/change-theme-or-layout.md` |
| Add a summary, findings list, callout or note beside a chart | `references/add-a-summary-or-note.md` |
| Add a reader input that shows or hides parts of the page | `references/add-a-control.md` |
| Open a report in dev mode: labels, marked text, reword by clicking | `references/dev-mode.md` |
| Rebuild with new data | `references/rerun-with-new-data.md` |
| Finalize a report: its production guide | `references/finalize-a-report.md` |
| Get a section's numbers out (CSV; Excel is the `excel-work` skill) | `references/get-numbers-out.md` |
| Save a visual to the design library | `references/save-a-visual-to-the-library.md` |
| Send it as one file that opens with no internet | The `offline-html` skill: `pack` on the report's `.html` |
