---
name: dashboard
description: Make a new dashboard (tabs, filters and charts on live data) or change an existing one. Each section is a small folder - a visual copied from the design library or made for the dashboard, the Python that works out its rows, and its words. Also loading data, filters, themes and offline report files.
---

# Dashboard

This page is for the main conversation. Builders work from `references/`.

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
  commentary/              the commentary skill's: what each piece is for, and the words of each version
  rerun-steps.md           how to pull new data and run this dashboard again
  reports/, exports/       offline report files
  data/                    the loaded tables, one saved copy per slow-filter value; never edit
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
- Each filter is fast or slow ("Fast and slow filters").
- Its units, for example: $ and $K/$M; trends in % to one decimal.
- How often the data is pulled again, and what the person supplies each time: the user's choice. It goes in the dashboard's `rerun-steps.md`.
- Told "just do it": list what you assumed.
- Written words that are not filled from the data: the `commentary` skill. Kept per version.

## Fast and slow filters

- The pipeline: everything that pulls and prepares the data (`load.py`, `prepare/`). It runs only from the rerun steps. A reader's click never starts it.
- Fast filter: narrows the tables already loaded, on each click. The default.
- Slow filter: each value needs its own pull (a "data as of" date, a population queried again). Each value is pulled ahead of time and kept as a saved copy; the reader switches between the copies.
- Which it is: the loaded table can hold every value and stay small: fast. Holding every value would make the table too big or the pull too long: slow.
- Ask for each slow filter:
  - Is it the version? One at most. Its values name the dashboard's versions, and commentary is kept per value.
  - How many values are kept. Never assume twelve, never assume monthly.
  - Whether past values are pulled at the first build, and how far back.
- Fewest slow filters: two make one copy per combination.

## Builder pages

A builder reads two pages of this skill, never more: `references/dashboard-basics.md` and the one page for its job. Name both in its brief.

| Job | Pages, in `references/` |
| --- | --- |
| A new dashboard | `dashboard-basics.md`, `add-a-section.md` |
| Add a section copied from the library | `dashboard-basics.md`, `add-a-section.md` |
| Add a section of the dashboard's own design | `dashboard-basics.md`, `add-a-section.md` |
| Reword a section, change or replace its visual, move or remove it; tabs and rows; a filter | `dashboard-basics.md`, `change-a-section.md` |
| New data, a prepared table, a slow filter, a new version's data | `dashboard-basics.md`, `change-a-section.md` |
| Theme, fonts, card frame, page top, the tabs' look, motion | `dashboard-basics.md`, `change-the-look.md` |
| An offline report file | `dashboard-basics.md`, `offline-file.md` |
| Save a section to the library | no builder: `save-a-visual-to-the-library.md` is yours |
