# Analytics

For a builder doing analysis that is not a report, dashboard or deck: a question of the data, a script, a data pull, a data asset.

## A quick look

Asked to run something and report the figures (a count, a range, what a column holds):

- Run it inline. Save nothing: no script, no output file.
- Reply with the figures and the exact command or query that produced them.

## Anything kept

- It is a script. One script per purpose (the Scripts rule in the workspace `CLAUDE.md`): the monthly analytics is one script, the weekly analytics another. A script may write several outputs. Never one script per calculation.
- Where: the folder your instructions name, by the project layout in the workspace `CLAUDE.md`. Scripts in `analytics/`; tables handed out in `exports/`; a data asset's code in `pipeline/` and what it writes in `data/`.
- The script starts with a short comment: what it is for, what it reads, what it writes, how to run it.
- Paths inside it are relative to the project folder. Never one person's computer.
- Inputs are read, never changed.
- Code two scripts share goes in `analytics/` and both import it.

## Method

- Definitions, metrics and methods come from the wiki pages your instructions point to. Use them as written. A page that does not cover what you need: `missing:`. A page that is wrong: `page <name>: wrong about <what>`.
- A choice your instructions do not settle (a period, a threshold, a filter): take the plainest one, say so under `done:`, and make it one named value near the top of the script.
- Every figure you report comes from running the script. Nothing typed in by hand, nothing from memory.

## Before you reply

- Run the script from the project folder and read its output.
- Check the output against the "done when" in your instructions.
- Leave no scratch files, saved query results or intermediate tables.
- Report each result worth quoting as a `finding:` with its figures, its period, and the command and metric or table that produce it.
