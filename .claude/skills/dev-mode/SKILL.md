---
name: dev-mode
description: Entry point for dev mode, the author's view of a report, deck or dashboard. Use for "dev mode", "open X in dev mode", "show me the labels", a piece named by a dev label (S5, S5.chart, T1, F1, C1, A), a pasted reference line (`S5 · paid-by-month, report claims-review, file reports/claims-review/sections/s5_paid_by_month.py`), or questions about the red, green or orange marks or checked text. Not for building or changing an output's content (that is reports, presentation, dashboard) beyond finding what a label names.
---
- Author's view of an output: labels, marked text, source cards, reword by clicking
- The file that gets sent carries none of it; the code lives in each tool

| Output | Start | Read (from `.claude/skills/`) |
| --- | --- | --- |
| Report | `python run.py dev` | `reports/references/dev-mode.md` |
| Deck | `node <skill>/scripts/deck.js dev <deck>` | `presentation/references/dev-mode.md` |
| Dashboard, npm form (`Src/`) | `npm run dev` (`?dev=1`) | `dashboard/references/dev-mode.md` |
| Dashboard, plain form (`app.js`, `sections/<id>/`) | `python server.py --dev` (`?dev=1`) | `dashboard/references/plain-dashboard.md`, "Dev mode" |

Which output: `run.py` and `sections/` = report; `slides/` = deck; `dashboard.config.json` = dashboard; else ask. `page-map.json` is in all three: it does not tell them apart.

| Label | Piece |
| --- | --- |
| S | section or slide |
| T | report text |
| F | control or filter |
| C | generated commentary |
| A | report answer box |

| Look | Means |
| --- | --- |
| green | formula sentence |
| red | written |
| stronger red | typed figure |
| orange | checked |
| stronger green | calculated figure |
| green corner count | every one of that kind checked |

- Labels: always shown on every piece in dev mode; hover adds the part names and the source card
- Marks apply to every text, a report's text boxes included
- One rule for ticks: anything a person wrote gets one, wherever it sits (section, text box, title, note). Only a sentence whose figures all come from the data has none
- A note's tick: kept against its id and exact words (reworded: unchecked again); a note used in two places is ticked once for both; counted as written, not as commentary
- Generated commentary goes back to red each time it is regenerated
- A note (`[[C1]]`, from the output's `commentary.json`): marked as written; hover shows `C1: <source>`; a click edits the note in `commentary.json`
- Source card on hover: Data; the rest under Details on the pinned card (click the label)

- Parts: `<label>.<part>` (`S5.chart`). A pasted reference line names the file: open it
- `S5.chart` is the section's or slide spot's `.visual.js` (`sections/s5_<name>.visual.js`, `slides/<name>.visual.js`, `Src/Sections/<id>.visual.js`): its header names the data and columns, its run checks show on the source card
- A figure typed in a visual script is marked stronger red (static check); every other figure in a visual comes from rows
- Bare label: `python run.py list`, `deck.js list <deck>`, `npm run status` (plain dashboard: `python run.py status`)
- A deck slide's number is its place in `page-map.json`'s `slides`: it changes when the map does. Match on the name when they disagree, and say so

Editing
- Reports, decks: titles, bullets, text. Dashboards, npm form: generated commentary only. Dashboards, plain form: notes, and a section's headline, note lines and basis. Figures locked, saved back as placeholders
- Figure, chart or layout change: ask by label, make it through the tool's own skill. Moving, adding or dropping a piece, tab, control or motion is an edit to `page-map.json`

Rules
- Before changing a piece named by label, say in one line what it is now
- `dev-checked.json` in an output's folder: the author's record of checked text; never edit or delete; keep it when the output moves
- Dev mode records nothing in project logs
- Browser windows for looking run hidden unless the user asks; to view it themselves, start the command and give the printed address
