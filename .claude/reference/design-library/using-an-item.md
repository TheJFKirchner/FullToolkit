# Using a library item

Open the item: `items/<kind>/<id>-<name>` in the library. Its top lines say what it is for and the columns it needs. Copy the part the table names into your output. The copy is yours: change it as the job needs.

| Kind | What you copy | Where it goes |
| --- | --- | --- |
| Chart, animated chart | the whole file | its own block at the top of the section's or slide's file |
| Hero card, table, text box | its component function | the section's or slide's file |
| Slide | its layout functions | the slide's file, inside `<Slide layout="<id>">` |
| Control | nothing: the tool has it | `"control"` on the filter's line: `../dashboard/filters.md` |
| Theme, font set, masthead, tabs or rail | | `../shared/look.md` |
| Motion, effect | its file | a deck's `theme/motion/`: `../deck/motion.md` |

Never copied: `sample`, `Preview`, `basisLine`. Those are for the gallery.

## A chart

Every chart in the library draws in a report, deck or dashboard: ECharts, D3, Chart.js, hand-drawn, HTML, animated. All go in the same way.

```jsx
const paidLine = (() => {
  // CT-35 plain-line, copied from the design library
  const label = "month"; const value = ["paid"]; const format = "$short";
  return (rows, h) => ({ /* the item's code, as it is */ });
})();

<Chart option={paidLine} rows={data.rows} />
```

- The block starts `const <name> = (() => {` and ends `})();`, each at the start of a line.
- Paste the item's file inside it. Then:
  - `export default` becomes `return`.
  - Delete `const file` and every `export const` line. Two exceptions, `css` and `motionJs`: keep them, and delete only the word `export`.
  - Set the names at the top (`label`, `value`, `format`, ...) to your figure's columns and number format.
- Two charts in one file: two blocks, two names.
- D3 or Chart.js is packed into the page by itself when a block uses it.
- An animated chart plays once when it comes into view, and its own buttons work.
- A chart drawn with Plotly or Vega-Lite says so in its box. Pick another.

## A hero card, a table, a text box

```jsx
import { Section, format, title } from "../../tool/index.js";

function PlainTable({ rows, group = "claim_type", measure = "paid", ...rest }) { /* the item's function */ }

<PlainTable rows={data.rows} title="Paid by claim type" />
```

- Copy the one function. Keep what it imports from `tool/index.js`.
- Its props name the sample's columns. Change them to your figure's columns, in the function or where you use it.
- Replace any sample heading or caption.
- It looks wrong, with no styles: the item is newer than the output's tool. Copy `tool/items.css` from the starter over the output's.

## A slide

- Copy the layout's functions into the slide's file and wrap the slide in `<Slide layout="<id>">`.
- The slide's own words and figure go inside. `../deck/slides.md`.

## Your reply

Each item used, by id, and what you changed in your copy.
