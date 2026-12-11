# Change a section

## Find it

- `python tool/status.py`: each section's id, tab, file, figure and purpose.
- A section named by id (`S5`): its file is `sections/<tab>/S5-*.jsx`. Its numbers: the figure its map line names, in `tables/`.
- Say in one line what the piece is now, before changing it.

## Edits

| Change | Where |
| --- | --- |
| A title, a sentence, a bullet | the section's file |
| A number is wrong, or a sentence needs a number it lacks | the figure, in its table file. `data.md` |
| The chart's kind or look | the chart's block in the section's file |
| Which figure it shows | its `figure` line in the map, and the names the file reads from `data` |
| Rows shown, their order, a top N | the figure. Never in the section |
| Commentary | the `commentary` skill |

- A figure two sections share: a change for one of them is a new figure beside it, and that section's map line.
- Adding a value to a figure never breaks the sections that share it; removing or renaming one does: `status` lists who reads it.

## Another library piece in its place

- Replace the chart's block, or the copied component, with the new piece: `add-a-section.md`, "A library piece".
- Keep the section's id, file name, title and sentences unless the brief says otherwise.
- The new piece needs a column the figure does not return: add it to the figure.

## Move, reorder, remove

- Reorder on a tab: move its line in the map.
- To another tab: move its line, and move its file to that tab's folder. The id and the file name stay.
- Remove: delete its line and its file. Its id is never used again. A figure nothing reads any more: delete it; a table no figure needs: delete its file and its Parquet file.
- Never renumber.

## Then

- `python tool/check.py`.
- Your reply: what the piece was, what it is now, and every other section the change reached.
