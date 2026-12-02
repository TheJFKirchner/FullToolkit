# Visual scripts: the contract

Every chart, table and hero card is one short JavaScript file, a **visual script**, that reads prepared rows and
returns what to show. The same file, in the same form, sits in a report, a deck and a dashboard, and is what a
library item holds. Adding an item copies its script into the project and fills in, at the top, which data and
which columns. The copy is the project's to edit freely.

This page is the rule for the builders of the rewrite. Where it and older pages disagree, this page wins.
Out of scope, unchanged unless named below: slides, layout, mastheads, shells, controls, themes, text items
(LY-10 to LY-15) and the words on pages (titles, bullets, `{metric}` placeholders).

## 1. The rule in four lines

1. Python works out every figure and writes a chart-ready table: a file in the project's `data/` folder, a table
   a report section's calculation returns, or a dashboard section's rows from its analysis server.
2. The visual script reads those rows and returns an ECharts option, a draw function, or HTML. It adds, filters,
   sorts and aggregates nothing. It may work out what only places a mark (a waterfall's invisible base, a bar's
   position on a scale, a lane per group). A value a reader reads (a total, a share, a running total, a fit, a
   plan line) is a column from Python.
3. One shared runtime, `support/host-runtime.js`, does what nobody edits per chart: theme, number formats, tooltip,
   accessibility table, label spacing, checks. It never reads data or builds the chart.
4. Every build copies the library's current `host-runtime.js` into the output (section 7).

## 2. The visual script

### Where it lives

| Output | File | How it is placed |
| --- | --- | --- |
| Report | `reports/<r>/sections/sN_<name>.visual.js` | By name: the section file `sN_<name>.py` and its visual share a name. One per section |
| Deck | `decks/<d>/slides/NN-<name>.visual.js`; a second visual on one slide `NN-<name>.visual-2.js` | `data-visual-file="NN-<name>.visual.js"` on the slide's spot element |
| Dashboard | `dashboard/Src/Sections/sN_<name>.visual.js` | `import visual from './sN_<name>.visual.js?raw'` in the section's `.jsx`, then `<Item script={visual} ... />` |
| Library | Inside the item's HTML, in its block (section 6) | |

### Its form

```js
// CT-34 plain-bars, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "data/paid_by_type.csv";
const label  = "claim_type";
const value  = ["paid_amount"];
const format = "$short";

export default (rows, h, files) => ({
  ...
});
```

**The header** is every line from the top down to the first line that is not blank, not a `//` comment and not a
header `const` line. A `/* */` comment ends it.

- A header `const` line is `const <name> = <value>;` with an optional `// comment` after it, where the value starts
  like JSON: `"`, `'`, `[`, `{`, a digit, `-` or `null`. Any other `const` (`const f = v => ...`) is code and ends the
  header. The value is JSON on one line: a double-quoted string, a list of strings, a `{"column": "spec"}` map (format
  consts only), or `null`. (Python reads it with a JSON decoder from the first character after `=`; only an optional
  `;` and a comment may follow.) A single-quoted string, an expression, a const written twice, and a number (it
  parses, but no const takes one) are header problems.
- `support/header-cases.json` holds header texts with the parse `header()` gives; the Python parser must give the
  same for every case. The parse: `{ file, from, data, recipe, loads, maps, manual: [{ line, text }], consts,
  files, columns, formats, lines, problems }`, `lines` being how many lines come before the body.
- What a const is depends on its name:
  - `file`, and any name ending in `_file`: a source of rows (below). `file` is required and is the one `rows` holds.
  - `format`, and any name ending in `_format`: a number format (section 3). `format` is for the `value` slot;
    `<slot>_format` for another slot (any other `<name>_format`, such as `axis_format`, is a format the script uses
    as it likes). One spec covers every column of its slot; a map gives each column its own, and a column the map
    leaves out shows `","`:

    ```js
    const value  = ["paid_amount", "claims"];
    const format = {"paid_amount": "$short", "claims": ","};
    // in the script, name the column: h.format(r[c], format, c), h.fmt(format, c)
    ```
  - Any other name: a column name, a list of column names, or `null` (no column). Each slot of the item's data
    note is one const of the same name, a hyphen written as an underscore (`actual-bar` becomes `actual_bar`).
- Comment lines that mean something:
  - line 1: `// <id> <name>, copied from the design library. Edit freely.` (a visual written by hand: `// own`)
  - `// data: ...` and `// recipe: ...`: the item's data note and recipe, copied for the reader
  - `// loads: <url> [<url> ...]`: library files a freeform visual needs (the pinned urls in `item.js` LIBRARIES)
  - `// maps: <name> [<name> ...]`: map files it draws (`support/maps/<name>.js`)
  - `// MANUAL: <what to do>`: work left by the add command; every build prints it with its file and line. It may
    also stand at the end of a const line (`const label = null;   // MANUAL: label: give a text column of ...`)

**What a source names:**

| Value | Means | Allowed in |
| --- | --- | --- |
| A path with an extension (`data/paid_by_type.csv`) | That file, relative to the project folder: two folders above a report or deck folder (`reports/<r>/`, `decks/<d>/`), one above `dashboard/`. A report or deck not in such a folder: relative to its own folder | Report (`.csv`, `.parquet`, `.xlsx` first sheet, `.json` list of records), deck (`.csv`, `.json`) |
| A bare name (`by_claim_type`) | A table the section's own calculation returns | Report |
| `reports/<r>::<section>::<table>` | A table a report's section returns | Deck |
| The section's id (`s4_paid_by_type`) | The section's rows from the analysis server at the current filters | Dashboard: only this, and only `file` |

**The function.** After the header, exactly one `export default`, an arrow function or a function expression.
No `import`, no other `export`. It is called as `(rows, h, files)`:

- `rows`: the rows of `file`, an array of objects keyed by column name, in the file's order.
- `h`: the helpers (section 3).
- `files`: every source the header names, keyed by the string written in the header: `files[plan_file]`.
- It receives no metrics and no filter values. In a dashboard the rows are already filtered; a highlight that
  depends on a filter is a column the Python adds.

**Row values** are the same in every output: a number is a number, text is a string, an empty cell or NaN is
`null`, a date is `"YYYY-MM-DD"` (with a time, `"YYYY-MM-DDTHH:MM:SS"`), a month written as `2026-06` stays a
string. A CSV cell matching `^-?\d+(\.\d+)?([eE][-+]?\d+)?$` is a number, an empty one `null`, any other a
string; the report build reads CSVs as text and applies the same rule, so a report and a deck give the same rows.

**What it returns:**

| Returns | For | The runtime |
| --- | --- | --- |
| An object | An ECharts chart | Resolves `"var(--x)"` strings, adds theme, grid, tooltip, formats, label spacing, the accessibility table, then draws |
| A function `(el) => { ... }` | A freeform chart (D3, Chart.js, Plotly, Vega-Lite, SVG by hand) | Calls it with an empty element on load, resize and theme change; it draws into `el` |
| A string (normally from `h.html`) | A table or a hero card | Puts it in the box as HTML |

The script is run again on every draw: load, theme change, data change (every filter change in a dashboard).

### Several series, a second file, a computed line

