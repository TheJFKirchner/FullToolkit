# Convert an older report

An older report keeps a calculation file per section, and the tool refuses it. This page converts one to topics, the form a dashboard has. It needs no other page.
Not yet brought up to date: this page ends with one picture file per section (`sections/<id>.visual.js`). Today's tool reads one pictures file per topic, `visuals/<topic>.visual.js`. After the last step here, each picture still has to become a block in its topic's file (`design-library/support/topics.md`, "A pictures file"). Today's tool refuses the one-file-per-section form, so the checks in the steps below run only once that is done.
`<skill>` = `.claude/skills/reports`. Commands run in the report folder.

## What moves

| Older | Now |
| --- | --- |
| `sections/sN_<name>.py`: the function's tables and metrics | `calculations/<topic>.py`: a function per table, named in `TABLES`, returning `rows` and `figures` |
| `TITLE`, `BULLETS`, `BASIS`, `LABEL` in that file | the section's entry in `words/<topic>.json`: `headline`, `note` (three lines at most), `basis`, `label` |
| the function's `question`, `notes` | words entry `question`, `question_note`; an empty one is left out |
| `KPIS`, `KEY` | words entry `kpis`, `key` |
| `LAYOUT`, `HEIGHT` | `page-map.json`: `"layout": {"<id>": "above"}`, `"height": {"<id>": 420}`, the value as it was |
| `EXPORT` | `page-map.json`: `"export": ["<id>"]`; it saves the table the section draws |
| `MOTION` | `page-map.json`: `"motion": {"<id>": "count-up"}` |
| `DESCRIPTION` | `page-map.json`: the section's `purpose` line, when the map has none for it |
| `CSS`, `SCRIPT` | `sections/<id>.css`, `sections/<id>.script.js` |
| Which calculation a section shows | `page-map.json`: `"draws": {"<id>": "<topic>.<table>"}` |
| `sections/<id>.visual.js` | the same file; its `const file` becomes `"rows"` |
| `sections/_shared.py` `DEFAULTS` | a named constant in the topic's file that uses it |
| `report.py` `SOURCES` | `load.py` `TABLES`, same names and paths; a query or a function source: `prepare/<table>.py` |
| `report.py` `PARAMS` | supplied each run (a period): a `SETTINGS` value in `load.py`, given as `--set <name>=<value>`. A threshold: a named constant in the topic's file |
| `report.py` `KEEP` | nothing: a slow pull is written to the project's `data/` by a project script, and `load.py` reads that file. Say so in your reply |
| `report.py` question, reader, `ANSWER` | stay |

- The section id is the old file's name without `.py` (`s2_paid_by_type`). It does not change.
- A topic: one subject of the data. One calculations file and one words file, both named for it.
- Unchanged: `texts/`, `page/`, `controls/`, `motion/`, `commentary/`, the map's existing lines.
- `CHART`, `HTML`, `SLOTS`, `USE`, `DATA` in a section file, or no `page-map.json`: an even older form. "The oldest form", below.

## The rule

- The reader sees no difference: every section, sentence, figure and picture as before.
- Nothing is reworded, restyled or corrected on the way. A fault you notice goes in your reply, not into the files.
- One exception: a comment that describes the older form or names a file that has moved is corrected or deleted.
- A step's check fails: fix that step before the next.

## Before a builder starts

For the main conversation.

- The topics: by subject of the data, each with its sections. Propose them; the user agrees. A few sections on one loaded table: one topic.
- One `builder-sonnet` does every step for a report of up to about ten sections. More: one for steps 1 to 4; then one per topic for steps 5 to 7, each replying with its map lines; then one for steps 8 to 15.
- Its brief: the report folder, the topics with their sections, this page, and a temporary folder outside the project.
- A deck that reads this report reads it by section and table name. Both are kept, so the deck needs no edit: build it once afterwards to confirm.
- Afterwards: the project map's row for the report, and the project's `index.md`.

## Steps

