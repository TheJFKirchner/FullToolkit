# Make your own slide

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder.

## Add it

```
node <skill>/scripts/deck.js own <deck> --data data/avg_paid_by_lob.csv --headline "Medicare pays the most per claim" --id avg-claim
```

- Writes `slides/avg-claim.html` (headline, chart spot, commentary, marked `WORD:`) and `slides/avg-claim.visual.js`, line 1 `// own`, and the slide's line in `page-map.json`: a plain bar chart on the data's first text and number columns.
- No `--data` or `--from`: `const file` is a placeholder with a `MANUAL:` line.
- Options as for `add`: `--from`, `--after`, `--id`, `--section`, `--headline`, `--files-only`.

## Write the visual

- The table first: the project's script writes every figure it shows (an average, a share, a fitted line) as a column. The script only draws.
- The header: `const file`, one const per column the body reads, `const format`. Values are JSON on one line.
- The body returns one of:
  - an ECharts option (echarts.apache.org/en/option.html);
  - a draw function `(el) => { ... }` for D3, Chart.js, Plotly, Vega-Lite or hand SVG (add a `// loads: <url>` line for the library, from the design library's `support/item.js` LIBRARIES);
  - HTML from `` h.html`...` `` with the kit classes (a table, cards).
- Helpers: `h.fmt(format)` for any formatter, `h.format(v, spec)`, `h.title(column)`, `h.first(rows, column)`, `h.unique(rows, column)`, `h.theme`. Full rules: the library's `support/chart-scripts.md`.

Worked example: bars with a dashed line at the overall average (`overall_avg` is a column the Python writes):

```js
// own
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

- Colours as `"var(--blue)"` tokens; never hex. No tooltip (the runtime adds it). No figure typed in the script's text: build flags it.

## Build and look

`build`, `check`, then the contact sheet (`add-a-slide.md`).
