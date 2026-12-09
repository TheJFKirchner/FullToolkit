# Add a section

Goes with `dashboard-basics.md`.

## A new dashboard

1. Copy the folder `<skill>/starter-plain/` to the project's dashboard folder.
2. `page-map.json`: the title, the tabs, the filters, and the `purpose` lines from your brief, word for word.
3. The data: `dashboard-basics.md`, "The data". Then `python run.py status` lists the tables and their columns.

## Design the section

Start from the section's purpose line. Its job decides its form.

| The section's job | Form |
| --- | --- |
| Open a tab | A summary band: three or four figures in one row (figure tiles, HC-15), with `"kind": "hero"` |
| One number matters | A hero card |
| A trend over time | A line by month; the headline says the turn |
| A ranking or a split | Bars, largest first |
| One group against the rest | Bars, one kept in colour |
| The rows behind a figure | A table |
| A caveat on the data | A callout text box |

- Each tab opens with a summary, then goes from the widest view to the detail.
- A headline that holds under every filter. A section that cannot: it ignores that filter.
- Figures and small charts side by side in a row; one wide chart alone.
- Vary the form down a tab. Never the same form three sections running.
- No movement unless the brief asks for it.
- Never: a chart with more than 20 bars or 8 lines, a decorative line or bar, a figure with no label.

## Pick

- Named in the brief: use it.
- Not named: pick from the library's lists, `<lib>/support/index/` (`charts.md`, `tables.md`, `hero-cards.md`, `layout.md`). Report the pick and the runner-up.
- Nothing fits, or the brief asks for the dashboard's own: "Your own visual", below.

## A library chart, table or hero card

1. Make the folder `sections/<id>/`.
2. Copy the piece, `<lib>/items/<type>/<id>-<name>.visual.js`, there as `visual.js`, and fill it in (`dashboard-basics.md`, "A section: three files").
3. Write `data.py`: the rows the visual's header names, and the figures the words use. Examples below.
4. Write `settings.json`: headline, note, basis.
5. Add `"<id>"` to its tab's `sections` in the map, in its place.
6. `python run.py check`, then `status`: its totals agree with the table's.

- A chart that loads an outside library (its `// loads:` line): it needs internet. A map chart: also copy `<lib>/support/maps/<map>.js` and its licence to `lib/maps/`.

## A text box (LY-10 to LY-14)

1. Copy `<lib>/items/layout/<id>-<name>/text.visual.js` to `sections/<id>/visual.js`.
2. `data.py` returns one row of figures. Set the `figure`, `figure_2` consts to its columns.
3. Rewrite its sentences in the script. Figures stay `h.format(h.first(rows, figure), format)`.
4. `settings.json`, the map line, check.

## Your own visual

- `sections/<id>/visual.js`, line 1 `// own`, then `// note:` lines.
- It needs a `const file = "rows";` line, one const per column the body reads, `const format`, and one `export default (rows, h) => ...`.
- The body returns one of: an ECharts option (echarts.apache.org/en/option.html); a draw function `(el) => { ... }` with a `// loads: <url>` line for its library; HTML from `` h.html`...` `` with the kit classes (`lib-panel`, `lib-cards`, `lib-card`, `lib-lab`, `lib-big`, `lib-table`).
- Helpers: `h.fmt(format)`, `h.format(v, spec)`, `h.title(column)`, `h.first(rows, column)`, `h.unique(rows, column)`, `h.theme`. More only when these are not enough: `<lib>/support/chart-scripts.md`.
- A reference line, an average, a share: a column `data.py` returns. The visual never works it out.
- No tooltip (the runtime adds it). No figure typed in the script's text.

## data.py, three shapes

A sum by one column, largest first, following every filter:

```python
# Paid amount by claim type, paid claim lines only.
# note: Sums paid_amount per claim type from the claims table. Follows every filter.
from pylib.dash import extremes, sum_by

def run(db, filters):
    rows = sum_by(db, "claims", by="claim_type", value="paid_amount", filters=filters, only={"status": "paid"})
    return {"rows": rows, "figures": extremes(rows, "claim_type", "paid_amount")}
```

A sum by month:

```python
# Paid amount by paid month, paid claim lines only.
# note: Sums paid_amount per paid month from the claims table. Follows every filter.
from pylib.dash import extremes, sum_by

def run(db, filters):
    rows = sum_by(db, "claims", by="paid_date", value="paid_amount", month=True, filters=filters, only={"status": "paid"})
    top = extremes(rows, "paid_date", "paid_amount")
    last = rows[-1] if rows else {}
    return {"rows": rows, "figures": {**top, "latest": last.get("paid_amount"), "latest_label": last.get("paid_date")}}
```

Headline for it: `"Paid peaked at {largest|compact} in {largest_label|month}"`.

One row of figures, for a summary band or a hero card:

```python
# Summary: paid total, paid lines and paid per line.
# note: One row from the claims table, paid lines only. Follows every filter.
from pylib.dash import columns, one, where

def run(db, filters):
    w, params = where(filters, columns(db, "claims"), only={"status": "paid"})
    f = one(db, "SELECT coalesce(sum(paid_amount), 0) AS paid_total, count(*) AS paid_lines, "
                f"coalesce(avg(paid_amount), 0) AS paid_per_line FROM claims {w}", params)
    return {"rows": [f], "figures": f}
```

Headline for it: `"Paid claims totalled {paid_total|compact} over {paid_lines|int} claim lines"`.

- Any other calculation: plain Python or SQL on `db`, in the same shape.
