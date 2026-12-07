# Make a workbook

For the sub-agent given tables to hand out as Excel. Build it with `<this skill>/scripts/excel_style.py`: it applies every rule below. Never format by hand.

## Once, or again

- Made again each period: write a script in the project's `analytics/` that imports `excel_style` and builds the workbook. Line 1 says what it is for; then `# Run: <command>`.
- A one-off from one table: `python "<this skill>/scripts/excel_style.py" from-csv <csv> <out.xlsx> --grain <column> [--total] [--sql <file>]`.
- A one-off with more than one table, a formula or a chart: a short script run inline and not kept.

## Steps

1. `python "<this skill>/scripts/excel_style.py" help` prints every function and how to call it. Do not open the file.
   - A kept script: first `python "<this skill>/scripts/excel_style.py" copy-to <project>/analytics`, then `import excel_style` from beside it. A project never points back at this skill.
2. Build the workbook.
3. `python "<this skill>/scripts/excel_style.py" check <out.xlsx>`. Fix what fails.
4. Reply: the file's path, its tabs in order, any `WARNING:` line, the check's result.

## The rules

Tabs:

- Order, left to right: view tabs, `Assumptions`, data tabs. Data tabs are always furthest right.
- Each kind has its own tab colour.
- Gridlines off on view tabs and `Assumptions`.

Data tabs:

- No formatting: plain cells, no fills, borders, bold or number formats. Only the tab colour.
- The SQL the data came from: pass it as `sql=`. Each query goes whole into one cell, three columns right of the table; several go one under another. Never trimmed or reworded.
- A view tab's figures are formulas that read the data tabs, so the reader can trace them.
- More than 50,000 rows: the script prints `WARNING:`. Pass it on; the user decides.
- Never read a data tab back after writing it. To check it, count the rows you wrote.

Assumptions:

- Every hard-coded value is a named cell on the `Assumptions` tab, with a label and a note.
- Formulas refer to it by name. A number is never typed into a formula or a view cell. Only 0 and 1 may be (a trend is `this / last - 1`).
- A year or period the table is cut by is an assumption too.

Tables on view tabs:

- Header row: dark blue fill, bold white text.
- A border round the table and between its cells.
- The grain column (what the table is by: Product, Month): light orange-tan fill, a thin border on its right.
- A total row: bold, a thick border above it. A ratio's total is total over total, never a sum or an average of the rows.

Words and charts:

- Commentary describes a tab: at the very top, under a "Commentary" label.
- A footnote belongs to one table: directly under it. Never mix the two.
- A chart sits clear of every table, beside or below, never over cells.
- No file paths, script names or ids on any tab. A source note is one line.
