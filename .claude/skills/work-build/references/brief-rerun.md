# A rerun

## A plain rerun

A new period or new inputs, and nothing else changes. No brief, no yes.

1. Read the map and each `refresh-steps.md` it links: the top-level one, then each deliverable's.
2. Ask for each Supply value the request did not give. One message.
3. One `builder-sonnet` per file, one at a time, in the order the First lines give.
   - Its handoff: the Job is "run the steps in `<the file's path>`"; Notes carry the Supply values; Read names `project-log.md`.
   - The top-level file refreshes the data, once, for every deliverable. No deliverable's steps refresh it again.
   - It stops at a step that fails, and before a commentary step.
4. A commentary step is yours: the `commentary` skill's `references/steps.md`, "Regenerate", for the new version. Then the same builder runs the rest.
5. A step failed: tell the user the step and what it printed. Never skip it or carry on past it.
6. A step that no longer matches the project (a script renamed, a folder gone): stop and say so. On the user's yes, the builder corrects `refresh-steps.md`.
7. Tell the user: the steps run, and what is ready and where.

The builder that runs the scripts also:

- Reports on each project log row with a Checked date: `checked: P2 holds`, or what it found.

No `refresh-steps.md`: a run plan, "A changed Choice or corrected inputs" below, with one more step that writes the file.

## A changed Choice or corrected inputs

Tier 1: an Updates line in the saved brief, and its steps (`SKILL.md`). The change goes above them.

Steps, in order:

- The step that changes the script, or the output the Choice touches.
- One step per `refresh-steps.md` that the change reaches, in the order the First lines give.
- A step whose change alters a step or a setting also corrects its `refresh-steps.md`.

The step that runs the scripts also:

- Reports on each project log row with a Checked date.
- Corrected inputs for a rerun project: runs each delivered period, the latest last.

## Keeping a final

- A final: a copy of what an item hands out, in the project's `versions/<name>/`. `<name>` is the period, unless the user gives another.
- Made only by the keep command, never by a rerun. The panel's "Keep as final" button runs it; so do you, on the user's yes.
- After a rerun of a registered item, ask once: "Keep this as the final for `<period>`?"
- Yes: `python control-panel/keep.py "register/<project>/<item id>/item.json"`, from the workspace root. `--name "<name>"` for another name; `--file "<file name>"` for one file of several; `--note "<the user's words>"`.
- It says that name is already kept: tell the user. Replace only on their yes: `--replace`.
- An item not registered has no final: offer to register it.
