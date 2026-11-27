# Build

Only after the user has confirmed the plan or brief.

You assign and check. Sub-agents read, write and run. You do not open scripts or data or write code, not even a one-line fix (`builder-haiku` does that).

## Assigning

- No project (a file handed over): skip the index and map lines here and under "Done".
- In a project, first refresh its index: `python "<this skill>/scripts/project_index.py" "<project folder>"`, then read `index.md`. Every path you hand out comes from it, in full.
- Each row of the brief's table is one sub-agent, the builder it names (`builder-haiku` or `builder-sonnet`). Rows that share nothing: launch together, in one message. A row that waits on another: after it reports.
- A rerun project (`Rerun: yes`) handing out a period's outputs: the brief's last row copies them into `versions/<period>/` (`outputs/brief.md`). Missing: add it before launching.

Each builder is told:

- The item and its "done when", word for word from the brief.
- What it may edit and where its outputs go, from the row, and the paths it should read first.
- The brief's Goal, Reads and Choices lines that bear on it, and for analysis the "Answers wanted" list, name by name, and the Metrics line.
- What page to follow:
  - A report, dashboard, dashboard text or deck: the full path of each reference page it needs (starting a deck needs `make-a-deck.md` and `add-a-slide.md`): `<skill folder>/references/<page>.md`, never a page name alone or the skill's text.
  - Anything else: `references/analytics.md` of this skill, by its absolute path.
  - A report, dashboard or deck whose row names a script to add to: both. Give it the script's last results block, word for word, so it can show the block is unchanged.
- What you already know about the data it reads, so it does not explore: each file's full path and columns (from `index.md`), and the values of each column the Choices cut by, with the period covered (from the plan or a lookup already made). Not known: one data lookup first (`grill.md`).
- A new dashboard: its plan (`outputs/dashboard-plan.md`), word for word, to the row that makes it.
- The absolute paths of `braincite.md` and both wikis, when the brief's Wiki line names entries.
- The path of `project-log.md`, when there is one. A rerun project's new version: also, at most, the latest earlier `results.md`; never every past version.
- A rerun project's script: that it takes the period as an argument (`analytics.md`), and the period to run.

Paths, not contents: never paste this conversation, a skill's text or file contents. Three exceptions: what the user signed off (a slide list, a dashboard plan, an answer), a lookup's answer in a line or two, and the data's columns and values. Do not restate the reply format; builders have it.

- A skill's sign-off points (a report's answer, a deck's slide list, a dashboard's storyboard) stay with the user, here. The builder builds up to one, reports, and continues when you pass on the answer.

## When a builder reports

- A report, deck or dashboard: the order the builder lists under `done:` against the sign-off. Different: send it back, or ask the user.
- `files:` and `ran:` against the row's "done when". Met: tick it off. Not met, or `not done:`: back to the same builder with what is missing, or the decision to the user.
- `results:`, what the script printed: before recording anything, each name in "Answers wanted" is in the block or has a `no figure:`; one missing: back to the same builder. Read the counts too: a total larger than the parts reported (two high-cost members overall, one reported) is a result nobody mentioned.
- A builder that added to a script pastes the block from after its change: compare it with yours. Not pasted: ask. Different: the analysis was changed; send it back.
- `trap:` lines: every page on the brief's Metrics line has at least one. A page with none was not read: ask the same builder. Do not count traps.
- A value the brief did not cover, flagged under `concern:`: read it like any other answer.
- A new visual (not from the library): show the user and ask once whether to save it to the library; yes: `design-librarian`.
- `concern:` lines go to the user at once, one line each, before the next step.
- What was built differs from what the user signed off (fewer figures on a slide, a different chart): ask the user, saying what was built instead; not a note.
- Something to know about what was built: one `reader`, one question.
- `fact:` lines: facts go in the session document. One about how this toolkit's skills, commands or sub-agents behave is toolkit feedback for the user, in one line.
- **Volume is the failure.** Write only a takeaway (a log row), a change to what an output means (a Choice), or a usable asset created or reshaped (its map row). A small change (a reworded bullet, a label, a renamed or added column, a layout), even a later one to a script or data asset, records nothing: no Choice, no log row, no History line; one making a map row wrong (a total row added, a new grain) corrects only that row.
- **Proportion check** before writing: what is recorded against the size of the ask. A simple ask leaves a handful of rows. Not a cap; a larger project earns more. Choices and project log rows too.
- `finding:` lines: the script is the record of the figures. Keep one only when it answers a plan goal, would change what someone says or does, or the user said "note that" (already a row: tell them its number, add nothing). Lines per group, metric or combination (every state's average; p10, median, mean, p90) merge into the one or two takeaways the table supports, or none. One sentence with only the figures its point needs; its Source, the script and metric holding the rest.
- Kept: would it still be true if rerun next period on fresh data? Yes, and neither a figure nor about one past window: `project-log.md`. Otherwise: the current version's `results.md` (`in place` with no results log: tell the user, who may ask to keep it). A rule the project applies is a Choice.
- A rule overturned, data unchanged: only the Choice changes, with since and until; the project log row stays (`outputs/project-plan.md`).
- The same version rerun (`Rerun on <data>:`, `Rerun with <change>:`): one row, which findings hold and which not, at most two headline figures old to new; the rest in the hand-out. A row it replaces gets `See M (superseded).`
- `built:` lines: the map row for that file, or its folder's row when the file is neither run nor handed out (`outputs/project-plan.md`, "Map").
- `decision:` lines: a Choices line, `- <choice>, because <reason>`, only when it changes what an output means or would apply again; anything else is dropped. One that changes what the user signed off: ask first.
- Results rows go in as they arrive; a builder's project log rows, the map and Choices once the row's "done when" is met.
- `missing:` and `page ...:` lines: as the main instructions say. A `missing:` line that is a decision (the wiki's advice cannot be followed with this data; the wiki has no rule) goes to the user as a question, with what the builder did meanwhile.
- Something to look at: give the user the screenshot path the builder reports and anything it said about the look. Judging the look is the user's.
- A fix after the user has seen it: a new row, a builder again.

## Done

- Every row's "done when" is met and reported.
- The map has a row for each new thing that is run or handed out, and each new folder (the form: `outputs/project-plan.md`, "Map"). Choices hold the choices made along the way that change what an output means.
- Project log rows are current; one a rebuild or new period re-confirmed changes only its Checked. A rerun project: the map's `Latest:` names this version.
- The proportion check again: Choices and project log rows merged or cut in place. Results rows are append-only: checked before writing.
- The index is refreshed (the command under "Assigning"). A script it prints under "no opening comment": a `builder-haiku` adds the line.
- Tell the user what was made and where, with the figures they asked for and where each comes from.
- Near the end of the session, the session document's Outcome.
