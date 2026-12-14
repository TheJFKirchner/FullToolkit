---
name: work-build
description: The run plan and the build. Opened when an interview ends, or for a change to a saved brief. Shows the user exactly what will be done, in what order and by which worker, waits for yes, then sends each step out and checks what comes back.
---

# Work: run plan and build

Brief -> run plan -> yes -> build -> done. You assign and check. Workers read, write and run.

## Where you came from

| You have | Do |
| --- | --- |
| Tier 2, anything new: a brief the interview just settled | Show the brief and its run plan. Wait for yes. Save the brief |
| Tier 1, a change to a saved brief | Add an Updates line to that brief. Show a short run plan. Wait for yes |
| A new period or new inputs, nothing else changing | `references/brief-rerun.md`, "A plain rerun". No run plan |

Tier 0, a tiny change, never comes here: the main agent instructions send it straight to a builder.

## The brief

What we want. Written when the interview ends.

```markdown
# Brief: <the request, in a few words>

- Date: <YYYY-MM-DD>
- Goal: <what we want, one or two sentences>
- For: <who uses it>. Done when: <how we know it worked>
- Reads: <data and files, by path>
- Wiki: <the `braincite.md` entries that bear on it, or none>
- Metrics: <analysis only: each measure, with its wiki page, or "no page: <the definition>">
- Choices: <what the interview settled; Open: <question>>
- Out of scope: <what this does not do>
- Answers wanted: <analysis only: one short name per figure the goals need>

## Run plan

<the table below, as approved>

## Updates

- <YYYY-MM-DD>: <what changed, one line>
```

- Saved on the yes, as `docs/<YYYY-MM-DD>-<short-name>.md` in the project. The project's `index.md` lists it.
- `## Updates` appears with its first line. A tier 1 change adds one line there, and corrects the brief above it when a Choice changed.
- To find a brief later: the project's `docs/` folder.
- A file handed over with no project: show the brief, save nothing.
- Answers wanted: each goal's figure, for every group and every "with and without" the Choices name, and the counts behind them.
- Metrics: every measure the answers rest on, with its page from `braincite.md`. No page: the definition, which the user confirms with the brief.

## The run plan

What will actually be done. Shown under the brief. One yes covers both.

```markdown
| # | Step | Worker | Changes | Runs and checks | Done when |
| --- | --- | --- | --- | --- | --- |
| 1 | Monthly paid-claims script | `builder-sonnet` | `analytics/monthly.py` | The script, once | It writes `exports/monthly.xlsx`, one row per month; every answer wanted is printed |
| 2 | Add the trend section to the report | `builder-sonnet` | `reports/claims-review/` | Check: one piece | The section is on the page after S2 |

- Order: 1, then 2.
```

- One step: one thing a worker can finish alone. Split by purpose.
- Worker: `builder-sonnet`.
- Changes: the one file or folder the step may change. Two steps never change the same file: make them one step, or give an order.
- Runs and checks: everything the worker will run, so the user sees it before saying yes. A report, deck or dashboard gets a check level, and a picture only when one is due: the main agent instructions, "What a builder is sent". A refresh or a full check is its own line in the plan, so the yes covers it.
- Done when: something the worker can run or check and report. Never "looks right".
- A plain sum or count by one column: the output works it out. Anything more (a ratio, growth, two files joined): its own step, with a script first.
- An output built from a project script: its step may also add to that script, "add only".

## A change to a saved brief

- A changed Choice: correct `plan.md` and the brief, and say so.
- A Choice that changes from a period on: keep both lines, `since <period>` and `until <period>`.
- New data for a project whose plan says `Rerun: no`: ask first whether its Rerun changes.
- Corrected inputs, or a changed Choice on a project that is rerun: steps from `references/brief-rerun.md`.

## The build

1. On the yes, ONE message: save the brief; write `plan.md`, `project-log.md`, the map and the session document, whichever are due; launch the first step's worker.
2. A worker reports: one line to the user, then the next step's worker. One worker at a time on a project.
3. All reported, ONE message: the map (a new folder or a key file only), the session document, `plan.md` when a Choice changed.
4. Reply to the user.

- Each worker is sent the handoff form in the main agent instructions, and nothing else.
- Never run the project index yourself: the worker that changed files refreshes it.

### When a worker reports

- `files:` against "done when". Not met, or `not done:`: the same worker, with what is missing.
- A script, report, deck or dashboard built, or its steps changed, and no `refresh-steps.md` in `files:`: ask the same worker.
- `answers:` covers every "Answers wanted" name, or lists `no figure:`. Neither: ask the same worker.
- `concern:`: to the user at once, one line each.
- Built differs from what was approved: ask the user.
- `missing:` that is a decision: to the user as a question, with what the worker did meanwhile.
- `index:` with a volume warning: tell the user, then merge or cut project log rows.

## Done

- Every step's "done when" met.
- Tell the user what was made and where, with the figures asked for and where each comes from. Keep it short.
- A really large change (a goal, the method, a deliverable): optionally offer a project update, below.

## A project update

Optional. A line for the project's wiki page.

1. Draft one sentence per change: what changed, and why.
   - Right: "After executive feedback, removed the regional cut and raised the threshold to 15%."
   - Wrong: "Built a bar chart." "Trend was 9.4%."
2. Show the draft. The user keeps, edits or drops each line.
3. On yes: under `## Project update` in the session document, `- YYYY-MM-DD: <the sentence>`. No page or topic.
