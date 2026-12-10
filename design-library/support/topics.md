# Topics: calculations, words and pictures

For a builder of a dashboard, a report or a deck. A dashboard and a report have the same form: a topic is three files of one name, its calculations, its words and its pictures, and they copy between the two with no edit. A deck holds no calculation: its builder needs "A topic's words" for how a figure is written, and "A pictures file".
`<lib>` = `design-library`.

## A topic's calculations

`calculations/<topic>.py`:

```python
# Paid claims: by month and by claim type.
# note: Both tables sum paid_amount from the claims table, paid lines only.
from pylib.dash import extremes, sum_by

PAID = {"status": "paid"}

def paid_by(db, filters, column, month=False):
    # Paid amount per value of <column>: the rows, and the figures every such table shares.
    rows = sum_by(db, "claims", by=column, value="paid_amount", month=month, filters=filters, only=PAID)
    return rows, extremes(rows, column, "paid_amount")

def by_month(db, filters):
    # One row per paid month.
    rows, figures = paid_by(db, filters, "paid_date", month=True)
    last = rows[-1] if rows else {}
    return {"rows": rows, "figures": {**figures, "latest": last.get("paid_amount"), "latest_label": last.get("paid_date")}}

def by_type(db, filters):
    # One row per claim type.
    rows, figures = paid_by(db, filters, "claim_type")
    return {"rows": rows, "figures": figures}

TABLES = {"by_month": by_month, "by_type": by_type}
```

- Line 1: what the topic covers.
- `TABLES`: each table's name and its function. A function not listed there is a helper.
- A table's function takes `(db, filters)` and returns `rows` and `figures`. Its first line: a comment saying what one row is.
- `rows`: exactly the columns the pictures drawing it name. A list of dicts or a DataFrame.
- `figures`: every figure the words of its sections use.
- What two tables share (a condition, a sum, a measure) is written once above them (`PAID`, `paid_by`), never copied into each. A table adds only its own grouping and its own figures.
- `filters`: what the reader has chosen in a dashboard; empty in a report. Pass it on to every helper all the same, so the table works in both.
- Never import another topic's file. Two topics need the same thing: a prepared table.
- Filter values only through `where` or query parameters, never pasted into SQL.

| Helper (`from pylib.dash import ...`) | Returns |
| --- | --- |
| `sum_by(db, table, by, value, filters=None, only=None, month=False)` | rows `{by, value}`: `value` summed per `by`, largest first |
| `count_by(db, table, by, name="rows", filters=None, only=None, month=False)` | rows `{by, name}`: rows counted per `by` |
| `extremes(rows, label, value)` | figures `total`, `largest`, `largest_label`, `largest_share`, `smallest`, `smallest_label` |
| `frame(db, table, filters=None, only=None)` | the loaded table as a pandas DataFrame, in load order, narrowed by the filters and the condition |
| `where(filters, columns(db, table), only=None)` | `(where_sql, params)` for your own query |
| `rows(db, sql, params)`, `one(db, sql, params)` | every row as dicts; the first row as a dict |
| `columns(db, table)` | the loaded table's column names |
| `grain(filters)` | month, quarter or year, from a dashboard's `period` filter |

- `only={"status": "paid"}`: a condition the table always applies. Beyond equals: a list for any of several values (`{"status": ["paid", "adjusted"]}`); a pair for a comparison (`{"paid_amount": (">=", 50)}`; also `!=`, `>`, `<`, `<=`, `in`, `not in`, `("between", (50, 500))`); `None` for empty.
- A measure's whole standing condition is one constant (`PAID = {"status": "paid", "paid_amount": (">=", 50)}`). Never typed into a query by hand: `status` cannot see it there.
- `month=True`: `by` is a date; rows come back as `2026-05`, in date order.
- A grouping column that holds numbers (a version, a tier): the table returns it as text with its word (`Version 1`). Left a number, `status` adds it up and a sentence reads "1 claims".

## Tables