1. Record what it shows now, with the report's own tool, before any change.
   ```
   python run.py report
   python run.py list
   python run.py data <section> <table> --json > <temp>/before-<section>-<table>.json
   python run.py data <section> metrics --json > <temp>/before-<section>-metrics.json
   python run.py shot --no-picture > <temp>/before-shot.txt
   ```
   - `list` names each section, its tables and its metrics. One `data` line per table, one per section's metrics.
   - The build writes `<folder name>.html`. Copy that file to `<temp>/before.html`; any other `.html` in the folder is stale.
   - Write `<temp>/samepage.py` now, for step 12:
     ```python
     import json, re, sys
     def page(f):
         t = open(f, encoding="utf-8").read()
         rows = [list(json.loads(x).values()) for x in re.findall(r'data-rows>(.*?)</script>', t, re.S)]
         text = re.sub(r"<[^>]+>", " ", re.sub(r"<(script|style)\b.*?</\1>", " ", t, flags=re.S))
         return rows, " ".join(re.sub(r"\(\d{4}-\d\d-\d\d \d\d:\d\d\)", "", text).split())
     a, b = page(sys.argv[1]), page(sys.argv[2])
     print("data the same:", a[0] == b[0], "| words the same:", a[1] == b[1])
     ```
2. Keep the old form: copy `sections/`, `report.py`, `page-map.json` and `dev-checked.json` to `<temp>/old/`.
3. The new tool: copy from `<skill>/starter-report/` over the report's, file over file: `run.py`, `pylib/`, and `load.py` (new). Nothing else.
   - From here every command stops with "this report is in the older form" until step 10. That is expected: no command is run in steps 4 to 9.
4. The data.
   - `load.py` `TABLES`: one line per `SOURCES` entry, same name, same path, in place of its commented example line.
   - A source that is a query or a function: `prepare/<table>.py`, `def build(db, settings):` returning a SELECT or a DataFrame.
   - `PARAMS`, `DEFAULTS`, `KEEP`: as "What moves" says. None of them set: nothing to do.
   - Loaded values differ from the old read in three ways; a calculation that leaned on the old one shows in step 12:
     - a date column is a date, not text (`pd.to_datetime` takes both);
     - an id made of digits keeps its leading zeros, as text;
     - a whole-number column with blanks stays whole, with empty cells.
5. Each topic's calculations, moved as they are. Make `calculations/<topic>.py`:
   - Line 1: one comment, what the topic covers. Then every import its sections' files use, each once, those inside a function included, and `from pylib.dash import frame`.
   - Each old function becomes one function per table it returned, taking `(db, filters)` and named for its table. A table keeps the name the old function gave it (`by_claim_type`): a deck may read it by that name.
   - Change two things only, and nothing else in the function:
     - how it gets its data: `df = src("claims")` becomes `df = frame(db, "claims", filters)`;
     - what it returns: `{"rows": <that table>, "figures": <the old metrics>}`.
   - A function that returned several tables: the shared work goes in one helper above them; each table's function calls it. The figures go with the table the section draws.
   - `params["x"]`: the constant or setting "What moves" gives it.
   - Above each function: one comment line, what it works out, from the old file's opening comment or docstring. Its first line inside: a comment, what one row is.
   - Last: `TABLES = {"<table>": <function>, ...}`.
6. Each topic's words. Make `words/<topic>.json`: one entry per section under its id.
   ```json
   { "s2_paid_by_type": { "headline": "<TITLE>", "note": ["<each BULLETS line>"], "basis": "<BASIS>" } }
   ```
   - Copy each sentence character for character, its old placeholders and any `[[C1]]` line included, plus any `label`, `question`, `question_note`, `kpis`, `key`. The placeholders are put right in step 11.
7. Each section's picture, `sections/<id>.visual.js`: only its header changes.
   - `const file`: `"rows"`.
   - Any other source, in a `*_file` const here, in a `texts/` file or in `page/masthead.visual.js`: `"<section>::<table>"` becomes `"<topic>.<table>"`; `"<section>::metrics"` becomes `"<topic>.<table>::figures"`, the table that section draws. A data file path stays.
8. `report.py`: delete `SOURCES`, `PARAMS`, `KEEP`, any `run_query`, and the comments that describe them. `ANSWER` stays as it is until step 11.
9. The map, `page-map.json`. Add these blocks after `sections`; edit the file in place, leaving every line already there and its layout.
   - `draws`: one line for every section.
   - `layout`, `height`, `export`, `motion`: one line for each section file that set it.
   - `purpose`: a section's `DESCRIPTION`, when the map has no purpose line for it.
