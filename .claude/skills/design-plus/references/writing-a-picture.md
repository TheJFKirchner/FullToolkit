# Writing a picture

The code of a library chart, and of the original form of a table, hero card or text box. A chart pastes into a section or slide unchanged (the `dashboard` skill's `references/add-a-section.md`, "A library piece"). A table, hero card or text box in a report, deck or dashboard is its React form, `<id>-<name>.jsx`.

## The rule

- Python works out every figure and hands over a table. The picture draws its rows.
- The picture adds, filters, sorts and totals nothing. A value a reader reads (a total, a share, an average line) is a column.
- It may work out what only places a mark: a bar's position on a scale, a waterfall's hidden base.

## The form

```js
// own
// note: Paid amount by claim type, largest first.
const file   = "rows";
const label  = "claim_type";
const value  = ["paid_amount"];
const format = "$short";

export default (rows, h, files) => ({ ... });
```

- The top: comment lines, then one `const` per column the body reads. Values are JSON on one line: `"column"`, `["a", "b"]` or `null`.
- `file`: where the rows come from. A name ending `_file`: a second table, read as `files[<name>]`.
- `format`: how the numbers show. One per column: `{"paid": "$short", "claims": ","}`. A name ending `_format`: another slot's.
- A name ending `_text`: words the picture shows, or `null` for none.
- Then exactly one `export default`. No `import`.
- `rows`: a list of objects by column name. A number is a number, an empty cell `null`, a date `"YYYY-MM-DD"`, a month `"2026-06"`.

It returns one of:

| Returns | For |
| --- | --- |
| An object | A chart: an ECharts option (echarts.apache.org/en/option.html) |
| A function `(el) => { ... }` | A chart drawn with D3, Chart.js, Plotly, Vega-Lite or hand SVG. It draws into `el` and is safe to run again. Its library's files: a `// loads: <url>` line (`LIBRARIES` in `<lib>/support/item.js`) |
| `` h.html`...` `` | A table, a hero card, a text box |

## Helpers

| Helper | Gives |
| --- | --- |
| `h.fmt(format)` | A formatter for any ECharts `formatter` |
| `h.format(value, format)` | The value as text; `null` gives nothing. A third argument, the column, picks from a per-column format |
| `h.title(column)` | Words for a column: `paid_amount` gives "Paid amount" |
| `h.first(rows, column)` | The column's first value; `null` when there is none |
| `h.unique(rows, column)` | The column's distinct values, in row order |
| `` h.html`...` `` | HTML with every `${}` value made safe; a list is joined |
| `h.chart(option)` | A small chart inside HTML (a trend in a card) |
| `h.theme` | The theme's colours and fonts as values (`h.theme.blue`, `h.theme.series`), for code that must compute with one |

## Number formats

| Format | 8228157.12 or 0.0523 shows |
| --- | --- |
| `","` | 8,228,157.12 |
| `"$,"`, `"$cents"` | $8,228,157; $8,228,157.12 |
| `"short"`, `"$short"` | 8.2M; $8.2M |
| `".0%"`, `".1%"` | 5%; 5.2% |
| `",.2"`, `"$short.1"` | Decimals always shown: 1.50; $3.0M |
| `"+"` first | Always a sign: `"+.1%"` gives +5.2% |
| `"month"` | `2026-06` as Jun 26 |
| `"text"` | As it is |
| `"{v} days"` | The value in a pattern; `{v.1}` with one decimal |

## Common shapes

```js
// several series: one const lists the columns
const value = ["paid_amount", "allowed_amount"];
series: value.map(c => ({ type: "line", name: h.title(c), data: rows.map(r => r[c]) })),

// a reference line: a column, its first value used
const reference = "overall";
const ref = h.first(rows, reference);
markLine: ref == null ? undefined : { data: [{ yAxis: ref }] },

// month labels as "May 26"
xAxis: { type: "category", data: rows.map(r => r[label]), axisLabel: { formatter: h.fmt("month") } },
```

## Always

- Colours as `"var(--blue)"` strings; the page recolours on a theme change. Never hex, never a font name.
- No figure typed in the code's text. No tooltip: the page adds it.
- A chart: one highlight `var(--blue)`, the rest `var(--chart-muted)`, else the theme's series colours.
- Its own styles: `export const css`, plain class selectors, theme names only.
- A hero card sets no border, fill, padding, font or text size: the card frame does.
- A table's CSV button needs no code: `<button class="lib-mini" data-csv>`.

## Style classes (tables, hero cards, text boxes)

| For | Classes |
| --- | --- |
| Labels, text | `.lib-lab` (small label), `.lib-big` (the number), `.lib-sub`, `.lib-foot`, `.lib-good`, `.lib-bad` |
| Cards | `.lib-cards` (the row), `.lib-card` + `good` / `bad` / `neutral` / `lead`; inside: `.lib-card-label`, `.lib-card-figure`, `.lib-card-delta`, `.lib-card-note` |
| Change marks | `.lib-delta.good` / `.bad` / `.neutral` |
| Meters | `.lib-meter > b` (width in %) |
| Tables | `.lib-panel`, `.lib-table`, `.left` (text cells), `tr.on` (the lead row), `tfoot` (the total), `.cap` (the caption) |
| Notes | `.lib-note`, `.lib-source` |

## Theme names

| Name | Is |
| --- | --- |
| `--blue` | The main colour, and the highlight |
| `--navy` | Headings, strong text |
| `--green`, `--teal`, `--orange` | Accents |
| `--ink`, `--muted` | Body text; notes and axes |
| `--rule`, `--wash`, `--paper` | Lines; the page; cards |
| `--chart-muted`, `--chart-grid` | A chart's quiet marks; its gridlines |
| `--good`, `--bad`, `--neutral` | Status |
| `--tint`, `--track` | A lead card or row; a meter's ground |
| `--heading-font`, `--body-font` | The fonts |
| `--series-1`, `--series-2` ... | Chart colours, in order |
