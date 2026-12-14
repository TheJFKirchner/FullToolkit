# A deck

A slide deck in one HTML file (reveal.js). It opens with no internet. It is written the way a dashboard is: a map, one file per slide, figures worked out in Python.

## On disk

```
decks/<name>/
  <name>.html                         the deck: one file, written by the build
  deck.json                           the map: slides in order, sections, look and motion lines
  slides/<section>/S<n>-<name>.jsx    one file per slide
  tables/<table>.py                   only for a figure no report or dashboard has
  data/                               written by the refresh
  commentary/                         written words that change each version
  theme/, theme/motion/               the look; the motions and effects in use
  tool/                               the code that builds the file and checks it
  refresh.py, refresh-steps.md        new data; how to run it again
```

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

- A slide's place in the list is its place in the deck. Its number on screen is that place.
- A slide's id (`S4`) is given once. It never changes and is never reused.
- `sections`: each is a folder under `slides/` and a name in the bottom bar. `title` is in the bar too: 30 characters at most.
- `"bar": false`: no bottom bar, for a title or a closing slide.
- A slide with no figure (a statement, a diagram) has no `figure` line.
- A path (`from`, an input file) is written from the deck's folder.

## A slide's figure

- First choice: one a report or dashboard in the project already has. Then the slide and that output can never disagree.
  - `"figure"` names it, `"from"` is that output's folder, `"filters"` the choices it is shown at (a dashboard only).
- It lacks what the slide needs: the deck's own figure, a function in `tables/<table>.py`. No `from`, no `filters`.
- A wrong number is fixed where it is worked out, never in the slide. One borrowed from another output: say so and stop, unless your job covers that output.
- A borrowed figure changes when its output is refreshed. The deck shows it at its next build.

## Always true

- Every number is worked out in Python. A slide only shows it. Nothing is typed.
- One purpose per slide. A `purpose` already in the map stays as written.
- The deck is the one file `<name>.html`. The build writes it. Never edit it.

## Where next

| For | Page |
| --- | --- |
| A slide's file | `slides.md` |
| Transitions, build steps, motion | `motion.md` |
| The deck's own table file, settings, new data | `../shared/tables-and-figures.md` |
| Theme and fonts | `../shared/look.md` |
| A library slide, chart, card or table | `../design-library/using-an-item.md` |
| Commentary; every command and how much to check | `../shared/commentary.md`, `../shared/checking.md` |
| Running it again; its `refresh-steps.md` | `../shared/refresh-steps.md` |

A new deck: copy `starter/` (beside this page) whole to `decks/<name>/`, make it your own, write `refresh-steps.md`. An output it borrows from is a `First:` line there.
