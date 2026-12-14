# Filters

A filter narrows the rows. Every figure is then worked out again on what is left.

## A filter

One line in the map's `filters`:

```json
{ "name": "month", "label": "Month", "column": "month", "control": "period", "all": "All months" }
```

- `column`: the column it narrows. Left out: the same as `name`.
- `all`: the words for "no filter".
- `start`: where it opens. Left out: on all.
- Its place in the list is its place on the filter bar.

| `control` | Picks | Its own keys |
| --- | --- | --- |
| `dropdown`, `buttons` | one value | `start`: `"last"`, `"first"` or a value |
| `multi-select` | several values | |
| `period` | one month or period, stepped through in order | `start` as a dropdown's |
| `range` | numbers between a low and a high | `min`, `max`, `step`; `start`: `"low..high"` |
| `date-range` | dates from a start to an end | `start`: `"3"`, `"6"`, `"12"` (months), `"ytd"` or two dates |
| `toggle` | on: everything; off: some rows left out | `leaves_out`: the values left out when off |
| `search` | rows whose text holds what is typed | `columns`: one or more; `placeholder` |

- The control is part of the tool. There is no file to add.
- Its choices are every value of the column, across every table that has it.
- A filter is on the whole dashboard.

## What follows a filter

- A section follows a filter when its table has the filter's column. Nothing to write.
- Its table lacks the column: the section stays the same and says "not filtered by <label>".
- To make a section follow one: keep the column in its table's `build()`, then refresh.
- A column worked out from another (a year from a date) is added where the tables' shared source is read, so every table can keep it.
- A figure must hold for any choice: one month, one status, no rows at all. Write its sentence so it still reads right ("No paid claims in this selection").

## Say so in your reply

- Rows with no value in the column drop out once the filter is set.
- A figure that cannot follow the filter, because it already fixes that column.
- A filter that no section follows.
- Which sections follow the new filter and which do not.
