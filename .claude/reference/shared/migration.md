# Moving an output to separate data and analysis

Only for a job that asks for it. The only page that describes the older structure.

## Is it the older structure

| Older | Now |
| --- | --- |
| `tables/<table>.py` in the output: `build()` and the figures in one file | `build()` in the project's `pipeline/<name>.py`; the figures in the output's `analysis/<script>.py` |
| `data/` in the output | `data/` in the project, shared |
| `refresh.py` in the output, `--set` for a period | `pipeline/refresh.py` in the project |
| A figure takes `rows`, one table | A figure names each data file it uses |
| An input file's path in the map's `"settings"` | `SETTINGS` in `pipeline/refresh.py` |

A folder with `dashboard.config.json`, `page-map.json` or `deck.config.json` is older still. Not covered here: stop and say so.

## Before you change anything

- Read `../pipeline/index.md` and `analysis.md`.
- Save what each figure prints today, outside the project: `python tool/figure.py <table>.<function>` for every figure the map names. A dashboard: again with `--by <filter>` for each filter, and once with two filters set. A deck's borrowed figure: in the output it comes from, with the filters the deck's map sets.
- Another output borrows from this one (a deck's `"from"`): it must move too, after this one. Say so in your reply.

## The steps

1. **The data files.** List what each `build()` reads and groups by. Tables made from the same source become one data file, at the finest detail any of them needs. Two exceptions stay files of their own: a different source, and a table that leaves a filter's column out on purpose (members over all months).
2. **The pipeline.** The project has none: copy its starter. One script per data file. A cleaning step two scripts share is a `_` file. Input paths go to `SETTINGS`, written from the project's folder.
3. The project has a pipeline already: use its data files. Add a column when one is missing. Never a second file of the same thing.
4. **Refresh the data:** `python pipeline/refresh.py`.
5. **The figures.** One file in `analysis/` per old table file, with the same names, so the map's `figure` lines stay as they are. Leave `build()` out. Change `rows` to the data files' names. A grouping `build()` did for a figure is done in the figure, or in a `_` helper. An argument that is not a data file, `settings` or `chosen` (`n=10`) comes out: a value in the function, or a setting.
6. A value `build()` added from a setting (a threshold) is read from `settings` in the figure.
7. A figure that worked round having one table, or a filter that took away rows it needed: make it plain, with a second data file or `KEEPS`.
8. **The map.** `"data"` points at the project's `data/`, from the output's folder. `"settings"` keeps only what the figures read. A report's period is a setting.
9. **The tool:** copy it over from the starter, never edit it by hand or read it first: `look.md`, "The tool, refreshed from the starter". Then delete `tool/refresh.py`.
10. **Delete** the output's `tables/`, `data/` and `refresh.py`. Take the `data/` lines, and the comment above them, out of its `.gitignore`.
11. Correct its `refresh-steps.md` and the project's, or write the project's: `refresh-steps.md`, beside this page.
12. The commentary shell's `reads` lines: the same figure names still work. A line that runs a file you deleted: correct it.

Section and slide files do not change. One that has to: say why.

## Did it work

- Print every figure again, the same way as before. Compare by a script, not by eye. Every number must match.
- One kind of difference is expected: a filter that now reaches a figure it did not, because the merged data has its column. Say which, and whether it should.
- One does not: find out why before going on. A difference that is a fix (a figure that was wrong under a filter) is reported with both numbers, never left silent.
- Then the full check.

## Your reply

The data files made, the figures moved, how many were compared and how many matched, each difference with its reason, and each output still to move.
