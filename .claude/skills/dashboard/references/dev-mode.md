# Dev mode: labels, marks, source cards

The author's view of the page: every section, filter and commentary unit labelled, written words marked. Only on `npm run dev` with `?dev=1`; every hook sits behind `import.meta.env.DEV`, so build, serve and export carry none of it. Run in the dashboard folder.

## Start

- `npm run dev`: prints the page and the dev view (`...?dev=1`). `npm run stop` stops it.
- `npm run shot -- <tab> --dev`: a picture of the dev view; prints `dev:` with the corner's counts (`green`: all checked).
- Corner (bottom right): "Dev marks: on / off" (remembered per browser, localStorage `dv-off`), and for the open tab: written sentences, typed figures, generated commentary bullets, each with how many are checked. A count jumps to the next unchecked; green when all are checked; grey at 0. Off: no tooltips, no editing.

## Labels

| Label | Piece | File |
| --- | --- | --- |
| `S5 · paid-by-lob` | a section | `Src/Sections/s5_paid_by_lob.jsx` (never renumbered) |
| `F1 · region` | a filter | `Src/Filters/region.filter.jsx` |
| `C1` | a commentary unit | `commentary.json` |

- Shown on hover, top-right of the piece. Parts: `S5.title`, `.note`, `.chart` / `.table` / `.tiles` (the visual), `.text`, `.basis`.
- Click: copies `S5 · paid-by-lob, dashboard <name>, file <path>` (path as the project sees it) and pins the card.
- Pinned card: part buttons copy the same line for a part; `chart`, `table` and `tiles` name the section's `.visual.js`.
- `npm run status` prints each label beside its file. "Change the S5 chart": edit `s5_<name>.visual.js` (`change-a-section.md`).

## Source card (a section)

Hover: Data (each table's input file, its date, the table), Findings (results log rows tied to the section), Whole dashboard (rows naming no section). Pinned: those, each finding number a button showing its sentence, the part buttons, and Details:

| Line | Is |
| --- | --- |
| File | the section file |
| Library item | `meta.use` |
| Period | the period line and the filters reaching the section |
| Source line | the basis as shown |
| Figures | each metric the title and note use, its value now |
| Built | when the data was last loaded |
| Visual | the `.visual.js` and the columns its header names |
| Checks | the visual's checks as the runtime found them (its `data-checks`) |

- Findings: from `results.md` beside the project's `CLAUDE.md` (else the latest `versions/<period>/results.md`), matched by the Source cell only: the dashboard folder, a section id or file as a whole word. `Checks finding N` rows follow row N. A pipe in a cell is `\|`.

## Marks (title, note, summary and text sections; never the visuals)

| Mark | Means |
| --- | --- |
| stronger green | a calculated figure (`{metric|format}`, a `words.js` helper, a figure spot) |
| light green | a sentence holding one, or made wholly by code |
| light red | a written sentence |
| stronger red | a typed figure ($8.5M, -6.0%, 30 days); not a year, not digits in a name |
| light red with its `C` id | a generated commentary bullet |
| light orange | the same once checked |

- Per sentence. A headline or note that is a function counts as calculated.
- Visuals: every figure comes from rows; a figure typed in a script is flagged by its static check (`check:` lines, the card's Checks), not marked.
- Marks follow the filters.

## Checking text

- Hover a red sentence or bullet: a tick at its end; click: orange; again: red.
- Kept in `dev-checked.json` (via `/__dev/checked`, `/__dev/save-checked`; this machine only), keyed by file (`Src/Sections/s1_paid_by_type.jsx`, `commentary.json#C1`); per piece `{"checked": [<fingerprints>], "findings": "<stamp>"}`. A sentence whose words change is red again; a bullet's fingerprint holds its filters and `generated`.
- Findings stamp: a hash of the log's period and the section's tied rows; whole-dashboard rows count for summary sections (LY-10, LY-11, LY-12). A new tied row or period turns the section's checks red.
- A new `generated` value turns that item's bullets red. A damaged file is never overwritten.

## Editing generated commentary (the only edit in the page)

- Click a bullet to edit; Enter splits; an emptied bullet goes; Save or Ctrl+Enter saves, Esc cancels.
- Save rewrites only that item's `commentary` list; refused when `commentary.json` changed on disk (the typed words stay in the box).
- An edit belongs to its scenario.

## Dev mode never

- writes anything but `dev-checked.json` and commentary lists;
- appears in serve, build, export or without `?dev=1`;
- edits other words (use `npm run reword` or the files).
