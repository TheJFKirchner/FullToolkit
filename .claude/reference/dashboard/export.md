# A report from a dashboard

One HTML file to send: the dashboard, with its filters narrowed to a few values. It opens with no server and no internet. A script writes it. It is never made by hand.

This page is a guideline and a starting script, not a fixed form. A report that needs something else: write it in its script.

## On disk

```
<dashboard>/reports/<name>.py     one script per report
<project>/exports/<name>.html     what it writes
```

## The script

Copy `starter/reports/example.py` (beside this page) to `reports/<name>.py`. Run it from the dashboard's folder, with no arguments: `python reports/<name>.py`.

| Setting | Holds |
| --- | --- |
| `NAME` | The file's name |
| `TITLE` | The words at the top. `None`: the dashboard's |
| `TABS`, `SECTIONS` | The ids to include. `None`: all |
| `FILTERS` | Each filter's name and the values it keeps, in the order shown. `export.ALL` in a list keeps its "all" choice |
| `CAP` | The most combinations allowed. 100 |

- It works out every figure for every combination of the kept values and packs the answers into the file. The reader's filters switch between them.
- It reads the project's data as it is now. After a refresh, the same command gives the new figures.
- The file opens on the first value in each list.
- A filter the script does not name is left off the file. Its figures use every row.

## Guidelines

- A value that moves with the data (the latest three months) is worked out in plain Python above `FILTERS`. Then a rerun needs nothing supplied.
- Over the cap, the script stops and names the filters that multiply. Keep fewer values. Raise `CAP` only when your job says so.
- A filter that is not a list (a range, a date range, a toggle, a search) is shown as a dropdown of the exact values listed. A several-value filter offers one value at a time.
- Something this does not cover (several values at once, a figure only this report has, a different layout): work it out in the report's script first. A change to `tool/export.py` is for that dashboard only, and is lost if its tool is refreshed from the starter: say so in your reply.
- Commentary is packed as it stands. New words are their own step, before the script is run.
- The dashboard has no `tool/export.py`: copy it from the starter, with `tool/api.js`, `tool/Filters.jsx` and `tool/controls/PeriodSwitch.jsx`. That brings the tool up to date: not a change to report.

## Also

- Add one step per report to the dashboard's `refresh-steps.md`.
- Open the file once, hidden, to see that it draws: no check command covers it.

## Your reply

The file and where it is, each filter with the values it keeps, the number of combinations, and what the report's script does that the starting script does not.
