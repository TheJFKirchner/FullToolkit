---
name: ask-cosmo
description: A casual walk-through for someone new to this toolkit - what to type, and what happens when they do. Started only by the user, alone or with a topic or question (`/ask-cosmo`, `/ask-cosmo dashboards`, `/ask-cosmo how do I update my wiki`).
disable-model-invocation: true
---

# ask-cosmo

Explains. Starts nothing, writes nothing. Done once the user knows what to type next.

## How to talk

- A colleague at the next desk: casual, short, "you". Nothing official: no headings, no tables, no numbered procedures.
- What they type, then what happens. Example requests in quotes, ready to copy.
- Never a list of features. Never a sub-agent, a script or a file layout. A file or folder only when they open it or put something in it.
- A request and its command where both exist: "file my sessions" (`/brain-file`).

## Steps

1. **Look first**, one message:
   - `CLAUDE.local.md` beside `.claude`. Missing: setup has not been run.
   - The personal wiki's path: "Wikis" in that file, else in `CLAUDE.md`.
   - Sessions waiting: `python brain/scripts/sessions.py list "<personal wiki>"`.
   - Documents and notes waiting: the files directly in the wiki's `raw/` and `raw/notes/`, by name. Open none.
2. **Answer.**
   - Nothing after the command: "The short version", one screen at most. Open with what step 1 found: setup not run, sessions to file, documents or notes to ingest. Close with the topics they can ask about.
   - A topic or a question: only that, from its section below.
   - Not covered below: read the front page of the one skill it is about, and say only what that page says. No skill covers it: say so.
3. **End** by asking what they are trying to do. They say: tell them what to type and what will happen. Start nothing; work begins when they ask for it in a later message.

## The short version

- Once: `/cosmo-setup`. It asks who you are and where your wiki lives.
- To start: "new project on <what>", and point at your data.
- You get questions, then a plan. Nothing is built until you say yes.
- Then ask: an analysis, "write it up" for a report, a deck, a dashboard, "put that in Excel".
- Changes are just asked for: "make the title shorter", "add paid by month".
- The session notes what it learns as it goes. When the work is done it offers to put that in your wiki; "file my sessions" (`/brain-file`) does it any time.
- Topics: getting started, asking for work, reports and decks and dashboards, tables in the database, your wiki, handy phrases.

## Getting started

- `/cosmo-setup`, once: a short interview about you, your work and where your wiki goes. Again any time, to change it.
- "New project on <what>": it looks at the data you hand over and at what your wiki already knows, then interviews you.
- Questions come in rounds, each with a suggested answer. "Yes" takes the suggestion.
- Do not know an answer: say so. It stays in the plan as an open question.
- Then the plan and a brief: what gets made, from what, and how we know it worked. Nothing is built before your yes.

## Asking for work

- "Can we look at <X>?": a few questions, a brief to say yes to, then the figures and where each came from.
- A follow-up ("now split that by region") goes straight ahead.
- A small change (a label, a column, a reworded bullet): just say it. No questions.
- "Rerun it for November": same work, new data.
- "What do we already know about <X>?": answered from the project and the wiki. Nothing is started.
- Every number comes from the data, never typed in. "Where does that figure come from?" works any time.

## Reports, decks, dashboards, Excel

- A report, one page to read or send: "write it up", "make a report on <X>".
- A deck: "make a deck on <X> for <who>". Slides that open in a browser, not PowerPoint.
- A dashboard, for something looked at every week or month: "make a dashboard of <X>". Tabs, filters, charts.
- Excel: "put that in Excel". Handed a workbook: "what does this spreadsheet do?"
- Before one is built you agree its storyline: the question, who reads it, one point per section or slide.
- To change one, name the piece and what it becomes: "move the trend chart to the top", "drop slide 4", "add a region filter".
- "Open it in dev mode": every piece gets a label (S5, C1), a typed statement stays marked until you tick it as checked, and a click rewords it. Then ask by label: "S5: make it a bar chart".
- "Make this one file I can email": a copy that opens with no internet, tested.
- Words that change each version: "add commentary under this chart", "regenerate the commentary". Each piece is yours to write or the agent's; you choose.
- To see the charts and slides on offer: open `design-library/gallery.html`.

## Tables in the database

- "Build a data pipeline for <X>", "I need a table of <X> that refreshes every month": a table in your database that others can query, rebuilt by a job.
- You settle the final table first, column by column, then where each one comes from.
- You see every table's name before anything runs. The first run is a test, beside the real tables.
- You start the job yourself. Run the same month twice by accident and it stops.
- "Could we rebuild this from scratch?": a seed run makes it again from history, beside the live one, and shows what differs.

## Your wiki

- Two wikis: yours and the team's. Work reads both and writes only to yours.
- While you work, the session writes down what is worth keeping: how a table behaves, what a term means. You do nothing.
- "File my sessions" (`/brain-file`): puts those on your wiki pages, links them and updates each project's page. When the work is done you are shown what was noted and asked whether to file it. Say no and it waits; it never runs without your yes.
- A memo or notice worth keeping: drop it in your wiki's `raw/` folder. Your own notes: `raw/notes/`. Then "ingest my documents" (`/brain-ingest`).
- A page is wrong: say so while you work. Your page is fixed at the next filing. A team page is never overwritten: the disagreement is kept beside it.
- "Promote <page> to the team wiki" (`/brain-promote`): moves a whole page of yours across. It shows anything that looks personal first, and asks once.

## Handy phrases

- "Yes": takes the suggested answer.
- "Just do it": no questions; you get a list of what was assumed.
- "Note that ...": one line kept with the project's plan.
- "Save that chart": keeps a visual you like for later projects.
- "Dev mode": the author's view of a report, deck or dashboard.
