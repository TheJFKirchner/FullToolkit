# A slide file

One file per slide. Its chart block, its `<Fig>` numbers and its words work as in a section: `../shared/sections.md`. This page is what only a slide has.

`slides/<section>/S<n>-<short-name>.jsx`:

```jsx
// S5: the three largest months this year. Figure: paid.top_months.
import { Slide, Kicker, Headline, Body, Bullets, Footnote, Notes, Chart, Fig } from "../../tool/index.js";

const monthBars = (() => {
  // CT-34 plain-bars, copied from the design library
  const label = "month"; const value = ["paid"]; const format = "$short";
  return (rows, h) => ({ /* the library chart, pasted unchanged */ });
})();

export default function S5({ data }) {
  return (
    <Slide>
      <Kicker>Paid trend</Kicker>
      <Headline>Three months carried <Fig v={data.share} f=".0%" /> of this year's paid</Headline>
      <Body>
        <Chart option={monthBars} rows={data.rows} />
        <Bullets><li>The largest was <Fig v={data.rows[0].month} f="month" />.</li></Bullets>
      </Body>
      <Footnote>Comes from claims data, January to September 2026; paid claims only.</Footnote>
      <Notes>Pause on the largest month.</Notes>
    </Slide>
  );
}
```

- `<Kicker>`: the small line above the headline. `<Headline>`: the slide's point.
- `<Body>`: the chart, cards, table, text or bullets.
- `<Footnote>`: the source note. `<Notes>`: the speaker's note, never shown on the slide.
- `<Slide className="section-divider">`: a title layout. `<Headline as="h1">`: a large title.
- A slide's layout is its own. A library slide gives a ready one: `../design-library/using-an-item.md`.

## Writing one

- A slide with a visual says what it shows, in its bullets or text.
- Presented live: few words, strong visuals. Sent to be read: the slides carry the argument. Your job says which.
- A bullet needs a number the figure does not return: add it to the figure, then use it. A borrowed figure: add the deck's own figure beside it. Never work a number out in the slide.
- To see what a borrowed figure holds: `python tool/figure.py <script>.<function>`, run in the output it comes from.
- A slide that runs off the page or into the footnote: cut words, or split it. Too much white space: a layout made for less, never words added to fill.
- A long deck gets a divider slide per section. The last slide asks for what the deck is for.

## Changing one

- Find it: `python tool/status.py`. A slide named by its number on screen is that place in the map; match on the id when the two disagree, and say so.
- A headline, a bullet, the footnote, the note: the slide's file.
- Which figure it shows, or its filter choices: its line in the map, and the names the file reads from `data`.
- Reorder: move its line. Another section: change its `section` and move the file; the id and file name stay.
- Remove: delete its line and its file. A figure of the deck's own that nothing reads goes too. A commentary piece it placed now shows nowhere: say so.

## Your reply

Each slide's id, section and place, its figure and where it comes from, the library pieces used.
