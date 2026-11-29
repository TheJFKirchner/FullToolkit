# Load data, refresh it, add filters

What this does
1. `Pipeline/sources.py` lists the input files; each line loads one file as a table.
2. `npm run pipeline` runs that file and any `Pipeline/<table>.py` scripts and swaps the result into
   `Data/Current/` only if every one worked (one file per table, `claims.csv` becomes table `claims`).
3. Filters are written in `dashboard.config.json`; each narrows the sections whose table has its column.
Run every command in the dashboard folder.

Step 1: load an input file as it is
  Add one line to `Pipeline/sources.py`:
  write_source("claims", "../inputs/claims.csv", as_of_from="service_date")

  | Part | Where it comes from |
  | --- | --- |
  | `"claims"` | the table's name, the word sections use; lowercase |
  | `"../inputs/claims.csv"` | the file, from the dashboard folder (a full path when the dashboard sits outside the project) |
  | `as_of_from` | the date column that says how current the file is: the paid date for paid claims, the posting date
    for ledger rows. The header shows "Data as of" its latest date, and the page warns when that gets old |

  Then: npm run pipeline
  -> "OK: 1 script(s), 1 table(s)" and "Swapped in as Data/Current"

Step 2 (only when a table needs preparing): a pipeline script
  Write `Pipeline/claims_monthly.py`:
  ```python
  from _dataset_io import write_dataset
  df = ...   # the query or prep code
  write_dataset("claims_monthly", df, grain="month x region", as_of="2026-10-31", source="Claims warehouse")
  ```
  Any step that changes the rows before sections read them goes in a script like this, once, never in a section.
  Try it alone: npm run pipeline -- --try claims_monthly.py  -> its columns and row count.
  Build paths from the script's place (`Path(__file__).parent.parent`); never put files in `Data/Current` by hand.

Step 3: add a filter
  In `dashboard.config.json`, under "filters":
  "lob": { "label": "Line of business", "column": "line_of_business" }
  | Part | Where it comes from |
  | --- | --- |
  | `"lob"` | any short name |
  | `"label"` | the words readers see |
  | `"column"` | a column of the tables, as `npm run status` lists them |
  Add `"tab": "<tab id>"` for one tab only, or `"section": "<section id>"` for one section.
  Filters and sections: a filter narrows every section whose table has its column, except a section that compares
  that column's values (bars per line of business), where new-section writes `ignore: ['lob']` into the meta. If
  check warns "filter ... narrows no section", every section ignores it or lacks its column: delete the name from
  one section's `ignore` if it should follow, or delete the filter.

  Kinds of filter: add `"type"` to a filter; its look is a control copied from the library.

  | type | Control | Value it holds |
  | --- | --- | --- |
  | choice (the default) | CL-05 dropdown (or CL-02 switch) | `East` |
  | multi | CL-06 multi-select | `East\|West` |
  | dates | CL-07 date range | `2026-01-01..2026-06-30` |
  | search | CL-09 search box | text, matched in any case |
  | toggle | CL-08 toggle | `on` |
  | period (time grain) | CL-02 switch (or CL-05) | `m`, `q` or `y` |
  | range | CL-03 two sliders | `low..high` |

  - `"control": "CL-02"` picks the other control where one is allowed.
  - toggle: `"value"` is the column value that "on" keeps (default true, 1 or yes); `"text"` is its label.
  - period: `"options": ["m","q"]`, `"labels"`, `"default"`; it changes sections grouped by a date, and any listed in `"sections"`.
  - dates: `"preset": "12"` opens on the last 12 months.
  - search: `"placeholder"`.
  - range: a number column, or `"measure": "paid / members"` worked out per row; optional `"step"` and `"format"`. It takes no part in dependent filters. In an offline report it is offered as a dropdown of the report's listed values.
  - Filters in force show as removable chips.
  - Each control is the dashboard's own copy, `Src/Controls/Library/<id>.jsx`: edit it to change its look. `npm run controls` copies a missing one.
  - new-section writes `ignore` only for a one-value filter on the column a section compares; a multi-select, date range or search narrows the comparison.
  - In an offline report a multi-select, date range or search is offered as a dropdown of the report's `options`.

  Dependent filters (no config needed): choice, multi-select and search filters whose columns are in one table
  follow each other. Each list holds only the values found with the other filters' choices (Region Northeast: only
  its states); a multi-select keeps values already ticked until they are unticked. A filter whose every value sits in
  one value of another (a state in its region) does not narrow that other's list, so a reader can still move to
  another region; that move sets the state back to All, and a short line under the filters says so. A link with an
  impossible pair is put right the same way when it opens. Date ranges and toggles take no part.
  - `"within": "<filter>"` names a filter's parent: `"state": { ..., "within": "region" }` means choosing Ohio sets
    Region to Midwest; clearing Region clears nothing. check warns when the parent is not a filter or its column is
    not in the same table; status lists who follows whom.
  - In an offline report, combinations with no rows are left out (the export says how many), and its lists follow
    the combinations it holds.

Step 4 (rare): a slow filter, whose data must be pulled again for each value
  "parameters": { "as_of": { "label": "Data as of", "type": "month_end", "default": "latest", "options": { "month_ends": 12 } } }
  A pipeline script reads it with `params()["as_of"]`. The page asks before re-pulling, for everyone.

New data later
  Replace the input files (same names), then: npm run pipeline, npm run check, npm run status.
  status lists, under "Changed since the last status", each section whose note now reads differently: tell the user.

Step 5: check and look
  npm run check  -> "check OK"; npm run status  -> each table with its columns, type and a sample.
  No picture for this step. It comes once the sections are in: one per tab changed (`add-a-section.md`).
