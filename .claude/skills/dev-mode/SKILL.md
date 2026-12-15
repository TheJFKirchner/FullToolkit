---
name: dev-mode
description: Entry point for dev mode, the author's view of a report, deck or dashboard. Use for "dev mode", "open X in dev mode", "show me the labels", a piece named by a dev label (S5, S5.chart, F1, C1), a pasted reference line (`S5 · paid-by-month, dashboard claims, file sections/overview/S5-paid-by-month.jsx, figure monthly.trend in analysis/monthly.py`), or questions about the red, green or orange marks or checked text. Not for building or changing an output's content (that is a builder's job) beyond finding what a label names.
---

# Dev mode

The author's view of a report, deck or dashboard: labels, source cards, marked text, checked ticks, reword by clicking. The three work the same way. What a reader gets carries none of it.

## Start

Run in the output's folder.

- `python tool/start.py --dev`: prints the address; Ctrl+C stops it. A person's command: it does not return. To let the user see it: start it and give the printed address.
- A picture of the dev view: `python tool/shot.py --dev`.
- `python tool/status.py` prints the same labels with each piece's file and figure.
- Which output: the map's name. `dashboard.json`, `report.json`, `deck.json`.

## Labels

| Label | Piece | Its file |
| --- | --- | --- |
| `S5 · status-by-month` | a section or a slide | `sections/<tab>/S5-status-by-month.jsx`; a slide: `slides/<section>/S5-....jsx`. Its numbers: the figure its map line names |
| `F1 · month` | a dashboard's filter, in map order | its line in the map |
| `C1` | a commentary piece | the commentary words file on screen |

- The label is the piece's permanent id. A slide's number on screen is its place in the map: match on the id.
- Parts, named on hover: `S5.title`, `.chart` (a second: `.chart2`), `.cards`, `.table`, `.textbox`, `.text`, `.bullets`, `.commentary`; on a slide also `.kicker`, `.headline`, `.footnote`. All are in the piece's file.
- Click a label: copies one line and pins its card: `S5 · status-by-month, dashboard <folder>, file <path>, figure monthly.status_mix in <analysis script>`. The card's buttons copy the same line for a part. A pasted line names the file: give it to a `reader` or a builder; never open it yourself.
- The card: Data (each data file the figure uses and when it changed, the figure). Pinned, under Details: File, Figure, Library items, Filters it follows and does not, Figures (each figure in its words: name, format, value now), Purpose, Built.

## Marks

Per title, sentence block, bullet or commentary line.

| Look | Means |
| --- | --- |
| light green | holds a figure from the data; the figure itself is darker, and hover names it and its format |
| light red | a typed statement, no figure: a sentence, a bullet, a source note or footnote, a deck's headline. Every commentary line |
| red number | typed into the words, a title's or kicker's too. Years are not marked |
| orange | checked; its typed numbers a stronger orange. In green text or a title, only the typed number turns orange |

- Not marked: a title or a deck's kicker with no figure; text a card or table takes from its figure, axis names, legends, table headings.
- Corner: "Dev marks: on / off", and the counts ("5 written (1 checked)"): click jumps to the next unchecked; green when all are.

## Checked ticks

- Point at red text, click its tick. Click again to uncheck. The tick stays until other red text is pointed at.
- Kept in `dev-checked.json` in the output's folder: never edit or delete; keep it when the output moves.
- Kept by the piece's id and its words: new data and a renamed or moved file keep a tick; changed words lose it. A section copied into another output starts unchecked there.
- A commentary tick is kept per words file: one made on October's words does not carry to November's. Regenerated commentary is unchecked again.
- A damaged file: nothing shows checked and it is never overwritten. Fix or delete it.

## Reword by clicking

- Click a title or headline, a sentence block, a bullet or a commentary line. Save: the button or Ctrl+Enter. Cancel: Esc.
- A figure is a locked chip: delete it or drag it; it saves back as the same figure.
- A save writes only that text in the piece's file, or that one piece in the commentary words file on screen.
- Refused: the file changed since the page loaded (reload); a figure the text did not hold; a title with a quote mark; text that holds code.
- A figure, a chart, the layout, or text that holds code: ask by label; the change is a builder's.

## Rules

- Before changing a piece named by label, say in one line what it is now.
- Dev mode records nothing in project logs.
- A deck's build steps are off in dev mode: every part shows.
- Browser windows for looking run hidden unless the user asks.
