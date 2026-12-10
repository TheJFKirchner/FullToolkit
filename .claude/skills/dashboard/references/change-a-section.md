# Change a section

Goes with `dashboard-basics.md` and `<lib>/support/topics.md`.

## Find it

- `python run.py status`: every tab, section, filter and table, and the table each section draws (`<topic>.<table>`).
- A section's three places: its picture, the block under its id in `visuals/<topic>.visual.js`; its words, under its id in `words/<topic>.json`; its table, in `calculations/<topic>.py`.
- A dev label (`S5`, `S5.chart`, `F1`): match on the section's or filter's name when the number differs.
- Change only those.
- Every edit to a picture takes in its marker line (`// ==== <id> ====`), or a line no other block has.
- `status` says "same picture as" or "also drawn by": the section shares its picture. Your brief names one section: only that one changes (`<lib>/support/topics.md`, "The same picture on other columns"). Unsure which is meant: change the one named, and say so in your reply.

## Edits

- Reword: its words entry (`headline`, `note`, `basis`). Figures stay `{name|format}`.
- Another figure in the words: return it in its table's `figures`.
- Another column, series or grouping: its table first, then the picture's column consts.
- Number format on the chart: the picture's `const format`.
- Highlight, axis name, colours: the picture's body. A highlight that depends on the data is a column its table returns.
- A text box's sentences: in its block.
- A condition or a measure's definition: its one place in the topic's file. Every table that calls it follows.
- A table other sections draw too (`status` lists them): the change reaches all of them; name them in your reply. Only this section must change: a new table beside it, and its `draws` line.
- After any change to a calculations file: `status`, and the totals of every section drawing it still agree with the loaded table's.

## Another library piece in its place

1. Replace the section's block, under its marker line, with the text of the new piece, `<lib>/items/<type>/<id>-<name>.visual.js`, and fill it in (`<lib>/support/topics.md`, "A pictures file"). Another block is `same as` it: give that block its own full copy of the old picture first.
2. Its table and words stay. A column the new piece needs: add it to its table.
3. Check.

## Tabs, rows, order

- All in the map (`dashboard-basics.md`, "The map"): move a section's id within a tab or to another; put ids in a nested list for a row.
- Remove a section: its id and its `draws` line from the map (and any `commentary`, `kind`, `no_title` or `purpose` line), its words entry, its picture's block. A block that is `same as` the removed one: give it the full picture first. Its table: only when the check says nothing draws it.

## A filter

- Add, move or change one: its line in the map's `filters` (`dashboard-basics.md`, "Filters").
- A table must ignore it: `"<topic>.<table>": ["<name>"]` under the map's `ignores`. Every section drawing that table ignores it. One that must not: its own table.
- Then `status` (which sections it changes), `check`, and `wording` (the headlines under each value).

## New data

- A replaced input file: `python load.py`, then `check` and `wording`.
- A new value of a slow filter (a new "data as of"): `python load.py --set <name>=<value>`, then `status` (the copy is listed, and is the newest). Earlier copies are untouched.
- A filter made slow, or fast again: its line in the map (`dashboard-basics.md`, "Fast and slow"), then one `load.py --set` per value to keep.
- A new loaded table or column: `dashboard-basics.md`, "The data".
- Read the headlines and notes again: new data may need a new sentence.
