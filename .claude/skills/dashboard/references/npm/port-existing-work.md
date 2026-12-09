# Move existing work into a dashboard

Notebooks, scripts, SQL, spreadsheets, a Dash or Streamlit app, a finished report. Old files are only read. An older dashboard of this kind: `older-dashboards.md`.

1. Make the empty dashboard: `make-a-dashboard.md` steps 2 and 3.
2. One inventory helper per old folder; send only this (`<skill>`: this skill's folder):
   > Take stock of the existing work in `<old folder>` and write the plan for moving it into a dashboard. Read only: change, move, copy, install or run nothing, except the script below and writing one file.
   > 1. Run `python "<skill>/tools/peek.py" "<old folder>"`. 2. Read any readme on the data first. 3. Open only the files under "Code to read", around the lines listed.
   > 4. Find every filter and input (dropdowns, parameters, run arguments, values passed into queries, loops writing one output per segment, dates typed at the top): its column, where it is, which visuals change with it, whether it goes into the query.
   > 5. Write `<dashboard>/PLAN.md`: `## Data` (Table, From, One row is, Columns), `## Tabs and sections` (Tab, Section, Answers, Shows (library item), Reads, Copy from), `## Filters` (Filter, Column, Applies to, Level, Fast / slow, Why), `## Rules to keep` (every threshold or fixed value). Guesses marked `?`; a loop per value is one section plus a filter.
   > 6. Report in a few lines. Describe; design nothing new.
3. Agree `PLAN.md` with the user, filter by filter (keep, level, fast or slow). Ask where any missing visual lives.
4. Carry over:

| Old | Dashboard |
| --- | --- |
| Loading, cleaning | `Pipeline/sources.py` or `Pipeline/<table>.py` |
| Prep code elsewhere | `df = outside("../analytics/prep.py", "claims_monthly")` in a pipeline script |
| A chart, table, tile row | a section from a library item (`add-a-section.md`) |
| A query making a chart's numbers | the section's function in `Analysis/<tab>.py` (add without `--slot`) |
| A page, notebook, output file | a tab (an entry in `page-map.json`) |
| Dropdowns, inputs | one filter file each at its place (`npm run new-filter`) |
| One file per region | a filter plus one offline report |
| Coloured cells | a library table; the colour rule a status column from Python |

A finished report's analytics, live:

```python
from Shared.reuse import from_report
@section("s4_paid_by_region", tables=["claims"])
def paid_by_region(t):
    r = from_report("../reports/claims-review", "s2_paid_by_region", t)
    return {"data": {"rows": r["tables"]["by_region"]}, "metrics": r["metrics"]}
```

- Load the report's sources under the same names: `write_source("claims", report="../reports/claims-review", as_of_from="service_month")`.
- Thresholds: the report's `sections/_shared.py` DEFAULTS; override with `"analyticsDefaults"` in the config. Never cache a report's finished tables.

Many sections (about eight or more): data first, every section via `new-section`, then up to two helpers, one per tab. Give each its `PLAN.md` rows, the old code, the section and visual files, `references/change-a-section.md`, and: "copy the old logic and look; do not redesign; leave a part MANUAL and say why rather than invent numbers; run `npm run check` once at the end". They never touch `page-map.json`, the config, `Src/Shell/`, `Src/Filters/`, `Pipeline/`, `Data/`, `Src/Lib/`, `Src/Components/`.

5. `npm run check`, `npm run shot -- <tab>` once per tab; compare with the old output figure by figure, no filter. Add the project map row.
