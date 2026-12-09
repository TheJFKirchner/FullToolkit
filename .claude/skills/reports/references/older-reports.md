# Older reports

Goes with `report-basics.md`.

- An old-form report has no `page-map.json`, or keeps its words and pieces in `report.py` and the section files. The build stops and names `convert`.
- Asked for a small change to one: say it needs converting first, then convert.
- To convert: copy `<skill>/starter-report/run.py` over the report's `run.py`, then `python run.py convert` (needs Node.js for sections). It writes `page-map.json` and `page/`.
- Replaced parts go to `*.visual.old.txt`: redo any hand edits in the new file, then delete it.
- Controls as one set of files per control still build; `python run.py list` says "older form". `python run.py convert-controls` turns each into a map line.
- Then give each section its note, and tell the main conversation the sections that have no purpose line.
