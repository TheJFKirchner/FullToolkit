# Add a slide

Goes with `deck-basics.md` and `<lib>/support/topics.md`.

## A new deck

1. Copy the folder `<skill>/starter-deck/` to `decks/<name>/`.
2. In `slides/page-map.json`: the title, and the `purpose` lines from your brief, word for word.
3. Build. The first build brings the drawing code into `support/engine/`.
4. The slides' names and their groups: yours to choose, unless your brief names them. The table each reads: from your brief.

## Data first

- A slide's table: your brief names it, as the map writes it (`deck-basics.md`, "The map"): a report's or a dashboard's table, or a file in `data/`.
- It goes in the map's `draws`, never in the visual.
- The table, a column or a figure is missing and your brief does not cover it: the slide goes in with a `MANUAL:` line saying so. Never add it yourself in a report or a dashboard.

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

## A library piece

- Finding it and copying its code: the `design-plus` skill.
- A chart, table, hero card or animated chart: the text of the deck's `support/tool/plain-slide.html` as a new block in the group's words file, with `id="<name>"`, `data-visual="<name>"` and `data-item` the piece's id (a table: `data-spot="table"`). The piece's code: a block named `<name>` in the group's visuals file (`deck-basics.md`, "A visuals file").
- A text box (LY-10 to LY-15): the same, from `support/tool/plain-text-slide.html`. Its table is one row of figures. Rewrite its sentences.
- A library slide: its `<section>` as a new block in the group's words file, `id` the slide's name; a `slide.css`: its rules into `slides/slides.css`. Each chart a spot names (`data-item`): that chart's code as a block named `<name>` (a second: `<name>.<spot>`), the spot's `data-visual` naming the block.
- Then the map: the name in `slides`; `"<name>": "<its table>"` under `draws`. Write the words from what `node deck.js show <name>` prints. Build, check.
- Two visuals on one slide: prefer two slides.
- Nothing fits, or the brief asks for the deck's own: "Your own design", below.

## Where a slide goes

- Its group: the section of the deck your brief gives; it gives none: the group of the slide it follows. Its words: a block in `slides/<group>.html`, at its place in deck order. Its visual: a block in `slides/<group>.visual.js`. A group's first slide: make the two files.
- Never a file for one slide.
- Your brief names a library piece: copy that piece, always. A library slide's chart that the group already draws: a `same as` block for it.
- It names none, and the group already holds the picture wanted on other columns: a `same as` block (`<lib>/support/topics.md`, "The same picture on other columns").

## Your own design

### A slide with no visual (boxes, steps, a quote, a diagram)

- Its block: a `<!-- note: ... -->` line, then `<section id="<name>">` holding a `headline` spot and your own markup. No `chart`, `table` or `figure` spot.
- A text slide (a headline and bullets): a `headline` spot and a `bullets` spot. Nothing to copy.
- Styles: `slides/slides.css`, every rule starting `#<name>`. Never a `style=` of your own in the block.
- Colours and fonts by name from the deck's `support/theme.css` (`var(--navy)`, `var(--heading-font)`). Spacing: the settings at the top of `support/styles.css`.
- Map line, build, check.

### A visual of your own

- The slide: `plain-slide.html`, as above. The visual: a block named `<name>` in the group's visuals file, line 1 `// own`.
- The table first: every figure it shows (an average, a share, a fitted line) is a column the table already has.
- The header: `const file = "rows";`, one const per column the body reads, `const format`. Values are JSON on one line.
- The body returns one of:
  - an ECharts option (echarts.apache.org/en/option.html);
  - a draw function `(el) => { ... }` for D3, Chart.js, Plotly, Vega-Lite or hand SVG, with a `// loads: <url>` line for the library (`<lib>/support/item.js`, LIBRARIES);
  - HTML from `` h.html`...` `` with the kit classes (a table, cards).
- Helpers: `h.fmt(format)`, `h.format(v, spec)`, `h.title(column)`, `h.first(rows, column)`, `h.unique(rows, column)`, `h.theme`. More, and the number formats and style classes: the `design-plus` skill's `references/writing-a-picture.md`.
- No tooltip (the runtime adds it). No figure typed in the script's text.

Bars with a dashed line at the overall average (`overall_avg` is a column of the table; the map's `draws` names it, `"data/avg_paid_by_lob.csv"`):

```js
// ==== avg-paid-by-lob ====
// own
// note: Average paid per claim by line of business, with the overall average as a dashed line.
const file    = "rows";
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
