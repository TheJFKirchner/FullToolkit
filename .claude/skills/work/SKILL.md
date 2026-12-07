---
name: work
description: Use for any work request - a new work item or project, or work on an existing one ("new project", "let's work on X", "can we look at ...", "build a script that ...", "start over on the scope"). Interviews the user, writes the plan or brief the interview produces, then assigns the build to sub-agents by complexity. Not for a small change to an existing report, dashboard or deck; that goes straight to its skill.
---

# Work

Interview -> plan -> build -> done.

The main conversation plans and assigns; sub-agents read and build. Nothing is built until the user confirms the plan.

| Stage | Read |
| --- | --- |
| Interview | `references/grill.md` |
| Plan | The output template's file, below |
| Brief, build, record, done | `references/build.md` |

- A new project's wiki page, and a change to what a project does or produces (its method, a section added or dropped, feedback acted on): `references/project-update.md`. Optional; the user sees the draft first.
- **A question only** ("what do we already know about X", "when does it go live", "is that written down"), even when it comes with news of work to come: answer it and stop. No opener, no interview, no profile, no scoping questions. No `braincite.md` covers it: one `brain-context-analyst` with the question, and answer from its lines. The interview starts when the user asks for the work to start.
- **New project. Your next message is ONE message holding five tool calls, nothing else first** (no data handed over yet: leave out 4):
  1. Read `references/grill.md`
  2. Read `references/outputs/project-plan.md`
  3. Read `references/build.md`
  4. Agent `builder-haiku`: "Profile every file in `<project>/inputs/`. Follow `<this skill>/references/analytics.md`, 'A profile'. Run inline, save nothing."
  5. Agent `brain-context-analyst`: the ask (a few sentences: what the user is working on, what they want to find out, the data and client; end with `Metrics:` and each measure the work will use), the workspace root, the project folder. A new project only: do not load the `brain-cite` skill for this.
  - Then the interview. Read nothing else until something calls for it.
- Any other request: a stage's page when you reach it.
- Existing project: read the `## Map` in its `CLAUDE.md`, its plan, its `project-log.md` and its `braincite.md` before the first question. No `braincite.md`: the `brain-cite` skill, before the first question. No `project-log.md`: nothing is logged yet; carry on.
- A follow-up to work agreed in this session (one more cut, a fix, a change to what was just built), or a small change at any time (a reworded bullet, a label, an added column, a layout): no interview. Write a one-row brief, say in a line the choices you took, and launch without waiting. Ask only what is a real decision for the user.
- A small change records nothing, bar a threshold it keeps (`references/recording.md`). A follow-up that changes a Choice: update the plan, say so. One that changes the goals or the deliverables is not a follow-up: interview. A change of grain to an existing table is a small change: ask only what the new grain leaves open.
- A new period of a rerun project (`Rerun: yes`), new inputs for a `Rerun: in place` one, or a change to one Choice that leaves goals and deliverables alone: no interview either. Read the map, plan and `project-log.md` yourself, state the period (or the change) in one line, and write one brief (`references/build.md`, "The brief"; its rows: `outputs/brief-special-cases.md`, "A new period"). Ask only when it is unclear what changed since last time.
- A `Rerun: no` project rebuilt on new (not corrected) data, or an `in place` one that starts handing something out each rebuild: ask first whether its Rerun changes (`outputs/plan-later.md`).

## Interview templates

How to steer the interview for one kind of work. A row matches: read its file before the first question and follow it. No row matches: `references/grill.md` alone.

| Kind of work | Template |
| --- | --- |
| A report, deck, dashboard or Excel hand-out: a new one, a change, a small edit | `references/interviews/deliverable.md` |

- A new template is one file in `references/interviews/`, added as a row here.

## Output templates

What the interview produces. Pick one; write it in that form.

| The interview was about | Produces | Template |
| --- | --- | --- |
| A new project | `plan.md`, the map and the interview's `project-log.md` rows | `references/outputs/project-plan.md` |
| A rescope, a changed Rerun, anything in a `Rerun: yes` project | The same files, changed | `references/outputs/plan-later.md` |
| A dashboard: a new one, or a change to its tabs, sections or filters | `PLAN.md` in the dashboard folder | `references/outputs/dashboard-plan.md` |
| Anything else: one request, in a project or not | A brief, shown in the conversation and not saved | `references/build.md`, "The brief" |
| A brief for a report, deck or dashboard, a big deck, or a rerun project | The same brief, with extra steps and rows | also `references/outputs/brief-special-cases.md` |

- A new project or dashboard gets both: its plan first, then a brief for the first thing to build.
- A new template is one file in `references/outputs/`, added as a row here.
