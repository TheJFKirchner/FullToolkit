# Dashboard basics

For every builder, whatever the job.
`<skill>` = `.claude/skills/dashboard`. `<lib>` = `design-library`. Commands run in the dashboard folder.

## Data first, always

- Every chart, table and figure is worked out by a section's `data.py` from the loaded tables, again on every filter change.
- A visual works nothing out: no sum, share, average, sort or filter in `visual.js`. It draws the rows it is given.
- Every figure in a headline or note is a `{name|format}` placeholder for a figure `data.py` returns. Never typed.
- A number no table holds: the table gets it first (`load.py`, `prepare/`). Never typed, never invented.
- Dev mode's marks and source cards read exactly this. A typed figure breaks them.

## The commands

```
python load.py                          loads the input files into data/
python load.py --set <name>=<value>     a slow filter: pulls that value and saves its copy
python server.py                        serves the dashboard; prints the address
python run.py status                    tabs, sections, each one's purpose, the filters that change it, its totals beside the table's
python run.py check                     no server needed; each error and warning names the file and the fix
python run.py shot [tab]                pictures to a temporary folder, hidden; --no-picture: only page errors and what drew
python run.py probe --hover-all [tab]   hovers every bar and point; flags a readout with no name or value
python run.py wording                   every headline and note under each filter value; flags ones that read wrong
```

- Everything else is a file copy or an edit. No command adds, fills or restyles.
- A message names the file and the fix: do it, check again.
- Never edit the tool (`app.js`, `index.html`, `styles.css`, `data.*.js`, `server.py`, `run.py`, `lib/`, `pylib/`, `tools/`), `data/`, `exports/`, or a `"purpose"` line.
- Stop every server you start. On Windows stop it before `python load.py`.

## The map

`page-map.json`:

```json
{
  "title": "Claims watch",
  "description": "", "prepared_by": "", "date": "", "logo": "",
  "theme": "theme.css",
  "filters": [
    { "name": "claim_type", "label": "Claim type", "kind": "dropdown", "column": "claim_type", "place": "dashboard" }
  ],
  "tabs": [
    { "id": "overview", "label": "Overview", "sections": ["s1_summary", "s2_paid_by_month"] },
    { "id": "detail", "label": "Detail", "sections": ["s3_detail_summary", ["s4_paid_by_type:2", "s5_top_claimants:1"]] }
  ],
  "purpose": { "s2_paid_by_month": "When paid peaked; opens the cost question." }
}
```

- `tabs`: left to right. Each tab's `sections`: top to bottom, by folder name. A new tab: one more `{ "id", "label", "sections" }` entry.
- A nested list is one row, its sections side by side. `"id:N"` is a width share; none: equal. No row inside a row. A narrow window or print stacks a row.
- `no_title`: `["s2_total"]`: sections that show no headline (a hero card that repeats it).
- `title`, `description`, `prepared_by`, `date`, `logo`: the page top's words. Empty: closes up.
- `purpose`: the storyline, kept by the main conversation. Name a new section's folder by its `purpose` name.
- The look and motion lines: `change-the-look.md`.

## Filters

One line per filter in the map's `filters`, and one control file per kind.

- `kind`: `dropdown`, `multi-select`, `date-range`, `search`, `toggle`, `range` (a low and a high; `"step"`), `period` (`"options": ["m", "q", "y"]`, `"default": "m"`; sections using `month=True` regroup).
- Its control: copy `<lib>/items/controls/<id>-<name>/control.js` to `controls/<kind>.js`, once per kind. The check names the file to copy. A kind's own settings (a date range's start, a step): the `item.md` beside it.
- `place`: `"dashboard"`, `"tab:<tab id>"` or `"section:<section id>"`. A filter reaches only the sections at its place.
- A section follows a filter when the filter reaches it, its `settings.json` does not list it under `ignores`, and its `data.py` passes `filters` to `where`, `sum_by` or `count_by` on a table that has the filter's column.
- `status` lists the filters that change each section. Read it after any filter change.
- A filter that reaches a section but cannot narrow it: the check warns. Add the column to the table, or list the filter under `ignores`.
- A section that reads wrong or goes blank under a filter it should not follow (a share at 100%, a chart of zeros): `ignores`.
- Choices come from the column's values. Two filters on one table narrow each other.

