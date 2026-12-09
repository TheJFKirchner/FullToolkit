# Deck basics

For every builder, whatever the job.
`<skill>` = `.claude/skills/presentation`. `<lib>` = `design-library`. `<deck>` = the deck's folder. Run from the project folder.

## Data first, always

- Every chart, table and figure on a slide is drawn from a table a script in the project wrote: one row per bar or point, already summed and sorted.
- A deck works nothing out: no sum, share, average, sort or filter in a slide or a visual. The visual only draws.
- A number no table holds: the project's script writes it to a `data/` table first, unrounded. Never typed, never worked out here.
- Every figure, period or month in the words, footnote included, is a placeholder filled from that data. `show <deck> <slide>` prints them.
- Dev mode's marks and source cards read exactly this. A typed figure, or a visual with no data file, breaks them.
- A slide with no figures (a diagram, a statement) needs no data.

## The commands

```
node <skill>/scripts/deck.js build <deck>          puts presentation.html together; lists what to fix
node <skill>/scripts/deck.js check <deck>          draws every slide, hidden; exits 1 until clean
node <skill>/scripts/deck.js list <deck>           each slide: its place, files, library pieces, purpose
node <skill>/scripts/deck.js show <deck> <slide>   every figure the slide's words can use, as placeholders
node <skill>/scripts/screenshot.js <deck>          the contact sheet, six slides a page
```

- Everything else is a file copy or an edit. No command adds, fills or restyles.
- A message names the file and the fix: do it, build again.
- A hand edit never rebuilds. After a change: `build`, then `check`.
- Never edit `presentation.html`, `support/engine/`, the scripts, or a `"purpose"` line.

## The map

`slides/page-map.json`:

```json
{
  "title": "June claims review",
  "theme": "support/theme.css",
  "fonts": "support/fonts.css",
  "slides": ["title", "paid-by-month", "next-steps"],
  "purpose": { "paid-by-month": "Paid rose every month; sets up the cost question." }
}
```

- `slides`: file names in `slides/`, no `.html`, first slide first. A slide's number is its place in the list.
- `title`: the bottom bar; 30 characters at most.
- `purpose`: the storyline, kept by the main conversation. Name a new slide's files by its `purpose` name.
- `version` (optional): `"2026-11"`: the version this build is. It names the commentary words file read, `slides/commentary/2026-11.json`. Set it only as the brief or the rerun steps say.
- The look and motion lines: `look-and-motion.md`.

## A slide file

```html
<!-- note: The one text-only slide. Says what the readout covers. -->
<section id="paid-by-month" data-section="Results">
  <h2 data-spot="headline">Paid claims peaked at {largest:$short} in {largest_label:month}</h2>
  <div data-spot="chart" data-visual-file="paid-by-month.visual.js"></div>
  <ul data-spot="bullets"><li>The latest month, {latest_label:month}, paid {latest:$short}.</li></ul>
  <div class="footnote" data-spot="footnote">Comes from claims data, October 2024 to September 2026</div>
</section>
```

- `id`: the slide's file name. No two slides share one.
- `data-section`: the slide's section in the bottom bar. None: the same as the slide before.
- `data-spot`: a named place. `headline`, `kicker`, `text`, `bullets`, `figure` and `footnote` hold words. `chart` and `table` hold a visual, and need a `bullets` or `text` spot on the slide.
- `data-visual-file`: the visual file beside the slide, drawn in that spot.
- Text starting `WORD:` is sample wording: replace it.

## A visual file

```js
// CT-34 plain-bars, copied from the design library. Edit freely.
// note: Paid amount by claim type, largest first. One bar per type.
// data: label (text, one); value (number, one or more)
const file   = "data/paid_by_type.csv";
const label  = "claim_type";
const value  = ["paid_amount"];
const format = "$short";
```

- Line 1: where it came from. Your own: `// own`.
- `file`: a path from the project folder: `data/<table>.csv` or `.json`, `reports/<report>::<section>::<table>`, or `reports/<report>::<section>::metrics` (that section's metrics as one row).
- One const per column the body reads.
- `format`: `,` `$,` `$cents` `short` `$short` `.1%` `month` `text` `{v} days`, `+` before any. Per column: `const format = {"paid_amount": "$short", "claims": ","};`.
- The body draws. Colours as `"var(--blue)"`, never hex. The names: the deck's `support/theme.css`.
- A piece copied from the library, filled in (never open the `.preview.html` beside it):
  - `file`, each column const, `format`. A const the slide does not need: `null`.
  - Delete its library-only blocks: `sample`, and any of `notesText`, `basisLine`, `keyHtml`, `wrapHtml`.
  - Replace its `// Use for` line with your `// note:` lines. Leave the other comment lines.

## Notes

- Every visual file: `// note:` lines under line 1. A slide with no visual: `<!-- note: ... -->` above `<section>`.
- Two or three sentences: what it shows, the table it reads and the script that writes that table, anything unusual in how it is drawn.
- The piece changes: rewrite its note.

## Words

- One purpose per slide. Sentence case; every headline, bullet, label and note starts with a capital; acronyms as the project writes them.
- A slide with a visual says what it shows in its bullets or text.
- Write a slide's words from its data: run the script that writes its table and write from what it prints. Words that hold across versions: `project-log.md`.
- Footnote: one line: what data, what period, what was left out. No log ids, script names or file paths on a slide.
- No real company names or logos.
- A missing part never blocks: the slide goes in with a `MANUAL:` line saying what is missing.
- Commentary, `[[C1]]` in a bullet or text spot: the `commentary` skill. A sentence with a figure and a judgement: split it; the figure sentence is a placeholder sentence, the judgement is commentary.
- Data for words that no visual on the slide shows: one line before `</section>`: `<div data-words data-file="data/west_level.csv" hidden></div>`. The first text column names the rows; every other column is a figure.

| Write | Gives |
| --- | --- |
| `{metric}`, `{metric:format}`, `{column.metric:format}` | a metric of the slide's first series, or of the series named by its column (lower case, `_` for spaces) |
| metrics | `largest` `smallest` `latest` `first` (each with `_label`), `total` `average` `count` `change` `change_pct` `change_last` `change_last_pct` |
| `{row[West]}` | the value on row West; `{diff[West,East]}` West minus East; `{diff_pct[West,East]}` in %. A label with a space or comma in double quotes: `{row["All members"]}` |
| `{first_label:month_long}` | a label as `month` (Mar 2026), `month_long` (March 2026) or `year` |
| formats | `$short` `short` `$0` `0` `$,` `,` `%` `none`; `+` before shows the sign, `abs` drops it; `.1` `.2` `.3` after for decimals. None given: the visual's format |

- `first` and `latest` follow the row order of the data.
- A placeholder with nothing behind it is left as written; build names it.

## Build and look

- `build` lists problems, then warnings. Problems are counted, and `check` exits 1 until there are none.
- `White space`: a slide or card mostly empty. The cure is a layout for less content, never words added to fill.
- `typed figure`: use the placeholder it prints.
- No purpose for a slide: say so in your reply; do not write one.
- Pictures: the contact sheet only, once all slides are in; twice at most. `screenshot.js <deck> - <slide> <slide>`: only those slides. Only when your "Pictures" rule allows one.
