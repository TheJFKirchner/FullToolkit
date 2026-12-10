---
name: dashboard
description: Make a new dashboard (tabs, filters and charts on live data) or change an existing one. Calculations, words and pictures are grouped by topic, three files a topic; a picture is copied from the design library or made for the dashboard. Also loading data, filters, themes, offline report files, and converting an older dashboard.
---

# Dashboard

Tabs, filters and charts on live data, served from its own folder. Calculations, words and pictures are grouped by topic, three files a topic: the same form as a report.

- What is asked before one is made or changed: `work-grill`'s `references/interviews/dashboard.md`. A change to this skill: review that page in the same change.
- Building is a builder's. This page is the map: what is on disk, and which reference page goes with which job. The rules are in those pages.

## A dashboard on disk

```
<dashboard>/
  page-map.json            the storyline, the tabs, their sections in order, the table each section draws, the filters, the look lines
  load.py                  one line per input file
  prepare/<table>.py       a table that needs preparing
  calculations/<topic>.py  a topic's tables, each worked out under the reader's filters
  words/<topic>.json       the headline, note and basis of each section drawing that topic
  visuals/<topic>.visual.js   the pictures of the sections drawing that topic, one block per section
  controls/, motion/, theme.css, fonts.css, card-frame.css, masthead.*, nav.js     the look, copied from the library
  commentary/              the commentary skill's: what each piece is for, and the words of each version
  rerun-steps.md           how to pull new data and run this dashboard again
  reports/, exports/       offline report files
  data/                    the loaded tables, one saved copy per slow-filter value; never edit
  app.js, index.html, styles.css, server.py, run.py, lib/, pylib/, tools/           the tool; never edit
```

- It runs from its own folder: the tool is a copy, and nothing in it reads `.claude` or the design library.
- Shared: run on this machine (`python server.py`), or as an offline report file.
- A picture file per section (`sections/<id>.visual.js`): the earlier form. The tool refuses it and says so. A folder per section, older still: `references/older-dashboards.md`.

## Reference pages

A builder reads `references/dashboard-basics.md` and the one page for its job. A job that touches a calculation, the words or a picture: also `design-library/support/topics.md`. Never more.

| Job | Pages, in `references/` |
| --- | --- |
| A new dashboard | `dashboard-basics.md`, `add-a-section.md` |
| Add a section or a tab | `dashboard-basics.md`, `add-a-section.md` |
| Reword a section, change its table or its visual, move or remove it; tabs and rows; a filter | `dashboard-basics.md`, `change-a-section.md` |
| New data, a prepared table, a slow filter, a new version's data | `dashboard-basics.md`, `change-a-section.md` |
| Theme, fonts, card frame, page top, the tabs' look, motion | `dashboard-basics.md`, `change-the-look.md` |
| An offline report file | `dashboard-basics.md`, `offline-file.md` |
| Convert an older dashboard | `older-dashboards.md` alone |

- A visual for a section: the `design-plus` skill's main page (`.claude/skills/design-plus/SKILL.md`), "Which visual".
- Written words that are not filled from the data: the `commentary` skill.
