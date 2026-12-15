# Refresh steps

`refresh-steps.md` says how to run a thing again. One at the project's top level: its data, then its scripts. One in every report, deck and dashboard folder: what that output needs after the data is refreshed.

## The file

```markdown
# Refresh steps: <name>

- Supply: <what a person provides each run: a file and where it goes, the period or version>
- Settings: <each named value, where it is set, what it is now; or none>
- First: <what is rerun before this, linked to its refresh steps; or none>

1. <what the step does>: `<command>`, from `<folder>`. Writes <what>.
2. Set `"version"` and the `"period"` setting in `report.json` to the period.
3. ...

- Updates: <what a rerun changes>
- Stays: <what it never changes: hand-written words, earlier versions>
```

- One screen at most. Commands exactly as run. No figures, no findings.
- A step is one of two things: a command, or one named value to set in a named file. Whoever runs the steps does both.
- "By hand:" starts a step only a person can do: a file to supply, a sign-off. Never a value a worker can set.
- Never "open it and look". The look is the thing's check command.
- A version (a period, a "data as of" value) is a Supply value. Setting it is a step: a value in the output's map.
- Commentary the agent writes is its own step, "Regenerate the commentary", after the steps that refresh what it reads.
- A check only where the command does not show it worked: end the step `Check: <what to look at>`.
- A file never lists what is run after it. The First lines and the project's map give the order.
- The top-level file: one numbered list per purpose, in the order they depend on each other. The data comes first: `python pipeline/refresh.py`, one step for all of it. Its Supply names each file or date the refresh needs.
- An output that reads the project's data: its First line links the top-level file. Its own steps never refresh the data.
- A dashboard shows new data by itself. Its steps are only what is left: commentary, a version, a check.
- A rerun project's deliverable: the last step copies what is handed out into `versions/<period>/`.

## Writing one

- Written at the first build, by whoever builds the thing.
- A change that alters a step, a setting or what is supplied: correct the file in the same change.

## Running one

- The steps in order, as written, with the Supply values your job gives.
- Stop at the first step that fails. Report what it printed. Change nothing more.
- Stop before "Regenerate the commentary" and before a "By hand:" step. Say which step you stopped at.
- A step that no longer fits the project (a script renamed, a folder gone): stop and say so. Do not work round it.
- Your reply: one line per step.
