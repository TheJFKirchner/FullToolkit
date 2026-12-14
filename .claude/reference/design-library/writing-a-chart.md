# The code of a chart

A library chart is one small file. It pastes into a section or slide unchanged.

## The idea

- Python works out every figure and hands over a table. The chart draws its rows.
- The chart adds, sorts and totals nothing. A value a reader reads (a total, a share, an average line) is a column.
- It may work out what only places a mark: a bar's position, a waterfall's hidden base.

## The form

```js
// CT-34 plain-bars, copied from the design library. Edit freely.
// Use for comparing a few groups on one measure.
// data: label (the group), value (one or more measures)
const file   = "sample";
const label  = "group";
const value  = ["measure_a"];
const format = "$short";

export const sample = [ { group: "A", measure_a: 120 }, { group: "B", measure_a: 80 } ];

export default (rows, h, files) => ({ /* what it draws */ });
```

- The top: the comment lines, then one `const` per column the code reads. Values are on one line: `"column"`, `["a", "b"]` or `null`.
- `format`: how the numbers show. One per column: `{"paid": "$short", "claims": ","}`.
- A name ending `_text`: words the chart shows, or `null` for none. A name ending `_file`: a second table.
- `rows`: a list of objects by column name. A number is a number, an empty cell is `null`, a month is `"2026-06"`.
- Then one `export default`. No `import`.
- A chart with styles of its own carries them as `export const css`. An animated chart carries its script as `export const motionJs`. Copy an animated chart (`items/animations/`) to see both.

## What it returns

| Returns | For |
| --- | --- |
| An object | An ECharts chart: its option |
| A function `(el) => { ... }` | A chart drawn with D3, Chart.js or hand-made SVG. It draws into `el` and is safe to run again. A `// loads:` line names its library |
| `` h.html`...` `` | A table, a hero card, a text box |

## Helpers (`h`)

| Helper | Gives |
| --- | --- |
| `h.fmt(format)` | A formatter for an ECharts `formatter` |
| `h.format(value, format)` | The value as text |
| `h.title(column)` | Words for a column: `paid_amount` gives "Paid amount" |
| `h.first(rows, column)`, `h.unique(rows, column)` | The column's first value; its distinct values in row order |
| `` h.html`...` `` | HTML with every `${}` value made safe |
| `h.theme` | The theme's colours and fonts as values, for code that must compute with one |

## Number formats

| Format | 8228157.12 or 0.0523 shows |
| --- | --- |
| `","` | 8,228,157.12 |
| `"$,"`, `"$cents"` | $8,228,157; $8,228,157.12 |
| `"short"`, `"$short"` | 8.2M; $8.2M |
| `".0%"`, `".1%"` | 5%; 5.2% |
| `"+"` first | Always a sign: `"+.1%"` gives +5.2% |
| `"month"` | `2026-06` as Jun 26 |
| `"{v} days"` | The value in a pattern |

## Colours

- Colours are theme names as strings: `"var(--blue)"`. The page recolours on a theme change.
- One highlight in `var(--blue)`, the rest `var(--chart-muted)`, or the theme's series colours (`--series-1`, `--series-2` ...).
- Other names: `--navy` (headings), `--ink`, `--muted` (text), `--rule`, `--wash`, `--paper` (lines, page, cards), `--good`, `--bad`, `--neutral`, `--green`, `--teal`, `--orange`.
- No tooltip code: the page adds it.
