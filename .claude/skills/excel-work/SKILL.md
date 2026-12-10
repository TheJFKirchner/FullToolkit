---
name: excel-work
description: Understand an Excel workbook, or make one. Understand - map what a workbook does (its data tabs, assumptions, logic and outputs) into one markdown file, excel-map-<name>.md, that any agent reads in place of the workbook, for example before rebuilding an Excel process as a script. Make - write an Excel hand-out in the house style (coloured tabs, data tabs on the right, an Assumptions tab, styled tables, plain data tabs). Use for "what does this spreadsheet do", "convert this Excel process", "put that in Excel". Not for reading a data file that happens to be .xlsx as a plain table.
---

# Excel work

| Job | Makes | Page for the sub-agent |
| --- | --- | --- |
| Understand a workbook | `excel-map-<workbook name>.md`, beside the workbook | `references/understand-a-workbook.md` |
| Make a workbook | The `.xlsx`, and a script when it will be made again | `references/make-a-workbook.md` |

- **Always delegated.** Excel files are large. Understanding one and making one are both done by a separate worker, never in the main conversation: you never open a workbook, run the scan or build the file yourself.
- You ask first (understand: the questions below; make: `work-grill`'s `references/interviews/excel.md`, and this skill is not loaded), then hand over. The builder opens its own page. What comes back is the map's path or the file's path, and a few lines.
- Nobody reads a data tab into context, ever. Its shape comes from `scripts/excel_scan.py`.
- Once a workbook has a map, read the map. Open the workbook again only for what the map lacks, then add it to the map.

## The shape of an Excel file

Most workbooks are a mix of these tabs. No two are laid out alike; these are a guide, not rules.

| Kind of tab | What it is |
| --- | --- |
| Data | Many rows under one header, pasted from a query or a file; a few formula columns at most. Sometimes the SQL is pasted beside it. Judged by shape, tab name, placement and use |
| Assumptions | Typed values that formulas read: a factor, a threshold, a date |
| Calculation | Formulas that turn data and assumptions into figures |
| View | What people open the file to read: a summary table, a chart |
| Input | Cells a person fills in each time |

## Interview: understand a workbook

- What the file is for, and who uses it.
- Why it is being mapped: only to understand it, or to rebuild it as a script or agent process.
- Which tabs are data, and where each comes from (a query, a system, a person). Unknown: it goes on the map as an open question.
- Which tabs people read, and which cells they fill in.
- What is done by hand each time it is updated.
- The figures that matter most.

Ask these after the first scan, not before: the scan answers most of them, and the user corrects it.

## A made workbook

For the builder: what a made workbook can hold. What is asked first is `work-grill`'s `references/interviews/excel.md`; a change here: review that page in the same change.

- It is read, or filled in (Input tabs).
- Made once, or again each period. Again: it is built by a script.
- Each table has a grain column (one row is what) and may have a total row.
- Every typed value a formula reads sits on the Assumptions tab.
- The data can go in as a tab, the SQL it came from pasted beside it. More than 50,000 rows: warn the user first.
- Commentary describes a tab and sits at its top. A footnote belongs to one table and sits under it. A chart is optional.

## Delegating

| Work | Who | Told |
| --- | --- | --- |
| Scan and map a workbook | `builder-sonnet` | The workbook's path, what the user said about it |
| A one-off workbook from tables that exist | `builder-haiku` | The tables' paths, what the interview settled |
| A workbook made by a script, or one with formulas | `builder-sonnet` | The same |
| One question about a mapped workbook | `reader` | The map's path |
