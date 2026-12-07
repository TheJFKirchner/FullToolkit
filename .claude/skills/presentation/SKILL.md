---
name: presentation
description: Build or change a slide deck (reveal.js HTML) from existing work - an analysis report, a dashboard, the project's data and scripts, a plan - by copying slides, charts, tables, hero cards and motions from the design library as visual scripts that read the project's data files. Use for "make a deck / slides / presentation / readout on ...", or to change, restyle or refresh a deck. Not for .pptx, and not for a written report (that is the reports skill).
---

# Presentation

One HTML file per deck, built from one file per slide. Each chart, table, hero card, text box or animated chart is a visual script (the design library's `support/chart-scripts.md`) that reads a chart-ready table in the project's `data/` folder or a report table. Its top says where its data comes from; edit it there. Refresh: rerun the data script, rebuild.

## A deck on disk

```
decks/<name>/
  page-map.json                the deck's title, its theme file and its slides in order                                edit
  slides/<name>.html           one slide; each visual sits in a spot as <div data-visual-file="<name>.visual.js">      edit
  slides/<name>.visual.js      the slide's visual: one file, its css inside; header names the data file and columns    edit
  slides/<name>.visual-2.js    a second box on the slide (CH-06's chart-2, a text box beside a chart)                    edit
  motion/<name>.js             a motion, copied when added (draw-in.js); the map's `motion` line names it             edit
  theme.css                    the theme, copied from the library                                                      edit
  fonts.css, card-frame.css    the font set and card frame, when chosen (`fonts`, `card-frame`)                        send it with the deck
  host-libraries.json          the drawing libraries the host files load                                               never edit
  styles.css                   spacing and sizes                                                                       edit
  presentation.html            built from the map and slides/ by every build                                           send it; never edit
  host-runtime.js, host-motion.js, host.css   the shared drawing code and styles; copied from the library once, when the deck is made   never edit
  <font>-OFL.txt               a theme font's licence (TH-04 to TH-07)                                                 send it with the deck
```

## The page map

Which slides, in what order. Move, drop, retitle: edit it.

```json
{
  "title": "June claims review",
  "theme": "theme.css",
  "slides": ["title", "paid-by-month", "paid-by-type", "hero-total", "next-steps"]
}
```

- `slides`: file names in `slides/`, no `.html`, first slide first. A slide's number: its place in the list. No file is renamed.
- Move: move the line. Drop: delete the line (files stay; `list` and `build` name unlisted slide files). `add` writes the line.
- `title`: bottom bar; 30 characters at most.
- `theme`: this deck's own copy. Line 1 names the library theme. Only the `theme` command takes a library id; the map names the copied file.
- `fonts` (optional): `"fonts": "fonts.css"`, the font set for the whole deck. `deck.js fonts <deck> <FS id>` copies it and writes the line. No line: the theme's fonts.
- `card_frame` (optional): `"card_frame": "card-frame.css"`, the outside of every hero card and table. `deck.js card-frame <deck> <CF id>` copies it and writes the line. No line: the standard card. One slide's card in another frame: `"card_frames": { "hero-total": "card-frame-editorial.css" }` (`card-frame <deck> <CF id> --in hero-total`).
- A hero card's file never set a font, a border, a fill or a text size: change the font set or the frame.
- `motion` (optional): `{ "paid-by-month": "draw-in" }`: slide, then the motion. The file `motion/<name>.js`, copied by `deck.js motion <deck> <MO id>`. Plays when the slide is shown. Motions: draw-in, grow, count-up, focus (`{ "kind": "focus", "on": "West" }`). A motion never brings a chart (an animated chart is added like any chart slide).
- A listed name with no slide file: the build stops and names it.
- An older deck keeps its file names (`02-paid-by-month`); their numbers mean nothing now.
- A build reads nothing from the design library: every piece is this deck's own copy, the shared files included (`host-tools/`: the build's own code, about 95 KB). `deck.js update-library <deck>` replaces the shared files with the library's and says what changed; only when asked, or when `add` says the deck's shared files are older than the library's and the new slide does not draw right.

