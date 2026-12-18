---
name: dashboard
description: The interview for a dashboard, new or changed - what to read first and what to ask. Loaded during an interview, once the work is known to be a dashboard. Not for a tiny change, which goes straight to a builder.
---

# Interview: a dashboard

The whole interview for a dashboard, new or changed. How one is built is the builder's to read, never yours.

## Read first

- The dashboard exists: `dashboard.json` in its folder (the project's map names the folder). It lists the tabs, each tab's sections in order with their ids, the figure each shows, each section's one-line purpose, and the filters.
- How one is built: `.claude/reference/dashboard/index.md`. The builder's page. Yours only in live mode.
- Nothing else. No script, no section file.

## Clear requests

- The user is specific (these five graphs, this wording, this place): do it.
- No pushback. No alternatives. No extra options.

## Ask only what is not obvious

- Where it goes: which tab, and where in the order.
- Which piece is meant, when the request could name two. A section named by its id (`S5`) is clear.
- What it draws on, when the request does not say: data the dashboard already has, a new input, a file handed over.
- Its words: most visuals should have text with them. Recommend a sentence or two for each one, saying what it shows.
  - The default is a sentence filled from the data. Say it, never ask it.
  - Ask only what it should highlight, when the request does not say.
- "Commentary", as the user says it, is one of two things. Tell which before anything is planned:
  - The data can fill it: a largest, a rank, a change, a share ("the state with the highest claims is X"). A sentence in the section, filled from the data. The builder writes it. No `commentary` skill.
  - Only judgement can write it: why it moved, what it means, what to do about it. The `commentary` skill.
  - Not clear which: ask, recommending the filled sentence.

## How a new section fits the page

Think about the page as a whole, and say it in the plan. Ask only where there is a real choice.

- What it sits beside, and what it adds to them. A chart that explains another goes straight after it.
- Which filters change it, and which do not.
- How it works with the rest of the page. Today the filter bar is what connects sections. More than that (a click on one chart narrowing another) is new work on the dashboard itself: raise it only if the user asks, never plan it as a given.

## New analysis

For anything the dashboard does not already work out: a comparison, a ranking, a model. Ask only what the request, the plan and the wiki leave open.

- What data it uses. Data the project lacks is its own brief item, first.
- Which filters should change it, and which should not.
- Whether it needs rows a filter takes away: an earlier period, a baseline, a model's history.
- Its assumptions: a threshold, a method, a model's settings. Each one agreed is a Choice.
- What it says when a choice leaves too little to answer from.
- Whether it is slow to run. Slow: it is worked out ahead for a short list of options, and a filter picks one. Agree the list.

## A new dashboard, a new tab, or a new kind of content

Not for a change to what is already there.

- The question each tab answers. One question a tab.
- The storyline: one line per section, what it shows and why it is there. Two sentences at most. Wait for yes.
- Its units, for example: $ and $K/$M; trends in % to one decimal.
- How often the data is refreshed, and what the person supplies each time.

## A new filter

- Its column, and its control: one value, several, or a period.
- Where it opens: on all, or on its latest value.
- Every filter is on the whole dashboard, and every figure is worked out again under it, whatever it is.
- A section whose data lacks the filter's column does not change and says so on the page. Ask whether those sections should follow it: the column is then added to their data.
- A section that uses several data files: ask which of them the filter should narrow, when the answer is not plain.
- Commentary that changes with a filter (a month, a "data as of" value): which filter. One at most. No commentary shows while that filter is on all.

## A report from the dashboard

One HTML file to send: the dashboard, its filters narrowed to a few values. A script writes it, and writes it again on a rerun.

- Read `.claude/reference/dashboard/export.md`. Yours, for this request only.
- Ask only what the request leaves open:
  - Which tabs or sections it holds. Not said: all.
  - Each filter it keeps, and the values it keeps. Whether "all" stays a choice.
  - A value that should move with the data (the latest three months): say so in the brief.
- Over 100 combinations: say so, and ask which filter to narrow.
- Something the page does not cover: say it is not covered, and agree what the report should do. The builder writes it in the report's script.
- The brief: the report's name, the filters and their values as agreed, word for word.

## Say, never ask

- Every chart, table and figure is worked out from the data. Nothing is typed.
- An input that does not exist yet (a file, a pull): its own brief item, first.
- Told "just do it": list what you assumed.

## The brief

- What is wanted and where it goes. The storyline and the filters as agreed, word for word.
- A library visual the user named: its id, nothing more. None named: the builder picks.
- An existing section: its id. Never a new section's id, a file name, or how to build it: the builder names them and reports what it added and where.
- The data, then the analysis and its sections, then the look: in that order, one builder at a time. A change to the data is its own step, with its refresh.
