# Making an Excel workbook

A hand-out in the house style, made from tables that already exist. One script applies every rule here, so nothing is formatted by hand:

`.claude/reference/excel/scripts/excel_style.py` (from the workspace root; called `<style>` below).

## Once, or again

- Made again each period: a script in the project's `analytics/` that imports `excel_style` and builds the workbook.
  - First copy the helper beside it: `python <style> copy-to <project>/analytics`. A project never points back at the toolkit.
- A one-off from one table: `python <style> from-csv <csv> <out.xlsx> --grain <column> [--total] [--sql <file>]`.
- A one-off with more than one table, a formula or a chart: a short script run inline and not kept.

## Steps

1. `python <style> help` prints every function and how to call it. No need to open the file.
2. Build the workbook. Add each data tab before any formula that reads it.
3. `python <style> check <out.xlsx>`. Fix what it says.
4. Reply: the file's path, its tabs in order, any `WARNING:` line, the check's result.

## The house style

Tabs:

- Left to right: the tabs people read, then `Assumptions`, then data tabs. Data tabs are furthest right.
- Each kind has its own tab colour. Gridlines are off on the tabs people read and on `Assumptions`.

Data tabs:

- Plain cells: no fills, borders, bold or number formats.
- The SQL the data came from goes whole into one cell, three columns right of the table.
- A tab people read gets its figures by formulas that read the data tabs, so a reader can trace them.
- More than 50,000 rows: the script prints `WARNING:`. Pass it on; the user decides.
- To check a data tab, count the rows you wrote. Do not read it back.

Assumptions:

- Every typed value a formula reads is a named cell on `Assumptions`, with a label and a note. A year or period is one too.
- Formulas use the name. Only 0 and 1 are typed into a formula.

Tables people read:

- Header row: dark blue, bold white text. A border round the table and between cells.
- The grain column (what one row is: Product, Month): a light tan fill.
- A total row: bold, a thick border above. A ratio's total is total over total, never a sum of the rows.

Words and charts:

- Commentary describes a tab and sits at its top. A footnote belongs to one table and sits under it.
- A chart sits clear of every table.
- No file paths, script names or ids on any tab.