10. Remove the old form: delete every `sections/sN_<name>.py` and `sections/_shared.py`. The pictures stay.
11. The figures in the sentences. `python run.py check` now runs: it names every old placeholder, in the words files and in `ANSWER`, and gives its new spelling exactly. Write what it says, nothing else, until it names none.
    - Never translate a format by eye, and where the check and this table differ, the check is right.

      | Old | New |
      | --- | --- |
      | `{x:$short}`, `{x:short}`, `{x:+$short}` | `{x|$brief}`, `{x|brief}`, `{x|+$brief}` |
      | `{x:.1%}`, `{x:+.1%}` | `{x|.1%}`, `{x|+.1%}` |
      | `{x:,.1f}`, `{x:$,.2f}` | `{x|,.1}`, `{x|$,.2}` |
      | `{x:,}`, `{x:$,}` (whole numbers) | `{x|,}`, `{x|$,}` |
      | `{x:,d}` | `{x|int}` |
      | `{x}` | `{x|name}` or `{x|int}`, as the check says |
      | `{<old function name>.<metric>:<format>}` in `ANSWER` | `{<topic>.<table>.<figure>|<format>}` |

    - A comment in `report.py` that shows the old placeholder form: correct it to the new one.
    - The check says "has no new spelling": stop and report it.
12. Prove it.
    ```
    python run.py check
    python run.py report
    python run.py data <section> <table> --json > <temp>/after-<section>-<table>.json
    python run.py data <section> metrics --json > <temp>/after-<section>-metrics.json
    python <temp>/samepage.py <temp>/before.html <folder name>.html
    python run.py shot --no-picture
    ```
    - `check`: nothing to fix. A warning stays; list them in your reply.
    - Each `after` file is the same as its `before` file, byte for byte.
    - `samepage.py` prints `data the same: True | words the same: True`.
    - Words not the same: find the sentence. An empty figure that showed nothing before shows "n/a" now: the one difference that may stay; name it in your reply.
    - `shot`: no page error. A layout line also in `<temp>/before-shot.txt` stays; list it in your reply.
13. Ticks, when there is a `dev-checked.json`. Leave the file as it is, and run `python run.py shot --dev --no-picture` once: the tool carries its ticks to the new places and prints `dev-checked.json: N tick(s) carried over from the older form`. Give that line in your reply, and any ticks it says matched no sentence. A second run prints no such line: they have already moved.
14. Write once what is repeated. This step is the point of the conversion: do all of it. One kind of change at a time, then step 12 again; a difference: undo back to the last pass.
    - A condition several tables apply (paid lines only): one constant above them, `PAID = {"status": "paid"}`, passed as `frame(db, "claims", filters, only=PAID)`.
    - Tables that sum or count the same thing by different columns, whatever extra figures each returns: one function gives the rows and the figures they share; each table calls it and adds only its own figures.
    - The read of the data itself, when two tables make the same one (`frame(db, "claims", filters, only=PAID)`): once, in the function both call.
    - A figure worked out in two places (a total, a largest): worked out once and used twice.
    - Any other step written in two tables of the topic: one function both call.
    - Two tables returning the same rows and figures: one function; both names stay in `TABLES` when a deck may read either.
    - The steps themselves stay as they were. Never swap a pandas sum for another way of adding up: the last decimal places can differ.
    - Within a topic only: a topic's file imports no other topic's.
    - After it, no condition, query or sum appears twice in a topic's file. Something left twice: say what and why in your reply.
15. `rerun-steps.md`: correct it. One build command, with its `--set` values when it has any; no line about sources kept or refreshed.

## The oldest form

- No `page-map.json`, or words and pieces kept in `report.py` and the section files (`CHART`, `HTML`, `SLOTS`, `USE`, `DATA`).
- No tool converts it. Build it again as a new report from its data and its scripts (`add-a-section.md`), the old page beside it as the thing to match. The tool says so and stops.

## Reply

- Each topic: its tables, and the sections drawing each.
- What step 14 wrote once, and anything left twice and why.
- Step 12's result after the last change: `check` and its warnings, each before and after file the same or not, what `samepage.py` printed.
- The ticks carried over, and anything from "What moves" that had no home.
