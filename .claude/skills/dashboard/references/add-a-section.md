# Add a section, a tab, or a new dashboard

A section is three things: a figure in a table file, one JSX file, one line in the map.

## A new dashboard

1. Copy `.claude/skills/dashboard/starter/` whole, to the folder your brief names.
2. Edit `dashboard.json`; replace `tables/example.py` and `sections/main/S1-example.jsx` with your own.
3. `theme/`: `change-the-look.md`. Filters: `filters.md`. No commentary asked for: delete the example files in `commentary/`.
4. `npm install`, then `python refresh.py`.
5. Write `refresh-steps.md` (the workspace's "Refresh steps").

## The map

`dashboard.json`:

```json
{
  "title": "Claims dashboard",
  "description": "Paid claims by month, type and member",
  "source": "Comes from claims data, October 2024 to September 2026",
  "settings": { "claims_file": "../inputs/claims.csv" },
  "filters": [ { "name": "month", "label": "Month", "control": "period", "all": "All months" } ],
  "tabs": [
    { "id": "overview", "label": "Overview", "sections": [
      { "id": "S2", "figure": "monthly.trend", "purpose": "How paid moves month by month." }
    ] }
  ]
}
```

- A section's line: its `id`, the `figure` it shows (`<table>.<function>`), its `purpose`.
- `id`: the next number never used in this dashboard. `python tool/status.py` lists them.
- `purpose`: your brief's line, as given. None given: one line of your own, and say so.
- Its place in the list is its place on the tab. A new tab: a new entry in `tabs`, and a folder of its `id` under `sections/`.

## Its figure

- In a table file, in Python: `data.md`. Use a table that exists when one has the columns.
- Return everything the section shows: the chart's rows, and each value its sentences name (a top three, a median, a change).

## Its file

`sections/<tab id>/S<n>-<short-name>.jsx`:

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

- Line 1: the id, what it shows, its figure.
- `data` is what the figure returned: a table as a list of rows, a dict as an object.
- Every number in a sentence is a `<Fig>` of a value the figure returned. Never typed, never worked out here. The check notes a `.sort(`, `.filter(` or `.reduce(`.
- `<Commentary id>`: only when your brief asks for commentary. The piece itself: the `commentary` skill.

`<Fig f="...">` formats; `+` before any of them shows the sign:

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

## A library piece

Which one: the `design-plus` skill's main page, "Which visual". Your brief names one: that one, always.

- A chart (`items/charts/<id>.visual.js`): its own block, `const <name> = (() => { ... })();`. Paste the file inside as it is; drop `const file` and the `export const` lines; `export default` becomes `return`. Set its column consts to the figure's columns. Two charts in a section: two blocks, two names.
- A hero card, a table, a text box (`items/<kind>/<id>.jsx`): copy the component function, not its `sample` or `Preview`. Pass the columns as props.
- No `.jsx` beside the item yet: write the section's own from the item's `.visual.js`, keeping its `class` names and a `data-lib="<id>"` on its outer element. Say so in your reply.
- A copy is the section's own: edit it freely. Nothing links back to the library.

## Then

- `python tool/check.py`.
- Your reply: each section's id, tab and place, its figure, the library pieces used, and anything you wrote a purpose for.
