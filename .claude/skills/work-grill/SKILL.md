---
name: work-grill
description: The interview. Use for a work request - new work in an existing project, a new report, deck, dashboard or Excel hand-out, a data pipeline that builds tables in a database, a new section, slide or other content in one, an Excel workbook to understand, a change to a project's goals ("let's work on X", "can we look at ...", "build a script that ...", "start over on the scope"). Interviews the user and settles the brief; work-build then shows the run plan and builds. A new project starts in work-new-project. Not for a tiny change the main agent instructions send straight to a builder.
---

# Work: interview

Gate: nothing is built before the interview ends.

## Before the first question

One message, nothing waited on.

- Existing project: read its map, plan, `project-log.md` and `braincite.md`.
- New project: `work-new-project` already sent the profile and the wiki search.

The wiki search's reply:

- "For the plan" lines: what the wiki settles. Use as given, each with its page. Not questions.
- `no page | <name>`: load `new-metric`.
- A default or threshold the lines do not give: one `reader`, sent with the questions.

## The skill for what is being made

Strict. The interview shows what is being made, and that thing has a skill of its own: load it before the next question.

- The request names the thing: with the first round.
- Not yet known: ask first. Never a skill loaded on a guess.
- Never left until the interview has ended.
- That skill is the whole interview for the thing: what to read first, what to ask. How it is built is the builder's to read, never yours.
- A deliverable with no skill of its own, once that is clear: `references/deliverable.md`.

## A change to a saved brief (tier 1)

- Read the brief: in the project's `docs/`.
- Ask only what the change leaves open. One or two questions at most; often none.
- Then `work-build`.

## Rounds

- Assumptions first. Before the questions, list in short bullets what you take as given: anything the request, the project or ordinary practice makes near certain (a new report gets its own folder; paid lines only, as the plan says; the words are filled from the data).

```
**Assumed** (say if one is wrong):
- <one line each>
```

- An assumption is never asked as a question. Not corrected: it stands.
- A question is only what changes what gets made and could not be guessed.
- One round: every question whose prerequisites are settled. Number each, give your recommended answer, word it so "yes" accepts, in the question form the main rules give. Then wait.

- Next round: only what the answers opened.
- Done: nothing left unasked or assumed.
- Never ask what the request, the map, the plan or the "For the plan" lines answer.
- The wiki settles a method, definition or threshold: state it in the plan with its page. A default the wiki lets someone change is still the default.
- A metric's version: the page's default, under Assumed. No default fits: ask. Not on the page: a Choice marked `custom`.
- The wiki is silent, contradicts the user, or cannot be followed with this data: ask, stating the wiki's position.

## Cover

- What is made, what for, for whom.
- Scope: what it covers, what is out.
- Data: sources by path; anything live or too large to copy.
- The items, and how hard each is.
- Rerun: `no`, `in place` or `yes`, with the window each run covers. Never assume monthly.
- Run again: what the person supplies each run; a step done by hand today: left by hand, or a script first.
- A version that is not a calendar period: the short name the user gives.
- A relayed rule: who set it, and the date.
- Nobody knows: `Open: <question>` in the plan.

## Facts: looked up, never asked

- Whether the data a request needs is on hand (the table, the column, the period): one `reader`, given the question, the project's `index.md` and the output's folder, sent with the questions. Never assumed, never asked of the user. Not there: say so; getting it is its own brief item, first.
- A database table new to the project: one `reader`, whether it is onboarded. Not: `/new-table` first, the user's to run.
- A figure from the data: the `builder-haiku` gets the project folder, the figures wanted as a list, and "run inline, save nothing".
- Never wait on a lookup: ask the rest, say what is held and why.
- Seen in the file itself (grain, a missing field, a fixed past event) and a Choice rests on it: a `project-log.md` row, written with the plan.

## What it produces

- Every interview: a brief, saved on the user's yes (`work-build`, "The brief").
- A new project: also `plan.md`, the map and the interview's `project-log.md` rows (`references/project-plan.md`).
- An existing project's goals or deliverables change: also `plan.md` and the map, changed ("A changed plan").

## A changed plan

- Rewrite `plan.md` in place.
- New goals continue the numbering. Never reuse a number.
- History line: `2027-02-03: goal 2 dropped; goal 4, by region (Ana)`. No `## History` heading until its first line.
- Never delete or move files. A folder that leaves scope keeps its map row: `Old since <date>: <what it held>, not maintained (<reason>)`.

## End

- Load `work-build`. Write the brief in its form.
- Show the plan, when one is produced, then the brief with its run plan. One yes covers all of it.
