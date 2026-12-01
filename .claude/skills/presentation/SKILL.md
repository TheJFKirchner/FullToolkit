---
name: presentation
description: Build or change a slide deck (reveal.js HTML) from existing work - the project log or results log, an analysis report, a dashboard, a plan - by copying slides, charts, tables and animations from the design library as visual scripts that read the project's data files. Use for "make a deck / slides / presentation / readout on ...", or to change, restyle or refresh a deck. Not for .pptx, and not for a written report (that is the reports skill).
---

# Presentation

One HTML file per deck, built from one file per slide. Each chart, table, hero card, text box or animation is a visual script (the design library's `support/chart-scripts.md`) that reads a chart-ready table in the project's `data/` folder or a report table. Its top says where its data comes from; edit it there. Refresh: rerun the data script, rebuild.

## A deck on disk

```
decks/<name>/
  slides/NN-<name>.html        one slide; each visual sits in a spot as <div data-visual-file="NN-<name>.visual.js">   edit
  slides/NN-<name>.visual.js   the slide's visual script: header names the data file and columns                       edit
  slides/NN-<name>.visual-2.js a second box on the slide (CH-06's chart-2, a text box beside a chart)                    edit
  styles.css                   settings at the top, then the theme                                                     edit the settings only
  presentation.html            built from slides/ by every build                                                       send it; never edit
  host-runtime.js, host-motion.js   copied from the library by every build                                             never edit
  <font>-OFL.txt               a theme font's licence (TH-04 to TH-07)                                                 send it with the deck
```

- Send `presentation.html`, `styles.css` (and any licence file). It needs internet. One offline file: the `offline-html` skill.
- Sources are named from the project folder (two above `decks/<name>/`): `data/<table>.csv` or `.json`, `reports/<report>::<section>::<table>`, or `reports/<report>::<section>::metrics` (that section's metrics as one row).

## Rules

- Agree the storyline first: audience, one message, sections (purpose, slide count, each slide's purpose). Then the visuals: a library id per slide, a layout sized to its content, and the `data/` table each reads. Told "just do it": list what you assumed.
- A visual reads a prepared table: one row per bar or point, summed, sorted and worked out in Python. The script draws only.
- One purpose per slide. Sentence case; every headline, bullet, label and note starts with a capital; acronyms as the project writes them.
- A slide with a visual says what it shows in its bullets or text spots.
- A figure in the words, footnote included, is a placeholder (`{latest:$short}`, `{row[West]:,}`), never typed. `add`, `data` and `show <deck> <slide>` print them. A figure no data holds goes into a `data/` table first, written unrounded by the project's script.
- Footnote: one line: what data, what period, what was left out. No finding numbers, log ids, script names or file paths on a slide.
- Words that hold across versions come from `project-log.md`; a period's takeaways from its `results.md`. Rerun projects (`Rerun: yes`): copy the delivered deck to `versions/<period>/<name>-<period>.html`; never touch an earlier version.
- A missing part never blocks: the slide goes in with a `MANUAL:` line.
- Edit slide files and visual scripts only; never `presentation.html`, the host copies or the scripts.
- Pictures: the contact sheet only (`sheet.png`, temporary folder), once all slides are in; twice at most.
- No real company names or logos in the deck's own words.

## To do this | Read this

| To do this | Read this |
| --- | --- |
| Start a new deck | `references/make-a-deck.md` |
| Add a slide, chart, table, hero card or text box | `references/add-a-slide.md` |
| Add an animation | `references/add-an-animation.md` |
| Reword a slide, change or swap its visual, placeholders, data for a slide's words | `references/change-a-slide.md` |
| Dev mode: labels, marks, reword by clicking | `references/dev-mode.md` |
| A visual the library lacks | `references/make-your-own-slide.md` |
| New data | `references/refresh-the-data.md` |
| Theme, spacing, title, where the chart sits | `references/change-theme-or-layout.md` |
| Save a slide to the library | `references/save-a-visual-to-the-library.md` |
| An old-form deck (data copied into slides, a static chart or typed table), or one with no `slides/` | `references/older-decks.md` |

Deck engine adapted from github.com/ryanbbrown/revealjs-skill (MIT, see `LICENSE-revealjs-skill`).
