---
name: work
description: Use for any work request - a new work item or project, or work on an existing one ("new project", "let's work on X", "can we look at ...", "build a script that ...", "start over on the scope"). Interviews the user, writes the plan or brief the interview produces, then assigns the build to sub-agents by complexity. Not for a small change to an existing report, dashboard or deck; that goes straight to its skill.
---

# Work

Interview -> plan -> build -> done.

The main conversation plans and assigns; sub-agents read and build. Nothing is built until the user confirms the plan.

| Stage | What happens | Read |
| --- | --- | --- |
| Interview | Grill the user until the work is agreed | `references/grill.md` |
| Plan | Draft what the interview produced, from an output template, and show it; files are written once the user confirms | The template's file, below |
| Build | Hand each item of the plan to a sub-agent | `references/build.md` |
| Done | Learned: project log or results log. Decided: a Choice. Made: a map row. Then the session document's Summary | `references/build.md`, "Recording" and "Done" |

- Existing project: read the `## Map` in its `CLAUDE.md`, its plan, its `project-log.md` and its `braincite.md` before the first question.
- Read a stage's page when you reach it, not before.
- A follow-up to work agreed in this session (one more cut, a fix, a change to what was just built), or a small change at any time (a reworded bullet, a label, an added column, a layout): no interview. Write a one-row brief, say in a line the choices you took, and launch without waiting. Ask only what is a real decision for the user.
- A small change records nothing, bar a threshold it keeps (`references/build.md`). A follow-up that changes a Choice: update the plan, say so. One that changes the goals or the deliverables is not a follow-up: interview. A change of grain to an existing table is a small change: ask only what the new grain leaves open.
- A new period of a rerun project (`Rerun: yes`), new inputs for a `Rerun: in place` one, or a change to one Choice that leaves goals and deliverables alone: no interview either. Read the map, plan, `project-log.md` and the latest `results.md` yourself, state the period (or the change) in one line, and write one brief (`outputs/brief.md`, "A new period"). Ask only when it is unclear what changed since last time.
- A `Rerun: no` project rebuilt on new (not corrected) data, or an `in place` one that starts handing something out each rebuild: ask first whether its Rerun changes (`outputs/project-plan.md`, "Later").

## Interview templates

How to steer the interview for one kind of work. A row matches: read its file before the first question and follow it. No row matches: `references/grill.md` alone.

| Kind of work | Template |
| --- | --- |

- A new template is one file in `references/interviews/`, added as a row here.

## Output templates

What the interview produces. Pick one; write it in that form.

| The interview was about | Produces | Template |
| --- | --- | --- |
| A new project, or a rescope of one | `plan.md`, the map and the interview's `project-log.md` rows | `references/outputs/project-plan.md` |
| A dashboard: a new one, or a change to its tabs, sections or filters | `PLAN.md` in the dashboard folder | `references/outputs/dashboard-plan.md` |
| Anything else: one request, in a project or not | A brief, shown in the conversation and not saved | `references/outputs/brief.md` |

- A new project or dashboard gets both: its plan first, then a brief for the first thing to build.
- A new template is one file in `references/outputs/`, added as a row here.
