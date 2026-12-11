---
name: presentation
description: Build or change a slide deck - one HTML file (reveal.js) that opens with no internet, written the same way as a dashboard (one JSX file per slide, one map, figures worked out in Python). A slide's figures are borrowed from a report or dashboard in the project, or come from the deck's own table file. Use for "make a deck / slides / presentation / readout on ...", or to change, restyle or refresh a deck. Not for .pptx, and not for a written report (that is the reports skill).
---

# Presentation

A slide deck in one HTML file. Written as a dashboard is: a map, one file per slide, figures worked out in Python when the deck is built.

- What is asked before one is made or changed: `work-grill`'s `references/interviews/deck.md`. A change to this skill: review that page in the same change.
- Building is a builder's: this page, then the one page for its job.

## A deck on disk

```
decks/<name>/
  <name>.html             the deck: one file, written by the check; open it, send it; never edit
  deck.json               the map: the slides in order, each one's section, purpose and figure; the look and motion lines; the version
  refresh.py              the one command: new data, the check, the file
  refresh-steps.md        how to run this deck again
  slides/<section>/S<n>-<name>.jsx    one file per slide: headline, chart, cards or table, bullets, footnote, speaker note
  tables/<table>.py       only for a figure no report or dashboard has; a dashboard's table file, unchanged
  data/                   written by the refresh; never edit
  commentary/             the commentary skill's
  theme/, theme/motion/   the look; the motions and effects in use
  tool/, package.json, vite.config.js      the tool; never edit
```

- A slide's id (`S4`) is permanent: given once, counting up, never changed on a move, never reused. Its number on screen is its place in the map.
- A section of the deck is a folder under `slides/`, and the name in the bottom bar.

## Always

- Every number is worked out in Python, by a figure: borrowed from a report or dashboard, or in the deck's own table file. A slide only shows. Nothing is typed, nothing worked out in JSX.
- A bullet needs a number the slide's figure does not return: add it to the figure, then use it. Never in the slide.
- A wrong number is fixed where it is worked out, never in the slide.
- One purpose per slide. Presented live: few words, strong visuals. Sent to be read: the slides carry the argument. Your brief says which.
- Edit only what your brief covers. You name the slides and their sections; your reply says what you added and where.
- Never edit `tool/`, `data/`, the built file, or a `"purpose"` line already in the map.
- After any change: `python tool/check.py`. Each problem names the file and the fix: do it, check again.

## The commands

Run in the deck folder. `npm install` once, first.

```
python refresh.py [--set name=value]  the deck's own tables, then the check, which writes the file
python tool/check.py                  the map against the files, every figure, the file built, opened offline, every slide measured
python tool/build.py                  the file only
python tool/status.py                 each slide (number, id, section, file, figure, purpose, builds and motion), the tables
python tool/figure.py <table>.<fn>    prints what one of the deck's own figures returns
```

## Your page

One page for your job, in `references/`.

| Job | Page |
| --- | --- |
| A new deck; add a slide | `add-a-slide.md` |
| Reword a slide, change its figure or its visual, move or remove it | `change-a-slide.md` |
| Theme, fonts, transitions, build steps, motion | `look-and-motion.md` |
| The deck's own table file, a setting, new data | the `dashboard` skill's `references/data.md` |

- A slide or a visual from the design library: the `design-plus` skill's main page, "Which visual".
- Written words that are not filled from the data: the `commentary` skill, not yours.
- The author's view: the `dev-mode` skill.

Slide engine: reveal.js and its React package.
