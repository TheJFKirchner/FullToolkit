---
name: workflow
description: A project's workflow document (workflow.md) - the steps that run the project again, in order, each with its command and a check. Use to run a project's workflow ("run the monthly", "refresh it for October", "run the workflow"), or to write one when a project is finished and will be run again. Not for building the scripts or outputs themselves; that is the work-grill skill.
---

# Workflow

A workflow is one document, `workflow.md`, in the project folder. It is written once and read on every run. The map links it: `- Workflow: [workflow.md](workflow.md)`.

## The document

```markdown
# Workflow: monthly claims refresh

Rebuilds the monthly tables, report and deck for one period. Run when the month's claims file arrives.

## Needs
- Period: the month to run, as `2026-09`
- `claims.csv` for that month, saved over `inputs/claims.csv`

## Steps
| # | Step | Run | Writes | Check |
| --- | --- | --- | --- | --- |
| 1 | Monthly tables | `python analytics/monthly.py --period <period>` | `data/paid_by_month.csv` | Its results block prints; the last month is `<period>` |
| 2 | Report | the reports skill, `rerun-with-new-data.md`, on `reports/claims-review/` | The report page | Its check passes |
| 3 | Copy the hand-outs | Copy the report page into `versions/<period>/` | `versions/<period>/` | The file is there |

## Hand out
- The report page, to the claims team
```

- Needs: everything a person supplies each run. Nothing else is asked.
- Run: a command, run from the project folder unless the cell names another, or a skill and its page. `<name>` stands for a Needs value.
- Check: what shows the step worked, seen without opening the output.
- A second workflow in one project: `workflow-<name>.md`, its own map line.

## Run one

No interview. No other page is read.

1. Read the project's `workflow.md`.
2. Ask for each Needs value the request did not give. One message.
3. One `builder-haiku` (`builder-sonnet` when a step names a skill page): the project folder, the path of `workflow.md`, the Needs values. Told: run the steps in order; after each, its check; stop at the first check that fails; reply one line per step, then the results block of each script run.
4. A failed check: tell the user the step, and what it printed. Never skip a step or carry on past it.
5. Tell the user: the steps run, what is ready to hand out and where, and the headline figures that moved. Record nothing.

- A step that no longer matches the project (a script renamed, a folder gone): stop, say so, and fix `workflow.md` on the user's yes.

## Write one

When a project is finished and will be run again, or the user asks. Read `references/create-a-workflow.md`.

## Interview

Two groups. The document itself is written with the second, once the first build is done ("Write one").

Before the build, inside the work interview, as soon as the work is to be run again. Only these two:

- What the person supplies each run (Needs).
- A step done by hand today: left by hand (a Needs line), or a script first (that is `work-grill`).

At "Write one", never before the build:

- What sets off a run, and how often.
- The steps, in order. Propose them from the project's `index.md` (each script's `run:`) and the plan; the user corrects.
- What shows each step worked.
- What is handed out, and to whom.
