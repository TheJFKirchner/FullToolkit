---
name: dashboard
description: Make a new dashboard (tabs, filters and charts on live data) or change an existing one. Each section is a small folder - a visual copied from the design library or made for the dashboard, the Python that works out its rows, and its words. Also loading data, filters, themes, offline report files, and older npm-form dashboards (a folder with Src/ and package.json).
---

# Dashboard

This page is for the main conversation. Builders work from `references/`.

## Two forms

- **Plain** (every new dashboard): Python only, no npm. It has `app.js` and `sections/<id>/` folders. This page and the pages in `references/`.
- **npm** (older: it has `Src/` and `package.json`): `references/npm/npm-dashboard.md` and the pages beside it. Nothing below applies to it.

## A dashboard on disk

```
<dashboard>/
  page-map.json            the storyline, the tabs, their sections in order, the filters, the look lines
  load.py                  one line per input file
  prepare/<table>.py       a table that needs preparing
  sections/<id>/           one section
    visual.js                the picture; draws the rows data.py returns
    data.py                  works out its rows and figures, under the reader's filters
    settings.json            its headline, note and basis
  controls/, motion/, theme.css, fonts.css, card-frame.css, masthead.*, nav.js     the look, copied from the library
  commentary.json          the commentary skill's
  reports/, exports/       offline report files
  data/                    the loaded tables; never edit
  app.js, index.html, styles.css, server.py, run.py, lib/, pylib/, tools/           the tool; never edit
```

- One section is its folder. Sections share no file but the map.
- Several builders at once: each makes its own sections' folders only. One last item lists them in the map and checks.
- Shared: run on this machine (`python server.py`), or as an offline report file.

## The storyline

Yours to write and keep: `"purpose"` in `page-map.json`.

```json
"purpose": {
  "s1_summary": "The three figures the tab is about.",
  "s2_paid_by_month": "When paid peaked; opens the cost question."
}
```

- One line per section: the section's folder name, then why it is there. Two sentences at most; fewest words.
- Agree it with the user before anything is built: the question each tab answers, the sections and their purposes, the filters and where each applies.
- A section added, dropped or given a new job: change its line first.
- No dashboard yet: the storyline goes in the brief; the builder writes it into the map as given.
- `python run.py status` prints it back, with the filters that change each section.

## Settle with the user

- What is asked: `work-grill`'s `references/interviews/deliverable.md`.
- Every chart, table and figure is worked out from the loaded tables by the section's `data.py`. Nothing is typed.
- Each tab answers one question. Each table has a source and a grain (one row is what).
- Each filter: its column, where it applies (the dashboard, one tab, one section), and any section that must ignore it.
- Its units, for example: $ and $K/$M; trends in % to one decimal.
- How often the data is reloaded: the user's choice.
- Told "just do it": list what you assumed.
- Written words that are not filled from the data: the `commentary` skill.

## Builder pages

A builder reads two pages of this skill, never more: `references/dashboard-basics.md` and the one page for its job. Name both in its brief.

| Job | Pages, in `references/` |
| --- | --- |
| A new dashboard | `dashboard-basics.md`, `add-a-section.md` |
| Add a section copied from the library | `dashboard-basics.md`, `add-a-section.md` |
| Add a section of the dashboard's own design | `dashboard-basics.md`, `add-a-section.md` |
| Reword a section, change or replace its visual, move or remove it; tabs and rows; a filter | `dashboard-basics.md`, `change-a-section.md` |
| New data, a prepared table | `dashboard-basics.md`, `change-a-section.md` |
| Theme, fonts, card frame, page top, the tabs' look, motion | `dashboard-basics.md`, `change-the-look.md` |
| An offline report file | `dashboard-basics.md`, `offline-file.md` |
| An npm-form dashboard into the plain form | `dashboard-basics.md`, `convert-from-npm.md` |
| Save a section to the library | no builder: `save-a-visual-to-the-library.md` is yours |
