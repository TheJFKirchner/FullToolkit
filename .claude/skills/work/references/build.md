# Build

Only after the user has confirmed what the interview agreed.

## What builds it

- A report, dashboard, dashboard text or deck: load that skill (the "Output templates" table) and follow it. Its own gates stay with the user.
- Anything else (a script, a data pull, a data asset, a general analysis): the rules below.

## No skill fits

- Files go where the project layout in the workspace `CLAUDE.md` says. No new folder names unless the user asked.
- Scripts split by purpose, as the Scripts rule in the workspace `CLAUDE.md` says. Agree the split before writing; it is a Choices line in the plan.
- Each script starts with a short comment: what it is for, what it reads, what it writes, how to run it.
- Paths inside a script are relative to the project folder, never one person's computer.
- Every number handed out comes from a script that can be run again. No figures typed in by hand.
- Run what you built and read its output before saying it is done.
- Add or update the map row for each new file or folder, ending `Refresh: <one command>` when it will be run again.
- Leave nothing behind: no scratch files, saved query results, intermediate tables or empty folders.

## Who builds

| Work | Builder |
| --- | --- |
| A few edits, or anything needing the user's eye as it goes | This conversation |
| Several steps that need judgement: a script, a data asset, a report section | `builder-sonnet` |
| Mechanical, with a known answer: a rename, a reformat, the same edit across files, "run this and report" | `builder-haiku` |

- Parts that share no file may go to builders at the same time. Two parts touching one file: one builder, or one after the other.

A builder's brief holds:

- The goal, in a sentence or two, and what done looks like.
- The folder it may write in, and the files to read first.
- The skill's path and the one reference page it needs, when a skill applies. Never the skill's text or this conversation.
- The absolute paths of `braincite.md` and both wikis, when the work needs the wiki.
- The plan's Choices that bear on it (date basis, periods, thresholds).

## When a builder reports

- Check it: the files it lists exist where they should, and what it built runs.
- `fact:` lines: you decide. Append the ones that are facts to the session document.
- `finding:` lines: you decide. Check the source, then add the row to `findings.md`.
- `missing:` and `page ...:` lines: handle as the main instructions say.
- `not done:` lines: finish them here, send them back, or take the decision to the user.

## Closing

- The map and plan match what now exists; working choices made along the way are in Choices.
- Near the end of the session, the session document's Outcome.
