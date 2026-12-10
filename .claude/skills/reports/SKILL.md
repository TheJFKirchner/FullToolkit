---
name: reports
description: Build, change or rerun a report - a one-file HTML readout in the same form as a dashboard - calculations, words and pictures grouped by topic, three files a topic, pictures copied from the design library or made for the report, and words whose figures come from the data. Use for "write it up", "make a report on ...", a change to a report, a rerun on new data, or converting an older report. Not for an Excel hand-out (that is excel-work), not for answering a question of the data without a report, and not for standing weekly or monthly views; that is a dashboard.
---

# Reports

A one-file HTML readout, rebuilt from the data on every build. Calculations, words and pictures are grouped by topic, three files a topic: the same form as a dashboard.

- What is asked before one is made or changed: `work-grill`'s `references/interviews/report.md`. A change to this skill: review that page in the same change.
- Building is a builder's. This page is the map: what is on disk, and which reference page goes with which job. The rules are in those pages.

## A report on disk

```
reports/<name>/
  <name>.html              the report, rebuilt every time; open it, send it; never edit
  page-map.json            the storyline, what is on the page and in what order, the table each section draws, the look lines
  report.py                the question, the reader, the answer
  load.py                  one line per input file
  prepare/<table>.py       a table that needs preparing
  calculations/<topic>.py  a topic's tables
  words/<topic>.json       the headline, note and basis of each section drawing that topic
  visuals/<topic>.visual.js   the pictures of the sections drawing that topic, one block per section
  texts/<name>.visual.js   a summary or a note
  controls/, motion/, page/     reader inputs, motions, and the look (theme, fonts, page top, frame, spacing)
  commentary/              the commentary skill's: what each piece is for, and the words of each version
  rerun-steps.md           how to run this report again
  run.py, pylib/, host-*.js, host.css      the tool and the drawing code; never edit
```

- The same form as a dashboard. A topic is three files of one name: its calculations, its words, its pictures. They copy between a report and a dashboard with no edit.
- A new section adds no file: a block in the topic's pictures file, an entry in its words file, a line in the map.
- Two sections that are the same picture on other columns: written once. The second block says `same as` and names its own columns.
- The data is loaded again on every build: one command, no load step, no data folder.
- It runs from its own folder: the tool is a copy, and nothing in it reads `.claude` or the design library.
- A picture file per section (`sections/<id>.visual.js`): the earlier form. The tool refuses it and says so. A calculation file per section, older still: `references/older-reports.md`.
- Handed out: opened here, or as one file that opens with no internet (the `offline-html` skill). A table wanted in Excel: the `excel-work` skill.

## Reference pages

A builder reads `references/report-basics.md` and the one page for its job. A job that touches a calculation, the words or a picture: also `design-library/support/topics.md`. Never more.

| Job | Pages |
| --- | --- |
| A new report | `report-basics.md`, `add-a-section.md`, the topics page |
| Add a section, a summary or a note | `report-basics.md`, `add-a-section.md`, the topics page |
| Reword a section, change its table or its visual, move or remove it | `report-basics.md`, `change-a-section.md`, the topics page |
| Theme, fonts, card frame, page top, tabs, spacing, where a visual sits, a reader input, motion | `report-basics.md`, `change-the-look.md` |
| Rebuild with new data | `report-basics.md`, `rerun-with-new-data.md` |
| Get a section's numbers out (CSV) | `report-basics.md`, `get-numbers-out.md` |
| Convert an older report | `older-reports.md` alone |

- A visual for a section: the `design-plus` skill's main page (`.claude/skills/design-plus/SKILL.md`), "Which visual".
- Written words that are not filled from the data: the `commentary` skill.
