# Brief and build

The brief: before the user's yes. The build: only after it. You assign and check; sub-agents read, write and run.

## The brief

For one request. Shown in the conversation for the user to confirm; not saved as a file. Each row of its table becomes one sub-agent's instructions.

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

Read `outputs/brief-special-cases.md` first when the request is any of:

- A report, deck or dashboard.
- A deck of more than 10 slides, or changes to several slides.
- A rerun project: a period's hand-outs, a new period, new inputs, one changed Choice.

### Brief rules

- **One item = one thing a sub-agent can finish alone.** Split by purpose, not by step.
- **Builder, by how hard the item is:**
  - `builder-haiku`: the answer is known and only needs doing. A rename, a reformat, the same edit across files, a one-line fix, "run this and report the figures".
  - `builder-sonnet`: it needs judgement across several steps. A new script, a data asset, a report or dashboard section.
  - A rebuild with no change expected, a copy, or a change to one named value in a script: `builder-haiku`.
  - Unsure: `builder-sonnet`.
- **Edits:** the one file or folder the item may change.
- **Outputs to:** the folder what it runs writes into.
  - `exports/`: files handed to people.
  - `data/`: tables something else reads.
  - `-`: it writes nothing.
  - A folder named in either that does not exist yet: the builder's to create.
- Two items never edit the same file; if they would, make them one item or give an order.
- **Answers wanted:** the goals crossed with the cuts.
  - Each goal's figure, for every population and every "with and without" the Choices name.
  - The counts behind them: how many, in which group, in each period.
  - Each gets a short name (`trend_east_no_hcc`, `hcc_count_west_current`); the script prints it under that name.
  - A cut the Choices name with no answer listed: a gap in the brief.
  - A group the Choices single out is a population with its own answers: a new division, an excluded block, a group shown separately.
  - Each count an interview lookup found that is a takeaway (`grill.md`).
- **Metrics:** every measure and method the Answers wanted rest on, each with its page from `braincite.md`.
  - Not covered by `braincite.md`: run `brain-cite` for it before showing the brief.
  - No page: write `no page` and the definition to be used; the user confirms it with the brief.
- **Done when:** something the builder can run or check and report back, never "looks right".
- **Order:** items that share nothing run together; say which wait on which.
- A request that changes the goals or the deliverables also updates `plan.md` (`outputs/plan-later.md`, "Later").

### Short form: a follow-up or small change

- The one row and a line of the choices you took.
- The other lines only where they differ from the plan.
- The row's "Done when" goes to the builder word for word.
- Anything more the builder needs: listed under the table as "Notes", so the user sees what the builder gets.

## The build: three messages

Every message you send re-reads the whole conversation, so a build is three messages, not ten.

1. **On the yes: ONE message, all of these tool calls together.**
   - Write `plan.md`
   - Write `project-log.md`
   - Write the project's `CLAUDE.md` (the map)
   - Write the session document
   - Agent: every builder that waits on nothing
2. **When the builders have reported: ONE message, all of these together.**
   - Edit the map, only for a new folder or a key file
   - Edit the session document
   - Edit `plan.md`, only if a Choice changed or a Notes line is due
3. **Reply to the user.**

- Writing one file, waiting, then writing the next is the failure. So is launching the builder in a message of its own.
- Never run the project index yourself: the builder that changed files refreshes it and reports what it printed.

## Each builder is told

- The item and its "done when", from the brief.
- What it may edit, where outputs go, the paths to read first. Paths come from the project's `index.md` (existing project) or the profile (new project).
- The Goal, Choices and "Answers wanted" that bear on it.
- The page to follow, by full path: a skill's reference page, or this skill's `references/analytics.md`.
- What is known about its data: each file's path and columns, and the values of each column the Choices cut by.
- The paths of `braincite.md` and both wikis, when the work rests on a definition or method. It reads the entries it needs; you do not.
- The path of `project-log.md`, when there is one (the one you are writing in the same message counts).
- Its test budget, when it must test or measure: the quick check, how many full runs, stop after the last.
- A rerun project: the script takes the period as an argument; the period to run.

Paths, not contents. Never paste a skill's text or a file. Exceptions: what the user signed off, a lookup's answer in a line, the data's columns and values. Do not restate the reply format.

- A skill's sign-off points stay with the user: the builder builds up to one and reports.
- Rows of a brief that share no file: launched together.
- A rerun project handing out a period: a last row copies the hand-outs into `versions/<period>/`.

## When a builder reports

- `files:` against "done when". Not met or `not done:`: the same builder, with what is missing.
- `answers:` says every "Answers wanted" name is printed, or lists `no figure:`. Neither: ask the same builder.
- `concern:` lines: to the user at once, one line each.
- Built differs from what was signed off: ask the user.
- `missing:` that is a decision: to the user as a question, with what the builder did meanwhile.
- `page <name>:` lines: `braincite.md` feedback (main instructions).
- `index:` line with a volume warning: tell the user, then merge or cut project log rows.
- A new visual not from the library: ask once whether to save it; yes: `design-librarian`.
- Something to know about what was built: one `reader`, one question.

## Recording

Learned about the data: project log. Decided: a Choice. Made: nothing, `index.md` has it; a new folder or a key file: a map row. Takeaways and figures: told to the user; the ones that answer the ask are session Findings lines; nowhere in the project.

- Proportion check first: a simple ask leaves a handful of rows.
- A small change (a reworded bullet, a label, a column, a layout) records nothing. One that makes a map row wrong: correct that row.
- The `results:` block: give the user the takeaways in your reply. They live in what was built; the ones that answer the ask go in the session document's Findings, nowhere in the project. "Note that", or nothing was built that shows the answer: one line in the plan's `## Notes` (`recording.md`).
- `decision:`: a Choice only when it changes what an output means or would apply again. Changes what the user signed off: ask first.
- `built:`: no map row. A new folder or a key file: its row (`outputs/project-plan.md`, "Map").
- `fact:`: the session document.
- A rerun, corrected data or a changed setting: tell the user which headline figures moved, old to new; record nothing. An overturned rule: `recording.md` first.

## Done

- Every row's "done when" met.
- Tell the user what was made and where, with the figures asked for and where each comes from.
- A project that will be run again and has no `workflow.md`: offer one (the `workflow` skill).
- End of session: the session document's Summary.
- A report the user calls final: `builder-sonnet` with the reports skill's `finalize-a-report.md`.
