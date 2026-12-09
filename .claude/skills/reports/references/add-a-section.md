# Add a section

Goes with `report-basics.md`.

## A new report

1. Copy the folder `<skill>/starter-report/` to `reports/<name>/`.
2. `page-map.json`: the title, and the `purpose` lines from your brief, word for word.
3. `report.py`: the question, the reader, `SOURCES`. `ANSWER` once the sections are in.
4. `python run.py list`: each source's columns, kinds and ranges.

## Design the section

Start from the section's purpose line. Its job decides its form.

| The section's job | Form |
| --- | --- |
| Open the report | A summary: the answer and its three findings |
| One number matters | A hero card |
| A few numbers side by side | Hero cards in one row |
| A trend over time | A line by month; the title says the turn |
| A ranking or a split | Bars, largest first |
| One group against the rest | Bars, one kept in colour |
| The detail behind a claim | A table, the rest folded into "Other" |
| A caveat on the data | A callout note in or after its section |

- Every section proves one point with one visual. Its title is the finding, with a figure.
- The report opens with its answer, then goes from the widest view to the detail.
- Vary the form. Never the same form three sections running.
- No movement unless the brief asks for it.
- Never: a chart with more than 20 bars or 8 lines, a decorative line or bar, a figure with no label.

## Pick

- Named in the brief: use it.
- Not named: pick from the library's lists, `<lib>/support/index/` (`charts.md`, `tables.md`, `hero-cards.md`, `layout.md`). Report the pick and the runner-up.
- Nothing fits, or the brief asks for the report's own: "Your own visual", below.

## A library chart, table or hero card

1. Write the calculation, `sections/sN_<name>.py` (`report-basics.md`, "A section: two files"; shapes below).
2. Copy the piece, `<lib>/items/<type>/<id>-<name>.visual.js`, to `sections/sN_<name>.visual.js`, and fill it in.
3. Add `"sN_<name>"` to `sections` in the map, in its place.
4. `python run.py report`, then `list`: its figures agree with the source's.

- A hero card: the calculation returns one row per tile. No bullets needed.
- A chart that loads an outside library (its `// loads:` line): nothing more to do. A map chart: also copy `<lib>/support/maps/<map>.js` to `maps/<map>.js`.

## A summary or a note (LY-10 to LY-15)

1. Copy `<lib>/items/layout/<id>-<name>/text.visual.js` to `texts/<name>.visual.js`.
2. `file`: one row of figures, usually a section's metrics (`"s2_paid_by_type::metrics"`). Set the `figure`, `figure_2` consts and their formats.
3. Rewrite every sentence. Figures only through `${h.format(h.first(rows, figure), format)}`.
4. Its place in the map: `"text: <name>"` in `sections`, or `"inside": { "<name>": "<section>" }`.

- Summaries: LY-10 the answer and three findings, LY-11 what changed and why, LY-12 a compact band. One per page, first in `sections`; then empty the `ANSWER` headline in `report.py`.
- Notes: LY-13 a findings list, LY-14 a callout for one caveat, LY-15 a note beside a chart (only `inside` a section with a visual).
- `text_kinds` in the map (`summary`, `beside`, `plain`): the first build writes its guess; correct it there.
- A figure from another section: `const trend_file = "s1_trend::metrics";`, then `h.first(files[trend_file], figure_3)` (the function takes `(rows, h, files)`).

## Your own visual

- `sections/sN_<name>.visual.js`, line 1 `// own`, then `// note:` lines, the header consts and one `export default (rows, h) => ...`.
- The body returns one of: an ECharts option (echarts.apache.org/en/option.html); a draw function `(el) => { ... }` with a `// loads: <url>` line for its library; HTML from `` h.html`...` `` with the kit classes (`lib-panel`, `lib-cards`, `lib-card`, `lib-lab`, `lib-big`, `lib-table`).
- Helpers: `h.fmt(format)`, `h.format(v, spec)`, `h.title(column)`, `h.first(rows, column)`, `h.unique(rows, column)`, `h.theme`. More only when these are not enough: `<lib>/support/chart-scripts.md`.
- A reference line, an average, a share: a column the calculation returns (`t["overall"] = df["paid_amount"].mean()`), named in the header (`const reference = "overall";`).
- No tooltip (the runtime adds it). No figure typed in the script's text.

## The calculation, three shapes

A sum by one column, largest first: `report-basics.md`, "A section: two files".

A sum by month, every month of the period:

```python
# Paid amount by month of paid date, every month of the data's period.
# note: Sums paid claims by month of paid date, first month to last; a month with nothing paid shows as zero.
import pandas as pd

def paid_by_month(src, params):
    df = src("claims")
    df = df[df["status"] == "paid"]
    month = pd.to_datetime(df["paid_date"]).dt.to_period("M")
    t = df.groupby(month)["paid_amount"].sum()
    t = t.reindex(pd.period_range(month.min(), month.max(), freq="M"), fill_value=0)
    t = t.rename_axis("month").reset_index()
    t["month"] = t["month"].dt.strftime("%b %Y")
    peak = t["paid_amount"].idxmax()
    m = {"total": t["paid_amount"].sum(), "months": len(t), "first": t["month"].iloc[0], "last": t["month"].iloc[-1],
         "peak": t["paid_amount"][peak], "peak_label": t["month"][peak], "latest": t["paid_amount"].iloc[-1]}
    return {"question": "How did the amount paid move from month to month?", "tables": {"by_month": t},
            "metrics": m, "notes": "Months come from paid date."}

TITLE = "Monthly paid peaked at {peak:$short} in {peak_label}"
BULLETS = ["**Latest month.** {last} paid {latest:$short}, over {months} months from {first}."]
BASIS = "Comes from claims data, October 2024 to September 2026; paid claims only"
```

The top ten, the rest folded into "Other" so the table still adds up:

```python
# The ten members paid the most, every other member folded into one "Other" row.
# note: Keeps the top ten as rows and folds the rest into "Other"; members show by rank, never by id.
import pandas as pd
TOP_N = 10

def top_members(src, params):
    df = src("claims")
    df = df[df["status"] == "paid"]
    t = (df.groupby("member_id", as_index=False)
           .agg(paid_amount=("paid_amount", "sum"), claims=("claim_id", "count"))
           .sort_values("paid_amount", ascending=False, ignore_index=True))
    top, rest = t.head(TOP_N).copy(), t.iloc[TOP_N:]
    top["member"] = [f"Member ranked {i}" for i in range(1, len(top) + 1)]
    other = pd.DataFrame({"member": [f"Other ({len(rest):,} members)"],
                          "paid_amount": [rest["paid_amount"].sum()], "claims": [rest["claims"].sum()]})
    t = pd.concat([top[["member", "paid_amount", "claims"]], other], ignore_index=True)
    m = {"top_paid": top["paid_amount"].sum(), "top_share": top["paid_amount"].sum() / t["paid_amount"].sum(),
         "top_n": len(top), "others": len(rest)}
    return {"question": "How much of what was paid went to the members paid the most?",
            "tables": {"top_members": t}, "metrics": m, "notes": ""}

TITLE = "The top {top_n} members took {top_share:.1%} of what was paid"
BULLETS = ["**Top {top_n}.** They were paid {top_paid:$short}; the other {others:,} members share the rest."]
BASIS = "Comes from claims data, October 2024 to September 2026; paid claims only"
```

- Any other calculation: plain pandas, in the same shape. A count: `("claim_id", "count")`. An average: `.mean()`.