### Fast and slow

- Every line above is a fast filter: it narrows the loaded tables on each click. Nothing is pulled.
- A slow filter: each value needs its own pull. `"slow": true`, no `column`, no typed choices:
  ```json
  { "name": "as_of", "label": "Data as of", "kind": "dropdown", "slow": true, "version": true, "keep": 12, "place": "dashboard" }
  ```
- Its value reaches the pipeline as a setting: `settings["as_of"]` in a `prepare/` script, `{as_of}` in a `load.py` path.
- `python load.py --set as_of=2026-09` pulls that value and saves it as its own copy, `data/copies/as_of=2026-09/`. Pulling a value again replaces only its copy.
- The dropdown offers the saved values, newest first. A reader's pick is their own and never starts a pull.
- The page opens on the newest saved value; `"default": "2026-08"` overrides.
- `"version": true`: this filter names the dashboard's versions. One filter at most. Each value has its own commentary file (the `commentary` skill).
- `"keep": 12`: after a load, data copies beyond the newest 12 are deleted. Their commentary files stay. No `keep`: nothing is deleted.
- It reaches every section: always `"place": "dashboard"`, never under `ignores`.
- Two slow filters: one copy per combination, one `--set` each.
- `status` lists the saved copies and the newest.
- Fast or slow is the brief's to say. Never make a filter slow unasked.

## The data

