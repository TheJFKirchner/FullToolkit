# Finalize a report: write its production guide

What this does
1. Writes `production-guide.md` in the report folder: the steps a person, or a later session, follows to rerun this report.
2. Changes nothing else: no script, section, page or log.

When: the user says the report is final, or the way it is rerun has changed (a new parameter, a new step, a new file).
The file is for whoever reruns the report, so file names, commands and paths belong in it. It is not a page a reader sees.

Step 1: read what the rerun rests on
  In this order, and nothing else:
  - the project's `CLAUDE.md` map: the `Refresh order` line, this report's row, the `inputs/` row
  - `plan.md`: the Rerun line, the Scope line, and each Choice that is a setting (a period, a threshold, a filter)
  - the top of each script in the Refresh order: its opening comment and its named values, down to the first function
  - in the report folder: `report.py` (SOURCES, PARAMS, KEEP, ANSWER) and `sections/_shared.py` (DEFAULTS)
  - the latest `results.md`, only to see how a period is named
  No project (a report made from a file handed over): the report folder alone.

Step 2: write `production-guide.md` in this form
  Leave out a heading that has nothing under it. One line per item. Commands exactly as they are typed, with the folder they run from.

  ```markdown
  # Production guide: <report title>

  Written <date>. <How often and what each run covers, from the plan's Rerun line; "one-off" when there is none>.

  ## Before you start
  - Data: <each input file, where it goes, the name it must keep, the period it must cover>
  - Needs: <software or access this report needs beyond the workspace's usual>

  ## Parameters
  | Parameter | Where it is set | Now | Change it when |
  | --- | --- | --- | --- |
  | Period | `--period` on the script's command | 2026-09 | every run |
  | High-cost threshold | `HCC_THRESHOLD` at the top of `analytics/trend.py` | 150,000 | the plan's Choice changes |

  ## Steps
  1. <command>, run from <folder>. Writes <file>. Check: <what to look at before going on>
  2. ...

  ## Files this produces
  | File | What it is | Who gets it |
  | --- | --- | --- |

  ## Watch for
  - <one line each: what could make this run differ from the last, and what to do about it>

  ## After the run
  - <what is recorded and where: the version folder, the results log, the map's Latest>
  ```

Step 3: fill "Watch for" from what you read, not from habit
  Go through this list and keep only the lines that apply to this report; word each for this report.
  - A year rolling over: a period name, a fiscal year, a "year to date" or a comparison with the same month last year that crosses it.
  - The first period after a change: a group, product or site that has no earlier period to compare.
  - A new value in a column the report cuts by: a section that sorts or names groups by a fixed list will put it last or leave it out.
  - Words that assume a direction or a leader ("fell", "the largest is"): say which sections build these from the data and which do not.
  - A setting kept in two places (a threshold in the script and in the report's DEFAULTS): name both.
  - Data that arrives late or is corrected: which earlier periods a rerun would change, and that sent copies are not overwritten.
  - A source listed in KEEP: it is read from its saved copy unless `--refresh` is given.
  - A period beyond the data: the script may run and show empty months; say what an empty run looks like.
  - Anything the plan marks `(assumed)` or `Open:` that this report's figures rest on.

Step 4: check it
  - Every command in "Steps" is one you ran or one the map or a script's opening comment gives. Do not invent a flag.
  - Every file in "Files this produces" exists now, or is named by a rule the map states (`versions/<period>/<name>-<period>.html`).
  - Run nothing that rewrites an output. Reading and listing only.

If a part is missing
  - No `Refresh order` on the map: take the order from this report's row and its sources; say so under `concern:`.
  - A step you cannot find a command for: write the step with `MANUAL: <what to find out>`, and report it under `missing:`.

Reply with `built: reports/<name>/production-guide.md: production guide for <report title>` so the map row's Refresh can name it.
