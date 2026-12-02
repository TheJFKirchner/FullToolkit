# Make your own section

- For a visual the library lacks. Writes a working `sections/sN_<name>.py` (rows counted by the source's column with the fewest groups) and a `.visual.js` marked `// own`, and adds the section's line to `sections` in `page-map.json`.

Step 1: make it (in the report folder)
```
python run.py add-section product_mix --own chart --source claims
```
| Part | Is |
| --- | --- |
| `product_mix` | the section name, lower_snake_case |
| `chart` / `html` | an ECharts bar chart, or cards drawn as HTML (a list, a table) |
| `claims` | a `report.py` SOURCES name; left out, the first source |

Step 2: the table, then the visual
- Calculation: build the table the visual reads, return it in `tables`; figures for the words in `m`; reword `question`.
- Header: `file` names that table; each column const names a column (`const label = "product";`).
- Chart: return any ECharts option (echarts.apache.org/en/option.html). Bars lying across: labels on `yAxis` (`type: "category", inverse: true`), numbers on `xAxis`.
- HTML: return `` h.html`...` `` with the kit classes (`lib-panel`, `lib-cards`, `lib-card`, `lib-lab`, `lib-big`, `lib-table`); values with `${h.format(r[value], format)}`.
- A reference line from the data: in the calculation `t["overall"] = df["paid_amount"].mean()`; in the header `const reference = "overall";`; in the series `markLine: { symbol: "none", data: [{ xAxis: h.first(rows, reference) }] }`.
- Reword the sample words: `BASIS`, the `Heading:` line; a `check:` line until you do.

If something is off
- A column the table lacks: a `check:` line listing the table's columns.
- The script throws: the box shows `This chart failed: <message>`.

Step 3: build and look
- `python run.py report`, then `python run.py shot` once all sections are in.
- Liked it? `save-a-visual-to-the-library.md`.
