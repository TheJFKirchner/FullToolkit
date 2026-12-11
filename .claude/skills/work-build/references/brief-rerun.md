# A rerun

## A plain rerun

A new period or new inputs, and nothing else changes. No brief, no yes.

1. Read the map and each `refresh-steps.md` it links: the top-level one, then each deliverable's.
2. Ask for each Supply value the request did not give. One message.
3. One `builder-haiku` per file, in the order the First lines give (`builder-sonnet` when a step names a skill page). Files that share nothing run together.
   - Each gets: the project folder, the file's path, the Supply values, the path of `project-log.md`.
   - Told: run the steps in order; stop at the first that fails; stop before a commentary step; reply one line per step, then each script's results block.
4. A commentary step is yours: the `commentary` skill, "Regenerate", for the new version. Then the same builder runs the rest.
5. A step failed: tell the user the step and what it printed. Never skip it or carry on past it.
6. A step that no longer matches the project (a script renamed, a folder gone): stop and say so. On the user's yes, the builder corrects `refresh-steps.md`.
7. Tell the user: the steps run, what is ready and where, the headline figures that moved.

The builder that runs the scripts also:

- Reports on each project log row with a Checked date: `checked: P2 holds`, or what it found.
- An `in place` project: notes the old table's totals before rebuilding and gives them beside the new.

No `refresh-steps.md`: a full brief, "A changed Choice or corrected inputs" below, with one more row that writes the file.

## A changed Choice or corrected inputs

A full brief (`SKILL.md`, "The brief"). The change goes above the table.

Rows, in order:

- The row that changes the script, or the output the Choice touches.
- One row per `refresh-steps.md` that the change reaches, in the order the First lines give.
- A row whose change alters a step or a setting also corrects its `refresh-steps.md`.

The row that runs the scripts also:

- Reports on each project log row with a Checked date.
- Corrected inputs for a rerun project: runs each delivered period, the latest last, and reports whether its headline figure moved.

## Handing out a period

- The last step of a deliverable's refresh steps copies each file handed out (the report page, the deck, Excel exports) into `versions/<period>/`.
- The same version rerun, or a small change to the latest version's page: overwrite that version's copies.
- An earlier version's copies are never changed.
