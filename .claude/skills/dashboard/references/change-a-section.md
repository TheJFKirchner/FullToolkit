# Change a section

What this does
1. Every section is one file, `Src/Sections/sN_<name>.jsx`. A change is an edit of that file only.
2. When the page draws (and whenever the data or a filter changes), the rows Python worked out are put into the
   copied item's data lists. Everything else in the file (names, colours, labels, axis settings) stays as you wrote it.
3. `npm run check` shows whether it works; one `npm run shot -- <tab>` at the end shows how it looks.
Find the file: `npm run status` lists each section's id, file, title and item. Run commands in the dashboard folder.
A part named by its dev label (S5, S5.chart, F1): `npm run status` prints each label beside its file (`dev-mode.md`).

The parts of a section file (a shortened example)
  export const meta = {
    id: 's1_paid_by_lob', title: 'Paid amount by line of business', tab: 'overview', use: 'CT-34', size: 'half',
    tables: ['claims'], x: 'line_of_business', y: ['paid_amount'], agg: 'sum', ignore: ['lob'],
  };                                  <- the numbers: table, group-by column (x), number columns (y), how added up
                                         (also possible: keys: ['product'] more columns to group by, one row per
                                         combination; shape: 'rows' the table's rows as they are, for points)
  export const slots = { label: 'line_of_business', value: ['paid_amount'] };   <- which column feeds each part
  export const names = { paid_amount: 'Paid' };      <- the words readers see for a column (legend, headings)
  export const format = { paid_amount: '$short' };   <- how numbers print (the list below)
  export const note = `- {largest_label|name} is largest, with {largest|compact}.`;   <- text above, live figures
  const basis = 'Paid claims by line of business, Jan to Jun 2026.';                   <- the line under the chart
  const chart = { xAxis: {...}, yAxis: {...}, series: [{ slot: 'value', type: 'bar', ... }] };  <- the copied item
  (a table or hero card has `const html = \`...\`` instead of `chart`)
  The metrics a note may use are listed by `npm run status` ("metrics ...") for each section.

Edit 1: reword (one command sets all of a section's words and number formats; do not edit them one at a time)
  npm run reword -- s1_paid_by_lob --title "Paid claims are highest for Medicare" --note "{largest_label|name} is largest, with {largest|compact}. | {smallest_label|name} is smallest." --basis "Paid claims by line of business, Jan to Jun 2026." --name "line_of_business=Line of business" --name "paid_amount=Paid"
  -> "reword: s1_paid_by_lob ...: title, note, 2 names, basis changed", then "note says:" with the real figures in

  | Part | What it sets |
  | --- | --- |
  | `s1_paid_by_lob` | the section's id, from `npm run status` |
  | `--title`, `--description` | the heading; the 8 to 10 words `status` lists |
  | `--note` | the text above; a bar with a space each side starts the next bullet (as above); keep `{metric|format}` for figures |
  | `--basis` | the line under the chart (under a table or tiles: their source line) |
  | `--caption` | the caption above a table |
  | `--name "column=words"` | what readers see for a column: legend, table heading, tile label. Repeat it per column |
  | `--x-axis`, `--y-axis` | a chart's axis names |
  | `--format 'column=format'` | how a figure prints (the Formats list below). Repeat it per column or tile label; `*` = every other column |
  - Give only the parts that change. Keep every quote.
  - `--format` takes single quotes, in every shell: `--format 'paid_amount=$short'`. In double quotes the shell swallows `$short`.
    It prints each figure as readers will see it: `format: paid prints as $short (10454782.36 shows as "$10.5M")`.
  - Read the "note says:" line: it shows each figure as readers will see it. A "check:" line names a wrong percent.
  - An unknown section, option, column or metric: an error that lists the right ones, and nothing is changed.
  - "Sample values" and the sample caption go when `--basis` and `--caption` are set.

Edit 2: a third line on a line chart
  1. Add the column to `meta.y`:  y: ['paid_amount', 'billed_amount', 'rows'],
  2. and to the part:             value: ['paid_amount', 'billed_amount', 'rows']
  3. Optional, its own look: add one more object to `chart.series`, copied from the one above, with
     `name: 'Claims', yAxisIndex: 1, lineStyle: { type: 'dashed', color: 'var(--orange)' }` and `data: []`, and make
     `yAxis` a list of two axes: `[{ type: 'value', name: 'Dollars' }, { type: 'value', name: 'Claims' }]`.
     With a second axis on the right, make `grid.right` bigger (e.g. `right: 200`) so the line-end names clear
     its numbers. Without step 3 the extra column repeats the last series in the next theme colour.
  4. format: { rows: 'comma' }; names: { rows: 'Claims' }.
  One line per category instead: `by: 'line_of_business'` in `meta`, and `value: '*'` in `slots`.

Formats (in `format`, per column; `'*'` for any column not listed)
  | Name | Prints 1234567.8 as | Use for |
  | --- | --- | --- |
  | `$short` | $1.2M | money in a chart |
  | `$comma` | $1,234,568 | money in whole dollars |
  | `short` | 1.2M | large counts in a chart |
  | `$cents` | $1,234,567.80 | money with cents: a cost per member per month, a cost per claim |
  | `comma` | 1,234,567.8 | counts and plain numbers |
  | `pct` | 6.6% (for 6.6) | a column already in percent (0 to 100): a `share` column |
  | `.1%` | 6.6% (for 0.066) | a column holding a ratio (0 to 1) |
  | `month` | Jun 26 (for 2026-06) | a month column |
  | `'{value} days'` | 1,234,567.8 days | anything else: a pattern |
  Whole dollars, e.g. a table of paid amounts: format: { paid_amount: '$comma' } -> $7,475,803.
  - `$short` and a note's `{m|compact}` print the same text ($10.5M), so a tile and the note beside it agree.
  - Rows must hold plain numbers. A number typed as text in Python ("1,234.50") gets no format: no $ and no %.

Formats in a note, basis or caption (`{metric|format}`): a different list from the one above
  | Write | Metric is | Prints |
  | --- | --- | --- |
  | `{m|pct:1}` | a ratio: 0.066 | 6.6% (`pct:0` -> 7%) |
  | `{m|change}` | a ratio: 0.052 | up 5.2% (down ..., flat) |
  | `{m|pts}` | a difference of two ratios: 0.06 | 6.0 points |
  | `{m|num:1}%` | already in percent: 6.6 | 6.6% |
  | `{m|compact}` | 1234567.8 | $1.2M |
  | `{m|money}`, `{m|money:2}` | 1234567.8 | $1,234,568 ; $1,234,567.80 |
  | `{m|short}`, `{m|int}` | 1234567.8 | 1.2M ; 1,234,568 |
  | `{m|name}`, `{m|month}` | text ; 2026-06 | as it is ; Jun 26 |
  - In a note `pct` takes a ratio. Never give it a number already times 100: 6.6 prints 660.0%.
    Example: Python returns `"denied": 0.066`; the note says `{denied|pct:1} of claims were denied` -> 6.6% of claims were denied.
  - `largest_share`, `top_series_share` and `change` from the tool are ratios: use `pct` and `change`.
  - `pct` and `pts` print no minus sign; use `change` when the direction matters.
  - A metric with no format, or one the section lacks: `npm run check` and `npm run reword` say so and list the metrics.

Tiles (hero cards): the unit of each figure
  - One tile per row. The row's `label` picks the tile's format and words: `format: { <label>: ... }`, `names: { <label>: ... }`.
  - Tiles made from columns (`--slot value=paid_amount,rows`): the labels are the column names.
    format: { paid_amount: '$short', rows: 'comma' }; names: { paid_amount: 'Paid cost', rows: 'Claims' }  -> $10.5M ; 7,931
  - Tiles from a Python function: return a short label and a plain number for each row, never text with commas.
    rows: [{"label": "pmpm", "value": 412.37}, {"label": "denied", "value": 0.066}]
    format: { pmpm: '$cents', denied: '.1%' }; names: { pmpm: 'Cost per member per month', denied: 'Claims denied' }  -> $412.37 ; 6.6%
    The format is not written in Python. Set it with the command, one `--format` per row label:
    npm run reword -- s2_key_figures --format 'pmpm=$cents' --format 'denied=.1%'
    (it writes `export const format = { ... }` in the section file; no hand edit)
  - Money always takes a `$` format; a count `comma`; a ratio `.1%`; any other unit a pattern: `'{value} days'`.
  - The unit that is not a sign (per member per month, per 1,000) goes in the tile's name.

Edit 3: axis range, colour (axis names: `npm run reword -- <id> --y-axis "Paid ($)"`)
  yAxis: { type: 'value', min: 0, max: 8000000 }
  Colours (in `const chart`; only theme tokens: var(--blue), var(--navy), var(--green), var(--teal), var(--orange),
  var(--muted), var(--chart-muted)):
  - No colour written: the series take the theme's colours in order (blue, navy, green, teal ...).
  - One series: write it on that series object. Bars: itemStyle: { color: 'var(--orange)' }.
    A line: lineStyle: { color: 'var(--orange)' }, itemStyle: { color: 'var(--orange)' } (the line, then its dots).
  - Every series at once, also one per `by` value: one line at the top of `chart`, colours in series order:
    const chart = { color: ['var(--orange)', 'var(--navy)'], legend: ... }   -> first series orange, second navy
  - A series that repeats (more columns than series objects) drops the copied colour and takes the next in order.

If a part shows "Not filled yet"
  The add command left it on sample data: put a column in `slots.<part>` and add it to `meta.y` (a number) or
  `meta.x` (text); `npm run check` warns until it is done.

Check and look
  npm run check   -> no ERROR; warnings about sample words or column words gone
  When every change is made: npm run shot -- overview   (the tab's id; once for each tab you changed, twice at most)
  Open the picture: the edit is there. Fix any `check` line printed under it. No pictures of filter states.

Title, bullets and hover
  `export const headline`: a template (`'{latest|compact} paid in the latest month'`) or a function of the metrics
  and filter values, `(m, f) => ...`; it is shown as the title and shared with the charts inside. `note` may be a
  function too. Helpers for words that switch with the numbers: `Src/Lib/words.js`. `signed` is a number format.
  A section's own hover text (a tooltip formatter on its chart) is kept: write one where the default does not name
  the thing, its value with units and what it is compared with.
  Every chart is described for screen readers from its title and basis line, with a hidden table of its values;
  nothing to do unless the title or basis is missing.