One more split of a sum the topic already has: a table that calls the shared function, and its `TABLES` line. Nothing is copied.

```python
def by_platform(db, filters):
    # One row per platform.
    rows, figures = paid_by(db, filters, "platform")
    return {"rows": rows, "figures": figures}
```

Headlines: by month, `"Paid peaked at {largest|compact} in {largest_label|month}"`; by a group, `"{largest_label|name} claims paid {largest|compact}, {largest_share|pct:0} of the total"`.

One row of figures, for a summary band or a hero card:

```python
def totals(db, filters):
    # One row: paid total, paid lines, paid per line.
    w, params = where(filters, columns(db, "claims"), only=PAID)
    f = one(db, "SELECT coalesce(sum(paid_amount), 0) AS paid_total, count(*) AS paid_lines, "
                f"coalesce(avg(paid_amount), 0) AS paid_per_line FROM claims {w}", params)
    return {"rows": [f], "figures": f}
```

Headline for it: `"Paid claims totalled {paid_total|compact} over {paid_lines|int} claim lines"`.

- Any other calculation: plain Python or SQL on `db`, in the same shape.

### With pandas

`frame` gives the loaded table as a DataFrame, already narrowed. The rest is plain pandas.

Every month of the period, a month with nothing shown as zero:

```python
# needs: import pandas as pd; from pylib.dash import columns, frame, one, where
def paid_by_month_full(db, filters):
    # One row per month of the data's period.
    w, params = where(None, columns(db, "claims"), only=PAID)   # the period: first to last paid month, whatever the filters
    span = one(db, f"SELECT min(paid_date) AS first, max(paid_date) AS last FROM claims {w}", params)
    months = (pd.period_range(pd.Timestamp(span["first"]), pd.Timestamp(span["last"]), freq="M") if span.get("first")
              else pd.PeriodIndex([], freq="M"))
    df = frame(db, "claims", filters, only=PAID)
    s = df.groupby(pd.to_datetime(df["paid_date"]).dt.to_period("M"))["paid_amount"].sum().reindex(months, fill_value=0)
    t = pd.DataFrame({"paid_month": s.index.strftime("%Y-%m"), "paid_amount": s.values.astype(float)})
    f = dict.fromkeys(["first_month", "last_month", "peak", "peak_label", "latest"])
    f.update(total=float(t["paid_amount"].sum()), months=len(t))
    if len(t):
        i = t["paid_amount"].idxmax()
        f.update(first_month=t["paid_month"].iloc[0], last_month=t["paid_month"].iloc[-1], peak=float(t["paid_amount"][i]),
                 peak_label=t["paid_month"][i], latest=float(t["paid_amount"].iloc[-1]))
    return {"rows": t, "figures": f}
```

Headline for it: `"Paid claims totalled {total|$brief} over {months|int} months, peaking at {peak|$brief} in {peak_label|month}"`.

The top ten, the rest folded into "Other" so the rows still add up:

```python
TOP_N = 10

def top_members(db, filters):
    # One row per member in the top ten, by rank and never by id; then one "Other" row.
    df = frame(db, "claims", filters, only=PAID)
    by = df.groupby("member_id")["paid_amount"].sum().sort_values(ascending=False, kind="stable")
    top, rest = by.iloc[:TOP_N], by.iloc[TOP_N:]
    rows = [{"member": f"Rank {i}", "paid_amount": float(v)} for i, v in enumerate(top, 1)]
    if len(rest):
        rows.append({"member": "Other", "paid_amount": float(rest.sum())})
    total = float(by.sum())
    return {"rows": rows, "figures": {"top_paid": float(top.sum()), "top_share": float(top.sum()) / total if total else None,
                                      "top_count": len(top), "others": len(rest), "total": total}}
```

Headline for it: `"The {top_count|int} members paid the most received {top_paid|$brief}, {top_share|pct:0} of all paid"`.

### A ratio

Paid per claim line, per member per month, any rate.

