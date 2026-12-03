# The plain dashboard

Every new dashboard. Plain files the browser runs as written: no npm, no build, no Node.js, no internet. Python only.

Told apart from the npm form: a plain dashboard has `app.js` and `sections/<id>/` folders; the npm form has `Src/` and `package.json`.

## Folder

```
<dashboard>/
  page-map.json            title, theme, fonts, card frame, masthead, tabs with sections and rows, no_title, filters, nav, motion   edit
  dashboard.config.json    port, source line                                    edit
  load.py                  one line per input file in TABLES                    edit
  prepare/<table>.py       a table that needs preparing                         edit
  masthead.py              the "Data through" date                              edit
  sections/<id>/
    visual.js              the picture: a library visual, its css inside        edit
    settings.json          headline, note, basis, kind                          edit
    data.py                its rows and figures                                 edit
  controls/<kind>.js       a filter's control, one file per kind                rarely
  motion/<name>.js         a motion                                             never edit
  nav.js                   tabs or rail from the library (only after `nav`)     rarely
  masthead.html, .css, masthead.visual.js   a library page top (only after `masthead`)   rarely
  theme.css, fonts.css, card-frame.css   copied from the library                edit
  commentary.json          notes; `[]` until the first                          edit
  reports/<name>.json      what an offline file holds                           edit
  exports/                 offline HTML files                                   never edit
  data/                    the loaded tables (app.duckdb)                       never edit
  index.html, app.js, styles.css, lib/, data.*.js, server.py, pylib/, run.py, tools/   machinery   never edit
```

## Make one

1. `python <this skill>/starter-plain/new_dashboard.py <folder> --title "..." [--theme TH-01]`
2. `load.py`: one line per input file in `TABLES` (`"claims": "../inputs/claims.csv"`; csv, tsv, parquet, xlsx; paths from the dashboard folder). Then `python load.py`.
3. `python run.py status`: lists the tables and their columns.
4. Add sections and filters (below).
5. `python run.py check`, then `python run.py shot`.
6. View: `python server.py`, open the printed address.

- Outside the repo: add `--library <design-library folder>` to any command that copies from the library. No library path is ever saved.
- Windows: stop the server before `python load.py` (a file in use cannot be replaced), or use "Reload data" in dev mode.
- `masthead.py`: set `TABLE` and `DATE_COLUMN` (the table and date column whose last day is "Data through"). Empty: the page top shows no date and `check` warns.
- A table that needs preparing: `prepare/<table>.py` with `def build(db, settings):` returning a SELECT, a DataFrame, or creating the table. Runs after the input files, in name order (or `ORDER` in `load.py`).
- `python load.py --set name=value`: a setting for `build` and for `{name}` in a file path. Defaults: `SETTINGS` in `load.py`.
- New data replaces the old only when every table loads.

## A section: three files

`python run.py new-section <name> --use <library id> --tab <tab id> --table <table> --slot label=<column> --slot value=<column>`

- Writes `sections/sN_<name>/` and adds the line at the end of that tab.
- One label and one value, or one total: `data.py` is filled in. Anything else: `# MANUAL:` lines to finish.
- One total (a hero card): only `--slot value=<column>`.
- A count: `--slot value=rows`. A text or date value column is counted, not summed; the command says so.
- A condition the section always applies: `--only status=paid` (writes `only={...}` in `data.py`).
- Sample words the library item came with (a table's heading and caption, a text box's sentences): the command lists each as `MANUAL:`; rewrite them in `visual.js`, then delete its `// sample words to replace:` line. `check` warns while one is left.
- `python run.py show <library id>`: its slots, the columns that fit, a ready command.
- `--own chart|html`: a blank visual. `--files-only`: the map is not touched.

`settings.json`

```json
{ "headline": "{largest_label|name} claims paid {largest|compact}, {largest_share|pct:0} of the total",
  "note": ["{smallest_label|name} claims paid {smallest|compact}.", "[[C2]]"],
  "basis": "Comes from claims data, October 2024 to September 2026; paid claims only",
  "kind": "chart" }
```

- `{name|format}`: a figure `data.py` returns. Formats: `compact` ($8.2M), `pct:0`, `month`, `name`; `check` lists the rest when one is wrong.
- `kind`: `chart`, `table`, `hero` (no box; its headline is not shown), `text`.
- `"ignores": ["claim_type"]`: filters this section does not apply. The page tags it "Claim type: all".
- `"commentary": "C1"`: generated commentary that changes with the filters. `[[C2]]` in `note`: a fixed note.
- Change the words: edit the file, or `python run.py reword <section> --headline "..." --note "a | b" --basis "..."`.

`data.py`