- The pipeline: `load.py` and `prepare/`, everything that pulls and prepares the data. It runs when someone runs it (the dashboard's `rerun-steps.md`), never on a reader's click.
- `load.py`: one line per input file in `TABLES` (`"claims": "../inputs/claims.csv"`; csv, tsv, parquet, xlsx; paths from the dashboard folder). Then `python load.py`.
- A table that needs preparing: `prepare/<table>.py` with `def build(db, settings):` returning a SELECT, a DataFrame, or creating the table. Runs after the input files, in name order.
- `python load.py --set name=value`: a setting for `build` and for `{name}` in a file path. Defaults: `SETTINGS` in `load.py`.
- `masthead.py`: `TABLE` and `DATE_COLUMN`, the date column whose last day is "Data through".
- New data replaces the old only when every table loads.

## A section: three files

`sections/<id>/visual.js`:

```js
// CT-34 plain-bars, copied from the design library. Edit freely.
// note: Paid amount by claim type, largest first. Paid lines only.
// data: label (text, one); value (number, one or more)
const file   = "rows";
const label  = "claim_type";
const value  = ["paid_amount"];
const format = "$short";
```

- Line 1: where it came from. Your own: `// own`.
- Each const names a column of the rows `data.py` returns. `file` is not read.
- The body draws. Colours as `"var(--blue)"`, never hex. Its styles: `export const css`, plain class selectors.
- Month labels (`2026-05`) as "May 26": `xAxis.axisLabel: { formatter: h.fmt("month") }`.
- A piece copied from the library, filled in (never open the `.preview.html` beside it):
  - Each column const.
  - Delete its library-only blocks: `sample`, and any of `notesText`, `basisLine`, `keyHtml`, `wrapHtml`.
  - Replace its `// Use for` line with your `// note:` lines. Leave the other comment lines.
  - Replace any sample heading or caption.

`sections/<id>/data.py`:

```python
# Paid amount by claim type, paid claim lines only.
# note: Sums paid_amount per claim type from the claims table. Follows every filter.
from pylib.dash import sum_by, extremes

def run(db, filters):
    rows = sum_by(db, "claims", by="claim_type", value="paid_amount", filters=filters, only={"status": "paid"})
    return {"rows": rows, "figures": extremes(rows, "claim_type", "paid_amount")}
```

- `rows`: exactly the columns the visual's header names. A list of dicts or a DataFrame.
- `figures`: every figure the headline and note use.
- Read again on every request; no restart. An error shows as one plain line, on the page and in `check`.
- Filter values only through `where` or query parameters, never pasted into SQL.

| Helper (`from pylib.dash import ...`) | Returns |
| --- | --- |
| `sum_by(db, table, by, value, filters=None, only=None, month=False)` | rows `{by, value}`: `value` summed per `by`, largest first |
| `count_by(db, table, by, name="rows", filters=None, only=None, month=False)` | rows `{by, name}`: rows counted per `by` |
| `extremes(rows, label, value)` | figures `total`, `largest`, `largest_label`, `largest_share`, `smallest`, `smallest_label` |
| `where(filters, columns(db, table), only=None)` | `(where_sql, params)` for your own query |
| `rows(db, sql, params)`, `one(db, sql, params)` | every row as dicts; the first row as a dict |
| `columns(db, table)` | the table's column names |
| `grain(filters)` | month, quarter or year, from a `period` filter |

- `only={"status": "paid"}`: a condition the section always applies.
- `month=True`: `by` is a date; rows come back as `2026-05`, in date order.

`sections/<id>/settings.json`:

```json
{ "headline": "{largest_label|name} claims paid {largest|compact}, {largest_share|pct:0} of the total",
  "note": ["{smallest_label|name} claims paid {smallest|compact}."],
  "basis": "Comes from claims data, October 2024 to September 2026; paid claims only" }
```

- `{name|format}`: formats `compact` ($8.2M), `pct:0`, `int`, `month`, `name`; the check lists the rest when one is wrong.
- `kind` is read from the visual's line 1. Write it only to override: `"kind": "hero"` on a summary band, so its headline is not shown twice.
- `"ignores": ["claim_type"]`: filters this section does not apply. The page tags it "Claim type: all".
- `"commentary": "C1"`, or `[[C2]]` in `note`: the `commentary` skill.

## Notes

- `visual.js`: `// note:` lines under line 1. `data.py`: `# note:` lines under its line 1.
- Two or three sentences: what it shows, the table it reads and what it leaves out, anything unusual.
- The piece changes: rewrite its note.

## Words

- A section's headline is its finding, a live sentence, true under every filter. `wording` checks it.
- A chart has a note line adding what the headline does not.
- Basis: one line: what data, what period, what was left out. It takes `{name|format}` figures like a headline.
- A dashboard with a slow filter or a date filter: a period is never typed, in a headline, a note or a basis. `data.py` returns the first and last period of its rows as figures: `"basis": "Comes from claims data, {first_month|month} to {last_month|month}; paid claims only"`.
- No column names, codes, company names, log ids, script names or file paths where readers see them.
- A label from the data shows as the data has it (`professional`). Capitals: fix in `data.py`, or word the headline so it sits mid-sentence.
- A missing part never blocks: the section goes in with a `# MANUAL:` line saying what is missing; the check names it.

## Check and look

- `status` gives each section's totals beside its table's. With no filter set they agree; say so in your reply.
- No chart empty or all zeros under any filter. At most 20 bars or 8 lines; a month chart past 20 is a warning: leave it, or group by quarter when the brief allows.
- Hover readouts name the thing and its value with units: `probe --hover-all`. No name: set the series `name` in `visual.js`.
- No purpose for a section: say so in your reply; do not write one.
- Pictures: `shot`, once after all sections are in; twice at most; one more with `--set <filter>=<value>` when a filter was added. Only when your "Pictures" rule allows one.

## Not built

- A text box with two visuals (LY-15): add the chart, then a text box, in one row.
- Report-style show/hide controls: only filters are wired.
- A hosted data platform: `data.hosted.js` is a labelled stub, not built. Say so when asked.
