# Analytics

For a builder doing analysis that is not a report, dashboard or deck: a question of the data, a script, a data pull, a data asset.

## A quick look

Asked to run something and report the figures (a count, a range, what a column holds):

- Run it inline. Save nothing: no script, no output file.
- Reply with the figures and the exact command or query that produced them.

## Anything kept

- It is a script. One script per purpose (the Scripts rule in the workspace `CLAUDE.md`): the monthly analytics is one script, the weekly analytics another. A script may write several outputs. Never one script per calculation.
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
- A name, once printed, is never reused for something else: findings and footnotes cite it. A table's grain changes and a name's meaning with it (per claim to per member): retire the name and print the figure under a new one; never re-point it.
- A column the Choices cut by (division, claim type) has a value the Answers wanted do not cover: print every figure for it that the other values have, under the same naming, and say so under `concern:`.

## Adding a table for a deck, report or dashboard

Your item is a deck, report or dashboard and it needs a table in a shape the script does not write (a chart's own columns, a CSV where there is only Excel):

- Add one function to the script that writes that table to `data/`, built only from numbers the script already works out. One run of the script then refreshes it.
- Add only. Never change a calculation, a named choice, an existing output or the results block.
- Run the script before and after: the results block must read the same. Paste the block from the run after under `results:`, as printed.
- A number the script does not work out (a new cut, a new measure) is new analysis, not a new shape: stop and report it as `not done:`.
- Never make the table by hand, and never keep it in the deck, report or dashboard folder.

## Method

- Definitions, metrics and methods come from the wiki pages your instructions point to. Use them as written. A page that does not cover what you need: `missing:`. A page that is wrong: `page <name>: wrong about <what>`.
- Before using a measure, open the page the Metrics line in your instructions names for it: its Traps and the section that defines it. A measure you use that the Metrics line does not name: `missing: no page named for <measure>`, and give the definition you used under `done:`.
- A choice your instructions do not settle (a period, a threshold, a filter): take the plainest one, say so under `done:`, and make it one named value near the top of the script.
- Every figure you report comes from running the script. Nothing typed in by hand, nothing from memory.
- `project-log.md`, when your instructions give it: what holds true about this project's data and process, cited as `P3`. Follow it; a row your data contradicts: say so under `finding:`. A `results.md` they give: an earlier version's results, cited as `2027-01 finding 12`, to compare against. Read no other version. Never write to either.

## Before you reply

- Run the script from the project folder and read its output.
- Check the output against the "done when" in your instructions.
- Leave no scratch files, intermediate tables, or query results that no kept script writes.
- Paste the results block under `results:`, as printed.
- "Answers wanted" in your instructions: each is in the block, or has `no figure: <name> - <why>`. None left out, even one that looks unimportant.
- `finding:` lines: one per takeaway worth saying (a difference, a change, something unexpected), with only the figures its point needs; figures read together are one line (a trend with and without high-cost members). Never one line per figure the block already prints. Two unrelated points: two lines. Each has its period and its source: the script file, the command as run (with `--period` when it takes one), and the results name (or table) that produce it.
- For each page on the Metrics line: a `trap:` line for each trap that bears on what you built (the trap in a few words, and how the output avoids it), or `trap: <page>, none apply - <why>`. A page with no line counts as not read. Check every table you write against the traps, not only the headline figure.
