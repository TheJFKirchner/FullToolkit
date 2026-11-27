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
| Done | Map and plan match what exists; findings recorded; the session document's Outcome written | `references/build.md`, "Done" |

- Existing project: read the `## Map` in its `CLAUDE.md`, its plan and its `braincite.md` before the first question.
- Read a stage's page when you reach it, not before.
- A follow-up to work already agreed in this session (one more cut of the same analysis, a fix, a change to what was just built) is not a new interview. Write a one-row brief, say in a line the choices you took, and launch without waiting. Ask only what is a real decision for the user. If it changes a Choice in the plan, update the plan and say so. If it changes the goals or the deliverables, it is not a follow-up: interview.

## Interview templates

How to steer the interview for one kind of work. A row matches: read its file before the first question and follow it. No row matches: `references/grill.md` alone.

| Kind of work | Template |
| --- | --- |

- A new template is one file in `references/interviews/`, added as a row here.

## Output templates

What the interview produces. Pick one; write it in that form.

| The interview was about | Produces | Template |
| --- | --- | --- |
| A new project, or a rescope of one | `plan.md` in the project folder, and the project's map | `references/outputs/project-plan.md` |
| A dashboard: a new one, or a change to its tabs, sections or filters | `PLAN.md` in the dashboard folder | `references/outputs/dashboard-plan.md` |
| Anything else: one request, in a project or not | A brief, shown in the conversation and not saved | `references/outputs/brief.md` |

- A new project gets both: the project plan first, then a brief for the first thing to build.
- A dashboard gets both: its plan, then a brief to build it.
- A new template is one file in `references/outputs/`, added as a row here.
