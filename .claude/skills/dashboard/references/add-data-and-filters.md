# Load data, refresh it, add filters

Run in the dashboard folder.

## Load a file

- `Pipeline/sources.py`, one line per file: `write_source("claims", "../inputs/claims.csv", as_of_from="paid_date")`.
  - Table name: lowercase, the word sections use. Path: from the dashboard folder (full path when outside the project).
  - `as_of_from`: the date column saying how current it is; the header shows "Data as of".
- `npm run pipeline`: runs it and any `Pipeline/<table>.py`; swaps into `Data/Current/` only if all worked.

## Prepare a table (only when needed)

```python
from _dataset_io import write_dataset
df = ...   # query or prep
write_dataset("claims_monthly", df, grain="month x region", as_of="2026-10-31", source="Claims warehouse")
```

- Any change to rows before sections read them goes here, never in a section or a visual.
- `npm run pipeline -- --try claims_monthly.py`: its columns and rows.
- Paths from the script's place (`Path(__file__).parent.parent`).

## Filters

One file per filter, `Src/Filters/<name>.filter.jsx`: a library control whose header names what it filters. Where it sits is its line in `page-map.json`, `filters`. The page and the analysis server read which filters exist from the map.

```
npm run new-filter -- lob --column line_of_business [--use CL-06] [--type multi] [--place tab:overview] [--label "Line of business"]
```

```jsx
// CL-06 multi-select, copied from the design library. Edit freely.
const column = "line_of_business";
const label  = "Line of business";
const type   = "multi";        // choice, multi, dates, search, toggle, period, range
const within = null;           // a parent filter's name
```

- The column is checked against the loaded tables; a stop writes nothing.
- It writes the filter's line in the map: `"lob": "dashboard"` (`--place` chooses; default `dashboard`).
- Edit the header to change what it filters. Move it: change its line in the map. Drop it: delete its line and the file.
- Places: `dashboard` (under the masthead), `tab:<id>` (top of that tab), `section:<id>` (that section's header).
- A filter narrows every section whose table has its column; a section comparing that column's values gets `ignore: ['lob']` in `meta` from new-section.
- Rows reach each visual already filtered; a change redraws. A highlight that depends on a filter is a column from Python.
- check warns "narrows no section": delete the name from a section's `ignore`, or the file. It also flags a column in no loaded table and two filters on one column at one place.

| `type` | `--use` | Value | More header consts |
| --- | --- | --- | --- |
| choice (default) | CL-05 (or CL-02) | `East` | `within` |
| multi | CL-06 | `East|West` | `within` |
| dates | CL-07 | `2026-01-01..2026-06-30` | `preset` ("12", "ytd") |
| search | CL-09 | text | `within`, `placeholder` |
| toggle | CL-08 | `on` | `value`, `text` |
| period | CL-02 (or CL-05) | `m`, `q`, `y` | `options`, `labels`, `start`; `column = null` |
| range | CL-03 | `low..high` | `measure` ("paid / members"), `step`, `format` |

- Dependent filters: choice, multi and search filters on one table follow each other. `within` names a parent.
- Offline reports offer multi, dates, search and range as dropdowns of the report's options (`Src/Controls/Library/CL-05.jsx`; `npm run controls` copies it and the chips, CL-01).

## Slow filters (data pulled again per value)

`"parameters": { "as_of": { "label": "Data as of", "type": "month_end", "default": "latest", "options": { "month_ends": 12 } } }`; a pipeline script reads `params()["as_of"]`.

## New data

Replace the files (same names), `npm run pipeline`, `npm run check`, `npm run status` ("Changed since the last status": tell the user).
