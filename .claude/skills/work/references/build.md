# Build

Only after the user has confirmed the plan or brief.

You assign and check. Sub-agents read, write and run. You do not open scripts or data, and you do not write code, not even a one-line fix: a "one-line fix" goes to `builder-haiku`.

## Assigning

- No project (a file handed over): no index, no map row. Skip the index lines here and under "Done".
- In a project, first refresh its index: `python "<this skill>/scripts/project_index.py" "<project folder>"`, then read `index.md`. Every path you hand out comes from it, in full.
- Each row of the brief's table is one sub-agent. Rows that share nothing: launch them together, in one message. A row that waits on another: after it reports.
- Launch the builder the row names (`builder-haiku` or `builder-sonnet`).
- A rerun project (`Rerun: yes`) handing out a period's outputs: the brief's last row copies them into `versions/<period>/` (`outputs/brief.md`). Missing: add it before launching.

Each builder is told:

- The item and its "done when", word for word from the brief.
- What it may edit and where its outputs go, from the row, and the paths it should read first.
- The brief's Goal, Reads and Choices lines that bear on it, and for analysis the "Answers wanted" list, name by name, and the Metrics line.
- What page to follow:
  - A report, dashboard, dashboard text or deck: the full path of each reference page it needs (starting a deck needs `make-a-deck.md` and `add-a-slide.md`). Pages are in the skill's `references/` folder: `<skill folder>/references/<page>.md`. Never a page name alone, never the skill's text.
  - Anything else: `references/analytics.md` of this skill, by its absolute path.
  - A report, dashboard or deck whose row names a script to add to: both. Give it the script's last results block, word for word, so it can show the block is unchanged.
- What you already know about the data it reads, so it does not explore: each file's full path and columns (from `index.md`), and the values of each column the Choices cut by, with the period covered (from the plan or a lookup already made). Not known: one data lookup first (`grill.md`), not the builder's job.
- A new dashboard: its plan (`outputs/dashboard-plan.md`), word for word, to the row that makes it.
- The absolute paths of `braincite.md` and both wikis, when the brief's Wiki line names entries.
- The path of `project-log.md`, when there is one. A rerun project's new version: also, at most, the latest earlier `results.md`; never every past version.
- A rerun project's script: that it takes the period as an argument (`analytics.md`), and the period to run.

Never paste this conversation, a skill's text or file contents into a builder's instructions. Paths, not contents. Three exceptions: what the user signed off (a slide list, a dashboard plan, an answer), an answer a lookup gave you, in a line or two, and the columns and values of the data.

Do not restate the reply format; every builder already has it.

- A skill's own sign-off points (a report's answer, a deck's slide list, a dashboard's storyboard) stay with the user, in this conversation. The builder builds up to the point, reports, and continues when you pass on the user's answer.

## When a builder reports

- A report, deck or dashboard: the order the builder lists under `done:` against the sign-off. Different: send it back, or ask the user.
- `files:` and `ran:` against the row's "done when". Met: tick it off. Not met, or `not done:`: send it back to the same builder with what is missing, or take the decision to the user.
- `results:` is yours to read: it is what the script printed. Before recording anything, go down "Answers wanted": each name is in the block or has a `no figure:`. One missing: send it back to the same builder. Read the counts too: a total that is larger than the parts reported (two high-cost members overall, one reported) is a result nobody mentioned.
- A builder that added to a script: it pastes the block from after its change. Compare it with the one you gave it. Not pasted: ask for it. Different: the analysis was changed; send it back.
- `trap:` lines: every page on the brief's Metrics line has at least one. A page with none was not read: ask the same builder. Do not count traps.
- A value the brief's answers did not cover, printed by the builder and flagged under `concern:`: read it like any other answer.
- A new visual (not from the library): show it to the user and ask once whether to save it to the library. Yes: `design-librarian`.
- `concern:` lines go to the user at once, in one line each, before the next step. Not at the end.
- What was built differs from what the user signed off (fewer figures on a slide, a different chart): that is a question for the user, with what was built instead. Not a note.
- Something you need to know about what was built: one `reader`, one question. Do not open the file.
- `fact:` lines: you decide. The ones that are facts go in the session document. A line about how a skill, command or sub-agent of this toolkit behaves is not a fact: pass it to the user in one line as feedback on the toolkit.
- `finding:` lines: you decide. Builders over-return; the script is the record of the figures. Keep a line only when it answers a plan goal or would change what someone says or does, or the user said "note that". No cap. Keep the takeaway, not the list: "the average differs greatly between these two states" is a row; every state's average, or the script's p10, median, mean and p90, is not. One sentence with only the figures its point needs; its Source names the script and metric where the rest can be read. No script is written just to record something.
- A kept finding: would it still be true if the project were rerun next period on fresh data? Yes: `project-log.md`. No: the current version's `results.md` (`Rerun: in place` with no results log: tell the user, unless they ask to keep it). A rule the project applies is a Choice, not a finding.
- A finding that overturns a project log row: rewrite the row and the Choice resting on it, the Choice with since and until (`outputs/project-plan.md`).
- `built:` lines: the map row for that file, or its folder's row when the file is neither run nor handed out (`outputs/project-plan.md`, "Map").
- `decision:` lines: a Choices line, `- <choice>, because <reason>`, only when it changes what an output means or would apply again. A name, an order, a layout detail: drop it. One that changes what the user signed off: ask the user first.
- Results rows go in as they arrive. The project log, the map and Choices: once the row's "done when" is met, not every turn.
- `missing:` and `page ...:` lines: as the main instructions say. A `missing:` line that is a decision (the wiki's advice cannot be followed with this data; the wiki has no rule) goes to the user as a question, with what the builder did meanwhile.
- Something to look at (a deck, a report, a dashboard): give the user the path of the screenshot the builder reports, and pass on anything it said about how the result looks. Judging the look is the user's.
- A fix after the user has seen it: a new row, a builder again.

## Done

- Every row's "done when" is met and reported.
- The map has a row for each new thing that is run or handed out, and each new folder: what it is, a table's grain and its goal, ending `Refresh: <one command>` when it is rerun (the form is in `outputs/project-plan.md`, "Map"); the plan's Choices hold any working choice made along the way, with its reason.
- The project log holds every finding that stays true across versions, each row current. A row a rebuild or new period re-confirmed: only its Checked changes. A rerun project: the map's `Latest:` names this version.
- The index is refreshed (the command under "Assigning"). A script it prints under "no opening comment": a `builder-haiku` adds the line.
- Tell the user what was made and where, with the figures they asked for and where each comes from.
- Near the end of the session, the session document's Outcome.
