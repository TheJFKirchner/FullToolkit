# Builder: analysis

For a builder doing analysis that is not a report, dashboard or deck: a profile, a script, a data pull, a data asset.

## A profile

List the folder. For each data file, in at most 30 lines in all:

- Rows; each column's type, blanks and distinct count.
- Every column with 12 or fewer distinct values: each value and its row count.
- First and last date of every date column.
- The grain: which columns make a row unique, and what repeats (a claim id per version).
- Two files that share a key: how many keys of each are in the other.
- Anything a script would trip on: a blank date for one status, a negative amount, a status that pays 0.

Run inline, save nothing.

## A kept script

Five parts, in this order:

1. The comment. Its last line: `# Run: <command>` (the index shows it).
2. The choices, each one named value: a period, a threshold, a filter.
3. The calculation.
4. The outputs. Each table handed out is a table in the script first. An Excel file is put together from those tables by the `excel-work` skill's `make-a-workbook.md`.
5. The results block: the last thing printed. Printed only, never saved.

- Where a script, a query or a table goes: the folder the project's map gives that kind of thing. No row for it: the workspace default (`CLAUDE.md`, "Project layout").
- Everything that reads, writes or prints runs under `if __name__ == "__main__":`, so its functions can be imported without rewriting its outputs.
- A rerun project's period: `python analytics/monthly.py --period 2026-09`.
- The project's top-level `refresh-steps.md` (workspace `CLAUDE.md`, "Refresh steps"): add or correct this script's steps. Each named choice goes under Settings, with where it is set.

### The results block

```
== results: trend_review, claims paid to 2026-09 ==
pmpm_all_prior = 400.55
pmpm_all_current = 437.71
trend_all = 9.3%
hcc_count_all_current = 2
```

- First line: the script's name and the data's cut-off.
- One line per headline number: a short name, `=`, the value as it would be quoted. No ids of people.
- Every "Answers wanted" figure, under the name given, and every count behind it: how many members, claims or rows it rests on, per group and period.
- None left out, even one that looks unimportant. No figure possible: `no figure: <name> - <why>`.
- A name, once printed, is never reused or re-pointed: outputs cite it. A grain change alters its meaning (per claim to per member): retire it, print the figure under a new name.
- A column the Choices cut by has a value the Answers wanted do not cover: print every figure for it that the other values have, same naming, and say so under `concern:`.

## A table for a deck, report or dashboard

The item is a deck, report or dashboard, and it needs a table in a shape the script does not write (a chart's own columns, a CSV where there is only Excel):

- Add one function to the script that writes the table to the project's tables folder (the map's row; `data/` by default), built only from numbers the script already works out.
- Add only. Never change a calculation, a named choice, an existing output or the results block.
- Run the script before and after; the results block must read the same. Say `ran: diff of results before and after -> identical`, or what changed.
- A number the script does not work out (a new cut, a new measure): new analysis. Stop: `not done:`.
- Never make the table by hand. Never keep it in the deck, report or dashboard folder.

## Method

- Definitions, metrics and methods: from the wiki pages the brief points to, as written. Not covered: `missing:`. Wrong: `page <name>: wrong about <what>`.
- Before using a measure: open the page the Metrics line names for it, its Traps and the section that defines it.
- A measure the Metrics line does not name: `missing: no page named for <measure>`, and the definition you used under `done:`.
- A choice the brief does not settle: one named value near the top of the script; say so under `done:`.
- Every figure reported comes from running the script. Nothing typed in, nothing from memory.
- `project-log.md`, when given: follow it. A row the data contradicts: `checked: P2 no longer holds: <what the data shows>`.
- An earlier period to compare against: run the script for that period. Never read an earlier hand-out for its figures.

## Before you reply

- No takeaway lines: the figures are in the results block.
- Check every table you write against the Traps of each page the brief points to. One `traps:` line: the pages read, and any trap that changed the build.
