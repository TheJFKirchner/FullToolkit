# A dashboard

Tabs, filters and charts on live data. A React page with a small Python program behind it. It runs from its own folder.

## On disk

```
<dashboard>/
  dashboard.json                   the map: tabs, sections in order, filters, settings
  analysis/<script>.py             one file per subject; works out what the sections show
  sections/<tab>/S<n>-<name>.jsx   one file per section
  commentary/                      written words that change each version
  reports/<name>.py                one script per report made from it
  theme/                           the look: theme.css, fonts.css
  tool/                            the code that draws the page and checks it
  refresh-steps.md                 how to run it again
```

Its data is the project's: `data/`, made by `pipeline/`, shared with every other output. The dashboard shows new data at the next click.

## The map

`dashboard.json`:

```json
{
  "title": "Claims dashboard",
  "description": "Paid claims by month, type and member",
  "source": "Comes from claims data, October 2024 to September 2026",
  "data": "../data",
  "settings": { "large_claim": 50000 },
  "filters": [ { "name": "month", "label": "Month", "control": "period", "all": "All months" } ],
  "tabs": [
    { "id": "overview", "label": "Overview", "sections": [
      { "id": "S2", "figure": "monthly.trend", "purpose": "How paid moves month by month." }
    ] }
  ]
}
```

- A tab holds sections. A section's place in the list is its place on the tab.
- A section's line: its `id`, the `figure` it shows (`<script>.<function>`), its `purpose` in one line.
- An id (`S4`) is given once. It never changes and is never reused. A new one: the highest so far, plus one.
- A new tab: a new entry in `tabs`, and a folder of the same name under `sections/`.
- `data`: the project's data folder, from the dashboard's folder.
- `settings`: named values the analysis scripts read: a cut-off, a threshold, a model's assumption.
- `title`, `description` and `source` are the words at the top of the page.

## Always true

- Every number is worked out in Python, by a figure in an analysis script. A section only shows it.
- A figure is worked out when a reader sets a filter, from the rows the filters leave.
- Nothing is typed in: not a number, not a total.
- A section file holds no CSS. The look lives in `theme/`.
- A `purpose` already in the map stays as written.

## Where next

| For | Page |
| --- | --- |
| A section's file: its chart, sentences, changes | `../shared/sections.md` |
| An analysis script and its figures, settings | `../shared/analysis.md` |
| New data, a new column, the refresh | `../pipeline/index.md` |
| A filter | `filters.md` |
| A report from it: one HTML file to send, its filters narrowed | `export.md` |
| Theme, fonts, the page top, tabs or a rail | `../shared/look.md` |
| A piece from the design library | `../design-library/using-an-item.md` |
| Commentary | `../shared/commentary.md` |
| Every command, and how much to check | `../shared/checking.md` |
| Running it again; its `refresh-steps.md` | `../shared/refresh-steps.md` |

## A new dashboard

- Copy `starter/` (beside this page) whole, to the place your job names.
- The data it needs first: `../pipeline/index.md`.
- Make the map, the analysis scripts and the sections your own. Delete the example ones.
- `npm install`. Write `refresh-steps.md`.
- The starter is a starting point. Anything in a dashboard's own folder can be changed for that dashboard.
- A change inside `tool/` is lost if the tool is later refreshed from the starter. Say so in your reply.

## On Databricks Apps

- The dashboard's folder is the app. It sees nothing outside it: `"data"` must point at a place the app can reach, and code in the project's `analytics/` is not there.
- No file in an app may be over 10 MB.
- Not tested from here: say so in your reply when a job asks for it.
