---
name: work-build
description: The brief and the build. Opened when an interview ends, or for a request the main agent instructions say skips the interview. Shows the user the brief, then assigns each item to a builder sub-agent and checks what comes back.
---

# Work: brief and build

Brief -> yes -> build -> done. You assign and check; sub-agents read, write and run.

## Which brief

| You came from | Brief | Wait for yes |
| --- | --- | --- |
| An interview | Full | Yes |
| A follow-up or a small change | Short | No |
| A new period or new inputs, nothing else changing | None: `references/brief-rerun.md`, "A plain rerun" | No |
| A changed Choice or corrected inputs | Full; rows from `references/brief-rerun.md` | Yes |

- Short: ask only what is a real decision for the user.
- A follow-up that changes a Choice: update the plan, say so.
- A grain change: ask only what the new grain leaves open. Correct any Choice that names the old grain.
- A new period or a changed Choice: read the map, plan and `project-log.md`; state the period or the change in one line. Ask only when it is unclear what changed since last time.
- A Choice that changes from a period on: keep both lines, `since <period>` and `until <period>`.
- A `Rerun: no` project given new (not corrected) data, or an `in place` one that starts handing something out each rebuild: ask first whether its Rerun changes.

## 1. The brief

One request. Shown in the conversation; never saved. Each row becomes one sub-agent's instructions.

```markdown
## Brief: <the request, in a few words>

- Goal: <what we want, one or two sentences>
- For: <who uses it>. Done when: <how we know it worked>
- Reads: <data and files, by path>
- Wiki: <the `braincite.md` entries that bear on it, or none>
- Metrics: <analysis only: each measure or method the answers rest on, with its wiki page, or "no page: <the definition to be used>">
- Choices: <what the interview settled: periods, thresholds, assumptions; Open: <question>>
- Out of scope: <what this does not do>
- Answers wanted: <analysis only: one short name per figure the goals need, across every cut the Choices name>

| # | Item | Builder | Edits | Outputs to | Done when |
| --- | --- | --- | --- | --- | --- |
| 1 | Monthly paid-claims script | `builder-sonnet` | `analytics/monthly.py` | `exports/` | `python analytics/monthly.py` runs and writes `exports/monthly.xlsx` with one row per month; every answer wanted is in its results block |
| 2 | Rename the export's columns to the plan's wording | `builder-haiku` | `analytics/monthly.py` | `exports/` | The export's header row matches the list in Choices |

- Order: 1, then 2.
```

A rerun (a new period, new inputs, one changed Choice, corrected inputs): read `references/brief-rerun.md` first.

### Rules

- One item: one thing a sub-agent can finish alone. Split by purpose, not by step.
- Builder: a rebuild with no change expected, a copy, or one named value changed in a script is `builder-haiku`. Unsure: `builder-sonnet`.
- Edits: the one file or folder the item may change. Two items never edit the same file: make them one item, or give an order.
- Outputs to: the folder what it runs writes into. `-`: it writes nothing. A folder that does not exist yet: the builder creates it.
- Done when: something the builder can run or check and report. Never "looks right".
- Order: say which items wait on which.
- A plain sum, count or average by one column: the output works it out itself. Anything more (a ratio, growth against another period, two files joined): its own row with a script first.
- An output built from a project script: Edits also names that script, "add only". The builder adds any table shape a chart needs: no lookup about shapes first.
- A file handed over with no project: the output goes in the folder the session is open in, or where the user says. No map, `index.md`, logs or `braincite.md`. It grows into ongoing work: offer a project plan.
- Metrics: every measure and method the Answers wanted rest on, each with its page from `braincite.md`. No page: `no page` and the definition to be used; the user confirms it with the brief.
- Answers wanted: the goals crossed with the cuts.
  - Each goal's figure, for every population and every "with and without" the Choices name.
  - The counts behind them: how many, in which group, in each period.
  - Each gets a short name (`trend_east_no_hcc`, `hcc_count_west_current`); the script prints it under that name.
  - A group the Choices single out (a new division, an excluded block, a group shown separately) is a population with its own answers.
  - Each count an interview lookup found that is a takeaway.
  - A cut the Choices name with no answer listed: a gap in the brief.

### Short brief

- The one row, and a line of the choices you took.
- The other lines only where they differ from the plan.
- Anything more the builder needs: under the table as "Notes", so the user sees what the builder gets.

## 2. The build: three messages

1. On the yes, ONE message: write `plan.md`, `project-log.md`, the map and the session document, whichever are due; launch every builder that waits on nothing.
2. Builders reported, ONE message: edit the map (a new folder or a key file only), the session document, and `plan.md` (a Choice changed, or a Notes line is due).
3. Reply to the user.

- Never run the project index yourself: the builder that changed files refreshes it.

### Each builder is told

- The item and its "done when", word for word.
- What it may edit, where outputs go, the paths to read first: from the project's `index.md`, or the profile for a new project.
- The Goal, Choices and "Answers wanted" that bear on it.
- The skill it uses, by name (`reports`, `presentation`, `dashboard`, `design-plus`, `excel-work`). Never how to build it: the builder reads the skill's reference pages itself.
- Its data: each file's path and columns, and the values of each column the Choices cut by.
- The path of `project-log.md`, when there is one (one written in the same message counts).
- A rerun project: the period to run.
- Paths, not contents. Exceptions: what the user signed off, a lookup's answer in a line, the data's columns and values.
- Never the reply format: the builder has it.

### When a builder reports

- `files:` against "done when". Not met, or `not done:`: the same builder, with what is missing.
- A script, data asset, report, deck or dashboard built, or its steps or settings changed, and no `refresh-steps.md` in `files:`: ask the same builder.
- `answers:` covers every "Answers wanted" name, or lists `no figure:`. Neither: ask the same builder.
- `concern:`: to the user at once, one line each.
- Built differs from what was signed off: ask the user.
- `missing:` that is a decision: to the user as a question, with what the builder did meanwhile.
- `index:` with a volume warning: tell the user, then merge or cut project log rows.

## Done

- Every row's "done when" met.
- Tell the user what was made and where, with the figures asked for and where each comes from.
- A really large change (a goal, the method, a deliverable): optionally offer a project wiki update, `references/project-update.md`.
