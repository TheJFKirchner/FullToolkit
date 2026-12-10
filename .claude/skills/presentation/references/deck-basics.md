# Deck basics

For every builder, whatever the job.
`<skill>` = `.claude/skills/presentation`. `<lib>` = `design-library`. `<deck>` = the deck's folder. Run every command from the deck's folder: it holds its own copy of the tool.

## Data first, always

- Every chart, table and figure on a slide is drawn from a table that exists already: a report's, a dashboard's, or one a project script wrote to `data/`. One row per bar or point, already summed and sorted.
- A deck works nothing out: no sum, share, average, sort or filter in a slide or a visual. The visual only draws.
- A number no table holds: the table gets it first, in the report's or dashboard's own file or the project's script, unrounded. Never typed, never worked out here.
- Every figure, period or month in the words, footnote included, is a placeholder filled from that table. `node deck.js show <slide>` prints them.
- Dev mode's marks and source cards read exactly this. A typed figure, or a visual with no table, breaks them.
- A slide with no figures (a diagram, a statement) needs no data.

## The commands

```
node deck.js build          puts presentation.html together; lists what to fix; exits 1 until nothing is left to fix
node deck.js check          draws every slide, hidden; exits 1 until clean
node deck.js list           each slide: its place, where its words and its visual are (`file#name`), library pieces, table, purpose
node deck.js show <slide>   every figure the slide's words can use, as placeholders; the table's own first
node screenshot.js          the contact sheet, six slides a page
```

- The tool: `deck.js`, `screenshot.js`, `support/tool/`. Refresh it only when asked: copy those from `<skill>/starter-deck/`, file over file. Never over anything else in the deck.
- A new deck's first build finds the design library by the project's `Design library:` line. None: `--library <folder>`, once: the deck records it as `"library"` in its map and later commands use it. The build says the recorded library is gone: give `--library` again, or delete that line.
- A build that changes nothing leaves `presentation.html` untouched.

- Everything else is a file copy or an edit. No command adds, fills or restyles.
- A message names the file and the fix: do it, build again.
- A hand edit never rebuilds. After a change: `build`, then `check`.
- Edit only what your brief covers. The map's lines for your slides (their place, `draws`, the `purpose` lines as given) are yours to write; no other line of it unless your brief says so.
- Never edit `presentation.html`, `support/engine/`, the tool, or a `"purpose"` line already in the map.

## What a job touches

You name the slides and their groups. Your reply says what you added and where in the deck.

| Job | Files |
| --- | --- |
| Reword a headline, a bullet, a footnote | the slide's block in its words file |
| A chart's look or kind | the visual's block in its visuals file |
| A new slide | a block in each of those two files, and the map. No new file |
| Which table a slide reads; a dashboard's filter choices for it | the map |
| Move, drop or reorder; the look; motion | the map, and `support/` for a look file |
| A slide to another section of the deck | its blocks, cut from one group's files and pasted into the other's |
| A figure the words need that the table does not return | not the deck: `not done:`, naming the table |
| The number itself is wrong | not the deck: `not done:`, naming the report, dashboard or script it reads |

- A table a slide reads that does not exist yet: never yours to make in the deck. `not done:`.
- Presented live: few words, strong visuals. Sent to be read: the slides carry the whole argument. Your brief says which.
- Two visuals share one picture (`same as`) and the brief names one: only that one changes.
- A change to a table a slide reads changes the slide at its next build: `list` names each slide's table.

## The map

`slides/page-map.json`:

```json
{
  "title": "June claims review",
  "theme": "support/theme.css",
  "fonts": "support/fonts.css",
  "slides": ["title", "paid-by-month", "paid-by-type", "next-steps"],
  "draws": {
    "paid-by-month": "data/paid_by_month.csv",
    "paid-by-type": "reports/claims-review::paid.by_type"
  },
  "purpose": { "paid-by-month": "Paid rose every month; sets up the cost question." }
}
```

- `slides`: the slides' names, first slide first. A slide's number is its place in the list. The list sets the order, whatever file a slide is in; build warns when a file's slides are in another order.
- `draws`: every slide that has a visual, and the table that visual draws. A slide's second visual: `"<slide>.<spot>"`. A slide with no visual: no line.
- A table is written one of these ways:

  | Written | Is |
  | --- | --- |
  | `reports/<report>::<topic>.<table>` | a table of a report in the project; `::figures` after it: its figures as one row |
  | `dashboard::<topic>.<table>` | a table of the project's dashboard, at the choices in `filters`; `::figures` likewise |
  | `data/<table>.csv`, `.json` | a file a project script writes; 10,000 rows at most |
  | `reports/<report>::<section>::<table>`, `::metrics` | a report's table by its section: an earlier way, still read |

- A report's or a dashboard's tables and their names: `python run.py status` in its folder. Each slide's table as the deck sees it: `list`.
- A report or a dashboard answers with its own copy of its tool. The build says when that copy is older than the deck needs, and what to copy over it: say so in your reply; the copy is not yours to change unless your brief says so.
- `filters`: for slides that draw the dashboard: `"filters": {"*": {"as_of": "2026-08"}, "paid-by-type": {"claim_type": "facility"}}`. `"*"`: every such slide; a slide's own line is laid over it. None: no filter set, the newest saved copy.
- `title`: the bottom bar; 30 characters at most.
- `purpose`: the storyline: your brief's lines, as given. A new slide's name is its `purpose` name.
- `version` (optional): `"2026-11"`: the version this build is. It names the commentary words file read, `slides/commentary/2026-11.json`. Set it only as the brief or the rerun steps say.
- The look and motion lines (`theme`, `fonts`, `transition`, `transitions`, `builds`, `motion`): `look-and-motion.md`. Carried from another deck: as they were.

## A words file

`slides/<group>.html`: the slides of one section of the deck, one block each, in deck order. A deck with no sections: `slides/slides.html`.

```html
<!-- note: Paid by month as a line. Says when paid peaked. -->
<section id="paid-by-month" data-section="Results">
  <h2 data-spot="headline">Paid claims peaked at {largest|$brief} in {largest_label|month}</h2>
  <div data-spot="chart" data-visual="paid-by-month"></div>
  <ul data-spot="bullets"><li>The latest month, {latest_label|month}, paid {latest|$brief}.</li></ul>
  <div class="footnote" data-spot="footnote">Comes from claims data, October 2024 to September 2026</div>
