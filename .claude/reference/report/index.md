# A report

One HTML file to open or send. It opens with no internet. It is written the same way as a dashboard, and nothing runs for the reader.

## On disk

```
reports/<name>/
  <name>.html                      the report: one file, written by the build
  report.json                      the map: sections in order, settings, the version
  analysis/<script>.py             one file per subject; works out what the sections show
  sections/main/S<n>-<name>.jsx    one file per section
  commentary/                      written words that change each version
  theme/                           the look
  tool/                            the code that builds the file and checks it
  refresh-steps.md                 how to run it again
```

Its data is the project's: `data/`, made by `pipeline/`, shared with every other output.

## The map

`report.json` reads like a dashboard's map (`../dashboard/index.md`), with three differences:

- `"sections": [...]` and no `"tabs"`: one page. Tabs are allowed: then a folder per tab.
- No `filters`. A figure is worked out once, on all its rows. Something a reader filters is a dashboard.
- `"version": "2026-11"` (optional): which commentary words file this build shows.

## How it differs from a dashboard

- The report is the one file `<name>.html`. Any check or build that builds the page writes it again. Never edit it.
- The check opens that file with the network off. Every section must draw and nothing may be fetched.
- A section file, an analysis script and a library piece are the same as a dashboard's. One copies between the two with no edit; bring its figure too.
- New data reaches the file only when it is built again.

## A new report

- Copy `starter/` (beside this page) whole, to `reports/<name>/`.
- The first section is the answer: a summary saying what the report found, its figures from the data.
- One point per section, each shown by one visual and a sentence saying what it shows.
- `source` in the map: one line: what data, what period, what was left out.

## A rerun

- The data is refreshed first, for the whole project (`../pipeline/index.md`).
- The period is a value in the map's `"settings"`. The figures take that period's rows from the data, which holds every period. Never typed into a script or a sentence.
- Commentary still written for the earlier period: say so. A new version's words are the main conversation's to arrange.

## Where next

| For | Page |
| --- | --- |
| A section's file | `../shared/sections.md` |
| An analysis script and its figures, settings | `../shared/analysis.md` |
| New data, a new column, the refresh | `../pipeline/index.md` |
| Theme, fonts, the page top | `../shared/look.md` |
| A piece from the design library | `../design-library/using-an-item.md` |
| Commentary | `../shared/commentary.md` |
| Every command, and how much to check | `../shared/checking.md` |
| Running it again; its `refresh-steps.md` | `../shared/refresh-steps.md` |
