# Change a slide

What this does
1. You edit one slide file in the deck's `slides/` folder by hand; no other file changes.
2. `build` copies every slide file into `presentation.html` again and lists what is left to fix.
3. `refill` (only after adding a data line) fetches that slide's data again; your other edits stay. `data` gives a text or figure slide data for its words.

`<skill>` = this skill's folder, `.claude/skills/presentation`. `<deck>` = the deck's name (from `decks/`) or its folder.

Step 1: find the file
  node <skill>/scripts/deck.js list may-claims
  -> 2  slides/02-paid-by-month.html  [CH-01 CT-35]  (has data)
         Paid claims have eased since October
  Open only that file. Never edit presentation.html.
  A part named by its dev label (`S3`, `S3.chart`): `list` prints the label beside each file; match on the slide's name when the number differs (`dev-mode.md`).

The parts of a slide file
  <section id="paid-by-month" data-section="Results" data-from="CH-01 CT-35">     <- id, bottom-bar section, library ids
    <h2 data-spot="headline">Paid claims have eased since October</h2>            <- a spot: text you word
    <div data-item="CT-35" data-source="../../data/claims.csv" data-format="$short" data-spot="chart">   <- the chart and its data source
      <script type="application/json">
      {
        "xAxis": {"type":"category","data":["2026-01","2026-02"],"col":"service_date"},   <- "col": the column refill puts here
        "yAxis": {"type":"value","axisLabel":{"formatter":"${value:short}"}},
        "series": [
          {"type":"line","name":"Paid amount","data":[1714406,1624508],"col":"paid_amount"}
        ]
      }
      </script>
    </div>
    <ul data-spot="bullets"><li>Paid peaked at {largest:$short} in {largest_label:month}.</li></ul>   <- figures as placeholders the data fills
    <div class="footnote" data-spot="footnote">Paid by month of service. Source: claims extract.</div>
  </section>
  Each slide has its own spots (`deck.js show <slide id>` lists them). Text starting `WORD:` is still sample wording.

