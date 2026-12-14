---
name: excel
description: The interview for an Excel workbook - one that is made or changed, or one handed over to be understood. What to read first and what to ask. Loaded during an interview, once the work is known to be an Excel workbook. Not for a tiny change, which goes straight to a builder.
---

# Interview: an Excel hand-out

The whole interview for an Excel workbook that is made or changed, and for one handed over to be understood (last section). How a workbook is made or mapped is the builder's to read, never yours.

## Read first

- The workbook is made by a project script: the top-level `refresh-steps.md`, which names it.
- How one is made or mapped: `.claude/reference/excel/making.md`, `.claude/reference/excel/mapping.md`. The builder's pages. Yours only in live mode.
- Nothing else. Never the workbook itself.

## Clear requests

- The user is specific (these tabs, these columns, this wording): do it.
- No pushback. No alternatives. No extra options.

## Ask only what is not obvious

- Which tab it goes on, and where.
- Which piece is meant, when the request could name two.
- What it draws on, when the request does not say: a script's tables, a file handed over.
- It is read, or filled in (cells a person types into each time).
- Made once, or again each period.

## A new workbook

- Who opens it, and what they open it to read.
- Each table: what one row is, and whether it has a total row.
- Whether the data goes in as a tab. More than 50,000 rows: warn the user first.
- Commentary, a footnote or a chart: only when asked. Commentary sits at the top of its tab; a footnote under its table.

## Say, never ask

- House style: coloured tabs, data tabs on the right, styled tables.
- Every typed value a formula reads sits on an Assumptions tab.
- Made again each period: it is built by a script.
- Told "just do it": list what you assumed.

## The brief

- What is wanted: the tabs, each table and what one row is, the tables or files it is made from.
- Never how to build it.

## A workbook to understand

Someone handed over a workbook and wants to know what it does, or to rebuild it as a script.

- Never open the workbook yourself. A `builder-sonnet` scans and maps it: send it the workbook's path and what the user said about it. It writes `excel-map-<workbook name>.md` beside the workbook.
- Ask these after the first scan, not before. The scan answers most of them, and the user corrects it.
  - What the file is for, and who uses it.
  - Why it is being mapped: only to understand it, or to rebuild it as a script.
  - Which tabs are data, and where each comes from. Unknown: an open question on the map.
  - Which tabs people read, and which cells they fill in.
  - What is done by hand each time it is updated.
  - The figures that matter most.
- Once a workbook has a map, the map stands in for it. One question about it: a `reader`, given the map's path.
