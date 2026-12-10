---
name: work-grill
description: The interview. Use for a work request - new work in an existing project, a new report, deck, dashboard or Excel hand-out, a new kind of content in one, a change to a project's goals ("let's work on X", "can we look at ...", "build a script that ...", "start over on the scope"). Interviews the user and settles the plan; work-build then shows the brief and builds. A new project starts in work-new-project. Not for a request the main agent instructions say skips the interview.
---

# Work: interview

Gate: nothing is built before the interview ends.

## Before the first question

One message, nothing waited on.

- Existing project: read its map, plan, `project-log.md` and `braincite.md`.
- New project: `work-new-project` already sent the profile and the wiki search.

The wiki search's reply:

- "For the plan" lines: what the wiki settles. Use as given, each with its page. Not questions.
- `no page | <name>`: tell the user; a Gaps line.
- A default or threshold the lines do not give: one `reader`, sent with the questions.

## Interview templates

A row matches, at the start or mid-interview: read it before the next question.

| Kind of work | Read |
| --- | --- |
| A report, deck, dashboard or Excel hand-out: new, changed, or a new kind of content | Its one page in `references/interviews/`: `report.md`, `deck.md`, `dashboard.md`, `excel.md`. Any other deliverable: `deliverable.md` |

- That page is the whole interview: what to read first, what to ask. The deliverable's skill is not needed for it: its main page is a map of the output's files and the builder's reference pages.
- A new template: one file in `references/interviews/`, one row here.

## Rounds

- Assumptions first. Before the questions, list in short bullets what you take as given: anything the request, the project or ordinary practice makes near certain (a new report gets its own folder; paid lines only, as the plan says; the words are filled from the data).

```
**Assumed** (say if one is wrong):
- <one line each>
```

- An assumption is never asked as a question. Not corrected: it stands.
- A question is only what changes what gets made and could not be guessed.
- One round: every question whose prerequisites are settled. Number each, give your recommended answer, word it so "yes" accepts. Then wait.

```
❓ **Q1** - **<title>**: <question; choices where there are some>
➡️ <recommended answer>
```

- Next round: only what the answers opened.
- Done: nothing left unasked or assumed.
- Never ask what the request, the map, the plan or the "For the plan" lines answer.
- The wiki settles a method, definition or threshold: state it in the plan with its page. A default the wiki lets someone change is still the default.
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

- Whether the data a request needs is on hand (the table, the column, the period): one `reader`, given the question and the project's `index.md`, sent with the questions. Never assumed, never asked of the user. Not there: say so; getting it is its own brief item, first.
- A figure from the data: the `builder-haiku` gets the project folder, the figures wanted as a list, and "run inline, save nothing".
- Never wait on a lookup: ask the rest, say what is held and why.
- Seen in the file itself (grain, a missing field, a fixed past event) and a Choice rests on it: a `project-log.md` row, written with the plan.

## What it produces

- A new project: `plan.md`, the map and the interview's `project-log.md` rows (`references/project-plan.md`).
- An existing project's goals or deliverables change: `plan.md` and the map, changed ("A changed plan").
- Anything else: nothing saved.

## A changed plan

- Rewrite `plan.md` in place.
- New goals continue the numbering. Never reuse a number.
- History line: `2027-02-03: goal 2 dropped; goal 4, by region (Ana)`. No `## History` heading until its first line.
- Never delete or move files. A folder that leaves scope keeps its map row: `Old since <date>: <what it held>, not maintained (<reason>)`.

## End

- Load `work-build`.
- Show the plan, when one is produced, with its first brief. One yes covers both.
