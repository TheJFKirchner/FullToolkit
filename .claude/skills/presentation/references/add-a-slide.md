# Add a slide

Goes with `deck-basics.md`.

## A new deck

1. Copy the folder `<skill>/starter-deck/` to `decks/<name>/`.
2. In `slides/page-map.json`: the title, and the `purpose` lines from your brief, word for word.
3. Build. The first build brings the drawing code into `support/engine/`.

## Data first

- A slide's table: `.csv` or `.json` in `data/`, one row per bar or point, 10,000 rows at most. Or a report table.
- The table or a column is missing and your brief does not cover it: the slide goes in with a `MANUAL:` line saying so.

## Design the slide

Start from the slide's purpose line. Its job decides its form.

| The slide's job | Form |
| --- | --- |
| One number matters | A big figure with a small label (a hero card) |
| A few numbers side by side | A row of figure cards |
| A trend over time | A line; the headline says the turn |
| One group against the rest | Bars, one kept in colour |
| A ranking or a split | Bars, largest first |
| The detail behind a claim | A table, the row that matters marked |
| Steps, a flow, before and after | Boxes joined by arrows, of the deck's own design; no figures |
| A claim, a question, an ask | One sentence, large |
| A new section | A divider slide |

- Every slide holds a visual, a figure or a diagram. A headline and bullets alone is the last resort.
- Beside a visual: three bullets at most.
- Vary the form. Never the same form three slides running.
- The same on every slide: where the headline sits, how chart labels look.
- Presented live: fewer words. Sent to be read: the words carry the argument.
- No movement unless the brief asks for it.
- Never: a decorative line or bar, centred body text, text shrunk to fit. Too much for one slide: two slides.

## Pick

- Named in the brief: use it.
- Not named: pick from the library's lists, `<lib>/support/index/` (`slides.md`, `charts.md`, `tables.md`, `hero-cards.md`, `animations.md`, `layout.md`). Report the pick and the runner-up.
- Nothing fits, or the brief asks for the deck's own: "Your own design", below.
- Two visuals on one slide: prefer two slides.

## A library chart, table, hero card or animated chart

1. Copy `<skill>/scripts/plain-slide.html` to `slides/<name>.html`. Set `id="<name>"` and `data-visual-file="<name>.visual.js"`.
2. Copy the piece, `<lib>/items/<type>/<id>-<name>.visual.js`, to `slides/<name>.visual.js`.
3. Fill it in (`deck-basics.md`, "A visual file").
4. Add `"<name>"` to `slides` in the map, in its place.
5. Write the words. Build, check.

## A library slide

A folder, `<lib>/items/slides/<id>-<name>/`.

1. `slide.html` to `slides/<name>.html`. Set its `id` to `<name>`. A `slide.css`: to `slides/<name>.css`.
2. Each `<spot>.visual.js` to `slides/<name>.visual.js` (a second: `<name>.visual-2.js`). Point each `data-visual-file` at its file.
3. Another library piece in a spot: copy that piece over the spot's file.
4. Fill in each visual. Then the map line, the words, build, check.

## A text box (LY-10 to LY-15)

1. Copy `<skill>/scripts/plain-text-slide.html` to `slides/<name>.html`. Set `id` and `data-visual-file`.
2. Copy `<lib>/items/layout/<id>-<name>/text.visual.js` to `slides/<name>.visual.js`.
3. Its table is one row of figures: in `data/`, or `reports/<report>::<section>::metrics`. Set `file`, `figure`, `figure_2` and their formats.
4. Rewrite its sentences in the script. Figures stay `h.format(h.first(rows, figure), format)`.
5. Note, map line, build, check.

## Your own design

### A slide with no visual (boxes, steps, a quote, a diagram)

- `slides/<name>.html`: a `<!-- note: ... -->` line, then `<section id="<name>">` holding a `headline` spot and your own markup. No `chart`, `table` or `figure` spot.
- A text slide (a headline and bullets): a `headline` spot and a `bullets` spot. No file to copy.
- Styles: `slides/<name>.css`, every rule starting `#<name>`.
- Colours and fonts by name from the deck's `support/theme.css` (`var(--navy)`, `var(--heading-font)`). Spacing: the settings at the top of `support/styles.css`.
- Map line, build, check.

### A visual of your own

- The slide: `plain-slide.html`, as above. The visual: `slides/<name>.visual.js`, line 1 `// own`.
- The table first: the project's script writes every figure it shows (an average, a share, a fitted line) as a column.
- The header: `const file`, one const per column the body reads, `const format`. Values are JSON on one line.
- The body returns one of:
  - an ECharts option (echarts.apache.org/en/option.html);
  - a draw function `(el) => { ... }` for D3, Chart.js, Plotly, Vega-Lite or hand SVG, with a `// loads: <url>` line for the library (`<lib>/support/item.js`, LIBRARIES);
  - HTML from `` h.html`...` `` with the kit classes (a table, cards).
- Helpers: `h.fmt(format)`, `h.format(v, spec)`, `h.title(column)`, `h.first(rows, column)`, `h.unique(rows, column)`, `h.theme`. More only when these are not enough: `<lib>/support/chart-scripts.md`.
- No tooltip (the runtime adds it). No figure typed in the script's text.

Bars with a dashed line at the overall average (`overall_avg` is a column the Python writes):

```js
// own
// note: Average paid per claim by line of business, with the overall average as a dashed line.
const file    = "data/avg_paid_by_lob.csv";
const label   = "line_of_business";
const value   = "avg_paid";
const overall = "overall_avg";
const format  = "$,";

export default (rows, h) => ({
  grid:   { left: 8, right: 30, top: 30, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format) } },
  series: [{
    type: "bar", name: h.title(value), itemStyle: { color: "var(--chart-muted)" },
    label: { show: true, position: "top", formatter: h.fmt(format) },
    data: rows.map(r => r[value]),
    markLine: { symbol: "none", lineStyle: { type: "dashed", color: "var(--navy)" }, data: [{ yAxis: h.first(rows, overall) }] },
  }],
});
```