</section>

<section id="paid-by-type">
  ...
</section>
```

- A slide's block: its `<!-- note: -->` line when it has one, then its `<section>`. Between blocks: nothing but comments. A slide's own `<script>`: inside its `<section>`.
- `id`: the slide's name. No two slides in the deck share one.
- A new slide: a new block, in its place in its group's file. Never a new file for one slide. A new section of the deck: a new file.
- Editing a block: every edit takes in the slide's `<section id=...>` line, or a line no other slide has.
- `data-section`: the slide's section in the bottom bar: its group's name, in words a reader sees ("Results"), on the group's first slide. None: the same as the slide before. A title slide: none.
- `data-spot`: a named place. `headline`, `kicker`, `text`, `bullets`, `figure` and `footnote` hold words. `chart` and `table` hold a visual, and need a `bullets` or `text` spot on the slide.
- `data-visual`: the name of the visual's block, drawn in that spot. The slide's name; a second visual on the slide: `<slide>.<spot>`. It is the visual's key under `draws`.
- Layout and styles of your own never go in a block: `slides/slides.css`. The one `style=` a library slide carries on its `data-place` line stays. Build warns of a block over 40 lines.
- Text starting `WORD:` is sample wording: replace it.

## A visuals file

`slides/<group>.visual.js`, beside the group's words file: one block per visual, in the form a report and a dashboard use: `<lib>/support/topics.md`, "A pictures file".

In a deck:

- A block's id: what its spot's `data-visual` says.
- `const file = "rows";` always. The table is the visual's `draws` line in the map.
- A second table the picture reads: its own const, written as a `draws` value is (`const plan_file = "data/plan_by_month.csv";`).
- Colour names: the deck's `support/theme.css`. A const the slide does not need: `null`. Build refuses `null` for it: the piece needs that column; delete the const and the line that draws it (a hero card's label on a one-row figures table).

## Notes

- Every visual's block: `// note:` lines under its line 1. A slide with no visual: `<!-- note: ... -->` above `<section>`.
- Two or three sentences: what it shows, the table it reads, anything unusual in how it is drawn.
- The piece changes: rewrite its note.

## Words

- One purpose per slide. Sentence case; every headline, bullet, label and note starts with a capital; acronyms as the project writes them.
- A slide with a visual says what it shows in its bullets or text.
- Write a slide's words from its table: `node deck.js show <slide>` prints every figure it offers. Words that hold across versions: `project-log.md`.
- Footnote: one line: what data, what period, what was left out. No log ids, script names or file paths on a slide.
- No real company names or logos.
- A missing part never blocks: the slide goes in with a `MANUAL:` line saying what is missing.
- Commentary, `[[C1]]` in a bullet or text spot: the `commentary` skill. A sentence with a figure and a judgement: split it; the figure sentence is a placeholder sentence, the judgement is commentary.
- Data for words that no visual on the slide shows: one line before `</section>`: `<div data-words data-file="data/west_level.csv" hidden></div>`, the file written as a `draws` value is. The first text column names the rows; every other column is a figure.

A figure is `{name|format}`. The formats: `<lib>/support/topics.md`, "A topic's words"; `month_long` (March 2026) and `year` also work for a label.

| Write | Gives | On |
| --- | --- | --- |
| `{largest|$brief}`, any figure by its name | a figure the table returns: the same name the report or dashboard uses for it | a report's or a dashboard's table |
| `largest`, `smallest`, `latest`, `first`, each with `_label`; `{<column>.largest|...}` for another column | a value picked from the rows, in their order; the table's own figure of that name comes first | any table |
| `{row[West]|...}`; a label with a space or comma in double quotes | the value on row West | any table |
| `total`, `average`, `count`, `change`, `change_pct`, `change_last`, `change_last_pct`, `{diff[West,East]|...}`, `{diff_pct[West,East]|...}` | worked out by the deck from the rows | a `data/` file only |

- A total, an average or a change on a report's or a dashboard's table: a figure that table returns, or the build refuses it. The deck's own would be wrong for a rate; the table's is right.
- A placeholder with nothing behind it is left as written; build names it and lists the figures the slide offers.
- A period no table returns stays typed. Say so in your reply.

## Build and look

- `build` lists problems, then warnings. Problems are counted; `build` and `check` exit 1 until there are none. The page is written either way.
- It names: a slide with a visual and no `draws` line; a table that cannot be read, and what was tried; a column a picture names that the rows lack; a figure the table does not offer; a slide or a block written twice; a spot naming no block, and a block no slide names; a `same as` that does not hold; a block whose script fails.
- A fault in a block is named `slides/<file>#<name>`, its line counted in the file.
- `White space`: a slide or card mostly empty. The cure is a layout for less content, never words added to fill.
- `typed figure`: use the placeholder it prints.
- No purpose for a slide: write one line of your own and say so in your reply.
- Pictures: the contact sheet only, once all slides are in; twice at most. `node screenshot.js - <slide> <slide>`: only those slides. Only when your "Pictures" rule allows one.
- `screenshot.js` prints "the page is older than ...": build first; the sheet is of the old page.
