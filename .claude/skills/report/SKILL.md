---
name: report
description: The interview for a report, new or changed - what to read first and what to ask. Loaded during an interview, once the work is known to be a report. Not for a tiny change, which goes straight to a builder.
---

# Interview: a report

The whole interview for a report, new or changed. How one is built is the builder's to read, never yours.

## Read first

- The report exists: `report.json` in its folder (the project's map names the folder). It lists each section in order with its id, the figure it shows and its one-line purpose.
- How one is built: `.claude/reference/report/index.md`. The builder's page. Yours only in live mode.
- Nothing else. No script, no section file.

## Clear requests

- The user is specific (these five graphs, this wording, this place): do it.
- No pushback. No alternatives. No extra options.

## Ask only what is not obvious

- Where it goes: which section, and where in the order.
- A reader must be able to filter it: that is a dashboard, not a report. Say so.
- Which piece is meant, when the request could name two.
- What it draws on, when the request does not say: a script's figures, a loaded file, a file handed over.
- Its words: most visuals should have text with them. Recommend a sentence or two for each one, saying what it shows.
  - The default is a sentence filled from the data. Say it, never ask it.
  - Ask only what it should highlight, when the request does not say.
- "Commentary", as the user says it, is one of two things. Tell which before anything is planned:
  - The data can fill it: a largest, a rank, a change, a share ("the state with the highest claims is X"). A sentence in the section, filled from the data. The builder writes it. No `commentary` skill.
  - Only judgement can write it: why it moved, what it means, what to do about it. The `commentary` skill.
  - Not clear which: ask, recommending the filled sentence.

## New analysis

For anything the report does not already work out: a comparison, a ranking, a model. Ask only what the request, the plan and the wiki leave open.

- What data it uses. Data the project lacks is its own brief item, first.
- Its assumptions: a threshold, a method, a model's settings. Each one agreed is a Choice.
- What it says when there is too little data to answer from.

## A new report, or a new kind of content in one

Not for a change to what is already there.

- The question the report answers, who reads it, the answer in one sentence.
- One point per section, each proved by one visual.
- The storyline: one line per section, what it shows and why it is there. Two sentences at most. Wait for yes.
- A period supplied each run: which, and who supplies it.

## Say, never ask

- Every figure is worked out from the data. Nothing is typed.
- An input that does not exist yet (a file, a pull): its own brief item, first.
- A rerun on new data, nothing else changing: no interview.
- Told "just do it": list what you assumed.

## The brief

- What is wanted and where it goes. The storyline as agreed, word for word.
- A library visual the user named: its id, nothing more. None named: the builder picks.
- An existing section: its id. Never a new section's id, a file name, or how to build it: the builder names them and reports what it added and where.
- The data, then the analysis and its sections, then the look: in that order, one builder at a time. A change to the data is its own step, with its refresh.
