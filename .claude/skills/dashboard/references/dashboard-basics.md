# Dashboard basics

For every builder, whatever the job.
`<skill>` = `.claude/skills/dashboard`. `<lib>` = `design-library`. Commands run in the dashboard folder.

## Data first, always

- Every chart, table and figure is worked out by a table in a topic's calculations file, from the loaded tables, again on every filter change.
- A visual works nothing out: no sum, share, average, sort or filter in a picture. It draws the rows it is given.
- Every figure in a headline or note is a `{name|format}` placeholder for a figure the section's table returns. Never typed.
- A number no loaded table holds: the loaded table gets it first (`load.py`, `prepare/`). Never typed, never invented.
- Dev mode's marks and source cards read exactly this. A typed figure breaks them.

## The commands

```
python load.py                          loads the input files into data/
python load.py --set <name>=<value>     a slow filter: pulls that value and saves its copy
python server.py                        serves the dashboard; prints the address
python run.py status                    tabs, sections, each one's purpose, table and picture (`file#id`, and any section sharing it), the filters that change it, its totals beside the loaded table's; then each topic's tables and the sections drawing each, and the commentary files
python run.py check                     no server needed; each error and warning names the file and the fix
python run.py shot [tab]                pictures to a temporary folder, hidden, with its own server; --no-picture: only page errors and what drew
python run.py probe --hover-all [tab]   hovers every bar and point; flags a readout with no name or value
python run.py wording                   reads every headline and note under each filter value; prints only the ones that read wrong
python run.py tables --sections <ids> [--set <name>=<value>] [--out <file>]   each section's rows and figures under each filter value, to a file
python run.py export <name>             an offline report file (offline-file.md)
```

- Everything else is a file copy or an edit. No command adds, fills or restyles.
- A message names the file and the fix: do it, check again.
- Edit only what your brief covers. The map's lines for your sections (their place, `draws`, the `purpose` lines as given) are yours to write; no other line of it unless your brief says so.
- Never edit the tool (`app.js`, `index.html`, `styles.css`, `data.*.js`, `server.py`, `run.py`, `lib/`, `pylib/`, `tools/`), `data/`, `exports/`, or a `"purpose"` line already in the map.
- A change to a calculation, the words or a picture needs no data load and no restart: the page reads it on its next request.
- Stop every server you start. On Windows stop it before `python load.py`.

## Topics

- A topic: one subject of the data (paid claims, membership). Never a tab, never one chart.
- Each topic: three files named for it: its calculations, its words, its pictures.
- A new section adds no file: a block in the topic's pictures file, an entry in its words file, a line in the map.
- Two sections that are the same picture on other columns: written once. The second block says `same as` and names its own columns.
- A table: one small result at one grain, named `<topic>.<table>` (`paid.by_month`: one row per paid month).
- A section draws one table. Two sections may draw the same one (a chart and the table under it).
- A measure's definition (paid, per member per month) is written once, as code, in its topic's file. Each table calls it at its own grain.
- What is in the loaded data at all (lines no section should ever see, a derived column): `prepare/`, once. What counts toward one measure: that topic's file.
- A summary section draws the topic that holds its figures. No topic of its own.
- About 3 to 8 tables a topic. A few sections on one loaded table: one topic.

## What a job touches

You name the topics, tables and section ids. Your reply says what you added and where: the tab, and its place in the order.

| Job | Files |
| --- | --- |
| Reword a headline, note or basis | the topic's words file |
| A figure, a column, a grouping, a measure's definition | the topic's calculations file; its words file when a sentence gains a figure |
| A chart's look or kind | that section's block in the topic's pictures file |
| A new section on a table that exists | a block in the topic's pictures file, an entry in its words file, the map. No new file |
| A new section on a new table | those, and the topic's calculations file |
| Move, drop or reorder; a tab; a filter; what a table ignores | the map |
| Lines dropped for every section; a new column or input | `prepare/` or `load.py`, then the data load |

- A job with several parts: the data first (`load.py`, `prepare/`), then each topic, then the page (`page-map.json`, the look files).
- A chart change never runs the data load. Only a new input, a new column, or a changed rule in `prepare/` does.
- Two sections share one picture (`same as`) and the brief names one: only that one changes.
- A change to a table two sections draw changes both. `status` lists them: name them under `concern:`.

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
  "draws": { "s1_summary": "paid.totals", "s2_paid_by_month": "paid.by_month", "s4_paid_by_type": "paid.by_type" },
  "ignores": { "paid.by_type": ["claim_type"] },
  "commentary": { "s2_paid_by_month": "C1" },
  "kind": { "s1_summary": "hero" },
  "purpose": { "s2_paid_by_month": "When paid peaked; opens the cost question." }
}
```

- `tabs`: left to right. Each tab's `sections`: top to bottom, by section id. A new tab: one more `{ "id", "label", "sections" }` entry.
- A nested list is one row, its sections side by side. `"id:N"` is a width share; none: equal. No row inside a row. A narrow window or print stacks a row.
- `draws`: every section, and the table it draws, as `<topic>.<table>`. One table a section. Two sections may name the same table.
- `ignores`: a table, and the filters it does not apply. Every section drawing it is tagged "Claim type: all".
- `commentary`: `"<section id>": "C1"`: the `commentary` skill.
- `kind`: read from the visual's line 1. A line only to override: `"s1_summary": "hero"` on a summary band, so its headline is not shown twice.
- `no_title`: `["s2_total"]`: sections that show no headline (a hero card that repeats it).
- `title`, `description`, `prepared_by`, `date`, `logo`: the page top's words. Empty: closes up.
- `purpose`: the storyline: your brief's lines, as given. A new section's id is its `purpose` name.
- The look and motion lines: `change-the-look.md`.

