---
name: dashboard
description: Make a new dashboard (tabs, filters and charts on live data) or change an existing one. One JSX file per section, one Python file per data table, one map. Also refreshing the data, filters, the look, and running on Databricks Apps.
---

# Dashboard

Tabs, filters and charts on live data. A React page (built by Vite) with a small Python program behind it.

- What is asked before one is made or changed: `work-grill`'s `references/interviews/dashboard.md`. A change to this skill: review that page in the same change.
- Building is a builder's: this page, then the one page for its job.

## A dashboard on disk

```
<dashboard>/
  dashboard.json          the map: tabs, sections in order, each one's purpose and figure, the filters, settings
  refresh.py              the one command that refreshes the data
  refresh-steps.md        how to refresh this dashboard
  tables/<table>.py       one file per way of cutting the data: how its Parquet file is made, and every figure worked out from it
  data/<table>.parquet    written by the refresh; never edit
  sections/<tab>/S<n>-<name>.jsx    one file per section: title, chart, cards or table, sentences, commentary link
  commentary/             the commentary skill's
  theme/theme.css, fonts.css        the look: colours, fonts, rounding
  tool/, package.json, vite.config.js, app.yaml, requirements.txt     the tool
```

- A section: one thing a reader sees. A row of hero cards; a chart and its sentences; a table and its commentary.
- A section's id (`S4`) is permanent: given once, counting up across the dashboard, never changed on a move, never reused. Order is the map's.
- A table: one way of cutting the data (over time, by state, by provider). Several sections share one. Never one per section, never one for everything.
- It runs from its own folder: nothing in it reads `.claude` or the design library.

## Always

- Every number is worked out in Python, by a figure in a table file. A section only shows: no sum, sort, filter or average in JSX. Nothing is typed.
- A section file holds no CSS. The look is `theme/` and the tool's.
- Edit only what your brief covers. You name the tables, figures and sections; your reply says what you added and where.
- Never edit `data/`, or a `"purpose"` line already in the map. `tool/`: only the page top, the page frame or the tabs, and only when the brief asks.
- After any change: `python tool/check.py`. Each problem names the file and the fix: do it, check again.
- Stop every server you start.

## The commands

Run in the dashboard folder.

```
npm install                          once per dashboard, before anything else
python refresh.py [--set name=value] runs every table's build, writes data/, then checks; prints what the data covers
python tool/check.py                 the map against the files, every figure under every filter value, the page builds and draws
python tool/check.py --no-page       the same, without building or drawing the page
python tool/status.py                each section (id, tab, file, figure, purpose), each table (rows, filters, figures)
python tool/start.py                 builds and serves the dashboard; a person's command, it does not return
```

## Your page

One page for your job, in `references/`. Never more, unless that page sends you on.

| Job | Page |
| --- | --- |
| A new dashboard; add a section or a tab | `add-a-section.md` |
| Reword a section, change its figure or its picture, move or remove it | `change-a-section.md` |
| A filter: add, change, what follows it | `filters.md` |
| New data, a new table, a setting, the refresh, Databricks | `data.md` |
| Theme, fonts, the page top | `change-the-look.md` |

- A visual from the design library: the `design-plus` skill's main page (`.claude/skills/design-plus/SKILL.md`), "Which visual".
- Written words that are not filled from the data: the `commentary` skill, not yours.
- The author's view (labels, marks, checked text): the `dev-mode` skill.
