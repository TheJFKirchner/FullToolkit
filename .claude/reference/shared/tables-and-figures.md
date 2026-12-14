# Tables and figures

A table file makes one data file and holds every figure worked out from it. The same in a report, a deck and a dashboard.

## A table file

`tables/<table>.py`:

```python
# Claims and paid by paid month, claim type and status. Figures over time.
from tables._source import read_claims          # tables/_*.py: shared helpers, not tables

def build(settings):                            # run by the refresh; returns a DataFrame -> data/monthly.parquet
    d = read_claims(settings).dropna(subset=["month"])
    return d.groupby(["month", "claim_type", "status"]).agg(
        claims=("claim_id", "count"), paid=("paid_amount", "sum")).reset_index()

def trend(rows):                                # a figure: rows are already narrowed by the filters
    by = rows.groupby("month", as_index=False)["paid"].sum().sort_values("month")
    return {"rows": by, "top3": by.sort_values("paid", ascending=False).head(3)}
```

- Line 1 says what the table is, in 15 words at most.
- `build(settings)` reads the inputs and returns the table. A dashboard: keep every filter's column in it.
- Every other function is a figure. The map names it as `<table>.<function>`. A name starting `_` is a helper.
- A figure returns what its sections show: rows for a chart or a table, single values, a top three, a median.

## Which table

- A table is one way of cutting the data: over time, by state, by member. Several sections share one.
- A new section first uses a table that has the columns it needs. Add a figure there.
- A new table only when none has the detail.
- A new table, or a new column in one, is in the data only after a refresh. Your job names no refresh: build the rest, and say in your reply that one is needed.
- Keep the rows and columns its figures need, at the finest detail one of them needs. A median of claim amounts needs one row per claim; totals need a summary.
- Split a table when most of its sections ignore most of its columns, or it passes about eight figures.

## Changing a figure

- Adding a value to what a figure returns never breaks the sections that share it. Removing or renaming one does: `python tool/status.py` lists who reads it.
- A table no figure needs any more: delete its file and its data file.

## Settings and new data

- `"settings"` in the map: named values `build()` reads. An input file's path is a setting.
- One run with another value: the refresh with `--set name=value`.
- A table whose build fails keeps its old data file. The others are written. The refresh names the file and line.
- New data, a changed setting or a new input: correct `refresh-steps.md` in the same change.
- `"data"` in the map: the folder the data files are in. `data` by default.

## A dashboard on Databricks Apps

- The folder is the app. Not tested from here: say so in your reply when a job asks for it.
- No file in an app may be over 10 MB. Larger data sits outside the app, and `"data"` points at it.

## Your reply

The table, what it holds, its figures, and what the data now covers.
