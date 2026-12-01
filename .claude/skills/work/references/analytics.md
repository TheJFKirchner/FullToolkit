# Analytics

For a builder doing analysis that is not a report, dashboard or deck: a question of the data, a script, a data pull, a data asset.

## A quick look

Asked to run something and report the figures (a count, a range, what a column holds):

- Run it inline. Save nothing: no script, no output file.
- Reply with the figures and the exact command or query that produced them.

## A profile

Asked to profile the files in a folder: list the folder, then for each data file report, in at most 30 lines in all:

- Rows, and each column's type, blanks and distinct count.
- For every column with 12 or fewer distinct values: each value and its row count.
- First and last date of every date column.
- The grain: which columns make a row unique, and what repeats (a claim id per version).
- Two files that share a key: how many keys of each are in the other.
- Anything a script would trip on: a blank date for one status, a negative amount, a status that pays 0.

Run inline, save nothing.

## Anything kept

- It is a script. One script per purpose (the Scripts rule in the workspace `CLAUDE.md`); it may write several outputs. Never one script per calculation.
- Where: the folder your instructions name, by the project layout in the workspace `CLAUDE.md`. Scripts in `analytics/`; files handed to people in `exports/`; every table written for something else to read in `data/` (query results, the tables a deck, report or dashboard is filled from); a data asset's scripts and queries in `pipeline/`.
- Paths inside it are relative to the project folder. Never one person's computer.
- Inputs are read, never changed.
- Code two scripts share goes in `analytics/` and both import it.

Every script has the same five parts, in this order:

1. A short comment. Line 1: what the script is for, 15 words at most (the project index shows this line). Under it: what it reads, what it writes, how to run it.
2. The choices, each one named value (a period, a threshold, a filter). A rerun project's script (your instructions say so) takes the period as an argument from its first build: `python analytics/monthly.py --period 2026-09`.
3. The calculation.
4. The outputs. Each table handed out is a table in the script first; an Excel file is put together from those tables.
5. The results block: the last thing the script prints, and only printed, never saved.

Everything that reads, writes or prints runs under `if __name__ == "__main__":`, so the script's functions can be imported without rewriting its outputs.

```
== results: trend_review, claims paid to 2026-09 ==
pmpm_all_prior = 400.55
pmpm_all_current = 437.71
trend_all = 9.3%
hcc_count_all_current = 2
```

- First line: the script's name and the data's cut-off.
- One line per headline number: a short name, `=`, the value as it would be quoted. No ids of people.
- It holds every answer your instructions list under "Answers wanted", under the name given there, and every count behind them (how many members, claims or rows each figure rests on, per group and period).
- A name, once printed, is never reused or re-pointed: outputs cite it. A grain change alters a name's meaning (per claim to per member): retire it; print the figure under a new name.
- A column the Choices cut by (division, claim type) has a value the Answers wanted do not cover: print every figure for it that the other values have, under the same naming, and say so under `concern:`.

## Adding a table for a deck, report or dashboard

Your item is a deck, report or dashboard and it needs a table in a shape the script does not write (a chart's own columns, a CSV where there is only Excel):

- Add one function to the script that writes that table to `data/`, built only from numbers the script already works out.
- Add only. Never change a calculation, a named choice, an existing output or the results block.
- Run the script before and after and diff the two runs: the results block must read the same. Say `ran: diff of results before and after -> identical` (or what changed).
- A number the script does not work out (a new cut, a new measure) is new analysis, not a new shape: stop and report it as `not done:`.
- Never make the table by hand, and never keep it in the deck, report or dashboard folder.

## Method

- Definitions, metrics and methods come from the wiki pages your instructions point to. Use them as written. A page that does not cover what you need: `missing:`. A page that is wrong: `page <name>: wrong about <what>`.
- Before using a measure, open the page the Metrics line in your instructions names for it: its Traps and the section that defines it. A measure you use that the Metrics line does not name: `missing: no page named for <measure>`, and give the definition you used under `done:`.
- A choice your instructions do not settle (a period, a threshold, a filter): take the plainest one, say so under `done:`, and make it one named value near the top of the script.
- Every figure you report comes from running the script. Nothing typed in by hand, nothing from memory.
- `project-log.md`, when given: what holds true about this project's data. Follow it. A row your data contradicts: say so under `finding:`.
- Asked to check its dated rows: one line each, `checked: P2 holds`, or what the data shows under `finding:`.
- A `results.md`, when given: an earlier version's, to compare against. Read no other version.
- Never write to either.

## Before you reply

- Run the script from the project folder and read its output.
- Check the output against the "done when" in your instructions.
- Leave no scratch files, intermediate tables, or query results that no kept script writes.
- Never paste the results block: `answers:` names the command that prints it.
- "Answers wanted" in your instructions: each is in the block, or has `no figure: <name> - <why>`. None left out, even one that looks unimportant.
- `finding:` lines: only takeaways worth saying (a difference, a change, something unexpected), each with at most three figures. A figure that depends on a setting names it ("at a 100,000 threshold"). A set of figures is pointed at ("per-state averages are in `exports/state-costs.xlsx`"), never listed.
- A table gives one or two, or none. Never one per group, metric, combination or figure the block prints.
- A deliverable that is a table of figures: one headline line (the figure it leads with, with its basis), then only what differs or changed.
- Figures read together are one line (a trend with and without high-cost members).
- Each has its period and its source: the script file and the command as run (with `--period` when it takes one). No metric names.
- Open the Traps section of each page your instructions point to, and check every table you write against them. One `traps:` line: the pages read, and any trap that changed the build.
