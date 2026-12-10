# Report basics

For every builder, whatever the job.
`<skill>` = `.claude/skills/reports`. `<lib>` = `design-library`. Commands run in the report folder.

## Data first, always

- Every figure on the page is worked out by a table in a topic's calculations file, from the loaded tables.
- A visual works nothing out: no sum, share, average, sort or filter in a picture. It draws the rows it is given.
- Every figure in a headline, a note or the answer is a `{name|format}` placeholder for a figure a table returns; in a text box, a `${...}` from its header's columns. Never typed.
- A number no loaded table holds: the loaded table gets it first (`load.py`, `prepare/`). Never typed, never invented.
- Dev mode's marks and source cards read exactly this. A typed figure breaks them.

## The commands

```
python run.py report            loads the data and builds <name>.html; prints check: lines to fix; exits 1 until none are left
python run.py check             the same checks, nothing written; exits 1 until nothing is left to fix
python run.py status            each loaded table's columns and ranges; each section's purpose, table, picture (`file#id`, and any section sharing it), and figures beside the loaded table's; each topic's tables and the sections drawing each
python run.py <section name>    one section's figures and the first rows of its table
python run.py data <section> [<table>|metrics] [--json] [--out <file>]   the rows of the section's table, or its figures; the section by its id, with or without the sN_
python run.py shot              pictures to a temporary folder, hidden; --no-picture: only page errors and layout faults
  --set <name>=<value>          on any of them: a setting for the data load (a period)
```

- Every command loads the data again. No load step, no data folder.
- Everything else is a file copy or an edit. No command adds, fills or restyles.
- A message names the file and the fix: do it, build again.
- Edit only what your brief covers. The map's lines for your sections (their place, `draws`, the `purpose` lines as given) are yours to write; no other line of it unless your brief says so.
- Never edit `run.py`, `pylib/`, `host-runtime.js`, `host-motion.js`, `host.css`, `<name>.html`, or a `"purpose"` line already in the map.

## What a job touches

You name the topics, tables and section ids. Your reply says what you added and where on the page.

| Job | Files |
| --- | --- |
| Reword a headline, note or basis | the topic's words file |
| A figure, a column, a grouping, a measure's definition | the topic's calculations file; its words file when a sentence gains a figure |
| A chart's look or kind | that section's block in the topic's pictures file |
| A new section on a table that exists | a block in the topic's pictures file, an entry in its words file, the map. No new file |
| A new section on a new table | those, and the topic's calculations file |
| Move, drop or reorder; where a picture sits, its height; a reader input | the map |
| A summary's or a note's sentences | its file in `texts/` |
| The answer box | `report.py` |
| Lines dropped for every section; a new column or input; the period | `prepare/` or `load.py` |

- A job with several parts: the data first (`load.py`, `prepare/`), then each topic, then the page (`page-map.json`, `report.py`, `texts/`, the look files).
- Two sections share one picture (`same as`) and the brief names one: only that one changes.
- A change to a table two sections draw, or one a summary or a deck reads, changes them all. `status` lists the sections: name them under `concern:`.

## report.py

- The question and the reader.
- `ANSWER`: `headline` (one sentence) and `basis`. Figures: `{<topic>.<table>.<figure>|format}` (`{paid.by_month.total|$brief}`).

## The data

- `load.py`: one line per input file in `TABLES` (`"claims": "../../inputs/claims.csv"`; csv, tsv, parquet, xlsx; paths from the report folder).
- A table that needs preparing, or comes from a query: `prepare/<table>.py` with `def build(db, settings):` returning a SELECT, a DataFrame, or creating the table. A query needs a connection: ask how this machine connects; never write a password or connection string.
- What is in the loaded data at all (lines no section should ever see, a derived column): `prepare/`, once. What counts toward one measure (paid lines only): its topic's calculations file.
- A period or a version supplied each run: a `SETTINGS` value in `load.py`, read in `prepare/` as `settings["<name>"]`, given as `--set <name>=<value>`. A threshold one topic owns: a named constant in its file.
- A slow pull would run on every command: a project script writes it to the project's `data/` once, and `load.py` reads that file.
- As loaded: a date column is a date, not text; an id made of digits keeps its leading zeros; a whole-number column with blanks stays whole.

## The map

`page-map.json`:

```json
{
  "title": "Paid claims by month and claim type",
  "description": "", "prepared_by": "", "date": "", "logo": "",
  "theme": "page/theme.css", "frame": "page/frame.html", "masthead": "page/masthead.html",
  "sections": ["text: summary", ["s1_paid_by_month:2", "s2_paid_by_type:1"], "s3_table"],
  "inside": { "caveat": "s3_table" },
  "draws": { "s1_paid_by_month": "paid.by_month", "s2_paid_by_type": "paid.by_type", "s3_table": "paid.by_type" },
  "layout": { "s1_paid_by_month": "above" },
  "height": { "s1_paid_by_month": 420 },
  "purpose": { "s1_paid_by_month": "When paid peaked; opens the cost question." }
}
```

- `sections`: page order, top to bottom, by section id. `"text: <name>"`: a text box there.
- A nested list is one row, side by side. `:N` is a width share; none: equal. No row inside a row. A narrow window or print stacks a row.
- `draws`: every section, and the table it draws, as `<topic>.<table>`. One table a section. Two sections may name the same table.
- `layout`: where a section's picture sits by its words: `"side"` (words left), `"flip"`, `"above"`, `"below"`. `height`: one chart taller, in pixels.
- `export`: `["s3_table"]`: those sections' tables saved as CSV beside the report on every build.
- `inside`: a text box within a section: the text's name, then the section.
- `kind`: `{ "s4_method": "text" }`: a section of words only, by design. It needs no block. It still has its `draws` line and a headline with a figure from that table. Words with no figure: a text box, not a section.
- `no_title`: `["s2_total"]`: sections that show no headline and no number (a hero card that repeats it).
- `tabs` (optional): `[ { "label": "Paid", "sections": ["s1_paid_by_month"] } ]`. Every tab section is also in `sections`, which sets the order. A section in no tab: above the tabs.
- `title`, `description`, `prepared_by`, `date`, `logo`: the page top's words. Empty: closes up.
- `purpose`: the storyline: your brief's lines, as given. A new section's id is its `purpose` name.
- `version` (optional): `"2026-11"`: the version this build is. It names the commentary words file read, `commentary/2026-11.json`. Set it only as the brief or the rerun steps say.
- Move: move the id. Drop: delete the id (and from `draws`, any control's options and any `inside` line), then its words entry and its picture's block.
- The look, control and motion lines: `change-the-look.md`.

## A section

Its table, in `calculations/<topic>.py`; its words, in `words/<topic>.json`; its picture, the block under its id in `visuals/<topic>.visual.js`. Their form: `<lib>/support/topics.md`. A dashboard builder reads the same page, and the files copy between the two with no edit.

In a report:

- `filters` is empty.
- `headline`: required; states the finding with a figure or a value from the data. `note`: up to three lines; a section with a chart or table has them. `**bold**` is kept.
- A words entry may also hold:

  | Key | Shows |
  | --- | --- |
  | `label` | the section's name in tabs and the side menu |
  | `question`, `question_note` | its line in the footer's "What each section answers"; no section has one: no such list |
  | `kpis` | figure tiles above it: `[["Total paid", "{total|$brief}", "paid only"]]` |
  | `key` | markup under the picture |

- Another source, named in a picture's `*_file` const, a text box's `file` or the page top's box: `"<topic>.<table>"` (its rows), `"<topic>.<table>::figures"` (its figures as one row), or a data file from the project folder (`"data/plan.csv"`).
- A section's second box: a block named `<id>.2` in the same pictures file. Page-wide styles or script for one section: `visuals/<id>.css`, `visuals/<id>.script.js`.

## Notes

- A picture: `// note:` lines under line 1. A calculations file: `# note:` lines under its line 1.
- Two or three sentences: what it shows or works out, the loaded table it reads and what it leaves out, anything unusual.
- The piece changes: rewrite its note.

