# Add a slide, or a new deck

A slide is a line in the map and one JSX file. Its figure is borrowed, or the deck's own.

## A new deck

1. Copy `.claude/skills/presentation/starter/` whole, to `decks/<name>/`.
2. Edit `deck.json`; replace `slides/main/*` with your own.
3. `tables/`: your own table files, or delete the folder when every figure is borrowed. No commentary asked for: delete the example files in `commentary/`.
4. `npm install`, then `python refresh.py`.
5. Write `refresh-steps.md` (the workspace's "Refresh steps"). An output it borrows from is a `First:` line.

- A long deck gets a divider slide per section. A short one needs no introduction. The last slide asks for what the deck is for.

## The map

`deck.json`:

```json
{
  "title": "Claims readout",
  "sections": { "trend": "Paid trend" },
  "settings": { "claims_file": "../../inputs/claims.csv", "year": "2026" },
  "slides": [
    { "id": "S1", "section": "opening", "purpose": "Title.", "bar": false },
    { "id": "S3", "section": "trend", "purpose": "How paid moves month by month.",
      "figure": "monthly.trend", "from": "../../dashboard", "filters": { "claim_type": "facility" } },
    { "id": "S5", "section": "trend", "purpose": "The three largest months this year.",
      "figure": "paid.top_months" }
  ]
}
```

- `title`: the bottom bar; 30 characters at most. `sections`: a folder's name in the bar.
- A slide's line: its `id` (the next number never used; `python tool/status.py` lists them), its `section`, its `purpose` (your brief's line, as given; none given: one of your own, and say so).
- Its place in the list is its place in the deck. `"bar": false`: no bottom bar (a title, a closing).
- A slide with no figure (a statement, a diagram): no `figure` line.
- A path (`from`, an input file in `settings`) is written from the deck's folder.

## Its figure

- First choice: one a report or dashboard in the project already has, so the slide and that output never disagree. `"figure"` names it, `"from"` is that output's folder, `"filters"` the choices it is shown at (a dashboard only).
  - See what it returns, in that output's folder: `python tool/figure.py monthly.trend --filter claim_type=facility`.
  - Never edit the other output unless your brief says so. It lacks what the slide needs: the deck's own figure.
- The deck's own: a function in `tables/<table>.py`, written as a dashboard's is: the `dashboard` skill's `references/data.md`. No `from`, no `filters`.
- A figure returns everything the slide shows: the chart's rows and each value its words name.

## Its file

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

- Line 1: the id, what it shows, its figure.
- Every number in the words is a `<Fig>` of a value the figure returned. The formats: the `dashboard` skill's `references/add-a-section.md`.
- `<Footnote>`: one line: what data, what period, what was left out. `<Notes>`: the speaker's note; never shown on the slide.
- A slide with a visual says what it shows in its bullets or text.
- `<Commentary id>`: only when your brief asks for commentary.

## A library piece

Which one: the `design-plus` skill's main page, "Which visual". Your brief names one: that one, always.

- A slide (`items/slides/<id>-<name>.jsx`): copy its layout function into the slide file, and write the slide's words inside it. Not its `sample` or `Preview`.
- A chart, a hero card, a table, a text box: as in a dashboard: the `dashboard` skill's `references/add-a-section.md`, "A library piece".

## Then

- `python tool/check.py`. A slide that runs off or into the footnote is a problem: cut words, or split the slide. `white space`: a layout made for less content, never words added to fill.
- Your reply: each slide's id, section and place, its figure and where it comes from, the library pieces used.