- Send `presentation.html`, `styles.css`, `theme.css`, `motion/`, `fonts.css`, each card-frame css the map lists, the host files (and any licence file). It needs internet. One offline file: the `offline-html` skill.
- Sources are named from the project folder (two above `decks/<name>/`): `data/<table>.csv` or `.json`, `reports/<report>::<section>::<table>`, or `reports/<report>::<section>::metrics` (that section's metrics as one row).

## Commentary

- Written words that are not filled from the data: the `commentary` skill. Files `commentary-shell.json` and `commentary.json`, in the deck folder.
- Show a piece: `[[C1]]` in a slide's bullet or text spot (`<li>[[C1]]</li>`), or among a text box's sentences.
- A sentence with a figure and a judgement: split it. The figure sentence is a placeholder sentence on the slide; the judgement is commentary.
- Build problems: an id with no item; a `{...}` in one. Warning: an item no slide shows.
- Dev mode: marked as written; hover shows `C1: <source>`; a click edits `commentary.json`.

## Before a new deck or a change

- What is asked: the `work` skill's `references/interviews/deliverable.md`. No question list here: this page says what can be chosen.
- A deck is written for one use: presented live, or sent to be read.
- A deck of more than 10 slides is built in parts.
- It draws on a report, a dashboard, the project's script or the plan.

## Rules

- Agree the storyline first: audience, one message, sections (purpose, slide count, each slide's purpose). Then the visuals: a library id per slide, a layout sized to its content, and the `data/` table each reads. Told "just do it": list what you assumed.
- A visual reads a prepared table: one row per bar or point, summed, sorted and worked out in Python. The script draws only.
- One purpose per slide. Sentence case; every headline, bullet, label and note starts with a capital; acronyms as the project writes them.
- A slide with a visual says what it shows in its bullets or text spots.
- Picking a visual to add:
  - Named: use it.
  - One or two, not named: builder picks from the type's index page. Reports the pick and the runner-up.
  - Wrong pick: swap.
  - Subject unclear: ask what it shows.
  - Three or more, a large change, or a new deck with many visuals: offer `design-advisor`. Optional; the user decides.
  - Own design: only when asked, or nothing fits.
- A figure in the words, footnote included, is a placeholder (`{latest:$short}`, `{row[West]:,}`), never typed. `add`, `data` and `show <deck> <slide>` print them. A figure no data holds goes into a `data/` table first, written unrounded by the project's script.
- Footnote: one line: what data, what period, what was left out. No log ids, script names or file paths on a slide.
- Words that hold across versions come from `project-log.md`; a slide's words are written from its data: run the script that builds the slide's data file and write from what it prints. Rerun projects (`Rerun: yes`): copy the delivered deck to `versions/<period>/<name>-<period>.html`; never touch an earlier version.
- A missing part never blocks: the slide goes in with a `MANUAL:` line.
- Edit slide files and visual scripts only; never `presentation.html`, the host copies or the scripts.
- Pictures: the contact sheet pages only (`sheet-1.png`, `sheet-2.png`, six slides each, temporary folder), once all slides are in; twice at most. Only when the builder's "Pictures" rule allows one.
- No real company names or logos in the deck's own words.

## To do this | Read this

| To do this | Read this |
| --- | --- |
| Move or drop a slide; change the deck's title | `page-map.json` ("The page map", above); then `node <skill>/scripts/deck.js build <deck>` |
| Start a new deck | `references/make-a-deck.md` |
| Add a slide, chart, table, hero card or text box | `references/add-a-slide.md` |
| Add a motion, or an animated chart | `references/add-an-animation.md` |
| Reword a slide, change or swap its visual, placeholders, data for a slide's words | `references/change-a-slide.md` |
| Dev mode: labels, marks, reword by clicking | `references/dev-mode.md` |
| A visual the library lacks | `references/make-your-own-slide.md` |
| New data | `references/refresh-the-data.md` |
| Theme, spacing, title, where the chart sits | `references/change-theme-or-layout.md` |
| Save a slide to the library | `references/save-a-visual-to-the-library.md` |
| An old-form deck (no `page-map.json`, data copied into slides, a static chart or typed table), or one with no `slides/` | `references/older-decks.md` |

Deck engine adapted from github.com/ryanbbrown/revealjs-skill (MIT, see `LICENSE-revealjs-skill`).
