# Change a section

Goes with `report-basics.md` and `<lib>/support/topics.md`.

## Find it

- `python run.py status` names every section and the table it draws (`<topic>.<table>`). A dev label (`S5`, `S5.chart`) is found the same way.
- A section's three places: its picture, the block under its id in `visuals/<topic>.visual.js` (a second box: the block `<id>.2`); its words, under its id in `words/<topic>.json`; its table, in `calculations/<topic>.py`.
- Change only those. Where it sits on the page is its id in `page-map.json`.
- Every edit to a picture takes in its marker line (`// ==== <id> ====`), or a line no other block has.
- `status` says "same picture as" or "also drawn by": the section shares its picture. Your brief names one section: only that one changes (`<lib>/support/topics.md`, "The same picture on other columns"). Unsure which is meant: change the one named, and say so in your reply.

## Edits

- Reword: its words entry (`headline`, `note`, `basis`). Figures stay `{name|format}` placeholders.
- Another figure in the words: return it in its table's `figures`.
- Another line or bar: a column its table returns, then the picture's list const (`const value = ["paid", "plan"];`).
- Number format on the chart: the picture's `const format`. In the words: `{largest|money}`.
- A dashed series, an axis name, a highlight: the picture's body. A highlight that depends on the data is a column its table returns.
- A second file: `const plan_file = "data/plan.csv";`, then `files[plan_file]` in the script.
- A text box's sentences: in `texts/<name>.visual.js`.
- A condition or a measure's definition: its one place in the topic's file. Every table that calls it follows.
- A table other sections draw too, or a summary, the answer or a deck reads (`status` lists the sections): the change reaches all of them; name them in your reply. Only this section must change: a new table beside it, and its `draws` line.
- After any change to a calculations file: `status`, and the figures of every section drawing it still agree with the loaded table's.

## Another library piece in its place

1. Replace the section's block, under its marker line, with the text of the new piece, `<lib>/items/<type>/<id>-<name>.visual.js`, and fill it in (`<lib>/support/topics.md`, "A pictures file"). Another block is `same as` it: give that block its own full copy of the old picture first.
2. Its table and words stay. A column the new piece needs: add it to its table.
3. Build, check.

## Move, rename, remove

- Move: move its id in `sections` in the map; into a nested list for a row.
- Rename a section: its block's marker line (and any `same as` line naming it), its key in the words file, and its id wherever the map holds it. Rename a table: its name in `TABLES`, and every `draws` line, `::figures` source and `ANSWER` figure that names it. A deck may read either by name: say so in your reply.
- Remove: its id from the map (`sections`, `draws`, and any `layout`, `height`, `export`, `inside`, `purpose` line or control option), its words entry, its picture's block. A block that is `same as` the removed one: give it the full picture first. Its table: only when the check says nothing draws it.
