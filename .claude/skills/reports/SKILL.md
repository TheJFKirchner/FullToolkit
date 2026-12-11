---
name: reports
description: Build, change or rerun a report - one HTML file that opens with no internet, written the same way as a dashboard (one JSX file per section, one Python file per data table, one map) with its figures worked out when it is built. Use for "write it up", "make a report on ...", a change to a report, a rerun on new data. Not for an Excel hand-out (that is excel-work), not for answering a question of the data without a report, and not for something a reader filters; that is a dashboard.
---

# Reports

One HTML file to open or send. Written exactly as a dashboard is; nothing runs for the reader.

- What is asked before one is made or changed: `work-grill`'s `references/interviews/report.md`. A change to this skill: review that page in the same change.
- Building is a builder's: this page, then the pages for its job.

## A report on disk

```
reports/<name>/
  <name>.html             the report: one file, written by the check; open it, send it; never edit
  report.json             the map: sections in order, each one's purpose and figure, settings, the version
  refresh.py              the one command: new data, the check, the file
  refresh-steps.md        how to run this report again
  tables/<table>.py       how a Parquet file is made, and every figure worked out from it
  data/<table>.parquet    written by the refresh; never edit
  sections/main/S<n>-<name>.jsx     one file per section (a report with tabs: a folder per tab)
  commentary/             the commentary skill's
  theme/                  the look
  tool/, package.json, vite.config.js      the tool; never edit
```

## How it differs from a dashboard

- `report.json`, not `dashboard.json`. Same lines, and:
  - No `filters`: a figure is worked out once, on all its rows. Something a reader filters is a dashboard.
  - `"sections": [...]` with no `"tabs"`: one page. Tabs are allowed.
  - `"version": "2026-11"` (optional): the commentary words file this build shows, `commentary/2026-11.json`. Set it only as the brief or the refresh steps say.
- The check writes the file, then opens it with the network off: every section must draw and nothing may be fetched.
- A section file, a table file and a library piece are a dashboard's, unchanged: one copies between the two with no edit.

## The commands

Run in the report folder. `npm install` once, first.

```
python refresh.py [--set name=value]  new data, then the check, which writes the file
python tool/check.py                  the map against the files, every figure, the file built and opened offline
python tool/build.py                  the file only: "Wrote <name>.html: 1.4 MB, 6 figures worked out"
python tool/status.py                 each section (id, file, figure, purpose), each table, the version in use
python tool/figure.py <table>.<fn>    prints what a figure returns
```

## Your pages

Everything in the `dashboard` skill's "Always" holds here. The job pages are that skill's, in `.claude/skills/dashboard/references/`:

| Job | Page |
| --- | --- |
| A new report | `add-a-section.md`, copying `.claude/skills/reports/starter/`; then "A new report" below |
| Add a section | `add-a-section.md` |
| Reword a section, change its figure or its picture, move or remove it | `change-a-section.md` |
| New data, a new table, a setting, a rerun | `data.md`; then "A rerun" below |
| Theme, fonts, the page top | `change-the-look.md` |

- A visual from the design library: the `design-plus` skill's main page, "Which visual".
- Written words that are not filled from the data: the `commentary` skill, not yours.
- The author's view: the `dev-mode` skill.

## A new report

- The first section is the answer: a summary text box saying what the report found, its figures from the data.
- One point per section, each proved by one visual and a sentence that says what it shows.
- `source` in the map: one line: what data, what period, what was left out.

## A rerun

- The period is a setting: `python refresh.py --set period=2026-09`. Never typed into a table file or a sentence.
- Before the refresh: print the headline figures (`python tool/figure.py`, the answer section's figure), to compare after it. The refresh overwrites the data.
- Commentary still written for the earlier period: say so; a new version's words are the commentary skill's.
- A new version's commentary: `"version"` in the map, after the commentary skill has made its words file.
- A rerun project: the refresh steps' last step copies `<name>.html` to `versions/<period>/<name>-<period>.html`.
- Your reply: the headline figures that moved, old to new.
