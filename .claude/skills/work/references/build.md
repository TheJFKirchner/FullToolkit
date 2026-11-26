# Build

Only after the user has confirmed the plan or brief.

You assign and check. Sub-agents read, write and run. You do not open scripts or data, and you do not write code, not even a one-line fix: a "one-line fix" goes to `builder-haiku`.

## Assigning

- Each row of the brief's table is one sub-agent. Rows that share nothing: launch them together, in one message. A row that waits on another: after it reports.
- Launch the builder the row names (`builder-haiku` or `builder-sonnet`).

Each builder is told:

- The item and its "done when", word for word from the brief.
- The folder or file it may write in, and the paths it should read first.
- The brief's Goal, Reads and Choices lines that bear on it.
- What page to follow:
  - A report, dashboard, dashboard text or deck: that skill's path and the reference pages it needs, by name (starting a deck needs `make-a-deck.md` and `add-a-slide.md`). Never the skill's text.
  - Anything else: `references/analytics.md` of this skill, by its absolute path.
- The absolute paths of `braincite.md` and both wikis, when the brief's Wiki line names entries.

Never paste this conversation, a skill's text or file contents into a builder's instructions. Paths, not contents. Two exceptions: what the user signed off (a slide list, an answer), and an answer a lookup gave you, in a line or two.

Do not restate the reply format; every builder already has it.

- A skill's own sign-off points (a report's answer, a deck's slide list, a dashboard's storyboard) stay with the user, in this conversation. The builder builds up to the point, reports, and continues when you pass on the user's answer.

## When a builder reports

- `files:` and `ran:` against the row's "done when". Met: tick it off. Not met, or `not done:`: send it back to the same builder with what is missing, or take the decision to the user.
- Something you need to know about what was built: one `reader`, one question. Do not open the file.
- `fact:` lines: you decide. The ones that are facts go in the session document. A line about how a skill, command or sub-agent of this toolkit behaves is not a fact: pass it to the user in one line as feedback on the toolkit.
- `finding:` lines: you decide. The ones that bear on a plan goal and have a source go in `findings.md`.
- `missing:` and `page ...:` lines: as the main instructions say. A `missing:` line that is a decision (the wiki's advice cannot be followed with this data; the wiki has no rule) goes to the user as a question, with what the builder did meanwhile.
- Something to look at (a deck, a report, a dashboard): give the user the path of the screenshot the builder reports, and pass on anything it said about how the result looks. Judging the look is the user's.
- A fix after the user has seen it: a new row, a builder again.

## Done

- Every row's "done when" is met and reported.
- The map has a row for each new file or folder, its "Holds" cell ending `Refresh: <one command>` when it is rerun (the form is in `outputs/project-plan.md`, "Map"); the plan's Choices hold any working choice made along the way.
- Tell the user what was made and where, with the figures they asked for and where each comes from.
- Near the end of the session, the session document's Outcome.
