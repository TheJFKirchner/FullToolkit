# Changing a plan, and rerun projects

Read when a plan is rescoped, a project's Rerun changes, or the project is `Rerun: yes`. A new plan: `project-plan.md`.

## Rerun projects

  - `in place`: rebuilt when inputs arrive; nothing handed out per period. No `versions/`: figures live in the script's results block.
  - `yes`: each period's hand-outs are kept in `versions/`. Period, window and naming come from the project, never assumed monthly (`yes, every six months, trailing 12 months. Versions: YYYY-MM`). A rolling window is named by its last period. "A rerun project" in this skill means this value.
  - A run's dates go in its page's source note; an input file's, the map's `inputs/` row; never the project log.
- A rule overturned from a period on: only the Choice changes, as two short lines; the project log row it rests on stays.
  - `- since 2026-09: reversals shown as negative, because finance requires it (Priya Shah, 2026-11-26)`
  - `- until 2026-08: reversals left out`
- The lines above the table, in that order, each only once its file exists. A rerun project adds `- Latest version: <period>`, naming the newest.
- A working file copied into `versions/` each period: its row says `= latest version; rebuilt each period`. One `versions/` row, not one per version.
- A deck, report or dashboard filled from a script's output: its Refresh names the skill and page (`Refresh: the presentation skill, refresh-the-data.md`), never a path to the toolkit. A finalized report: `Refresh: reports/<name>/production-guide.md`, the steps file that `finalize-a-report.md` writes.

## Later

- New kind of output: add it to Making on the user's yes.
- Rescope: rewrite `plan.md` in place. New goals continue the numbering; never reuse one.
- A change of grain to an existing table is not a rescope: correct its map row and the Choices that name the old grain. No History line.
- Under `## History`, one dated line of a handful of words per change to goals or deliverables: `2027-02-03: goal 2 dropped; goal 4, by region (Ana)`. Never a paragraph. Nothing else goes in History: not "plan made", not a new Choice, not what was built. A new plan has no `## History` heading; add it with its first line.
- Then rewrite the map. A folder that leaves scope keeps its row as `Old since <date>: <what it held>, not maintained (<reason>)`. Never delete or move files, with one exception: a table or script the user had replaced (remove it and drop its map row). Match the `CLAUDE.md` title to the plan.
- A `Rerun: no` project rebuilt on new (not corrected) data: ask first whether it is now `in place` or `yes`. An `in place` one that starts handing something out each rebuild: whether it is now `yes`.
  - `in place`: set the Rerun line.
  - `yes`: copy the one-off's hand-outs into the first version folder, named by its last period, as `<name>-<period>.<ext>`; the working copies stay where they are. Set the Rerun line and the map's lines (Latest version, `versions/` row, `= latest version` on rows rebuilt each period).
  - `yes`, and a script holds its period as a fixed value: one brief row gives that script the period as an argument (`build.md`, "The brief"). Done when: run for the last period, its results block reads the same as before.
