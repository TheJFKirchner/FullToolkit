# Change a slide

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder.

## Find the files

```
node <skill>/scripts/deck.js list <deck>
-> 2  slides/paid-by-month.html  S2 · paid-by-month  [CH-01 CT-35]  (has data, figures from data, chart left)
```

- The number is the slide's place in `page-map.json`.
- Open only that slide's files: `paid-by-month.html` (words) and `paid-by-month.visual.js` (its visual). Never `presentation.html`.
- A dev label (`S3`, `S3.chart`): match on the slide's name when the number differs.

## The parts

```html
<section id="paid-by-month" data-section="Results" data-from="CH-01 CT-35">
  <h2 data-spot="headline">Paid claims peaked at {largest:$short} in {largest_label:month}</h2>
  <div data-item="CT-35" data-visual-file="paid-by-month.visual.js" data-spot="chart"></div>
  <ul data-spot="bullets"><li>The latest month, {latest_label:month}, paid {latest:$short}.</li></ul>
  <div class="footnote" data-spot="footnote">Comes from claims data, October 2024 to September 2026</div>
</section>
```

- `data-visual-file`: the visual script beside the slide. Build runs it on its data and draws it in that spot.
- Its header names the data (`const file`), the columns (one const per slot) and the format; the body draws. Rules: the library's `support/chart-scripts.md`.
- Text starting `WORD:` is still sample wording.

## Worked edits

- a. Reword: replace the spot's inner text, `WORD:` included.
- b. Another line or bar: add the column to the list const (`const value = ["paid_amount", "allowed_amount"];`), then build. The column must be in the data: rerun the data script first.
- c. Other data: change `const file`; another column: change its const. A column not in the data is listed by build with the data's columns.
- d. Highlight, axis name, colours: edit the script body. Colours as `"var(--blue)"`, `"var(--chart-muted)"`, `"var(--navy)"`; never hex. A highlight that depends on the data is a column the Python writes.
- c2. Another library item in the spot (bars to a line, a table to tiles): `swap`, below.
- c3. A text box's sentences: rewrite them in its script; figures stay `h.format(h.first(rows, figure), format)`.
- e. Number format: `const format = "$short";` (`,` `$,` `$cents` `short` `$short` `.1%` `month` `text` `{v} days`, `+` before any). Another slot's: `const <slot>_format`. Per column: `const format = {"paid_amount": "$short", "claims": ","};` (`h.fmt(format, c)` in the script).
- f. A figure in the words that follows the data:
  ```
  node <skill>/scripts/deck.js show <deck> paid-by-month
  -> Series 1: paid_amount (visual, 24 points, data format $short)
  ->   largest  $719K  {largest:$short}   latest  $528K  {latest:$short} ...
  ->   Rows, by label:  row[2026-05]  $719K  {row[2026-05]:$short} ...
  ```
  Paste the placeholder in place of the typed figure; build fills it, the slide file keeps it.
- g. Data for a slide's words (a text or figure slide, or figures a visual does not show):
  ```
  node <skill>/scripts/deck.js data <deck> west-summary --data data/west_level.csv --slot label=region --slot value=pmpm,member_months
  ```
  Writes `<div data-words data-file="data/west_level.csv" data-columns="label=region; value=pmpm,member_months" hidden></div>` before `</section>`: nothing shows, nothing is copied; build reads the file. `--from` in place of `--data`. No `--slot value`: every column but the label, less those a visual on the slide already shows (one kept anyway is named `<column>_words`). Also on `add` with a slide id that has no chart or table spot.

## Swap the visual

```
node <skill>/scripts/deck.js swap <deck> <slide> [<spot>] <item id> [--slot <slot>=<col>] [--format [<slot>=]<spec>] [--no-build]
node <skill>/scripts/deck.js swap claims-readout 3 CT-35
node <skill>/scripts/deck.js swap claims-readout 2 chart-2 TB-09 --slot value=paid_amount,claims
```

- `<slide>`: number, id or file name. `<spot>`: which box; none: the slide's first.
- `<item id>`: a chart, table, hero card or text box (CT TB HC, LY-10 to LY-15).
- Keeps `const file` and every `*_file`; carries each slot (and its format) the new item also has.
- Asks only for the new item's other slots: `--slot`, else a `MANUAL:` line in the header. It prints them.
- Updates the spot's `data-item`, the slide's `data-from` and line 1 of the script; adds the new item's CSS.
- The old script stays as `<name>.visual.old.txt`; build lists it until deleted. A second swap of that box (to give `--slot`s) keeps the first backup.
- A library slide's own box (CH-06's `chart-2`) swaps the same way; a text box's format is its `figure` slot's (`--format figure=<spec>`).

## Placeholders

| Write | Gives |
| --- | --- |
| `{metric}`, `{metric:format}`, `{column.metric:format}` | a metric of the slide's first series, or of the series named by its column (lower case, `_` for spaces) |
| metrics | `largest` `smallest` `latest` `first` (each with `_label`), `total` `average` `count` `change` `change_pct` `change_last` `change_last_pct` |
| `{row[West]}` | the value on row West; `{diff[West,East]}` West minus East; `{diff_pct[West,East]}` in %. A label with a space or comma in double quotes: `{row["All members"]}` |
| `{first_label:month_long}` | a label as `month` (Mar 2026), `month_long` (March 2026) or `year` |
| formats | `$short` `short` `$0` `0` `$,` `,` `%` `none`; `+` before shows the sign, `abs` drops it; `.1` `.2` `.3` after for decimals. None given: the visual's format |

- Series: each number column a visual's header names (header order), labelled by its first text column; then the words' data. A `%` format's column (fractions) reads as percents (`{latest:%}` on 0.052 gives 5.2%).
- `first` and `latest` follow the row order of the data.
- Filled in headlines, titles, text, bullets, figure spots and footnotes; never in attributes, scripts or comments.
- A placeholder with nothing behind it is left as written; build names it.

## Move, remove

- Move: move the slide's line in `slides` in `page-map.json`, then build. Nothing is renamed.
- Remove: delete its line from the map, then the slide file and its `.visual.js`.

## Several changes, or several workers

- A hand edit never rebuilds. `animate`, `data` and `place` rebuild unless given `--no-build`.
- Beside other workers: `--no-build` always, one `build` at the end (or none, when another row builds).

## Build and look

```
node <skill>/scripts/deck.js build <deck>
node <skill>/scripts/deck.js check <deck>
node <skill>/scripts/screenshot.js <deck>
```

Problems (counted; `check` exits 1):
- `WORD` lines, `MANUAL:` lines (slide or script header), sample wording, `wording:` (long dashes, listed phrases, unfilled text), placeholders left as written.
- `slides/<name>.visual.js check: ...`: the visual's checks, run in Node on its data: a column not in the data, a header problem, a `MANUAL:` line, a typed figure in the script's text, sample wording, a format that does not suit the column, no rows, the script failing.
- A source not found or not readable; a visual file no slide names; a slide file the map does not list.

Warnings (never counted):
- `visual warning`: too many series or points in a visual (`check: warning: ...`).
- `typed figure:` a number typed in the words that the slide's data holds, with the placeholder that prints it.
- `file name:` a file name on a slide. `capital:` text starting lowercase. `commentary:` a visual's bullets empty or sample wording.
- `White space` (`check` only): a slide or card mostly empty; the cure is a layout for less content, never words added to fill.
- `check: slides/<name>.visual.old.txt`: a visual's form before conversion; redo hand edits in its script, then delete it.
