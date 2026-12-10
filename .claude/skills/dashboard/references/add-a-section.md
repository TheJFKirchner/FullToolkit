# Add a section

Goes with `dashboard-basics.md` and `<lib>/support/topics.md`.

## A new dashboard

1. Copy the folder `<skill>/starter-plain/` to the project's dashboard folder. It is the tool with empty settings: no data, no sections.
2. The data: fill `TABLES` in `load.py`, and `TABLE` and `DATE_COLUMN` in `masthead.py`; then load (`dashboard-basics.md`, "The data"). `python run.py status` lists the loaded tables and their columns.
3. `page-map.json`: the title, the tabs, the filters, and the `purpose` lines from your brief, word for word. `dashboard.config.json`: `dataSource`, the source named under the page top.
4. Each filter kind's control (`dashboard-basics.md`, "Filters").
5. The topics, tables and section ids: yours to name, unless your brief names them.

- Folders the starter does not have, made when first needed: `calculations/`, `words/`, `visuals/`, `controls/`, `prepare/`.

## Design the section

Start from the section's purpose line. Its job decides its form.

| The section's job | Form |
| --- | --- |
| Open a tab | A summary band: three or four figures in one row (figure tiles, HC-15; with a sentence, LY-12), with `"hero"` under the map's `kind` |
| One number matters | A hero card |
| A trend over time | A line by month; the headline says the turn |
| A ranking or a split | Bars, largest first |
| One group against the rest | Bars, one kept in colour |
| The rows behind a figure | A table |
| A caveat on the data | A callout text box |

- Each tab opens with a summary, then goes from the widest view to the detail.
- A headline that holds under every filter. A section that cannot: its table ignores that filter.
- Figures and small charts side by side in a row; one wide chart alone.
- Vary the form down a tab. Never the same form three sections running.
- No movement unless the brief asks for it.
- Never: a chart with more than 20 bars or 8 lines, a decorative line or bar, a figure with no label.

## A library piece

- Finding it and copying its code: the `design-plus` skill.
- A chart, table, hero card or text box lands as the section's block ("Its picture"), with `const file = "rows";` and your `// note:` lines in place of its `// Use for` line.
- Then: its entry in `words/<topic>.json` (headline, note, basis); the map: the id in its tab's `sections`, `"<id>": "<topic>.<table>"` under `draws`; `python run.py check`, then `status`.
- A text box: its table returns one row of figures. Rewrite its sentences; figures stay `h.format(h.first(rows, figure), format)`.
- A chart with a `// loads:` line needs internet. A map chart: also copy `<lib>/support/maps/<map>.js` and its licence to `lib/maps/`.
- Nothing fits, or the brief asks for the dashboard's own: "Your own visual", below.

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

- Its block in `visuals/<topic>.visual.js`: the marker line, line 1 `// own`, then `// note:` lines.
- It needs a `const file = "rows";` line, one const per column the body reads, `const format`, and one `export default (rows, h) => ...`.
- The body returns one of: an ECharts option (echarts.apache.org/en/option.html); a draw function `(el) => { ... }` with a `// loads: <url>` line for its library; HTML from `` h.html`...` `` with the kit classes (`lib-panel`, `lib-cards`, `lib-card`, `lib-lab`, `lib-big`, `lib-table`).
- Helpers: `h.fmt(format)`, `h.format(v, spec)`, `h.title(column)`, `h.first(rows, column)`, `h.unique(rows, column)`, `h.theme`. More, and the number formats and style classes: the `design-plus` skill's `references/writing-a-picture.md`.
- A reference line, an average, a share: a column its table returns. The visual never works it out.
- No tooltip (the runtime adds it). No figure typed in the script's text.
