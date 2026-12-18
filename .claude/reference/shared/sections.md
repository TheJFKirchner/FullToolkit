# A section file

One file per section. A report's and a dashboard's are the same. A deck's slide adds a few parts: `../deck/slides.md`.

`sections/<tab>/S<n>-<short-name>.jsx`:

```jsx
// S2: paid by month, with a sentence naming the largest month. Figure: monthly.trend.
import { Section, Chart, Text, Fig, Commentary } from "../../tool/index.js";

const paidLine = (() => {
  // CT-35 plain-line, copied from the design library
  const label = "month"; const value = ["paid"]; const format = "$short";
  return (rows, h) => ({ /* the library chart, pasted unchanged */ });
})();

export default function S2({ data }) {
  const top = data.top3[0];
  return (
    <Section title="Paid by month">
      <Chart option={paidLine} rows={data.rows} />
      <Text>The largest month was <Fig v={top.month} f="month" /> at <Fig v={top.paid} f="$short.1" />.</Text>
      <Commentary id="C1" />
    </Section>
  );
}
```

- Line 1 says the id, what the section shows and its figure.
- `data` is what the figure returned. The file shows it and works nothing out: no sum, sort or filter here.
- A chart sits in its own block at the top. One copied from the design library, or a card or table from it: `../design-library/using-an-item.md`. One you write yourself has the same shape: `../design-library/writing-a-chart.md`.
- A number in a sentence is a `<Fig>` of a value the figure returned.
- A figure can find too little to answer from: show what it says in words, in place of the chart.
- `<Commentary id>` only when your job asks for commentary: `commentary.md`.

## `<Fig>` formats

`+` in front of any of them shows the sign.

| Format | Gives |
| --- | --- |
| `,` `,.2` | 1,234.5 · 1,234.50 |
| `$,` `$,.2` | $1,235 · $1,234.50 |
| `short` `short.1` | 1.2K · 7.0M |
| `$short` `$short.1` | $660K · $660.0K |
| `.1%` | 5.2%, from 0.052 |
| `month` | Sep 26, from 2026-09 |
| `text` | as it is |
| `{v} days` `{v.1} points` | 12 days · 4.1 points |

## Words

- A title says what the data shows. A bullet adds something the title does not.
- Write only what the figures support. A cause or a reason goes in only when your job gives it.
- A recommendation needs evidence in the data. Without it, say what to look at next.
- A source note is one line: what data, what period, what was left out ("Comes from claims data, January to December 2026; denied claims left out"). One per table or set of figures, never one per figure.
- No file paths, script names or project log ids (`P2`) on a page.

## Changing one

Find it with `python tool/status.py`: each section's id, tab, file and figure. Say in one line what the piece is now, before you change it.

| Change | Where |
| --- | --- |
| A title, a sentence, a bullet | the section's file |
| A number is wrong, or a sentence needs one it lacks | the figure, in its analysis script |
| The chart's kind or look | the chart's block in the section's file |
| Which figure it shows | its `figure` line in the map, and the names the file reads from `data` |
| Rows shown, their order, a top N | the figure |

- A figure two sections share: change it for one of them by adding a new figure beside it.
- Another output may borrow a figure (a deck's slide). Changing it changes that output too: say so.
- Reorder: move its line in the map. Another tab: move the line and the file; the id and file name stay.
- Remove: delete its line and its file. A figure nothing reads any more goes too. A commentary piece it placed now shows nowhere: say so.

## Your reply

Each section's id, tab and place, its figure, the library pieces used. For a change: what it was, what it is now, and every other section the change reached.