```js
// several series: one const lists the columns, one series per column
const value = ["paid_amount", "allowed_amount"];
series: value.map(c => ({ type: "line", name: h.title(c), data: rows.map(r => r[c]) })),

// a second file: its own *_file const; read it from files
const plan_file = "data/plan_by_month.csv";
const plan      = "plan_amount";
// ...
{ type: "line", name: "Plan", lineStyle: { type: "dashed" }, data: files[plan_file].map(r => r[plan]) },

// a computed line: Python writes the column (by_month["plan"] = ...); the script draws it like any series.
// A mark ECharts places itself is fine: markLine: { data: [{ type: "average" }] }.

// a figure (a reference line): a column, its first value used; null draws none
const reference = "pricing_trend";
const ref = h.first(rows, reference);
markLine: ref == null ? undefined : { data: [{ yAxis: ref }] },
```

## 3. The helpers `h`

The pure part of `host-runtime.js` (no DOM), so it also runs in Node (section 9).

| Helper | Gives |
| --- | --- |
| `h.fmt(spec, column?)` | A formatter function for any ECharts `formatter` or `valueFormatter`. Given a number, or ECharts params whose value is a number or an array (its last number). The function carries `.spec`, so the tooltip and the accessibility table format values the same way. With a map spec, `column` picks the column's spec |
| `h.format(value, spec, column?)` | The value as text; `null` gives `""`. With a map spec, `column` picks the column's spec |
| `h.chart(option, cls?)` | An ECharts chart inside a visual's HTML: gives the HTML of an empty chart box (`<div class="chart [cls]" data-sub-chart>`, sized by the page's CSS); after the HTML is placed the runtime draws the option into it with the same theme, formats, tooltip and accessibility table as an option visual (HC-08's small trends, AN-01's trend, AN-02's waterfall under its heading). `ItemHost.chart(el)` gives its ECharts instance; an HTML visual's run checks cover each such chart |
| `h.title(column)` | Words for a column: `paid_amount` gives `Paid amount`, `measure_a` gives `Measure A` (a one-letter word is upper case). Replace with your own words freely |
| `h.first(rows, column)` | The column's first non-empty value; `null` when the column is `null` or empty |
| `h.unique(rows, column)` | The column's distinct non-empty values in row order (a category axis shared by panels, lanes) |
| `` h.html`...` `` | HTML: each `${}` value escaped, a list joined, a nested `h.html` kept as HTML, `null`, `undefined` and `false` give nothing. It gives an `h.html` object (its `String()` is the HTML); returned from the script, the runtime treats it as a string |
| `h.raw(text)` | Text kept as HTML inside `h.html` (an entity, markup built elsewhere); never for row values |
| `h.theme` | Every token resolved, camelCase (`h.theme.blue`, `h.theme.chartMuted`, `h.theme.bodyFont`), `h.theme.series` (colours in order), `h.theme.dark`. In Node (`item.js run`, checks) it is the theme item's tokens, TH-01 unless `--theme` |

Colours in an option are written `"var(--blue)"`; the runtime resolves them on every draw, so a theme change
recolours. `h.theme` is for code that must compute with a colour (a freeform drawing, a transparency).

**Number formats** (`spec`), one grammar for every visual:

| Spec | 8228157.12 or 0.0523 shows |
| --- | --- |
| `","` | 8,228,157.12 (up to 2 decimals) |
| `"$,"` | $8,228,157 |
| `"$cents"` | $8,228,157.12 |
| `"short"` | 8.2M (one decimal, dropped when .0: 150K, 913.2K, 10.5M) |
| `"$short"` | $8.2M |
| `".0%"`, `".1%"`, `".2%"` | a fraction as a percent: 5%, 5.2%, 5.23% |
| `",.2"`, `"$,.2"`, `"short.1"`, `"$short.1"` | a fixed number of decimals (0 to 3), always shown: 1.50, $1,234.50, 1.0M, $3.0M |
| `"+"` before any spec | always a sign: `"+.1%"` gives +5.2% |
| `"month"` | `2026-06` or `2026-06-01` gives Jun 26 |
| `"text"` | as is |
| a pattern holding `{v}` | `"{v} days"`: `{v}` is the value with `","`; `{v.1}` with one decimal always (`"${v.1}M"` gives $3.0M) |
| `{"<column>": "<spec>", ...}` | a format const only: each column its own spec (section 2) |

A negative shows `-` before any `$` (`-$4.2K`); a value that rounds to zero shows no sign. `"short"` under 1,000
keeps one decimal (`45`, `12.5`); 999,960 shows `1M`, never `1000K`. Text that is not a number is shown as is. Any
other spec is a static check (it formats as `","`).

## 4. The worked example, through all three outputs

Paid amount by claim type, CT-34 plain-bars, on the sample project's made-up claims.

**The data.** Python writes the table. For the deck, `analytics/paid_claims.py` adds:

```python
by_type = paid.groupby("claim_type", as_index=False)["paid_amount"].sum().sort_values("paid_amount", ascending=False)
by_type.to_csv("data/paid_by_type.csv", index=False)
```

```
claim_type,paid_amount
professional,8228157.12
facility,2768140.40
```

**The library item's script** (inside `CT-34-plain-bars.html`, section 6), on its sample rows:

```js
const file   = "sample";
const label  = "group";
const value  = ["measure_a"];
const format = ",";

export default (rows, h) => ({
  legend: { top: 0, right: 0 },
  grid:   { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format) } },
  series: value.map(c => ({
    type: "bar", name: h.title(c), barMaxWidth: 64,
    label: { show: true, position: "top", formatter: h.fmt(format) },
    data: rows.map(r => r[c]),
  })),
});
```

Adding it writes the same text with lines 1 and 2 added and the header filled. For the deck,
`node support/item.js script CT-34 --file data/paid_by_type.csv --data data/paid_by_type.csv --col label=claim_type --col value=paid_amount`
prints exactly this on stdout (and `info: format: "$short" (money word in paid_amount, values of 1,000 or more); ...`
on stderr); with `--col value=paid` it stops with
`STOP: column "paid" is not in data/paid_by_type.csv (its columns: claim_type, paid_amount)`:

```js
// CT-34 plain-bars, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "data/paid_by_type.csv";
const label  = "claim_type";
const value  = ["paid_amount"];
const format = "$short";

export default (rows, h) => ({
  legend: { top: 0, right: 0 },
  grid:   { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format) } },
  series: value.map(c => ({
    type: "bar", name: h.title(c), barMaxWidth: 64,
    label: { show: true, position: "top", formatter: h.fmt(format) },
    data: rows.map(r => r[c]),
  })),
});
```

Only the header differs between the three outputs:

| Output | `file` | Written by |
| --- | --- | --- |
| Report | `"by_claim_type"` (the section's calculation returns it; `"data/paid_by_type.csv"` works too) | `python run.py add-section paid_by_type --use CT-34 --source claims --slot label=claim_type --slot value=paid_amount` |
| Deck | `"data/paid_by_type.csv"` | `node <skill>/scripts/deck.js add claims-readout CH-01 CT-34 --data data/paid_by_type.csv --slot label=claim_type --slot value=paid_amount` |
| Dashboard | `"s4_paid_by_type"` | `npm run new-section -- paid_by_type --use CT-34 --page detail --tables claims_paid --slot label=claim_type --slot value=paid_amount` |

**Report.** `sections/s2_paid_by_type.py` keeps the calculation (returning `by_claim_type`), the words, `LAYOUT`,
`BASIS`, `KEY`, `HEIGHT`, `EXPORT`. It loses `USE`, `DATA`, `SLOTS`, `NAMES`, `FORMAT`, `CHART`, `HTML`, `SCRIPT`
and `SCRIPTS`. `python run.py report` writes into the page:

```html
<div data-item="CT-34">
<div class="chart" data-visual>
<script type="text/x-visual">// CT-34 plain-bars, copied from the design library. Edit freely.
...the script text, "</script" written "<\/script"...</script>
<script type="application/json" data-rows>{"by_claim_type": [{"claim_type": "professional", "paid_amount": 8228157.12}, {"claim_type": "facility", "paid_amount": 2768140.4}]}</script>
</div>
<p class="basis">Comes from sample claims data, October 2024 to September 2026; paid claims only</p>
</div>
```

**Deck.** The slide file holds only the placement; the data stays in the file:

```html
<div data-item="CT-34" data-visual-file="03-paid-by-type.visual.js" data-spot="chart"></div>
```

`deck.js build` reads the script and its files and writes the same box into `presentation.html`.

**Dashboard.** `Src/Sections/s4_paid_by_type.jsx` keeps `meta` (with `tables`, `x`, `y`, `agg`: the Python's
instructions), `headline`, `note`, `basis`. It loses `slots`, `names`, `format` and the `chart` object:

```jsx
import Item from '../Components/Item.jsx';
import visual from './s4_paid_by_type.visual.js?raw';
export const meta = { id: 's4_paid_by_type', title: 'Paid amount by claim type', tab: 'detail', use: 'CT-34',
  tables: ['claims_paid'], x: 'claim_type', y: ['paid_amount'], agg: 'sum' };
export const headline = '{largest_label|name} claims paid {largest|compact}, {largest_share|pct:0} of the total';
export const basis = 'Comes from sample claims data, October 2024 to September 2026; paid claims only';
export default function Section({ data }) {
  return <Item use="CT-34" script={visual} rows={data.rows} basis={basis} />;
}
```

`Item.jsx` draws `<div class="chart" data-visual>` and calls `ItemHost.run(visual, { s4_paid_by_type: data.rows })`
on every rows change.

## 5. Tables and hero cards

Same form, same header, same placement. The script returns HTML built with `h.html`, using the kit classes
(`using-items.md`, "Kit classes"). A table's or hero card's own words that do not come from rows (a heading, a
caption) are written in the script as text to replace; the sample-wording check flags them until they are.

```js
// HC-15 figure-tiles: one tile per row
const file   = "sample";
const label  = "measure";
const value  = "figure";
const note   = "note";      // null: no note line
const status = null;        // a column holding good, bad or neutral
const format = "$short";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => h.html`
  <div class="lib-card ${status ? r[status] : ""}">
    <div class="lib-lab">${r[label]}</div>
    <div class="lib-big">${h.format(r[value], format)}</div>
    ${note ? h.html`<div class="lib-sub">${r[note]}</div>` : ""}
  </div>`)}
</div>`;
```

```js
// TB-09 plain-table
const file   = "sample";
const label  = "group";
const value  = ["measure_a", "measure_b"];
const format = ",";

export default (rows, h) => h.html`
<div class="lib-panel">
<div class="lib-panelhead"><div><h2>Heading: what the table shows</h2><p class="cap">Caption: the measure and the period</p></div><button type="button" class="lib-mini" data-csv>CSV</button></div>
<table class="lib-table">
<thead><tr><th class="left">${h.title(label)}</th>${value.map(c => h.html`<th>${h.title(c)}</th>`)}</tr></thead>
<tbody>${rows.map(r => h.html`<tr><td class="left">${r[label]}</td>${value.map(c => h.html`<td>${h.format(r[c], format)}</td>`)}</tr>`)}</tbody>
</table>
</div>`;
```

- A hero card of single figures (HC-02) reads a one-row table: `const r = rows[0];`. Bar positions on a scale are
  worked out in the script (they only place a mark); the gap, the status and the verdict are columns.
- The box is `<div data-visual>` with no `chart` class (no fixed height).
- An item's own script (TB-09's CSV button, TB-02's pickers) stays its `js`, run after the box is drawn and again
  after every redraw (`item:draw`). In practice the js binds once and again on `item:draw` (TB-09: a `bind()` that
  skips buttons already bound, called at once and from `window.addEventListener('item:draw', bind)`), because the
  box's HTML exists only once the runtime has drawn it.
- In the library a table's or hero card's basis line is styled by the item's own frame block
  (`.fit > p.basis`, as charts have); in a project, by host.css.
- Count-up: the report's `MOTION = "count-up"` becomes `data-motion="count-up"` on the box; the runtime counts up
  every `.lib-big` number after drawing (what `count_ups` in `run.py` does today). A leading sign stays in front
  while it counts (`+7.0%`, `-$4.2K`), and the decimals shown stay (`$3.0M`).
- Words that are not figures and not from rows (a heading, a caption, an axis or panel name) are written in the
  script as the item's own sample wording; outside the library `item.js sampleTexts` lists them (with the sample
  rows' text) and the sample-wording check flags a copy that still holds one. A heading or caption that holds figures
  is a figure slot (`title`, `caption`), its sentence in the sample rows.

## 6. Library items

One HTML file per item, as today. The header comment keeps `id`, `type`, `name`, `purpose`, `from`, `data`,
`recipe`. The block holds the box with the script and its sample rows:

```html
<!-- ITEM:START -->
<div class="chart" data-visual>
<script type="text/x-visual">
const file   = "sample";
...
export default (rows, h) => ({ ... });
</script>
<script type="application/json" data-rows>{"sample": [
 {"group": "Group A", "measure_a": 60},
 {"group": "Group B", "measure_a": 45}
]}</script>
</div>
<p class="basis">What is measured, the period and the basis. Sample values.</p>
<!-- ITEM:END -->
```

- In the library `file` is `"sample"` and the column consts name the sample's columns. Sample columns are named
  for their role (`group`, `measure_a`), never a field (`region`, `month`): build-index's field-word rule.
- Sample rows are made up, at most 6 data points for librarian-saved items (as today), up to about 50 for a
  distribution item (CT-38).
- A value a reader reads stays a column even in a freeform drawing: CT-38's lane medians, which it used to work
  out with `d3.median`, are now an optional `median` column (the same on every row of a lane), with a recipe line.
- CT-14's change panel and reference now take fractions (`0.055`, shown `+5.5%` with `change_format = "+.1%"`);
  its panel titles and reference label are `h.title` of their columns.
- `node support/item.js <id> --json` gives, for a visual item: `{ id, type, name, purpose, library, data,
  dataLine, recipe, css, js, script, key, basis, scripts, maps }`. `script` is the block's script with lines 1
  and 2 (provenance, data note) and any `// recipe:`, `// loads:`, `// maps:` lines added; never the sample rows.
  `key` is the block's `.key` element, `basis` the sample basis line. No `html` for a visual item.
- Freeform items: the same box; the script returns a draw function. The library it uses is detected from the
  script as today (LIBRARIES) and written as `// loads:` on copy.
- Animations (AN) convert too (section 11): a chart-based one returns an option, a figure or table one HTML. Its
  motion script stays its `js`, wrapped by `ItemMotion.attach` as today; it reads values from the drawn chart
  (`ItemEngine.chart(el).getOption()`) or the box's rows, never from slot marks.
- Slides keep their static sample charts (`<div class="chart" data-echart>` with fixed JSON and no slots); the
  runtime still draws those. A slide's chart spot is filled by adding a visual (`item.js swap` puts the empty box,
  with `data-visual-file`, in the spot).

### `item.js` after the change

| Command | Does |
| --- | --- |
| `node support/item.js <id> [--json]` | As above |
| `node support/item.js script <id> --file <source> [--data <rows.csv\|rows.json>] [--col <slot>=<column>[,<column>]] ... [--format <slot>=<spec>] [--json]` | The item's script with its header filled. `--data` gives the columns (for the check) and the values (for a format guess); without it nothing is checked (an `info:` line). Prints the script on stdout and the `MANUAL:`, `info:`, `note:` lines on stderr; `--json`: `{ script, manual, info, notes }`. A second source: `--col plan_file=data/plan.csv` (none given: `null` with a MANUAL line) |
| `node support/item.js run <id \| file.visual.js> [...] [--data <rows>] [--theme <TH id>]` | Runs each script in Node on its sample or the given rows. One line each: `<label>: <what it returned>. checks: none` (or the count, then one `check: <label>: <check>` line each). A file's path sources are looked for beside it and up to four folders above; `--data` gives the rows of its `file` |
| `node support/item.js check <id> [<id> ...]` | build-index's checks for those items only (build-index.js is required as a module; when it is not beside the library, item.js's own visual and slot checks); writes nothing; exits 1 on a problem |
| `swap`, `theme`, `shot` | As today (`swap` places the empty box) |
| `fill` | Removed: it stops and names `script` |

