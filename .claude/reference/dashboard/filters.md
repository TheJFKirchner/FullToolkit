# Filters

A filter narrows the rows of every data file that has its column. Every figure is then worked out again on what is left.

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
| `toggle` | on: everything; off: some rows left out | `leaves_out`: the values left out when off; `start`: `"off"` |
| `search` | rows whose text holds what is typed | `columns`: one or more; `placeholder` |

- The control is part of the tool. There is no file to add.
- Its choices are every value of the column, across the data files the dashboard's figures use.
- A filter is on the whole dashboard.

## What follows a filter

- A section follows a filter when a data file its figure uses has the filter's column. Nothing to write.
- None has it: the section stays the same and says "not filtered by <label>".
- A figure that uses several files: the filter narrows those with the column, and leaves the others whole. That is right when the column means nothing for the other file, and wrong when it was only left out. The check prints a note for each: decide which it is.
  - Left out: add the column to the other file.
  - The other file can never have it (a search for one member, against a total for everyone): the two no longer describe the same thing. The figure sees it in `chosen` and returns that it cannot answer.
- To make a filter reach a file: add the column there, in the pipeline, then refresh (`../pipeline/index.md`). Every file it should narrow needs it, with the same values.
- A column worked out from another (a year from a date) is added in the pipeline too.
- A figure that needs rows the filter takes away (an earlier period, a baseline, a model's history): `KEEPS`, in `../shared/analysis.md`.
- Its sentence must read right for any choice ("No paid claims in this selection").

## Say so in your reply

- Rows with no value in the column drop out once the filter is set.
- A figure that cannot follow the filter, because it already fixes that column.
- A filter that reaches only some of the data files a figure uses, and why that is right.
- A filter that no section follows.
- Which sections follow the new filter and which do not.
