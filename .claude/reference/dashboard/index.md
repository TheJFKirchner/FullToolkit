# A dashboard

Tabs, filters and charts on live data. A React page with a small Python program behind it. It runs from its own folder.

## On disk

```
<dashboard>/
  dashboard.json                   the map: tabs, sections in order, filters, settings
  tables/<table>.py                one file per way of cutting the data; holds its figures
  data/                            written by the refresh
  sections/<tab>/S<n>-<name>.jsx   one file per section
  commentary/                      written words that change each version
  theme/                           the look: theme.css, fonts.css
  tool/                            the code that draws the page and checks it
  refresh.py                       refreshes the data
  refresh-steps.md                 how to run it again
```

## The map

`dashboard.json`:

```json
{
  "title": "Claims dashboard",
  "description": "Paid claims by month, type and member",
  "source": "Comes from claims data, October 2024 to September 2026",
  "settings": { "claims_file": "../inputs/claims.csv" },
  "filters": [ { "name": "month", "label": "Month", "control": "period", "all": "All months" } ],
  "tabs": [
    { "id": "overview", "label": "Overview", "sections": [
      { "id": "S2", "figure": "monthly.trend", "purpose": "How paid moves month by month." }
    ] }
  ]
}
```

- A tab holds sections. A section's place in the list is its place on the tab.
- A section's line: its `id`, the `figure` it shows (`<table>.<function>`), its `purpose` in one line.
- An id (`S4`) is given once. It never changes and is never reused. A new one: the highest so far, plus one.
- A new tab: a new entry in `tabs`, and a folder of the same name under `sections/`.
- `settings`: named values the tables read: an input file's path, a cut-off, a threshold.
- `title`, `description` and `source` are the words at the top of the page.

## Always true

- Every number is worked out in Python, by a figure in a table file. A section only shows it.
- Nothing is typed in: not a number, not a total.
- A section file holds no CSS. The look lives in `theme/`.
- The refresh writes `data/`. Leave it alone.
- A `purpose` already in the map stays as written.

## Where next

| For | Page |
| --- | --- |
| A section's file: its chart, sentences, changes | `../shared/sections.md` |
| A table file and its figures, settings, new data | `../shared/tables-and-figures.md` |
| A filter | `filters.md` |
| Theme, fonts, the page top, tabs or a rail | `../shared/look.md` |
| A piece from the design library | `../design-library/using-an-item.md` |
| Commentary | `../shared/commentary.md` |
| Every command, and how much to check | `../shared/checking.md` |
| Running it again; its `refresh-steps.md` | `../shared/refresh-steps.md` |

## A new dashboard

- Copy `starter/` (beside this page) whole, to the place your job names.
- Make the map, the tables and the sections your own. Delete the example ones.
- `npm install`, then the refresh: a new output's job names it. Write `refresh-steps.md`.
- The starter is a starting point. Anything in a dashboard's own folder can be changed for that dashboard.
- A change inside `tool/` is lost if the tool is later refreshed from the starter. Say so in your reply.
