# Add a section

Goes with `report-basics.md` and `<lib>/support/topics.md`.

## A new report

1. Copy the folder `<skill>/starter-report/` to `reports/<name>/`. It is the tool with empty settings: no data, no sections.
2. The data: fill `TABLES` in `load.py` (`report-basics.md`, "The data"). `python run.py status` lists each loaded table's columns, kinds and ranges.
3. `page-map.json`: the title, and the `purpose` lines from your brief, word for word.
4. `report.py`: the question, the reader. `ANSWER` once the sections are in.
5. The topics, tables and section ids: yours to name, unless your brief names them.

- Folders the starter does not have, made when first needed: `calculations/`, `words/`, `visuals/`, `texts/`, `prepare/`.

## Design the section

Start from the section's purpose line. Its job decides its form.

| The section's job | Form |
| --- | --- |
| Open the report | A summary: the answer and its three findings |
| One number matters | A hero card |
| A few numbers side by side | Hero cards in one row |
| A trend over time | A line by month; the headline says the turn |
| A ranking or a split | Bars, largest first |
| One group against the rest | Bars, one kept in colour |
| The detail behind a claim | A table, the rest folded into "Other" |
| A caveat on the data | A callout note in or after its section |

- Every section proves one point with one visual. Its headline is the finding, with a figure.
- The report opens with its answer, then goes from the widest view to the detail.
- Vary the form. Never the same form three sections running.
- No movement unless the brief asks for it.
- Never: a chart with more than 20 bars or 8 lines, a decorative line or bar, a figure with no label.

## A library piece

- Finding it and copying its code: the `design-plus` skill.
- A chart, table or hero card lands as the section's block ("Its picture"), with `const file = "rows";` and your `// note:` lines in place of its `// Use for` line.
- Then: its entry in `words/<topic>.json` (headline, note, basis); the map: the id in `sections`, `"<id>": "<topic>.<table>"` under `draws`; `python run.py report`, then `status`.
- A hero card: its table returns one row per tile.
- A map chart: also copy `<lib>/support/maps/<map>.js` to `maps/`.
- A summary or a note (LY-10 to LY-15): its file to `texts/<name>.visual.js`. `file`: one row of figures, usually a table's (`"paid.by_type::figures"`). Rewrite every sentence; figures only through `${h.format(h.first(rows, figure), format)}`. The map: `"text: <name>"` in `sections`, or `"inside": { "<name>": "<section>" }`.
- A summary: one per page, first in `sections`; then empty the `ANSWER` headline in `report.py`. `text_kinds` in the map: the first build writes its guess; correct it there.
- Nothing fits, or the brief asks for the report's own: "Your own visual", below.

## Its table

- Named `<topic>.<table>`. Your brief names one: that one. Otherwise yours: a table the topic already has before a new one.
- In the topic's `TABLES` already: draw it. A column or figure it lacks: add it there. Never a second table for the same rows.
- Not there: add its function to `calculations/<topic>.py` and its name to `TABLES` (`<lib>/support/topics.md`, "Tables").
- No file for the topic yet: make `calculations/<topic>.py`, `words/<topic>.json` and `visuals/<topic>.visual.js`.

## Its picture

- A block under the section's id in `visuals/<topic>.visual.js`, at the end of the file. Never a file for one section.
- Your brief names a library piece: copy that piece, always.
- It names none, and the file already holds the picture wanted on other columns: a `same as` block (`<lib>/support/topics.md`, "The same picture on other columns").

## Your own visual

- Its block in `visuals/<topic>.visual.js`: the marker line, line 1 `// own`, then `// note:` lines, the header consts and one `export default (rows, h) => ...`.
- The body returns one of: an ECharts option (echarts.apache.org/en/option.html); a draw function `(el) => { ... }` with a `// loads: <url>` line for its library; HTML from `` h.html`...` `` with the kit classes (`lib-panel`, `lib-cards`, `lib-card`, `lib-lab`, `lib-big`, `lib-table`).
- Helpers: `h.fmt(format)`, `h.format(v, spec)`, `h.title(column)`, `h.first(rows, column)`, `h.unique(rows, column)`, `h.theme`. More, and the number formats and style classes: the `design-plus` skill's `references/writing-a-picture.md`.
- A reference line, an average, a share: a column its table returns, named in the header (`const reference = "overall";`).
- No tooltip (the runtime adds it). No figure typed in the script's text.
