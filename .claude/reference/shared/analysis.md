# An analysis script

It works out what a chart, table or sentence shows: a total, a comparison, a ranking, a fitted model, a simulation, anything. The same in a report, a deck and a dashboard. In a dashboard it runs again on every filter change.

## The script

`analysis/<script>.py`, one per subject. Each function in it is a figure. The map names it `<script>.<function>`.

```python
# How cost moves over time, and where it is heading.
import numpy as np
import pandas as pd

KEEPS = {"projection": ["month"]}          # the month filter takes no rows away from projection

def by_month(claims):                      # gets data/claims.parquet, already filtered
    return claims.groupby("month", as_index=False)["paid"].sum()

def against_target(claims, targets):       # two data files, each filtered
    by = by_month(claims).merge(targets.groupby("month", as_index=False)["target"].sum(), on="month")
    return by.assign(gap=by["paid"] - by["target"])

def projection(claims, settings, chosen):  # a fitted model, up to the month picked
    by = by_month(claims)
    if "month" in chosen:
        by = by[by["month"] <= chosen["month"]]
    by = by[by["paid"] > 0]                # a month with nothing paid has no log
    if len(by) < settings["fewest_months"]:
        return {"enough": False, "rows": [], "growth": None}
    day = pd.to_datetime(by["month"])
    n = day.dt.year * 12 + day.dt.month    # real months, so a missing one leaves a gap
    n = n - n.min()
    slope, start = np.polyfit(n, np.log(by["paid"]), 1)
    return {"enough": True, "rows": by.assign(fitted=np.exp(start + slope * n)), "growth": np.exp(slope) - 1}
```

- Line 1 says what the script is about, in 15 words at most.
- A function's arguments say what it gets:
  - a data file's name: that file's rows, filtered. As many files as it needs.
  - `settings`: the map's `"settings"`.
  - `chosen`: the filters that are set and reach one of its files, by name. None: empty.
  - Nothing else: any other name is read as a data file.
- It returns what its sections show: rows, single values, a top three, a model's result.
- A name starting `_` is a helper, not a figure. A longer analysis is split into helpers, or a `_<name>.py` file beside it (`from analysis._<name> import ...`).

## Always true

- Work the answer out from the rows it was given. Never add up or average answers already worked out.
- A filter can leave gaps: a month, a group or a whole data file with no rows. Never assume every one is there.
- It must hold for any filter choice: one value, several, none, no rows at all. Too little to answer from: return that, and the section says so. Never a number that misleads.
- An assumption (a threshold, a cut-off, a model's setting) is a named value in `"settings"`, never typed into the code.
- It reads no file and saves none. What it needs and the data lacks is the pipeline's: `../pipeline/index.md`.
- It does not know which filters exist, unless it is in `KEEPS`.

## Rows a filter would take away

Some analyses need rows outside the choice: an earlier period to compare with, a baseline group, the history a model is fitted on.

- `KEEPS` names the figure and the filters that take no rows from it. The figure reads the choice from `chosen`.
- Every other filter still narrows its rows.

## Speed

- Time a model or a heavy calculation once, with no filter set: `python tool/figure.py <script>.<function>`.
- More than about two seconds: it belongs in the pipeline, one set of results per option (`../pipeline/index.md`, "A slow analysis"). That changes which choices a reader has: your job does not cover it, stop and say so.
- Several sections that show one model share one figure. It is worked out once for each filter choice.

## Which script

- A new section first uses a figure that exists, or a new function in the script on its subject.
- A new subject, or a script past about eight figures: a new script.
- Adding a value to what a figure returns is safe. Removing or renaming one is not: `python tool/status.py` lists the sections that read it.
- A figure nothing reads: delete it.
- A calculation two outputs need: the code goes in the project's `analytics/`, the map's `"analytics"` line names that folder (`"../analytics"`), and each output's figure calls it. A deck borrows the figure instead.

## Your reply

Each figure: what it works out, the data files it uses, its assumptions, and any filter that does not reach all of its files.
