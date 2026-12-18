# Making the data

`pipeline/` makes a project's data files. Every dashboard, report and deck in the project reads the same ones.

Tables built in a database for anyone to use are something else: `../data-pipeline/index.md`.

## On disk

```
<project>/
  pipeline/
    refresh.py        makes every data file again, in order
    <name>.py         one script per data file: makes data/<name>.parquet
    <name>.sql        a query, when the data comes from a database
  data/               written by the refresh; never edited, never in git
```

- The project has no `pipeline/`: copy `starter/` (beside this page) to it, whole. Delete the example script and its step.
- The project's map puts it elsewhere: follow the map.

## A script

`pipeline/claims.py`:

```python
# Claims by month, state, type and funding: claim counts and paid.
import pandas as pd

def build(settings):                    # returns a DataFrame; the refresh saves it as data/claims.parquet
    d = pd.read_csv(settings["claims_file"])
    d["month"] = d["paid_date"].str[:7]
    return d.groupby(["month", "state", "claim_type", "funding"], as_index=False).agg(
        claims=("claim_id", "count"), paid=("paid_amount", "sum"))
```

- One script, one data file. Different things (claims, members, prices) are different files, never joined into one.
- It cleans, recodes and groups. It answers no question: that is an analysis script's job.
- Keep every column an output filters or groups by.
- Keep the finest detail one of its analyses needs, and no finer. Totals need a summary; a median or a model of single claims needs one row per claim.
- Keep every period an output shows or compares with.
- It may read a data file an earlier step made.
- Code two scripts share: `pipeline/_<name>.py` (`from _<name> import ...`).

## The refresh

`python pipeline/refresh.py`, from the project's folder. At its top:

- `SETTINGS`: named values the scripts read: an input file's path (from the project's folder), a date. Never typed into a script. `--set name=value` changes one for a single run.
- `STEPS`: what runs, in order. A script by its name, or a database pull (its query, database, where it is saved, the settings it takes). A pull comes before the script that reads it.
- `--only claims`: one step.
- A step fails: the refresh stops there and names the file and line. The data files already there are kept.

## A slow analysis

An analysis too slow to wait for on a click (more than about two seconds) runs here.

- Its script saves one set of results per option, with a column naming the option. A filter on that column picks one.
- Options are a short agreed list. A result for every mix of several filters is never made.
- A result that cannot be added up across options gets its own row for "all of them", or its filter opens on one option.

## Changing the data

- Other outputs read it. Adding a column or rows is safe. Renaming or removing one is not: search every output's `analysis/` for it first, and name in your reply each one you changed.
- Adding a column makes more rows when the script groups by it. Totals must not change: compare one before and after.
- A new or changed script is in the data only after a refresh. Your job names no refresh: build the rest, and say one is needed.
- A new file, setting or pull: correct the project's `refresh-steps.md` in the same change.

## Your reply

Each data file: what it holds, its columns, the period it covers, and which outputs read it.
