# Build

Only after the user's yes. You assign and check; sub-agents read, write and run.

## Three messages

Every message you send re-reads the whole conversation, so a build is three messages, not ten.

1. **On the yes: ONE message, all of these tool calls together.**
   - Write `plan.md`
   - Write `project-log.md`
   - Write the project's `CLAUDE.md` (the map)
   - Write the session document
   - Agent: every builder that waits on nothing
2. **When the builders have reported: ONE message, all of these together.**
   - Edit the map rows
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

Learned about the data: project log. Decided: a Choice. Made: a map row. Takeaways and figures: told to the user, recorded nowhere.

- Proportion check first: a simple ask leaves a handful of rows.
- A small change (a reworded bullet, a label, a column, a layout) records nothing. One that makes a map row wrong: correct that row.
- The `results:` block: give the user the takeaways in your reply. They live in what was built; write none down. "Note that", or nothing was built that shows the answer: one line in the plan's `## Notes` (`recording.md`).
- `decision:`: a Choice only when it changes what an output means or would apply again. Changes what the user signed off: ask first.
- `built:`: its map row, as given.
- `fact:`: the session document.
- A rerun, corrected data or a changed setting: tell the user which headline figures moved, old to new; record nothing. An overturned rule: `recording.md` first.

## Done

- Every row's "done when" met.
- Tell the user what was made and where, with the figures asked for and where each comes from.
- End of session: the session document's Summary.
- A report the user calls final: `builder-sonnet` with the reports skill's `finalize-a-report.md`.