- Each row: its top, its bottom and the ratio, as three columns. The top and the bottom are each added up at the table's grain, under the same filters, then divided.
- Never an average of finer ratios.
- Its overall figure: every row's top added up, over every row's bottom added up. Never the sum or the average of the rows' ratios; `extremes` gives `total` as a sum, so never its `total` for a ratio.
- A bottom of zero: the ratio is empty (`None`), never 0.
- The definition is one function in the topic's file. Every table of that measure calls it.

```python
# needs: from pylib.dash import count_by, sum_by
def ratio(top, bottom):
    # Top over bottom; None when the bottom is 0 or missing.
    return top / bottom if bottom else None

def per_line(db, filters, by, month=False):
    # Paid per claim line at one grain: one row per value of <by>, with paid_amount, paid_lines and paid_per_line.
    paid = sum_by(db, "claims", by=by, value="paid_amount", month=month, filters=filters, only=PAID)
    lines = {r[by]: r["paid_lines"] for r in count_by(db, "claims", by=by, name="paid_lines", month=month, filters=filters, only=PAID)}
    return [{by: r[by], "paid_amount": r["paid_amount"], "paid_lines": lines.get(r[by], 0),
             "paid_per_line": ratio(r["paid_amount"], lines.get(r[by], 0))} for r in paid]

def per_line_table(rows, label):
    # The figures of a per-line table: overall (all paid over all paid lines), and its highest row.
    top = max((r for r in rows if r["paid_per_line"] is not None), key=lambda r: r["paid_per_line"], default={})
    return {"rows": rows, "figures": {
        "per_line": ratio(sum(r["paid_amount"] for r in rows), sum(r["paid_lines"] for r in rows)),
        "highest": top.get("paid_per_line"), "highest_label": top.get(label)}}

def per_line_by_month(db, filters):
    # One row per paid month.
    return per_line_table(per_line(db, filters, "paid_date", month=True), "paid_date")

def per_line_by_type(db, filters):
    # One row per claim type.
    return per_line_table(per_line(db, filters, "claim_type"), "claim_type")
```

- Headline for it: `"Paid per claim line was {per_line|money} overall, highest at {highest|money} in {highest_label|month}"`.
- A line with a blank in the grouping column is left out of both the top and the bottom.

## A topic's words

`words/<topic>.json`:

```json
{
  "s4_paid_by_type": {
    "headline": "{largest_label|name} claims paid {largest|compact}, {largest_share|pct:0} of the total",
    "note": ["{smallest_label|name} claims paid {smallest|compact}."],
    "basis": "Comes from claims data, October 2024 to September 2026; paid claims only"
  }
}
```

- One entry per section, under its id, in the words file of the topic it draws: `headline`, `note`, `basis`.
- Every figure is `{name|format}`, the name a figure its table returns. An empty figure shows "n/a".
- A threshold or any other number a sentence states is a figure too: a named constant in the topic's file, returned by each table whose words use it (`"lines under {min_paid|money} left out"`). The check refuses a typed one.
- `[[C2]]` in `note`: the `commentary` skill.

| Format | 913200 or 0.052 shows |
| --- | --- |
| `compact` | $913.2K |
| `$brief`, `brief` | $913K, 913K (4150000: $4.2M) |
| `money`, `money:2` | $913,200, $913,200.00 |
| `int`, `num`, `num:2` | 913,200 as a whole number; one decimal; two |
| `pct`, `pct:0` | 5.2%, 5% |
| `signed`, `change` | +5.2%, up 5.2% |
| `month` | `2026-06` as Jun 2026 |
| `name` | text as it is |
| `.1%`, `,`, `$,`, `$short` | a picture's number formats work in a sentence too; `$short` keeps one decimal ($913.2K), as `compact` does |

- New work: `$brief` or `compact`. `compact` keeps one decimal; `$brief` keeps none below a million.
- Kept so converted work reads as it did, never for new work: `$abbr`, `$amount`, `percent`, and `abs-` before a format.
- Before `brief` or `$brief`, `+` always shows a sign. The check lists every format when one is wrong.
- A helper's figure names (`largest`, `largest_share`) are a start: a table may return any figure under any name.