Step 2: worked edits
  a. Reword: replace the text inside the `data-spot` element, `WORD:` included.
  b. Add a line: copy a series line, change "name" and "col", set "data": [], put a comma between the lines, then
       node <skill>/scripts/deck.js refill may-claims paid-by-month
     {"type":"line","name":"Billed amount","data":[],"col":"billed_amount"}
  c. Name the value axis, and highlight one line or one bar:
       axis:  "yAxis": {"type":"value","name":"Paid per month","nameLocation":"middle","nameGap":50}  plus  "grid": {"left":30}
       a line (a whole series): on the line that matters add  "lineStyle":{"color":"var(--blue)","width":4},"itemStyle":{"color":"var(--blue)"}
         and on each other line  "lineStyle":{"color":"var(--chart-muted)"},"itemStyle":{"color":"var(--chart-muted)"}
         (an end label takes the same colour: "endLabel":{"show":true,"formatter":"{a}","color":"var(--blue)"}). Refill keeps them.
       a bar (one category): on the bar series add  "highlight":"Medicare", "itemStyle":{"color":"var(--chart-muted)"}, then refill;
         the blue follows Medicare wherever it moves in the data.
  d. A figure in the words that follows the data: find the metrics, write a placeholder, build.
       node <skill>/scripts/deck.js show may-claims paid-by-month
       -> Series 1: paid_amount (chart, 24 points, data format $short)
       ->   largest  $719K  {largest:$short}      latest  $528K  {latest:$short} ...
       ->   Rows, by label:   row[2026-05]  $719K  {row[2026-05]:$short} ...
       ->   Differences: listed for 5 rows or fewer (`show ... --diffs` for more): diff[2026-05,2025-05]  $382K  {diff[2026-05,2025-05]:$short}  113.2%  {diff_pct[2026-05,2025-05]:%}
     Copy the placeholder `show` printed, in place of the typed figure:
       <h2 data-spot="headline">Paid claims peaked at {largest:$short} in {largest_label:month}</h2>
     node <skill>/scripts/deck.js build may-claims  -> presentation.html reads "Paid claims peaked at $719K in May 2026"; the slide file keeps the placeholder.
     After a refill the figures follow the data. A number typed by hand does not.
  e. Data for a text or figure slide's words (a slide with no chart, table or tiles):
       node <skill>/scripts/deck.js data may-claims west-summary --data data/west_level.csv --slot label=region --slot value=pmpm,member_months
     `--from "<report>::<section>::<table>"` in place of `--data`; no `--slot value`: the first text column names the rows, every other column is
     kept (text ones too: a period's start and end as 2025-10, read with `:month_long`). Values are kept unrounded; `--format` sets the default format.
     The rows go into the slide file, before `</section>`, as `<div data-words data-source="..." data-format="," hidden>` holding them as chart JSON;
     nothing shows on the slide. `show` then lists their placeholders; `refill` refreshes them; run `data` again to point at another file.
     The same on `add`: a slide id with no chart or table spot, plus `--data` or `--from` and no item id (`add may-claims FR-05 --data ...`).
     A slide with a chart takes it too, for figures the chart does not show (member months beside a PMPM chart): columns the chart holds are left
     out, as its placeholders read the chart; one kept anyway (`--slot value=`) is named with `_words` (`PMPM_words`).

  | Part | Where it comes from |
  | --- | --- |
  | `paid-by-month` | the slide's id (or its number) from `list` |
  | `"col":"billed_amount"` | a column of the slide's data: `data-source` names the file or report; `show CT-35 <deck> --data <file>` lists columns. Names add and refill build from a column name keep acronyms (`pmpm` as PMPM; PMPM, PMPY, HCC, YTD, YoY, MoM, QoQ, ID, IBNR, ER, ICU are built in); a deck's own go in its `styles.css` settings: `--acronyms: "LOB SNF";` |
  | `"codes"` | on add and refill, a category axis of months (2024-10) shows them as Oct 2024 and keeps the codes here (placeholders and `row[2024-10]` read them). On that axis `"months": "long"` shows October 2024, `"months": false` keeps the codes; then refill |
  | `"var(--chart-muted)"` | a colour token: `var(--blue)` highlight, `var(--chart-muted)` context, `var(--navy)`, `var(--orange)`; never hex |
  | `"${value:short}"` | a number format: `${c:short}` $7.5M, `{c:comma}` 7,500,000, `{c}%` (axes use `value` for `c`) |
  | `{largest:$short}` | `{metric}`, `{metric:format}` or `{series.metric:format}` (the first series needs no name; another is named by its column in lower case, `_` for spaces and signs: "Without high-cost members" is `{without_high_cost_members.largest}`; `show` prints each name). Metrics: largest, smallest, latest, first (each with `_label`), total, average, count, change, change_pct (first to latest), change_last, change_last_pct (one before latest to latest), and the row metrics below. A waterfall's hidden base (the running total under each step) is offered last, as `{base.row[...]}`. `show` lists them with values now |
  | `{first_label:month_long}` | a label or text figure (a text column of the words' data) takes no format but `month` (2026-03 as Mar 2026), `month_long` (March 2026) or `year` (2026). A period from a monthly chart: "{first_label:month_long} to {latest_label:month_long}"; its length: `{count}` |
  | `{row[West]}` | the value on the row whose label is West. `{diff[West,East]}`: West minus East. `{diff_pct[West,East]}`: West against East, in % (17.5%). A label holding a space, comma or bracket goes in double quotes: `{row["All members"]}`, `{diff["Current year","Prior year"]:+,}`; one holding a double quote cannot be named. The label is matched exactly as the data writes it (the chart's category, the table's label cell), so it follows its row when a refill reorders rows; a label not in the data is listed by `build` and `check` |
  | `:$short` | the format, after a colon: a number format `$short` $7.5M, `short` 7.5M, `$0` $1,209, `0` 1,209, `$,` $1,209.46, `,` 1,209.46, `%` 12.3%, `none`. Before it, `+` shows the sign (`+$short` +$1.2K; none on a figure that rounds to zero) or `abs` drops it (`abs%` prints -1.0 as 1%: "down {latest:abs%}"). After it, `.1` `.2` or `.3` gives that many decimals, always shown (`%.1` 1.0%, `,.2` 74.10). No number format (`{x}`, `{x:+}`, `{x:abs}`): the item's `data-format`; changes in % in %, count as a whole number. `show` prints formats that keep the data's precision: paste them as printed. The chart's own labels and axes follow its `data-format`, never a placeholder's. Words read the data unrounded: a chart whose shown values are rounded keeps the data's own in `"exact"` beside `"data"` |
  Placeholder rule: braces holding a lower-case metric (letters, digits, underscores), an optional `column.` before it, row labels in `[ ]` after it (row, diff and diff_pct only), and an optional `:format` with no space. Any other braces are plain text. Headlines, titles, text spots, bullets, figure spots (a hero number: `<p data-spot="figure">{latest:,}</p>`) and footnotes are filled; text in no spot is not. Comments, scripts, styles and attributes inside a spot are never filled. first and latest follow the order of the data as it sits in the slide, not a date sort. A table or tiles: largest, smallest, latest, first (with labels), count and row only, each printed as its cell shows it, unit included (no format, the column's own, or `abs`; write no `$` or `%` around it; a column's own unit: `--format "$short; trend_pct=%.1"` on add, or `data-format` on the item, then refill); total, average, the changes and the differences are not offered, as worked out from figures rounded on the slide they can be visibly wrong (`$1.0M` to `$1.1M` reads +10% when the data moved 2%). Words that must show a literal `{total}` on a slide with data: a slide with data fills it; write it another way.
  Move a slide: change the number in its file name (`03b-` sits between `03-` and `04-`). Remove it: delete the file.

If a part is missing
  - A `MANUAL <slot>` (and `data-manual`) in the file: either change `MANUAL <slot>` to a column of the data and run
    `node <skill>/scripts/deck.js refill may-claims <slide id>`, or type your figures in, delete `MANUAL <slot>`, and change
    `data-manual="<slot>"` to `data-typed="<slot>"`. `build` lists it until one of the two is done.
  - Text the library sample wrote: `build` lists every one still unchanged, with or without its `WORD:` mark.
  - A "col" the data lacks: refill says so and leaves that slide as it was.
  - A placeholder with no data behind it (unknown metric, column or row label, bad format, a slide without data): left as written; `build` and `check` print the slide, spot and placeholder.
  - A figure `show` does not list: add it to the data the slide reads (a column or row, written by the project's script into `data/`, never by hand; `add-a-slide.md`, Step 4), refill, then write its placeholder.
  - Invalid chart options: `build` prints the line; use double quotes and no trailing commas.

Several changes, or several workers
  - An edit by hand never rebuilds the deck.
  - `refill <deck> <slide>`, `animate` and `place` rebuild it each time. Add `--no-build` and they change only that slide's file:
      node <skill>/scripts/deck.js refill may-claims paid-by-month --no-build
  - Changing more than one slide, or working beside another worker: `--no-build` on every command, then one `build` at the end.
  - Told another row builds the deck: `--no-build` always, and no `build`, `check` or picture from you.

Step 3: build and look
  node <skill>/scripts/deck.js build may-claims    -> what is left: WORD lines, MANUAL slots, chart problems; then typed figures the data holds
  node <skill>/scripts/deck.js check may-claims    -> draws every slide: overflow, cut-off labels; exits 1 until clean
  node <skill>/scripts/screenshot.js may-claims    -> once, when all your slides are in: open the sheet.png it prints, in the temporary folder, only (never a single slide's image); twice at most

Warnings `build` and `check` print
  `wording:` a long dash, a listed phrase or unfilled text, by slide and spot.
  `check this is supported:` a word that needs evidence.
  `commentary:` a chart slide's bullets and text are still empty or sample wording.
  `typed figure:` a number typed into the words that the slide's own data holds, with its spot and the placeholder that prints it.
  `chart text:` a number in a chart's own text (axis name, title, reference-line label) that is still the library sample's, or that no data on
    the slide holds (an axis bound it states, "axis starts at 380" with "min": 380, is held): reword it from the data, or delete it.
  `file name:` a file name or path in a slide's words or footnote: say what the data is in words.
  `White space` (`check` only, after drawing every slide): a slide whose content area (below kicker and headline, above the footnote) its drawn
    text, charts, tables and boxes fill under 40% ("content fills 31% of the slide"); a card 150px tall or more filled under 30%, or a column of
    the main grid filled under 15% ("the left card is mostly empty"); or a lower half under 12% filled below a fuller upper half. Each line ends
    with the cure: a layout made for less content, or more of what the slide shows; never words added to fill. Title and section-divider slides are not measured.
  `capital:` a headline, bullet, label under a figure, note or footnote that starts with a lowercase letter (one starting with a placeholder, a
    digit or a sign is fine).
  These five are warnings in their own lists: never counted as something to fix, never a failing exit. Years, whole numbers under 100 with
  no $, % or unit, and numbers joined to a word (12-month) are left alone.
