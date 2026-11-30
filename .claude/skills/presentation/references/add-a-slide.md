# Add a slide

What this does
1. Copies a library slide, chart, table or hero card into the deck as a new file in the deck folder's `slides/` (for example `decks/may-claims/slides/02-paid-by-month.html`), after the last slide or after the one you name, and renumbers the files so the order stays right.
2. With data, fills the chart or table from a data file or a report table (summing raw rows, working out slots the item's recipe asks for) and records on it where the data came from, so a refresh works later.
3. Marks every text still to write with WORD, prints those lines with their numbers and every figure the slide's data offers as a placeholder ready to paste, prints a MANUAL line for anything it could not fill, and rebuilds `presentation.html`.

`<skill>` = this skill's folder, `.claude/skills/presentation`. `<deck>` = the deck's name (from `decks/`) or its folder. Run from the project folder.

| You give | You get |
| --- | --- |
| a slide id (`LV-05`) | that slide with its own sample chart: a picture that never takes data |
| a slide id and a chart, table or hero card id (`CH-01 CT-35`) | the slide with the item in its chart spot |
| a chart, table or hero card id alone (`CT-35`) | a plain slide: headline, the item, a commentary heading and bullets |
| any of these plus `--data` or `--from` | the chart, table or hero card filled with your data |
| a slide id with no chart or table spot (text, statement, figures) plus `--data` or `--from` | the slide, with your data kept for its words (nothing shows) |

Step 1: pick the ids
  The library is the first that exists: the folder on the project map's `Design library:` line; `design-library` beside `.claude`; `Toolkit Update/design-library`.
  Its lists: `support/index/slides.md`, `support/index/charts.md`, `support/index/tables.md`, `support/index/hero-cards.md`. Each line reads
    - CT-35 | chart | plain-line | Use for one or more measures over time ... | data: label (text, one); value (number, one or more)
  that is: the id, its type, its name, what it is for, and (charts, tables, cards) the data it needs.

Step 2: see the item's parts and the columns that fit
  node <skill>/scripts/deck.js show CT-35 may-claims --data data/claims.csv
  -> its data slots, each with kind and required or optional; slots marked "worked out first" with how
  -> the columns of your data that fit each slot, and a ready-to-copy add command
  Each item has its own spots or slots: run `show` on it. For a slide it prints its spots and whether it has a chart spot.

Step 3: add it (the commonest request: a chart slide, one line per group)
  node <skill>/scripts/deck.js add may-claims CH-01 CT-35 --data data/claims.csv --slot label=paid_date --slot value=paid_amount --by line_of_business --headline "Medicare paid claims spiked in May"
  -> Added slides/02-medicare-paid-claims-spiked.html (CH-01 CT-35, data from ...)
  -> Grouped: sum by paid_date month, one series per line_of_business (Medicare, Commercial, Medicaid), 6 rows, in order.
  -> Figures for the words: each metric, row and difference with its value and placeholder ({largest:$short}, {row[Medicare]:$short} ...); then the lines still marked WORD

  | Part | Where it comes from |
  | --- | --- |
  | `may-claims` | the deck's name |
  | `CH-01` | a slide id from `support/index/slides.md` (leave it out for a plain chart slide) |
  | `CT-35` | a chart, table or hero card id from `support/index/charts.md`, `support/index/tables.md` or `support/index/hero-cards.md` |
  | `--data data/claims.csv` | your CSV or JSON file, path from where you run the command |
  | `--from "reports/may-claims::monthly::totals"` | in place of `--data`: a report folder, section and table; `--from "reports/may-claims"` alone lists them |
  | `label`, `value` | the slot names `show CT-35` printed |
  | `paid_date`, `paid_amount`, `line_of_business` | column names in the data file or report table |
  | `--headline "..."` | optional: the headline, so it is not left to word |
  Optional too: `--after 3` (slide number or id; `0` puts it first), `--id paid-by-month` (file name; it stops if a slide has it, and a name made
  from the headline that is taken gets `-2`, with a note), `--section Results` (bottom bar).
  It prints `Number format: ...`, guessed when `--format` is not given: chart labels and axes, table cells and every placeholder without a format follow it.
  `--at 5`: for a deck several workers add to at once. The slide is written as number 5 and nothing else is touched: no other file is
  renumbered, the deck is not rebuilt. It stops if 5 is taken. Use the numbers your instructions give you; `own` takes `--at` too.

When the data needs shaping first
  | Option | Use it when |
  | --- | --- |
  | none | raw rows where the label repeats: they are summed by the label, and many dates become months |
  | `--by line_of_business` | one line or bar per group of another column (items whose value slot takes one or more columns) |
  | `--agg mean` | the average per label instead of the sum |
  | `--top 8` | only the first N rows (tables keep 8 unless told) |
  | `--format $short` | $7.5M; `$0` whole dollars ($1,209); `0` whole numbers; `,` with decimals; `%` percents. `,.1` `%.1`: cells and words keep that many decimals (chart labels show the format without them). A table column's own: `--format "$short; trend_pct=%.1"`; its cells then show their unit, and so does `{trend_pct.row[Texas]}` (no `$` or `%` around it) |
  | `--spot chart-2` | the slide has two chart spots and the item goes into the second |
  Each `add` makes one new slide and fills one spot. Two different charts on one slide is not one command:
    1. Add the two-spot slide with the first chart:  add <deck> CH-06 CT-20 --data ... --slot ...
    2. Add the second chart as a slide of its own, straight after:  add <deck> CT-02 --data ... --slot ...
    3. In the first slide's file, replace the whole element holding `data-spot="chart-2"` with the second slide's `<div data-item=...>` block
       (it carries its own data script), set that block's `data-spot` to `chart-2`, then delete the second slide's file.
    4. Build and check. Say under `decision:` that the slide was put together by hand.
  Prefer two slides when the storyline allows it; do not read `deck.js` to find another way.
  Slots "worked out first": add works them out for CT-02 and CT-24 (sorted, share), CT-08 (low, gap), CT-11 (range: also give `--slot high=<column>`),
  CT-19 (part as %), CT-22 (running), TB-08 (incurred, pmpm), AN-01 and AN-10 (value-number). For any other, put the worked-out figure in your data as a column first.
  When the figures come from a project script (or its Excel file, which `--data` cannot read): never make that table by hand. Add one function to the
  script that writes it as a CSV in `data/`, following "Adding a table for a deck, report or dashboard" in the work skill's `references/analytics.md`
  (your instructions give its path and name the script), then point `--data` at that file. No script yet: write one in the project's `analytics/`
  folder, named for its purpose, line 1 a comment saying what it is for (the workspace's Scripts rules). The same for every figure the words will
  state, periods and months too: it sits in a table in `data/` that the slide reads. The script writes values unrounded; formats do the rounding.

If a part is missing
  - A required slot with no column (or a worked-out slot add cannot work out): it goes in on placeholder data marked `MANUAL <slot>`, with a MANUAL line.
  - An optional slot not given: left out quietly. A slot the item does not have: ignored, with a note.
  - A chart id with a slide that has no chart spot: both go in, the chart on a plain slide right after.
  - Data with a slide id and no chart id: a slide with a chart or table spot goes in without the data, and the MANUAL line gives the add command
    that would take it; a slide with neither keeps the data for its words (`--slot label=<text column> --slot value=<number columns>`; none: the first
    text column and every number column).
  - It stops only for an unknown id, or a data file or report that is not there.

Acting on a MANUAL line
  Route 1, name a column: in the slide file change `MANUAL <slot>` to a column of your data (add the column to the data first if
  none fits), then run the refill command the line printed, e.g.
    node <skill>/scripts/deck.js refill may-claims targets
  Route 2, type the figures: replace the placeholder figures in that item with yours, delete `MANUAL <slot>` (the "col" in a chart,
  the data-cols entry in a table), and change `data-manual="<slot>"` to `data-typed="<slot>"` on the item; then build.
  `build` and `check` list the slot until one route is done; renaming the placeholder alone does not count.

Step 4: word it, build and look
  Open the printed file (inside the deck folder: `decks/may-claims/slides/...`) and replace each text that starts `WORD:`, the `WORD:` too.
  Headline: what the slide is about, in a few words or a sentence; a figure only when it helps. Bullets: what to look at, its figure, and what it means. Footnote: one line: what data, the period, what was left out.
  Every headline, bullet, label under a figure and note starts with a capital; sentence case; acronyms as the project writes them (PMPM); one casing per term across the deck.
  Every figure is a placeholder pasted from "Figures for the words" (`show <deck> <slide>` prints it again), footnote included: {latest:$short}, {row[West]:,}, {diff[West,East]:,}.
  So is a period, month or window length the data defines: "{first_label:month_long} to {latest_label:month_long}"; "12 months", "the 12
  before" and "12-month" are "{count} months" or a months column in the table ({months.row[Current]}). A period that is not a row label is
  a column in the table ("start", "end" as 2025-10), read as {start.row[Current]:month_long}.
  A figure not listed: get it into the slide's data (a column or row of the table it reads, written into `data/` by the project's script, never by
  hand: see the end of "When the data needs shaping first"; a text or figure slide takes data too: `change-a-slide.md`, worked edit e), refill, then
  paste its placeholder. Type a figure only when no data can hold it (a target the plan sets; a year no data defines).
  node <skill>/scripts/deck.js build may-claims    -> lists what is left: WORD lines, sample wording, MANUAL slots, chart problems; then warnings: typed figures the slide's data holds (each with its placeholder), chart text the data does not hold, file names on a slide
  Build again after every hand edit: presentation.html changes only on build.
  node <skill>/scripts/deck.js check may-claims    -> draws every slide: overflow, cut-off labels; exits 1 until clean; then a white space warning per slide that needs one
  node <skill>/scripts/screenshot.js may-claims    -> once, when all your slides are in: open the sheet.png it prints, in the temporary folder, only (never a single slide's image); twice at most
  When the deck is done: add its row to the project's map (`## Map` in the project's `CLAUDE.md`), its folder and what it is:
    | `decks/may-claims/` | Slide deck: May claims readout for the account team |

A chart in another library
  A freeform chart (its index line says `library: D3`, `Chart.js`, `SVG` ...) is added with the same command. The slide
  then holds its draw function as ordinary code to edit, and the deck loads its library once, from the internet.

Where an item lands
  A chart goes only into a slide's chart spot; a slide with none gets the chart on a plain slide after it.
  A table goes into a table spot; a hero card into a table or figure spot.