`script` fills the header by these rules, the same messages in every tool:

- A slot given a column not in the source: `STOP: column "paid" is not in by_claim_type (its columns: claim_type, paid_amount)`.
- A required slot given nothing: its const is `null` with `// MANUAL: label: give a text column of <source>` on its
  line, and a `MANUAL:` line is printed.
- An optional slot given nothing: `null` (an `any` slot: `[]`, so the script can map it), and an `info:` line.
- A slot the item does not have: ignored, with a `note:` line. A `one` slot given two columns stops.
- `format` and `<slot>_format`: `format` is the `value` slot's, or in an item with no `value` slot (a text box) its first
  figure slot's. Given, or guessed from the column's name and values (money words, `paid amount
  cost allowed charge spend revenue premium price dollar pmpm billed payment expense sales budget reserve ibnr`,
  with a largest value of 1,000 or more: `$short`; values all between -1 and 1 with share, rate or pct in the
  name: `.1%`; otherwise, and with no `--data`, `","`), with an `info:` line saying why; a column of text gets `text`. A slot given several columns
  is guessed column by column: one spec when they agree, else a `{"column": "spec"}` map; `--format <column>=<spec>`
  sets one column's own.
- Alignment and comments are kept: only the value between `=` and `;` changes (a MANUAL comment replaces the
  line's comment).
- A recipe column a reader reads (a share, a running total) is never worked out by `script`: the tool that has
  Python (the report) writes it into the calculation as today; when `--file` is a path (it has an extension),
  `script` adds `// MANUAL: recipe: work out "<recipe>" in the Python script that writes <file>, then delete this
  line` under the `// recipe:` line. A bare name (a report table, a dashboard section) gets no such line.

## 7. The shared runtime and how each output gets it

`design-library/support/host-runtime.js` is the single source. It is two parts in one file:

- The core, no DOM, in its own scope. When loaded in Node it sets `module.exports` to the core; in a page it is
  `ItemHost.core`. Frozen after slice 0; later builders use it, never edit it:
  - `header(text)`: the parse (section 2). (Not frozen after all: the format map, fixed-decimal specs, `h.chart` and
    the warning form of the too-many checks were added in the restore pass; `header-cases.json` holds the cases.)
  - `helpers(theme)`: `h` (section 3), `theme` being `h.theme`.
  - `run(text, files, theme, opts?)`: `{ out, header, checks, error, charts }` (`charts`: the options an HTML visual placed with `h.chart`). `out` is the option, the draw function or
    the HTML string; `error` the message (with `(line n)` of the script when the engine gives one) or `null`;
    `checks` is `lint` then `checks` (or `the script failed: <error>`).
  - `lint(text, files, opts?)`: the static checks (section 9). `opts`: `{ note` (the data note when the script has
    no `// data:` line), `words` (wording.json `sample`), `basis` (the visual's basis line), `samples` (the library
    item's sample row text)`}`.
  - `checks(out, rows, header)`: the run checks.
  - `format(value, spec)`, `fmt(spec)`, `specOk(spec)`, `title(column)`, `cellValue(text)` (the row-value rule),
    `tokens(themeJson)` (`h.theme` from a theme item's JSON), `kindOf(out)` (`"option"`, `"draw"`, `"html"`,
    `"none"`), `parseNote(line)`, `stringsOf(code)` (every string and template text, with its line).
- The page part, only when `document` exists: everything `host-runtime.js` did before (theme registration,
  `prepare`, tooltip, formats, maps, label spacing, the accessibility table, slides' `[data-echart]` static charts;
  the old `[data-draw]` freeform boxes are gone), plus every `[data-visual]` box, drawn on load and on `ItemHost.draw()`. `ItemHost`:
  `run(text, files, opts?)` (the core's run with this page's theme), `drawVisual(box, text?, files?, animate?)`
  (draws one box with the given script and `{ source: rows }`, or the box's own script tags; then fires `item:draw`
  from the box, which bubbles to window), `rows(box)`, `countUp(box)`, `resize()`, `chart(el)` (an option visual's
  ECharts instance too), `describe`, `prepare`, `theme`, `drawTheme`, `maps`, `tableTips`, `draw`, `core`, and
  `echarts`: a page drawing with its own ECharts build (the dashboard) sets `ItemHost.echarts = echarts` first;
  otherwise `window.echarts`. A box with no script (an empty deck spot) draws nothing.
- It runs a script by replacing its one `export default` with `return` and calling it with `new Function`, in
  strict mode; a script that throws leaves the box showing `This chart failed: <message>` (class `visual-failed`)
  and adds a check. A draw function gets a fresh empty element on every draw (load, theme, resize, data); an
  option visual is resized, not rerun, on a window resize.

**One copy rule for all three outputs.** Every build (and the dashboard's `npm run dev`, `build`, `export` and
`check`) copies the library's `support/host-runtime.js`, `host-motion.js` and `host.css` into the output when the
library is found; when it is not, the build uses the copy the output has and says so in one line. The copy is
never edited by hand.

| Output | Copy | Into the page |
| --- | --- | --- |
| Report | `reports/<r>/host-runtime.js` (no longer inside `page.html`) | Inlined by `run.py report` |
| Deck | `decks/<d>/host-runtime.js` (as today) | As today |
| Dashboard | `Src/Lib/host-runtime.js` (as today) | Imported by `App.jsx` (as today) |

## 8. How rows reach the script

| Output | Rows | Converted by | When |
| --- | --- | --- | --- |
| Report | Embedded in each box | The Python build: a bare name from the section's result, a path read with pandas (CSV as text, then the row-value rule), converted with `jsonable` | `python run.py report`. No Node |
| Deck | Embedded in each box | `deck.js build`: CSV and JSON with `item.js` `loadRows(file, name)` (the row-value rule applied; over 10,000 rows it throws the STOP message below; `readRows` stays as it was, all text, for `fill`); a report table with `python run.py data <section> <table> --json` in that report folder | Every build |
| Dashboard | Fetched live | The analysis server (or an export's precomputed results), as today; `Item.jsx` passes `data.rows` | Every filter change |

- Each box carries the rows of every source its script names, keyed as the header wrote them. Two visuals reading
  one file each carry a copy.
- A source over 10,000 rows stops the build: `STOP: data/claims.csv has 46,210 rows; a visual reads a prepared
  table: aggregate it in Python`.
- A report build needs no Node. When Node is on the path, `run.py report` also runs each script in Node to catch
  errors and the checks of section 9 early; without it, those come from `run.py shot` and dev mode.
- A deck build needs Python only when a visual reads a report table (as `refill` does today).
- A dashboard visual reads only its section's rows: a second source stops `npm run check`.

## 9. Checks

Static checks read the script text and run the same way in Python (reports) and Node (decks, dashboards, the
library). Run checks call `checks()` on what the script returned: in Node (`item.js run`, deck `check`, dashboard
`check`, build-index, and `run.py report` when Node is present) and in the page (the runtime writes them to the
box's `data-checks` attribute and the console, prefixed `check:`; `run.py shot`, deck `check`, dashboard
`probe` and `shot` print them; dev mode shows them).

| Check today | After |
| --- | --- |
| Typed figures in chart text (report, deck `chartTextWarnings`, `typedFromData`) | Static: a string literal or template text in the script holding a figure (`7.0%`, `$4.2M`, `1,234`, any number of two or more digits but a year 1900 to 2099), outside the header, format specs and `var(--...)`. Not a figure: a string that is only a size or position (`"56%"`, `"12px"`, `"0.35em"`), a number joined to letters (`12px` inside CSS), and HTML attribute values other than `title`, `aria-label`, `alt` |
| Sample wording left in (report `SAMPLE_WORDS`, deck `sampleWording`, dashboard `SAMPLE_WORDS`) | Static, only outside the library (`file` is not `"sample"`): the script's strings and the basis line against one list, `support/wording.json` (a `sample` entry), and the item's own sample row text |
| MANUAL slots | Static: every `// MANUAL:` line, with file and line, until removed; a required column const still `null` (unless its line carries a MANUAL comment); `const file = null` gives one check, `const file is null: this box has no data yet; point it at its rows ...` (no second "script failed" line) |
| A % or $ format on numbers that do not suit it (report `unit_check`) | Static: each `format` const against its slot's columns: a `%` format on values reaching past 1.5, a `$` format on values all within 1, `month` on numbers, a spec not in section 3 |
| Too many bars, too many lines, an empty series (report, deck `checkChart`) | Run: `checks()` on the returned option. Too many is a **warning** (information for a project, never a reason to fail or to drop a series), each starting `warning: `: more than 4 shown series in one panel (a grid; counted per panel; unless all stacked), a series of more than 12 points (24 when its category axis is periods, 5 for a pie); scatter, heatmap, boxplot, map, custom and other spreads exempt; library items (`file` is `"sample"`) exempt. `item.js run` counts warnings apart from checks. Problems: a series with no data (not an invisible helper); no series; no rows |
| Missing column | Static, at add and at every build: every column const against the columns of `file`'s rows (or, when not there, any other source the header names): `check: s2_paid_by_type.visual.js: column "paid" is not in by_claim_type (its columns: ...)` |
| The script fails | Run: its message, file and line where the engine gives one |
| Hover readouts (sweep-add) | As today, page level; `h.fmt` functions format the readout |
| Accessibility table | As today for an option; a freeform visual: the header's column consts over `rows`; HTML visuals: none (they are HTML) |

**build-index checks on a visual item** (replacing `chartBlockProblems`, `slotProblems`, `drawBlockProblems`,
`drawSlotProblems`, `drawScriptProblems` and `scriptEchoes` for visual items):

1. The block: one `[data-visual]` box holding one `script[type="text/x-visual"]` and one `script[data-rows]`, then
   an optional `.key` and the `p.basis` line (required).
2. The header parses; `file` is `"sample"` and every `*_file` is a key of the sample rows; every data-note slot has
   its const in the right shape (`one`: a string; `one or more`, `any`: a list; `optional`, `figure`: a string or
   `null`); every column const names a sample column; no other const but `*_file` and `*_format`.
3. The function: one `export default`, no `import`, no other `export`; no colour (hex, `rgb(`, colour words, in
   the script's strings) but `var(--...)` strings and `h.theme`; no font family; none of the sample rows' text
   (4 characters or more) in a string, and no three sample values in a row typed as a list (`[60, 45, 80`).
4. It runs in Node on the sample: returns an object with `series`, a function, or a string, and `run()`'s checks
   (lint and run checks) find nothing.
5. What `item.js` prints for it stays under 6 KB (12 KB when it returns a draw function).
6. The data note and field-word rules (sample column names too: `measure_a` passes, `region_total` fails), the
   library detection (a visual with no other library: `HTML/CSS` when it uses `h.html`, else ECharts) and the
   outside-file rule (a visual drawing with D3 and the like loads its pinned urls, as a freeform chart), as today.
   A librarian-saved visual item (not in `original-samples.txt`) has at most 6 sample rows.

`item.js check <id>` runs exactly these, through build-index.js's exported `itemProblems(it, ctx)`.

## 10. Each tool's commands after the change

**Add.** Same command names and options as today, minus the reshaping the deck did in Node.

| Tool | Command | Copies and fills | Prints |
| --- | --- | --- | --- |
| Report | `python run.py add-section <name> --use <id> --source <src> --slot ...` (needs Node, as today) | Writes the calculation into `sN_<name>.py` as today, then `sN_<name>.visual.js` from `item.js script` with `file` set to the calculation's table | The visual's path, its header, the words to write, every `MANUAL:` / `info:` / `note:` line |
| Deck | `node deck.js add <deck> [<slide>] <id> --data <file> \| --from <report>::<section>::<table> --slot ...` | The slide file with an empty spot carrying `data-visual-file`, and `NN-<name>.visual.js` | The same |
| Dashboard | `npm run new-section -- <name> --use <id> --page <tab> --tables ... --slot ...` | `meta` as today (the Python instructions), and `sN_<name>.visual.js` with `file` set to the section id; the columns checked against the section's rows | The same |

The deck's `--by`, `data-shape` and worked-out slots go: a deck reads a chart-ready file. A missing column is
reported by `item.js script` (section 6) in every tool, with the source's columns listed.

**Refresh on new data:** rerun the data script, rebuild.

| Output | Steps |
| --- | --- |
| Report | Rerun the script that writes any `data/` file it reads; `python run.py report` (sections recompute their tables, as today) |
| Deck | Rerun the data scripts (and the report, for report tables); `node deck.js build <deck>`. `refill` goes: nothing in a slide holds data |
| Dashboard | `npm run pipeline` (as today); the page reads the new rows. An offline copy: `npm run export` |

## 11. What else reads the old chart block

| Piece | Reads now | Reads after |
| --- | --- | --- |
| Deck words (`slideSeries`: `{largest:$short}` on a slide) | The chart JSON's series and `col`, table cells' text, `data-words` blocks | Each visual's header and rows: numeric column consts give the series, the first text column const the labels; same metric names. A `data-words` element keeps only `data-file` and `data-columns` (label and value columns), no copied data |
| Report dev mode (`S5.chart`) | The section file's `CHART` | Points at `sections/s5_<name>.visual.js`; the run checks show on the card |
| Deck dev mode | `data-source`, chart JSON | The spot's `data-visual-file` and the script's header |
| Dashboard dev mode | `slots`, filled HTML marks | The section's `.visual.js` header; figures in an HTML visual all come from rows, so only typed ones (static check) are marked |
| `npm run tables` (commentary) | Section data and metrics from `check.py` | Unchanged |
| Report export to Excel (`run.py data`, `EXPORT`) | The calculation's tables | Unchanged |
| Offline packing (offline-html skill) | The ECharts CDN url, freeform library urls | The new ECharts url (section 12); visual scripts and rows are already inline |
| Gallery, thumbnails | The item drawn live | Unchanged; items draw through the runtime |
| save-item.js (librarian) | A filled option or HTML, reversed into slots | The project's `.visual.js`: header set to `file = "sample"` and role-named columns, made-up sample rows written (real labels and values never kept), data note written from the header, then `item.js check` and `run` |

## 12. ECharts version

One version everywhere: ECharts **6.1.0**. `https://cdn.jsdelivr.net/npm/echarts@6.1.0/dist/echarts.min.js` in every
library item's head and save-item.js `ECHARTS`, the reports build (`run.py` `ECHARTS_CDN`) and decks (`deck.js`);
`"echarts": "6.1.0"` (exact, no caret) in the dashboard starter. A report folder's own `echarts.min.js` (offline)
must be that version. The library's pictures under 6.1.0 match those under 5.5.1.

## 13. Old-form copies

One answer: each tool gets a convert command, and the old form stops building.

| Tool | Command |
| --- | --- |
| Report | `python run.py convert` (every section; needs Node) |
| Deck | `node deck.js convert <deck>` |
| Dashboard | `npm run convert` |

Convert re-adds each old visual from the library by its recorded id (`USE`, `data-item`, `meta.use`) with its
recorded wiring (`DATA`/`SLOTS`/`FORMAT`; `data-source`/`col`/`data-cols`/`data-format`; `slots`/`format`), so the
new script is the library's readable one. The old block goes to `<name>.visual.old.txt` beside it, which no build
reads; every build prints `check: <file>.visual.old.txt: the visual before conversion; redo any hand edits in
<file>.visual.js, then delete it`. A visual with no library id (an own section, a `CHART` written as a Python
function) gets a stub script with a `MANUAL` line and the same `.old.txt`. A build meeting an old-form section,
slide or dashboard section stops and names the convert command.

## 14. Addendum: the other item types follow the same idea

You paste one thing; its top says where its data comes from; you edit it there. This section brings text boxes,
slides and layouts, mastheads, shells, controls, filters and themes in. It overrides the out-of-scope line at the top
and section 6's "Slides keep their static sample charts". Unchanged: words the author writes (titles, bullets,
headlines, `{metric}` placeholders) and the rule that a script sits in its own file beside its slide or section,
written by the same command.

**Common rules.**

- Anything in these types that shows a figure from data is a box (section 6): a visual script with its sample
  rows. In the library it is a `<spot>.visual.js` file beside the item's markup, its rows in `sample.json` under
  the spot's name. In a project it is a `.visual.js` file, placed as section 2 says.
- The library holds these types as folders (14.0). Themes, shells, mastheads, controls, slides and layouts (LY-02 to LY-05
  and the text boxes LY-10 to LY-15) are one folder each: `items/<type folder>/<id>-<name>/`.
- Two new report source forms, allowed in any report visual: `"<section id>::<table>"` (a table that section's
  calculation returns) and `"<section id>::metrics"` (that section's scalar metrics as **one row**, a column per
  metric). The deck gets the same through `reports/<r>::<section>::metrics`. The dashboard gets one reserved source,
  `"meta"`: one row (`as_of`, `updated`) from the data manifest. Only frame boxes may use it.
- `item.js` gains three things. `item.js <id> --json` on an item that holds boxes gives `visuals: [{ spot, id,
  script, data }]`, and `html` with each box emptied to `<div data-spot=".." data-item=".." data-visual-file="">`.
  `item.js script <id> --spot <spot> ...` fills that one box's header. `item.js script <new id> --from <old.visual.js>
  [--col ...]` is used for swaps (14.2). These read the one-file form of the folder types, kept in `items/_old/`
  until the tools read the folders; for a folder item use `item.js files <id>`, `check <id>`, `run <id>`, `shot <id>`.

### 14.0 The folder shape

One folder per item for themes, shells, mastheads, controls, slides and layouts (the exact files per type:
`piece-folders.md` in the design-library-maintenance skill).

```
items/<type folder>/<id>-<name>/
  item.md             id, type, name, purpose, from; data and recipe (a box of its own); boxes; places
  <piece>.html .css .js   the item's own markup, styles, script (no engine, tokens or kit styles)
  <spot>.visual.js    one per box that shows data: a visual script, file = "sample"
  sample.json         { "places": { name: sample words }, "rows": { spot: { "sample": [...] } } }
  preview.html        written by the build: the item drawn by itself; never edit, never copy
```

- Placing = copy the files and fill the `{{name}}` places. No tool cuts markup out of a page or builds HTML from strings.
- A place is a piece of the page or a word from the page map, never a figure. A figure shows only through a box.
- Line 1 of every file: `<id> <name>, copied from the design library. Edit freely.` as a comment.
- Type files: theme `theme.css` (one `:root` block, the series as `--series-1: var(--navy)` ..., colours kept once; a font adds
  `theme-fonts.css` and its licence `.txt`); shell `frame.html .css .js`; masthead `masthead.html .css`, `period.visual.js`;
  control `control.html .css .js`; slide `slide.html`; layout `layout.html .css`; text box `text.visual.js`, `text.css`.
- `item.md` lines a tool reads for a difference between items: `boxes: chart=CT-44; chart-2=TB-16` (the library visual each
  box holds), `sits: top` (a summary), `once: true` (a control that works once per page).
- `item.js files <id>` lists what a tool copies (all files less `item.md`, `sample.json`, `preview.html`).
- The build writes `preview.html` in each folder, and `tokens.css`, `kit.css`, `deck.css`, `item-engine.js` in `support/`;
  a preview loads those and holds none of them.

### 14.1 Text boxes (LY-10 to LY-15's note)

A text box is a hero card. Its script reads one row of figures and returns the sentences, figures included, as
`h.html`. Its slots are `figure`, `figure_2`, ... (kind `figure`: a column, first value used; formats
`format`, `figure_2_format`, ...). The library's sentences are sample wording, and the sample-wording check flags
them in a copy until they are rewritten. `WORD:` markers and `figure-n` spans go.

```js
// LY-14 note-callout, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (text, figure)
const file     = "s2_paid_by_type::metrics";
const figure   = "largest_share";
const figure_2 = "largest_label";
const format   = ".0%";

export default (rows, h) => h.html`
<aside class="lib-panel nt"><p class="lib-lab">Read with care</p>
<p>${h.first(rows, figure_2)} claims make up ${h.format(h.first(rows, figure), format)} of the paid amount.</p></aside>`;
```

| Output | File and place | Where its rows come from |
| --- | --- | --- |
| Library | The folder: `text.visual.js` (the script is the whole text box, its container too), `text.css`, one-row sample in `sample.json` (role-named columns) | Sample |
| Report | `texts/<name>.visual.js`; `report.py` `TEXTS` keeps its place; `texts/<name>.html` goes | `<section>::metrics`, `<section>::<table>` or a `data/` path; one `*_file` per extra section |
| Deck | `NN-<name>.visual.js` in a slide spot: `<div data-item="LY-14" data-visual-file=".." data-spot="text">` | A `data/` file a Python script writes (one row of figures), or `reports/<r>::<section>::metrics` |
| Dashboard | A section like any other: `sN_<name>.jsx` + `.visual.js`, `file = "sN_<name>"` | The section's analytic returns one row: `{"data": {"rows": [{"largest_share": .., ...}]}}`, at the current filters |

LY-15 holds two boxes: the chart (`chart.visual.js`, any visual) and the note (`text.visual.js`). In a report the note is
`add-text --in <section>`. In a deck the two are `.visual.js` and `.visual-2.js`. In a dashboard they are
`sN.visual.js` and `sN.visual-2.js`, and the note's figures are columns of the section's rows (the same on every row).

- **Add.** `run.py add-text <name> --use LY-14 [--in|--after <s>] [--file <src>] --slot figure=<col>`. The default
  file is `<s>::metrics` when placed in or after a section. `deck.js add <deck> [<slide id>] LY-14 --data <file>
  --slot ...` goes into the slide's first `text`/`bullets` spot (or `--spot`), or onto a plain slide of its own.
  `npm run new-section -- <name> --use LY-14 --page <tab> --slot ...` writes a stub analytic that returns one row.
- **Convert.** Each `{section.metric:fmt}` becomes a `figure_n` const with the right `file`/`*_file`. The written
  sentences go to `.visual.old.txt`, with a MANUAL line to rewrite them in the script.

### 14.2 Slides and layouts with a chart or table inside

In the library, every chart or table spot (LY-03, LY-04, LY-05, LY-15; the 29 slides' 30 charts; the BD-08, CP-07
and DE-04 tables) is a box. A slide's spot names its script file and the id of the library visual whose script it holds;
a layout's is a place `{{chart}}`, `{{chart-2}}`, and its `item.md` says `boxes: chart=CT-44; chart-2=TB-16`:

```html
<div class="chart" data-spot="chart" data-item="CT-35" data-visual-file="chart.visual.js"></div>
```

`chart.visual.js` is CT-35's script (file "sample", line 1 naming CT-35); its rows are `sample.json` under `rows.chart`.
No `[data-echart]` and no typed `<td>` figures remain. Where no library visual fits, a new CT or TB item is made
first.

| Output | Form |
| --- | --- |
| Report | A section whose `LAYOUT` is LY-03/04/05/15. Its visual fills the layout's chart spot; a second box is `sN_<name>.visual-2.js`. `add-section --layout LY-04` with no `--use` takes the box's own id |
| Deck | `deck.js add <deck> CH-06 --data <file> \| --data chart-2=<file> --slot [<spot>.]<slot>=<col>` writes the slide and one `.visual.js` per box (`chart`: `.visual.js`, `chart-2`: `.visual-2.js`). A box given no data: `file = null` with a MANUAL line |
| Dashboard | A section using a layout: the section's visual in its chart spot. Two boxes: `.visual-2.js`, same section rows |

**Swap**: one command per tool. Each replaces the visual in a section, slide spot or text box with another library
visual item, through `item.js script <new> --from <old>`. It keeps `file` and every `*_file`, and carries each slot
(and its `_format`) that the new item also has. It asks only for the new item's other slots: `--slot`, else a MANUAL
line, and it prints them. Its `carried` info line lists only what the new header takes. It updates `data-item` / line 1 / `meta.use` and leaves the old script as
`<name>.visual.old.txt` (section 13's check).

| Tool | Command |
| --- | --- |
| Report | `python run.py swap <section id \| text name> <id> [--spot chart-2] [--slot ...]` |
| Deck | `node deck.js swap <deck> <NN> [<spot>] <id> [--slot ...]` |
| Dashboard | `npm run swap -- <section id> <id> [--spot chart-2] [--slot ...]` |

**Convert.** A copy whose spot holds a static chart or typed table gets the library item's current box, with
`file = null` and a MANUAL line.

### 14.3 Mastheads

In the library a masthead is `masthead.html` with a `{{place}}` for each word: `{{title}}`, `{{description}}`,
`{{prepared_by}}`, `{{date}}`, `{{logo}}`; `item.md` lists them, the sample words are in `sample.json`. Each optional place sits
alone in its own element (a label is the element's `data-label`, shown by CSS), so a fill that removes the element when the
place is empty leaves no gap, separator or label. `{{period}}` is a box: `period.visual.js` (the masthead's own script, one
sample row). A masthead holds as many boxes as its design has: any other (MH-01's lead card and its trend chart) is a place of
its own (`{{figure}}`, `{{chart}}`) with its own `.visual.js`, `item.md` naming the library visual it holds
(`boxes: figure=HC-01; chart=CT-47`):

```js
// MH-04 compact-bar, copied from the design library. Edit freely.
// data: value (text, figure)
const file   = "s1_paid_by_month::metrics";
const value  = "last_month";
const format = "month";
export default (rows, h) => h.html`Data through ${h.format(h.first(rows, value), format)}`;
```

| Output | Band lives in | Period box | Settings that go |
| --- | --- | --- | --- |
| Report | `page.html`'s masthead block, text typed in it; `<title>` is taken from the title spot | `<span data-visual-file="masthead.visual.js">` → `reports/<r>/masthead.visual.js` | `report.py` `TITLE`, `DESCRIPTION`, `PREPARED_BY`, `DATE`, `PERIOD`, `LOGO` |
| Dashboard | `Src/Shell/frame.html` (14.4) | `Src/Shell/masthead.visual.js`, `file = "meta"`, `value = "as_of"` | config `title`, `description`, `preparedBy`, `date`, `period`, `logo`, `masthead`, `shell` |
| Deck | Not used | | |

A logo is an `<img src="<file beside the page>">` or an `<svg>` typed in the logo spot. The report build inlines a
local `img src`.

- **Add.** `run.py masthead MH-02 [--file <src> --col value=<col>]` and `npm run masthead -- MH-02 [--col
  value=as_of]` swap the band, keeping the typed text of every spot the two bands share. With no source, the period
  box becomes its sample words as plain text.
- **Convert.** Writes the old settings' values into the spots and deletes the settings. A placeholder in
  `PERIOD`/`period` becomes the period box.

### 14.4 Shells

In the library a shell is `frame.html` with the places `{{masthead}}`, `{{controls}}`, `{{sections}}`, `{{footer}}` (root
`data-shell="<kind>"`), `frame.css` and, for a menu or tabs, `frame.js`. A menu or tabs is an empty `data-nav` element. The js
builds it from the `<section>` children of `[data-spot="sections"]`, rebuilds it on `item:layout` (a section shown, hidden or
added), and on a tab change fires `item:tab` (`detail: { id }`) and calls `ItemHost.resize()`. Tabs hide with `data-tab-hidden`.

- **Report.** Unchanged (`page.html`). The build gives each section's `<section>` `id="<section id>"` and each text
  box's root `id="<text name>"`.
- **Dashboard.** `Src/Shell/frame.html` is one file holding the frame: `<style>` (shell and masthead item CSS), the
  shell's block with the masthead's block in its masthead spot, and `<script>` (the shell's js). `Components/Shell.jsx`
  becomes a fixed mount. It puts `frame.html` in once and runs its script. It portals the dashboard-level filters to
  just under the masthead, and each tab's `<section id data-label>` into the sections spot. It fires `item:layout`
  after they render and follows `item:tab` for the current tab. Boxes with `data-visual-file` in the frame are drawn
  with `ItemHost.drawVisual`. `Src/Shell/shell.jsx`, `masthead.jsx`, `Components/Masthead.jsx` and the `@frame`
  hashes go. `npm run shell -- SH-02` rewrites `frame.html`, keeping its masthead block.
- **Convert (dashboard).** Writes `frame.html` from config `shell` + `masthead` (14.3), then deletes the old files.

### 14.5 Controls in a report

The control's own files list what it shows and hides, and carry the code that does it. Sections lose `WHEN`;
visuals lose `data-when`. In the library a control is `control.html` (the root `data-control="<kind>"
data-name="{{name}}"`, the sample options, `{{label}}`), `control.css` and `control.js`. `control.js` opens with three consts,
then the code that applies them on load and on each change (set `hidden`, fire `item:layout`, send `item:change`):

```js
// CL-05 dropdown, copied from the design library. Edit freely.
const name  = "region";
const shows = {"north": ["s2_trend"], "south": ["s3_south", "south_note"]};
const rows  = [];   // sections whose table rows are matched by each row's data-value
```

Nothing else in `control.js` is specific to a report or a dashboard, so a tool never strips lines from it; a difference
between controls is an `item.md` line (`once: true`). `reports/<r>/controls/<name>.html`; `report.py` `CONTROLS` keeps its
place. The `shows` keys are values and the targets are section ids or text names:

- One-value controls (CL-02, 04, 05, 08; a toggle's keys are `true`/`false`): a listed target shows only while the
  current value lists it.
- List controls (CL-01, 06): a listed target shows when any chosen value lists it, or when nothing is chosen.
- `const rows = ["s3_table"]` (any control): the rows (`tbody tr`) of those sections' tables are matched by each row's
  `data-value` (choice, list, range, date) or by its text (search). The table visual writes
  `data-value="${r[col]}"` on its rows.
- Targets listed nowhere are always shown. Applying the list sets `hidden` and fires `item:layout`, and the starting
  state is applied on load. The library's `shows` holds a sample map; its js ignores ids that are not on the page.

- **Add.** `run.py add-control <name> --use CL-05 [--in <s>] --shows <value>=<target>[,<target>] ... [--rows <s>]`.
- **Convert.** Folds every `WHEN` and `data-when` into `data-shows`, turns `data-when-<name>` on rows into
  `data-value` plus a `rows` entry, then deletes the marks.

### 14.6 Filters in a dashboard

The filter's own file names its column at the top. The header uses section 2's grammar; the dashboard reads which
filters exist from the files present.

```jsx
// CL-06 multi-select, copied from the design library. Edit freely.
const column = "claim_type";
const label  = "Claim type";
const type   = "multi";        // choice, multi, dates, search, toggle, period
const place  = "dashboard";    // "dashboard", "tab:<tab id>", "section:<section id>"

export default function Filter({ value, options, onChange }) { /* the CL-06 markup */ }
```

`dashboard/Src/Filters/<name>.filter.jsx`, where the filter's name is the file's name. The page reads them with
`import.meta.glob('./Filters/*.filter.jsx')`. The server reads the same headers (JSON after `=`) for its filter
columns and cascades. The JSX ports in the dashboard tool (`Tools/controls/CL-xx.jsx`) gain this header. Config
`filters` goes; `parameters` (slow filters) stays.

- **Add.** `npm run new-filter -- <name> --column <col> [--use CL-06] [--type ..] [--place ..]` checks the column
  against the loaded tables.
- **Convert.** Writes one file per config `filters` entry, then deletes the entry.

### 14.7 Themes in a dashboard

In the library a theme is one `theme.css`: line 1 the copied-from comment, then one `:root` block with every token and the
chart series order as `--series-1: var(--navy)`, `--series-2: var(--blue)` ... (colours kept once; the runtime reads the series
from these tokens). `dashboard/Src/theme.css` holds line 1 `/* TH-02 dark, copied from the design library. Edit freely. */`,
then the `:root { ... }` block exactly as `node support/item.js theme TH-02` prints it, the same block a report and a deck
paste. `main.jsx` imports it. `Lib/theme.js` reads the tokens from the page's computed style, as the runtime does.
`Themes/`, `tokens.json`, its `effects`, and config `theme` go. A `Reports/` file's `themeOverrides` are written as
custom properties over the block.

- **Add.** `npm run theme -- TH-02` replaces the file.
- **Convert.** Uses the library block of the config's theme id. With no library, it builds the block from
  `tokens.json`'s colours and adds a MANUAL line.

### 14.8 Checks

**build-index**, per type. Every box also passes the visual checks 2 to 4 of section 9 on its sample.

| Type | Fails when |
| --- | --- |
Every folder item first fails on the folder checks (`piece-folders.md`): a missing file, a place not in `item.md` (or listed
but in no file), a figure in a place, a box script with no sample rows, a spot naming a script not in the folder, the shared
engine, tokens or kit styles inside a file, a hard-coded colour or font, line 1 not the copied-from comment.

| Type | Also fails when |
| --- | --- |
| Text box (LY-10 to 14, LY-15's note) | No `text.visual.js` of its own; a `figure-n` span or `WORD:` in it; a typed figure in the script |
| Slide, layout | Any `[data-echart]`; a chart or table spot that is not a box naming an existing visual item (`data-item`, `<spot>.visual.js`); a `<td>` holding a typed figure. Words in text, bullets, figure and headline spots are sample wording the author overwrites, figures included; a box's sample labels match them (`2023`, `Q1`: the no-dates rule is for librarian-saved items only) |
| Masthead | An optional place not alone in its own element; a typed `period` place (it is a box); a box other than the period not naming a library chart, table or hero card in `boxes:` |
| Shell | No `{{masthead}}`, `{{controls}}`, `{{sections}}` or `{{footer}}` place; a `data-nav` element that is not empty; js not handling `item:layout` or not firing `item:tab` |
| Control | `control.js` not opening with `const name`, `const shows`, `const rows`; naming a section or a tool; not applying `shows`; the root's `data-name` not `{{name}}`; `data-when` anywhere in the library |
| Theme | A token of the default theme missing; a `--series-N` token that is not `var(--<colour token>)`; a colour repeated outside `theme.css`; a font file that is more than `@font-face` rules or has no licence `.txt` |

**Each tool's build or check** stops, naming `convert`, on any old form: `texts/*.html`, the masthead settings in
`report.py` or the config, `WHEN` or `data-when`, `Src/Shell/*.jsx`, config `filters`, `Themes/*/tokens.json`, or a
static chart in a slide. It prints a `check:` line for a `data-shows` target that does not exist, a filter column in
no loaded table, and two filters on one column at one place.
