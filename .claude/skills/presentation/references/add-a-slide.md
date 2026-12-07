# Add a slide

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder. Run from the project folder.

## What add writes

- `slides/<name>.html`: the library slide (or a plain slide) with its spot `<div data-item="CT-34" data-visual-file="<name>.visual.js" data-spot="chart"></div>`.
- `slides/<name>.visual.js`: the item's visual in one file (the library's file without its sample, its own css inside), header filled:
  ```js
  // CT-34 plain-bars, copied from the design library. Edit freely.
  // data: label (text, one); value (number, one or more)
  const file   = "data/paid_by_type.csv";
  const label  = "claim_type";
  const value  = ["paid_amount"];
  const format = "$short";
  ```
- One script per box: a slide with two (CH-06) gets `<name>.visual.js` (spot `chart`) and `<name>.visual-2.js` (spot `chart-2`).
- The slide's name into `slides` in `page-map.json` (at the end, or where `--after` says), then rebuilds. No file is renamed.
- Prints each header, `MANUAL:`, `info:` and `note:` lines, every placeholder the words can use, and the `WORD:` lines to write.

| You give | You get |
| --- | --- |
| slide id | the slide; each box's library visual as a script with `const file = null;` and a `MANUAL:` line, ready to point at data |
| slide id + data | the data in its first box; `--data chart-2=<file>` for another box |
| slide id + item id + data | the item in the slide's chart (or table, figure) spot, in place of that box |
| item id + data | a plain slide: headline, the item, commentary |
| slide id + text box id (LY-10 to LY-15) + data | the text box in the slide's first `text` or `bullets` spot (or `--spot`) |
| text box id + data | a plain slide: headline, the text box |
| slide id with no chart or table spot + data | the slide, with the data named for its words |

## Data first

- `--data` names a chart-ready `.csv` or `.json` table: one row per bar or point, already summed, sorted and worked out. A deck never reshapes rows.
- `.parquet`, `.xlsx`: stops; write a CSV in the Python script that makes it.
- Over 10,000 rows: stops; aggregate in Python.
- A table the deck needs: one function in the project script that writes it to `data/` (work skill, `references/analytics.md`, "Adding a table for a deck, report or dashboard"), unrounded. No script yet: one in `analytics/`, named for its purpose, line 1 a comment.
- Recipe columns (a share, a running total, a sort): worked out in that script; add prints a `MANUAL: recipe:` line in the header until done.

## Steps

1. Pick ids from the library's index pages.
2. See the slots and your columns:
   ```
   node <skill>/scripts/deck.js show CT-34 <deck> --data data/paid_by_type.csv
   ```
   Prints each slot (a header const), the data's text and number columns, and a ready add command. For a slide: its boxes, each with its library visual and data note.
3. Add:
   ```
   node <skill>/scripts/deck.js add <deck> CH-01 CT-34 --data data/paid_by_type.csv --slot label=claim_type --slot value=paid_amount --headline "Professional claims paid the most"
   ```

| Option | Does |
| --- | --- |
| `--data <file>` | the table, path from where you run (or from the project folder) |
| `--data <spot>=<file>` | that box's table (a slide with several boxes) |
| `--from "reports/<report>::<section>::<table>"` | a report table instead; `::metrics` for its metrics as one row; `--from "reports/<report>"` alone lists them |
| `--slot <slot>=<col>[,<col>]` | a slot's column(s); slot names from `show` |
| `--slot <spot>.<slot>=<col>` | a slot of that box |
| `--format <spec>`, `--format <slot>=<spec>`, `--format <spot>.<slot>=<spec>` | number format: `,` `$,` `$cents` `short` `$short` `.1%` `month` `text` `{v} days`, `+` before any; default guessed (an `info:` line says why) |
| `--spot chart-2` | which spot the item goes in |
| `--after 3` | its line goes after slide 3 in the map (place number or name; `0` first); default: last |
| `--id <name>`, `--section <name>`, `--headline "..."` | file name (also its name in the map), bottom-bar section, headline |
| `--files-only` | writes the slide's files and nothing else: the map is not touched, no build (parallel workers, each with its own `--id`; it still prints the placeholders, and each worker words its slide; whoever assigned the slides lists them in the map in order, then builds once) |

## If a part is missing

- A column not in the data: stops, listing the data's columns.
- A required slot not given: its const is `null` with `// MANUAL:`; build lists it until set.
- An optional slot not given: `null`, with an `info:` line. A slot the item lacks: ignored, with a `note:`.
- A box given no data: `const file = null;` with a `MANUAL:` line; the box stays empty and build lists it until set.
- A slide with no spot for the item: the slide, then the item on a plain slide after it, with a `MANUAL:` line.
- A library slide still holding a static chart or typed table: stops, nothing written; name an item for that spot, or add the item alone.
- Two visuals on one slide: a slide with two boxes (CH-06). Prefer two slides.

## Text boxes (LY-10 to LY-15)

- A script that reads one row of figures and writes the sentences, figures included. Its slots: `figure`, `figure_2`, ...; formats `format` (the `figure` slot's), `figure_2_format`, ...
- `--format figure=<spec>`, `--format figure_2=<spec>`. None given: guessed from the column; a text column (a name) gets `text`.
- Data: one row, written by the project's Python script to `data/`, or `--from "reports/<report>::<section>::metrics"`.
- ```
  node <skill>/scripts/deck.js add <deck> CH-01 LY-14 --data data/paid_summary.csv --slot figure=largest_share --slot figure_2=largest_label
  ```
- The library's sentences are sample wording: build lists them until rewritten in the script.
- LY-15: its note only, beside the slide's own chart.

## Word it, build, look

- Replace each `WORD:` text. Headline: what the slide is about. Bullets: what to look at, its figure, what it means. Footnote: one line.
- Every figure, period and month as a placeholder from "Figures for the words" (`show <deck> <slide>` prints them again): `{largest:$short}`, `{first_label:month_long} to {latest_label:month_long}`, `{count} months`.
- Change the visual in its `.visual.js`: header to point at other columns, body to change the drawing. Another library item in its place: `swap` (`references/change-a-slide.md`).

```
node <skill>/scripts/deck.js build <deck>        problems to fix, then warnings
node <skill>/scripts/deck.js check <deck>        draws every slide; exits 1 until clean
node <skill>/scripts/screenshot.js <deck>        once all slides are in: read the sheet pages it prints (six slides each)
node <skill>/scripts/screenshot.js <deck> - <slide> <slide>     only those slides; --full <slide> adds that one at full size
```

- When done, add the deck's row to the project map: `| decks/may-claims/ | Slide deck: May claims readout |`.
