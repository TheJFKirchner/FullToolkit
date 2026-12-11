# Filters

One kind of filter: it narrows the rows, and every figure is worked out again on what is left.

## A filter

A line in the map's `filters`:

```json
{ "name": "month", "label": "Month", "column": "month", "control": "period", "all": "All months" }
```

- `column`: the column it narrows. Left out: the same as `name`.
- `all`: the words for "no filter" (`dropdown`, `buttons`, `period`).
- `start` (optional): where it opens. Left out: on all.
- `control`:

| Control | Picks | Its own keys |
| --- | --- | --- |
| `dropdown`, `buttons` | one value | `start`: `"last"`, `"first"` or a value |
| `multi-select` | several values | |
| `period` | one month or period, stepped through in order | `start` as a dropdown's |
| `range` | numbers between a low and a high | optional `min`, `max`, `step`; `start`: `"low..high"` |
| `date-range` | dates from a start to an end, with quick ranges | `start`: `"3"`, `"6"`, `"12"` (months), `"ytd"`, or `"YYYY-MM-DD..YYYY-MM-DD"` |
| `toggle` | on: everything; off: rows are left out | `leaves_out`: the value or values left out when off; `start`: `"on"` or `"off"` |
| `search` | rows whose text holds what is typed, any letter case | `columns`: one or more, in place of `column`; `placeholder` |

- Every filter set shows as a chip under the bar, removable.
- Its choices: every value of that column, across every table that has it. Nothing to list.
- A filter is on the whole dashboard. No file to add: the control is the tool's.
- Its place in the list is its place on the filter bar. A new one goes last unless the brief says.
- A column worked out from another (a year from a date): added where the tables' shared source is read, so every table can keep it.
- Rows with no value in the column drop out once the filter is set: say so under `concern:`.

## What follows it

- A section follows a filter when its table has the filter's column. Nothing to write.
- Its table lacks the column: the section does not change, and shows "not filtered by <label>" while the filter is set.
- To make a section follow a filter: add the column to its table's `build()` (keep it in the group-by), then `python refresh.py`. `data.md`.
- A figure that cannot follow a filter (it already fixes that column: paid lines only, under a status filter): say so under `concern:`.
- A filter no section follows changes nothing: say so under `concern:`.

## A figure under a filter

- A figure gets rows already narrowed. It never reads the filter itself.
- It must hold for any choice: one month, one status, no rows at all. The check runs every figure under each value and names the one that fails:
  `tables/monthly.py denial_rate() failed with status=['pending'] (S6): KeyError`.
- One point, or no rows: the section still draws. Write the sentence so it reads right ("No paid claims in this selection").

## Commentary that follows a filter

- `"commentary": "month"` in the map: the page shows `commentary/<value>.json` for the month chosen. No file for a value, or the filter on all: no commentary.
- No such line: `commentary/commentary.json`.
- The words and the files: the `commentary` skill.

## Then

- `python tool/check.py`.
- Your reply: the filter, its column and control, which sections follow it and which do not.