## Words

- One point per section, one visual.
- No column names, codes, company names, log ids, script names or file paths where the reader sees them.
- A missing part never blocks: the section goes in with a `# MANUAL:` line saying what is missing; the check names it.
- Commentary, `[[C1]]` where a note line or sentence goes: the `commentary` skill. As a note line it is one of the three. A sentence with a figure and a judgement: split it; the figure sentence is a `{name|format}` sentence, the judgement is commentary.

## Check and look

- `check` names every break in the wiring: a section with no `draws` line, a table that does not exist, a column a picture names that its table lacks, a figure the words use that the table does not return, words or a picture in the wrong topic's file, a section with no block, a block written twice, a `same as` that does not hold, a block whose script fails. It warns of a table nothing draws, and of words or a block with no section.
- A picture's fault is named `visuals/<topic>.visual.js#<id>`, its line counted in the file.
- `status` prints a figures line per section: its table's row count and each number column's total, beside the same total taken straight from the loaded table. They agree, or the line says which rows the table left out; say so in your reply.
- A table that mixes units (figure tiles), or a column that repeats one value on every row: its total means nothing; compare the figure itself.
- `check:` lines are things to fix. `warning:` lines are information.
- A dropdown that shows and hides sections lists a new section under no option: report it as `concern:`; which options it joins is the user's call.
- No purpose for a section: write one line of your own and say so in your reply.
- Pictures: `shot`, once after all sections are in; twice at most. Only when your "Pictures" rule allows one.
- `shot` prints "the page is older than ...": build first; the picture is of the old page.
