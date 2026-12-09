# Change a section

Goes with `report-basics.md`.

## Find it

- `python run.py list` names every section and its files. A dev label (`S5`, `S5.chart`) is found the same way.
- Open only that section's two files: `sections/sN_<name>.py` (calculation, words) and `sections/sN_<name>.visual.js` (the visual; a second box: `.visual-2.js`).
- Where it sits on the page is its name in `page-map.json`.

## Edits

- Reword: `TITLE`, `BULLETS`, `BASIS` in the `.py`. Figures stay `{metric}` placeholders.
- Another figure in the words: return it in the calculation's `metrics`.
- Another line or bar: a column in the calculation (`t["plan"] = t["paid"] * 1.05`), then the visual's list const (`const value = ["paid", "plan"];`).
- Number format on the chart: the visual's `const format`. In the words: `{largest:$,.0f}`.
- A dashed series, an axis name, a highlight: the visual's body. A highlight that depends on the data is a column the calculation returns.
- A second file: `const plan_file = "data/plan.csv";`, then `files[plan_file]` in the script.
- A text box's sentences: in `texts/<name>.visual.js`.
- After any change to the calculation: `list`, and its figures still agree with the source's.

## Another library piece in its place

1. Copy the new piece, `<lib>/items/<type>/<id>-<name>.visual.js`, over `sections/sN_<name>.visual.js`, and fill it in (`report-basics.md`, "A section: two files").
2. Keep the old `file`, and the columns the two pieces share. A column the new piece needs: add it in the calculation.
3. Build, check.

## Move, rename, remove

- Move: move its name in `sections` in the map; into a nested list for a row.
- Rename: both its files, the function in the `.py`, and its name wherever the map holds it.
- Remove: delete its name from the map (and from any control's options and any `inside` line), then its files.
