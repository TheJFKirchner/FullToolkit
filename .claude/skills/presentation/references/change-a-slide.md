# Change a slide

Goes with `deck-basics.md`.

## Find it

```
node <skill>/scripts/deck.js list <deck>
-> 2  slides/paid-by-month.html  S2 · paid-by-month  [CH-01 CT-35]  (has data, figures from data, chart left)
```

- Open only that slide's files. A dev label (`S3`, `S3.chart`): match on the slide's name when the number differs.

## Edits

- Reword: replace the spot's text.
- Another line or bar: add the column to the list const (`const value = ["paid_amount", "allowed_amount"];`). The column must be in the table: the data script first.
- Other data, or another column: `const file`, or that column's const.
- Number format: `const format`.
- Highlight, axis name, colours: the script's body. A highlight that depends on the data is a column the Python writes.
- A text box's sentences: in its script.

## Another library piece in its place

1. Copy the new piece, `<lib>/items/<type>/<id>-<name>.visual.js`, over `slides/<name>.visual.js`, and fill it in (`deck-basics.md`, "A visual file").
2. Keep the old `file`, and the columns the two pieces share.
3. Build, check.

## Where the chart sits

In `slides/<name>.html`, on the `<div data-place=...>`:

| Chart | `data-place` | `grid-template-columns` | First block |
| --- | --- | --- | --- |
| Left | `left` | `3fr 2fr` | the chart |
| Right | `right` | `2fr 3fr` | the commentary |
| Full width | `full` | `1fr; grid-template-rows: 1fr auto` | the chart |

## Move, remove

- Move: move its name in `slides` in the map.
- Remove: delete its name from `slides`, then its files.
