# Analysis scripts

For work outside a report, deck or dashboard: a profile of the data, a kept script, a data pull. What an output shows is worked out in its own `analysis/`: `../shared/analysis.md`.

## A profile

A first look at files handed over. Run it inline and save nothing. In at most 30 lines:

- Rows. Each column's type, blanks and number of distinct values.
- Every column with 12 or fewer distinct values: each value and its row count.
- The first and last date of every date column.
- The grain: which columns make a row unique, and what repeats.
- Two files that share a key: how many keys of each are in the other.
- Anything a script would trip on: a blank date for one status, a negative amount.

## A kept script

One script per purpose: the thing someone asks to have run. Five parts, in this order:

1. The comment. Line 1 says what it is for, in 15 words at most. Then what it reads and writes. Last line: `# Run: <command>`.
2. The choices, each a named value: a period, a threshold, a filter.
3. The calculation.
4. The outputs. Each table handed out is a table in the script first.
5. The results block: the last thing printed. Printed only, never saved.

- It goes where the project's map puts scripts.
- Everything that reads, writes or prints runs under `if __name__ == "__main__":`, so its functions can be imported.
- A project that is rerun: the script takes the period as an argument (`--period 2026-09`).
- Add or correct its steps in the project's top-level `refresh-steps.md`: `../shared/refresh-steps.md`.

## The results block

```
== results: trend_review, claims paid to 2026-09 ==
pmpm_all_prior = 400.55
pmpm_all_current = 437.71
trend_all = 9.3%
hcc_count_all_current = 2
```

- The first line: the script's name and the data's cut-off.
- One line per number: a short name, `=`, the value as it would be quoted.
- Every figure your job asks for, under the name it gives, and the counts behind it.
- No figure possible: `no figure: <name> - <why>`.
- A name, once printed, is never reused for something else. Its meaning changes: print the figure under a new name.

## An output that shows this script's numbers

- The calculation stays in the script, as functions. The output's analysis script calls them: `../shared/analysis.md`, "Which script".
- Change no number: run the script before and after. The results block must read the same.

## A data pull

- A query runs only through the connection code, from the workspace root:
  `python connection-code/run_sql.py --database <name> --file <query.sql> --param <name>=<value> --save <path>`
- `<name>` is the database's wiki page name, which is also its connection file's. Never its real name.
- That line is all there is to know. Never open the script.
- Never another way to a database. Never open `connection-code/.env`.
- A pull an output's data comes from is a step of the refresh: `../pipeline/index.md`. Any other is saved where the project's map puts query results. The script prints the row count and the columns, never a value.
- `REFUSED:` is final. Stop and report it. Never reword the query to get round it.
- `--run-anyway`, for a table that is not onboarded: only when the handoff's Notes says the user allowed it for this query. Say so in the query's top lines and in its refresh steps.
- A query's date range or one filter value: yours to change. A new query, a new join, a field from another table: not yours. `not done:`, for the `sql-analyst`.

## Method

- Definitions and methods come from the wiki pages your job points to, as written. Not covered: say what you used.
- A choice your job does not settle: a named value near the top of the script. Say so in your reply.
- Every figure reported comes from running the script. Nothing typed in, nothing from memory.
- A comparison with an earlier period, when your job asks for one: run the script for that period.