```python
from pylib.dash import sum_by, extremes

def run(db, filters):
    rows = sum_by(db, "claims", by="claim_type", value="paid_amount", filters=filters, only={"status": "paid"})
    return {"rows": rows, "figures": extremes(rows, "claim_type", "paid_amount")}
```

- `db`: the loaded tables (DuckDB). `filters`: the reader's choices.
- `rows`: exactly the columns the `visual.js` header names. A list or a DataFrame.
- `figures`: every figure the headline and note use.
- Helpers (`from pylib.dash import ...`):

  | Helper | Returns |
  | --- | --- |
  | `sum_by(db, table, by, value, filters=None, only=None, month=False)` | rows `{by, value}`: `value` summed per `by`, largest first |
  | `count_by(db, table, by, name="rows", filters=None, only=None, month=False)` | rows `{by, name}`: rows counted per `by` |
  | `extremes(rows, label, value)` | figures `total`, `largest`, `largest_label`, `largest_share`, `smallest`, `smallest_label` |
  | `where(filters, columns(db, table), only=None)` | `(where_sql, params)` for your own query |
  | `rows(db, sql, params)`, `one(db, sql, params)` | every row as dicts; the first row as a dict |
  | `columns(db, table)` | the table's column names |
  | `grain(filters)` | month, quarter or year, from a `period` filter |

  - `only={"status": "paid"}`: a fixed condition the section always applies.
  - `month=True`: `by` is a date; rows come back as `2026-05`, in date order (by quarter or year under a `period` filter).
  - One total (a hero card):
    ```python
    w, p = where(filters, columns(db, "claims"), only={"status": "paid"})
    total = one(db, f'SELECT sum(paid_amount) AS paid_amount FROM claims {w}', p)
    return {"rows": [{"label": "Paid amount", **total}], "figures": {"total": total["paid_amount"]}}
    ```
- Any calculation: plain Python or SQL on `db`. Filter values only through `where` or query parameters, never pasted into SQL.
- Read again on every request; no restart.
- An error shows as one plain line, on the page and in `check`; the full trace is on the server's console.

`visual.js`

- Works out no figure. Its css: `export const css`, after the header lines, plain class selectors, tokens only.
- How a visual script is written: `design-library/support/chart-scripts.md`.
- Picking one: the library's `support/index/` pages, by type. One total: a single-figure hero card (HC-15).
- Month labels (`2026-05`) as "May 26": `xAxis.axisLabel: { formatter: h.fmt("month") }`; too many for a narrow card: add `interval` (the run check gives the number).
- Another library item for the same section: `python run.py swap <section> --use <library id>`. Words and `data.py` stay; unmatched slots get `# MANUAL:` lines; the old file stays as `visual.old.txt` (delete it when done).
- A text box with two visuals (LY-15): not supported. Add the chart, then a text box, and put the two in one row.

## The page map

Same keys as the main page's "The page map" (read that section), with these differences:

- Tabs: edit the map by hand. Add `{ "id": "status", "label": "By status", "sections": [] }`; rename by changing `id` and `label` (a new dashboard starts with one tab, id `main`).
- `filters`: a list, one line per filter, no file per filter:
  `{ "name": "claim_type", "label": "Claim type", "kind": "dropdown", "column": "claim_type", "place": "dashboard" }`
  - `kind`: `dropdown`, `multi-select`, `date-range`, `search`, `toggle`, `period` (`"options": ["m", "q", "y"]`, `"default": "m"`; no where-clause: sections using `month=True` regroup), `range` (a low and a high; `"step"`). File `controls/<kind>.js`.
  - `new-filter` options for these: `--kind period --options month,quarter,year --default month`; `--kind range --step 100`; `--reloads --choices a,b,c --default a`.
  - `place`: `"dashboard"`, `"tab:<tab id>"`, `"section:<section id>"`. A filter reaches only the sections at its place: all, that tab's, or that one. A set filter shows as "Label: all" on a section it does not reach. `ignores` still wins.
  - Choices: the column's values in the loaded tables. Two filters on one table narrow each other; a choice that no longer exists resets, with a notice.
  - A filter that reloads the data: `"reloads": true`, `"choices": [...]`, `"default": "..."`, no `column`. A change runs `load.py --set <name>=<value>`.
  - `python run.py new-filter <name> --column C --label "..." --kind dropdown --place dashboard` writes the line and copies the kind once.
  - Another look: copy `controls/<kind>.js` as `<kind>-2.js`, edit, `"kind": "<kind>-2"`.
