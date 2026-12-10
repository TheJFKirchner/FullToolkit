# Change a slide

Goes with `deck-basics.md` and `<lib>/support/topics.md`.

## Find it

```
node deck.js list
->  2  S2 · paid-by-month  [CT-35]  (has data, figures from data, chart left)
       words: slides/results.html#paid-by-month
       picture: slides/results.visual.js#paid-by-month (also drawn by lines-by-month)
       table: data/paid_by_month.csv
```

- `list` names where its words and its visual are, as `file#name`. Change only that slide's blocks. A dev label (`S3`, `S3.chart`): match on the slide's name when the number differs.
- Every edit takes in the block's own first line (`<section id=...>`, `// ==== <name> ====`), or a line no other block has.
- `list` says "same picture as" or "also drawn by": the visual shares its picture. Your brief names one slide: only that one changes (`<lib>/support/topics.md`, "The same picture on other columns"). Unsure which is meant: change the one named, and say so in your reply.

## Edits

- Reword: replace the spot's text. Figures stay `{name|format}` placeholders; `show` prints the ones on offer.
- Another line or bar: add the column to the list const (`const value = ["paid_amount", "allowed_amount"];`). The column must be in the table.
- Another table: the slide's `draws` line in the map. Then each column const against the new table's columns: the same thing may be named otherwise there (`month`, `paid_date`), and build names a const that no longer fits. Then the deck's `rerun-steps.md`, where it says what the deck reads.
- Another column: that column's const.
- A dashboard's table at other choices: the slide's line under the map's `filters`.
- A column or a figure the table lacks: not yours to add. Say so in your reply: it belongs to the report's or dashboard's own file, or the project's script.
- Number format: `const format`.
- Highlight, axis name, colours: the script's body. A highlight that depends on the data is a column of the table.
- A text box's sentences: in its script.

## Another library piece in its place

1. Replace the visual's block, under its marker line, with the text of the new piece, `<lib>/items/<type>/<id>-<name>.visual.js`, and fill it in (`deck-basics.md`, "A visuals file"). Another block is `same as` it: give that block its own full copy of the old picture first.
2. `const file = "rows";`, and the columns the two pieces share. The `draws` line stays.
3. Build, check.

## Where the chart sits

In the slide's block, on the `<div data-place=...>`:

| Chart | `data-place` | `grid-template-columns` | First block |
| --- | --- | --- | --- |
| Left | `left` | `3fr 2fr` | the chart |
| Right | `right` | `2fr 3fr` | the commentary |
| Full width | `full` | `1fr; grid-template-rows: 1fr auto` | the chart |

## Move, remove

- Move: move its name in `slides` in the map, then its block within its words file, so the file reads in deck order.
- To another section of the deck: cut its blocks from its group's two files and paste them into the other group's, then move its name in `slides`. Its rules in `slides/slides.css` stay. Its `data-section`: as its new group's slides have it. A file left with no slide: delete it.
- Remove: delete its name from `slides`, and its `draws`, `filters` and `purpose` lines, then its blocks and its rules in `slides/slides.css`. A block that is `same as` the removed one: give it the full picture first.
