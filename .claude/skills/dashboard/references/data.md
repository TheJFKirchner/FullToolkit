# Data

A table file makes one Parquet file and holds every figure worked out from it.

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

- Line 1: what the table is, 15 words at most.
- `build(settings)`: reads the inputs and returns the table. Keep every filter's column in it.
- Every other function is a figure, named in the map as `<table>.<function>`. A name starting `_` is a helper.
- A figure returns what its sections show: rows for a chart or a table, single values, a top three, a median. A table of rows, or a dict of them.

## Which table

- A new section first uses a table that has the columns it needs: add a figure there.
- A new table only when none has the detail. One table per way of cutting the data.
- Keep only the rows and columns its figures need, at the finest detail a figure needs: a median of claim amounts needs one row per claim; totals need a summary.
- Split a table when most of its sections ignore most of its columns, or it passes about eight figures.

## Settings

- `"settings"` in the map: named values `build()` reads (`claims_file`, a cut-off, a threshold). An input file's path is a setting.
- One run with another value: `python refresh.py --set name=value`. An unknown name is refused.
- `"data"` in the map: the folder the Parquet files are in. `data` by default.

## Refresh

- `python refresh.py`: runs every `build()`, writes `data/`, prints what the data now covers, then runs the check.
- A table whose build fails keeps its old file; the others are written; the command exits 1 and names the file and line.
- A running dashboard picks up new data by itself.
- New data, a changed setting or a new input: correct `refresh-steps.md` in the same change (the workspace's "Refresh steps").

## Databricks Apps

- The folder is the app: `app.yaml`, `package.json` and `requirements.txt` are what Databricks reads. Not tested from here: say so in your reply when a brief asks for it.
- No file in an app may be over 10 MB. Larger data sits outside the app, and `"data"` points at it.

## Then

- `python refresh.py`, which ends with the check.
- Your reply: the table, what it holds, its figures, and what the data now covers.