## Filters

One line per filter in the map's `filters`, and one control file per kind.

- `kind`: `dropdown`, `multi-select`, `date-range`, `search`, `toggle`, `range` (a low and a high; `"step"`), `period` (`"options": ["m", "q", "y"]`, `"default": "m"`; tables using `month=True` regroup).
- Its control: copy `<lib>/items/controls/<id>-<name>.js` to `controls/<kind>.js`, once per kind. The check names the file to copy. A kind's own settings (a date range's start, a step): the `item.md` beside it.
- `place`: `"dashboard"`, `"tab:<tab id>"` or `"section:<section id>"`. A filter reaches only the sections at its place.
- A section follows a filter when the filter reaches it, the map does not list the filter under its table's `ignores`, and the table passes `filters` to `where`, `sum_by` or `count_by` on a loaded table that has the filter's column.
- `status` lists the filters that change each section. Read it after any filter change.
- A filter that reaches a section but cannot narrow it: the check warns. Add the column to the loaded table, or list the filter under the table's `ignores`.
- A section that reads wrong or goes blank under a filter it should not follow (a share at 100%, a chart of zeros): `ignores`.
- Choices come from the column's values. Two filters on one loaded table narrow each other.
- No rows left under the reader's filters: the card shows "No data for this selection". Nothing to write for it.

### Fast and slow

- Every line above is a fast filter: it narrows the loaded tables on each click. Nothing is pulled.
- A slow filter: each value needs its own pull. `"slow": true`, no `column`, no typed choices:
  ```json
  { "name": "as_of", "label": "Data as of", "kind": "dropdown", "slow": true, "version": true, "keep": 12, "place": "dashboard" }
  ```
- Its value reaches the pipeline as a setting: `settings["as_of"]` in a `prepare/` script, `{as_of}` in a `load.py` path.
- Several values at the first build: one `load.py --set` each, oldest first.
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
- What is in the loaded data at all (lines no section should ever see, a derived column, a member-months table): here, once. What counts toward one measure (paid lines only): its topic's calculations file.
- The tool makes `data/` and `exports/` itself.
- `python load.py --set name=value`: a setting for `build` and for `{name}` in a file path. Defaults: `SETTINGS` in `load.py`.
- `masthead.py`: `TABLE` and `DATE_COLUMN`, the date column whose last day is "Data through".
- New data replaces the old only when every table loads.

## Calculations, words and pictures

The form of a topic's calculations file, its words file and its pictures file (`visuals/<topic>.visual.js`, one block per section): `<lib>/support/topics.md`. A report builder reads the same page, and the files copy between the two with no edit.

In a dashboard:

- `filters` reach a table already without the ones the map lists under the table's `ignores`.
- A calculations file is read again on every request. An error shows as one plain line on the sections drawing that topic, and in `check`; the other topics keep working.
- A words entry holds only `headline`, `note`, `basis`.

## Notes

- A picture: `// note:` lines under its block's line 1. A calculations file: `# note:` lines under its line 1.
- Two or three sentences: what it shows or works out, the loaded table it reads and what it leaves out, anything unusual.
- The piece changes: rewrite its note.

## Words

- A section's headline is its finding, a live sentence, true under every filter. `wording` checks it.
- A chart has a note line adding what the headline does not.
- Basis: one line: what data, what period, what was left out. It takes `{name|format}` figures like a headline.
- A dashboard with a slow filter or a date filter: a period is never typed, in a headline, a note or a basis. The table returns the first and last period of its rows as figures, as `2026-05` text: `"basis": "Comes from claims data, {first_month|month} to {last_month|month}; paid claims only"`.
- No column names, codes, company names, log ids, script names or file paths where readers see them.
- A label from the data shows as the data has it (`professional`). Capitals: fix in the table, or word the headline so it sits mid-sentence.
- A missing part never blocks: the section goes in with a `# MANUAL:` line saying what is missing; the check names it.

## Check and look

- `check` names every break in the wiring: a section with no `draws` line, a table that does not exist, a column a picture names that its table lacks, a figure the words use that the table does not return, words or a picture in the wrong topic's file, a section with no block, a block written twice, a `same as` that does not hold, a block whose script cannot be read or fails while drawing (tried with no filter set, then once per value of each dropdown that reaches the section, 50 values a filter at most; never two filters at once). It warns of a table nothing draws, and of words or a block with no section. A picture's fault is named `visuals/<topic>.visual.js#<id>`.
- `status` gives each section's totals beside its loaded table's, under the table's own `only` condition. With no filter set they agree; say so in your reply. An average, a share or a peak matches no total: expected.
- No chart empty or all zeros under any filter. At most 20 bars or 8 lines; a month chart past 20 is a warning: leave it, or group by quarter when the brief allows.
- Hover readouts name the thing and its value with units: `probe --hover-all`. No name: set the series `name` in the picture.
- No purpose for a section: write one line of your own and say so in your reply.
- Pictures: `shot`, once after all sections are in; twice at most; one more with `--set <filter>=<value>` when a filter was added. Only when your "Pictures" rule allows one.
- `shot --file` prints "the file is older than ...": export again first; the picture is of the old file.

## Not built

- A text box with two visuals (LY-15): add the chart, then a text box, in one row.
- Report-style show/hide controls: only filters are wired.
- A hosted data platform: `data.hosted.js` is a labelled stub, not built. Say so when asked.
