# Change a section

Goes with `dashboard-basics.md`.

## Find it

- `python run.py status`: every tab, section, filter and table. A section's files are in `sections/<id>/`.
- A dev label (`S5`, `S5.chart`, `F1`): match on the section's or filter's name when the number differs.
- Open only that section's folder.

## Edits

- Reword: `settings.json` (`headline`, `note`, `basis`). Figures stay `{name|format}`.
- Another figure in the words: return it in `data.py`'s `figures`.
- Another column, series or grouping: `data.py` first, then the visual's column consts.
- Number format on the chart: the visual's `const format`.
- Highlight, axis name, colours: the visual's body. A highlight that depends on the data is a column `data.py` returns.
- A text box's sentences: in its `visual.js`.
- After any change to `data.py`: `status`, and its totals still agree with the table's.

## Another library piece in its place

1. Copy the new piece, `<lib>/items/<type>/<id>-<name>.visual.js`, over `sections/<id>/visual.js`, and fill it in (`dashboard-basics.md`, "A section: three files").
2. `data.py` and `settings.json` stay. A column the new piece needs: add it in `data.py`.
3. Check.

## Tabs, rows, order

- All in the map (`dashboard-basics.md`, "The map"): move a section's name within a tab or to another; put names in a nested list for a row.
- Remove a section: delete its name from the map, then its folder.

## A filter

- Add, move or change one: its line in the map's `filters` (`dashboard-basics.md`, "Filters").
- A section must ignore it: `"ignores": ["<name>"]` in that section's `settings.json`.
- Then `status` (which sections it changes), `check`, and `wording` (the headlines under each value).

## New data

- A replaced input file: `python load.py`, then `check` and `wording`.
- A new value of a slow filter (a new "data as of"): `python load.py --set <name>=<value>`, then `status` (the copy is listed, and is the newest). Earlier copies are untouched.
- A filter made slow, or fast again: its line in the map (`dashboard-basics.md`, "Fast and slow"), then one `load.py --set` per value to keep.
- A new table or column: `dashboard-basics.md`, "The data".
- Read the headlines and notes again: new data may need a new sentence.
