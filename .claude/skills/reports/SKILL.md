---
name: reports
description: Build, change or rerun a report - a one-file HTML readout whose sections each hold a calculation, a chart, table or hero card copied from the design library or made for the report, and words whose figures come from the data. Use for "write it up", "make a report on ...", a change to a report, or a rerun on new data. Not for an Excel hand-out (that is excel-work), not for answering a question of the data without a report, and not for standing weekly or monthly views; that is a dashboard.
---

# Reports

This page is for the main conversation. Builders work from `references/`.

## A report on disk

```
reports/<name>/
  <name>.html                   the report, rebuilt every time                    open it, send it; never edit
  page-map.json                 the storyline, what is on the page and in what order, the look lines
  report.py                     the question, the reader, the sources, the answer
  sections/sN_<name>.py         one section's calculation and words
  sections/sN_<name>.visual.js  that section's visual; draws the table the calculation returns
  texts/<name>.visual.js        a summary or a note
  controls/, motion/, page/     reader inputs, motions, and the look (theme, fonts, page top, frame, spacing)
  commentary.json, commentary-shell.json     the commentary skill's
  run.py, host-*.js, host.css   the tool and the drawing code; never edit
```

- One section is its `.py` and its `.visual.js`. Sections share no file but the map and `report.py`.
- Several builders at once: each makes its own sections' files only. One last item lists them in the map, builds and checks.
- Handed out: opened here, or as one file that opens with no internet (the `offline-html` skill). A table wanted in Excel: the `excel-work` skill.

## The storyline

Yours to write and keep: `"purpose"` in `page-map.json`.

```json
"purpose": {
  "s1_paid_by_month": "When paid peaked; opens the cost question.",
  "s2_paid_by_type": "Which claim type drives it."
}
```

- One line per section: the section's file name without `.py`, then why it is there. Two sentences at most; fewest words.
- Agree it with the user before anything is built: the question, the reader, the answer in a sentence, the sections and their purposes.
- A section added, dropped or given a new job: change its line first.
- No report yet: the storyline goes in the brief; the builder writes it into the map as given.

## Settle with the user

- What is asked: `work-grill`'s `references/interviews/deliverable.md`.
- Every figure is worked out from a named source by a section's calculation. Nothing is typed.
- A source that does not exist yet (a file, a pull): its own brief item, first.
- The question the report answers, who reads it, and the answer in one sentence.
- One point per section, each proved by one visual.
- A rerun on new data: `rerun-with-new-data.md`. A final report can carry a production guide.
- Told "just do it": list what you assumed.
- Written words that are not filled from the data: the `commentary` skill.

## Builder pages

A builder reads two pages of this skill, never more: `references/report-basics.md` and the one page for its job. Name both in its brief.

| Job | Pages, in `references/` |
| --- | --- |
| A new report | `report-basics.md`, `add-a-section.md` |
| Add a section copied from the library, a summary or a note | `report-basics.md`, `add-a-section.md` |
| Add a section of the report's own design | `report-basics.md`, `add-a-section.md` |
| Reword a section, change or replace its visual, change its calculation, move or remove it | `report-basics.md`, `change-a-section.md` |
| Theme, fonts, card frame, page top, tabs, spacing, where a visual sits, a reader input, motion | `report-basics.md`, `change-the-look.md` |
| Rebuild with new data | `report-basics.md`, `rerun-with-new-data.md` |
| Finalize a report: its production guide | `report-basics.md`, `finalize-a-report.md` |
| Get a section's numbers out (CSV) | `report-basics.md`, `get-numbers-out.md` |
| An old-form report (no `page-map.json`) | `report-basics.md`, `older-reports.md` |
| Save a visual to the library | no builder: `save-a-visual-to-the-library.md` is yours |