- `masthead`: `"masthead": "masthead.html"`, a library page top (`python run.py masthead <MH id>`). Its period box: `masthead.visual.js` (reads the dates). Any other box: `masthead.<spot>.visual.js`, pointed at a section's rows (`python run.py masthead <MH id> --box <spot> --file <section id> --col slot=column`; unfilled: a `MANUAL` line). `--none`: back to the plain page top. No line: the plain page top.
- Paths are from the dashboard folder: `"theme": "theme.css"`, `"nav": "nav.js"`.
- A section's width: only by rows (`["s2_a:2", "s3_b:1"]`).

## Commands (`python run.py ...`, in the dashboard folder)

| Command | Does |
| --- | --- |
| `status` | tabs, sections, rows, filters, masthead, prepare scripts, reports, unlisted folders, tables and columns |
| `new-section`, `show`, `swap`, `reword`, `new-filter` | above |
| `theme <TH id>` | copies the theme; applies its paired font set (`--no-fonts` skips) |
| `fonts <FS id>`, `card-frame <CF id> [--in <section>]` | copies it, writes the map line |
| `nav <NV id>` | NV-01 tabs across the top, NV-02 a rail down the side |
| `masthead <MH id>` | a library page top |
| `motion <MO id> --on <section>` | copies the motion, writes the map line. Plays once |
| `update-library` | refreshes `lib/host-runtime.js`, `lib/host.css`. Only when asked |
| `check` | no server needed. Errors and warnings name the file and the fix |
| `shot [tab] [--width 600] [--set name=value] [--dev] [--file exports/<name>.html]` | pictures to a temporary folder; `page errors:` to fix. `--file`: an offline file, no server |
| `probe --hover-all [tab]` | hovers every bar and point; flags a readout with no name or value |
| `wording` | every headline and note under each filter value; flags ones that read wrong |
| `tables` | summary tables for generated commentary (`data/.tables/`) |
| `export <report name>` | one offline HTML file (below) |
| `convert <npm dashboard folder> <new folder>` | an npm-form dashboard into this form (below) |

- Pictures show motion at its end state.

## Offline file

- `reports/<name>.json`:
  ```json
  { "title": "Claims: paid by month and claim type",
    "tabs": ["overview", "detail"],
    "filters": { "claim_type": {}, "status": { "value": "paid", "locked": true } } }
  ```
  - `tabs` or `sections`: what to include.
  - `filters`: `{}` = selectable, every value; `"options": [...]` = these values; `"value"` + `"locked": true` = fixed. Not listed: left at All, not shown. No `filters` key: every dropdown selectable.
- `python run.py export <name>` writes `exports/<name>.html`: one file, no server, no internet.
- Only dropdown filters stay selectable; other kinds are locked or left out, and the command says so.
- More than 200 filter combinations: it stops and names the filters to drop.

## Convert an npm-form dashboard

- `python run.py convert <npm dashboard folder> <new folder>`: writes a new folder; the old one is never changed.
- Prints what converted cleanly and what needs a hand. `check` then names each `# MANUAL:` left.
- Usually by hand: a section whose numbers came from a hand-written function; a table prepared by a script.

## Rules that differ from the main page

- Pictures: `python run.py shot`, once after all sections are in; twice at most. One more with `--set` for a filter is fine when a filter was added.
- A section that reads wrong or goes blank under a filter it should not follow (a share at 100%, a chart of zeros): add the filter to `"ignores"` in its `settings.json`.
- Hover readouts: `python run.py probe --hover-all`. A readout with no name: set the series `name` (or the tooltip) in that section's `visual.js`. Switching words: write the headline so it holds under every filter; `python run.py wording` checks it.
- A label from the data shows as the data has it (`professional`). Capitals: fix in `data.py`, or word the headline so it sits mid-sentence.
- May sit in the project folder: no npm.

## Dev mode

- `python server.py --dev`, open the address with `?dev=1`. Pictures: `python run.py shot --dev` (starts its own dev server, or uses yours).
- On the live page a label shows on hover; in pictures every label shows.
- Labels, marks, ticks and source cards: as the `dev-mode` skill says.
- A label's files: `S5.title`, `.note`, `.basis` = `sections/<id>/settings.json`; `.chart` = `visual.js`; `.data` = `data.py`; `F1` = its line in the page map.
- Click to edit: a note (`commentary.json`); a section's headline, note lines and basis (`settings.json`).
- "Reload data": runs `load.py` and swaps the new data in.
- Without `--dev`: labels only, no editing, no reload.

## Not in the plain form

- A text box with two visuals (LY-15).
- Report-style `controls` lines (show/hide, buttons): only filters are wired.
- A hosted data platform in place of the local server: `data.hosted.js` is a labelled stub (one line in `index.html` picks the data file). Not built or tested. Say so when asked.
