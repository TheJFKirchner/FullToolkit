# Create a workflow

For the main conversation. You write `workflow.md`; a builder only proves it runs.

1. Read the project's map, `plan.md` and `index.md`. No other file.
2. Ask the `SKILL.md` "Interview" questions listed under 'At "Write one"', in one round. Skip what the plan and index already answer.
   - Needs are not asked again: draft them from the plan's Rerun line and the map's `inputs/` row; the user corrects them in the draft.
3. Draft `workflow.md` in the `SKILL.md` form. Show it. Wait for the user's yes.
4. On the yes, one message:
   - Write `workflow.md` in the project folder.
   - Edit the map: add `- Workflow: [workflow.md](workflow.md)` above the table.
   - One `builder-haiku`: run it once as `SKILL.md`, "Run one", for the period the project was last built on.
5. A step fails in that run: correct `workflow.md` and say what changed. A script that is wrong: `work-build`.

## Rules

- Every Run cell is a command a script's `run:` line in `index.md` gives, or a skill and its page. Never a command nobody has run.
- One row per thing run. Never one row per file written.
- Steps in the order they depend on each other. Two that share nothing still get an order.
- A check is one line: a printed block, a file present, a row count above zero, a check command that passes. Never "looks right".
- No figures, no findings, no Choices: those stay in the plan and what was built.
- A rerun project (`Rerun: yes`): the last step copies the hand-outs into `versions/<period>/`.
- Keep it to one screen. More than about ten steps: two workflows.