## A pictures file

`visuals/<topic>.visual.js` in a report or a dashboard; `slides/<group>.visual.js` in a deck. One block per picture:

```js
// Pictures of the paid topic.

// ==== s4_paid_by_type ====
// CT-34 plain-bars, copied from the design library. Edit freely.
// note: Paid amount by claim type, largest first. Paid lines only.
// data: label (text, one); value (number, one or more)
const file   = "rows";
const label  = "claim_type";
const value  = ["paid_amount"];
const format = "$short";
// ...the body that draws...

// ==== s6_paid_by_platform ====
// same as: s4_paid_by_type
// note: Paid amount by platform, largest first. Paid lines only.
const label = "platform";
```

- A block starts at its marker line, `// ==== <id> ====`, and runs to the next marker. The id: the section's id; in a deck, the slide's name.
- Above the first marker: nothing, or comment lines saying what the file holds. Blank lines between blocks do not matter.
- Each block stands alone, as if it were its own file: two blocks may use the same const names, and a block that fails breaks only its own picture. The check names the file and the block.
- A new picture: a new block at the end of the file. Never a new file for one picture.
- Editing a block: every edit takes in its marker line, or a line no other block has. Two blocks can hold the same lines.
- Never change another block in passing. A fault you see in one your brief does not name, a layout warning included: say so in your reply.
- Edit in place: never write the whole file again. Its other lines and its line endings stay as they were.
- A report's or a dashboard's block sits in the file of the topic its table belongs to.

### One block

- Line 1, under the marker: where it came from. Your own: `// own`.
- `const file = "rows";` always: the check needs the line, and the picture draws the rows of the table the map's `draws` names.
- Every other const names a column of those rows, but one ending `_text`: words the picture shows (`const series_text = "Paid by claim type";`), a string or `null`. `null` leaves the word off the picture. No figure typed in it.
- `format`, the numbers on the picture: `,` `$,` `$cents` `short` `$short` `.1%` `month` `text` `{v} days`, `+` before any. Per column: `const format = {"paid": "$short", "claims": ","};`.
- The body draws. Colours as `"var(--blue)"`, never hex. Its styles: `export const css`, plain class selectors.
- Month labels (`2026-05`) as "May 26": `xAxis.axisLabel: { formatter: h.fmt("month") }`.
- A piece from the library: found and copied as the `design-plus` skill says. Your `// note:` lines take the place of its `// Use for` line; its other comment lines stay.

### The same picture on other columns

- The file already holds the picture wanted, and only the columns, the format or the note differ: a `same as` block. Never a second copy.
- Its first line: `// same as: <id>`. Then its `// note:` lines and only the consts that differ. Nothing else: no body, no `const file`.
- The block it names: in the same file, and not itself a `same as`.
- Words that differ (a series name, an axis name, a caption): a const ending `_text` (`const series_text = "Paid by claim version";`). Such a const holds words the picture shows, never a column.
- The word is still typed in the named block's body, or taken there from a column's name (`h.title(value)`): make it a `_text` const there first and use it in the body, the picture unchanged. This is the one change to the named block that needs no asking; say it in your reply.
- Any other difference (a colour, a highlight, a kind of chart): a block of its own.
- A change to the named block changes every block that is `same as` it. `status` (a deck: `list`) says which.
- Asked to change one of them only: replace that `same as` block with a full copy of the named block under its own marker, with its own consts and note. Then change the copy.

## A topic moved between a report and a dashboard

- Copy `calculations/<topic>.py`, `words/<topic>.json` and `visuals/<topic>.visual.js`. No edit. A section not wanted: delete its words entry and its block.
- Then, in the map it lands in: each section in its place, and its `draws` line.
- The loaded tables it reads must be there under the same names (`load.py`, `prepare/`).
- Into a dashboard: `status` lists the filters that change each section. A table that passes `filters` on follows them; one that does not is named by the check.
