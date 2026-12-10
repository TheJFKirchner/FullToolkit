---
name: presentation
description: Build or change a slide deck (reveal.js HTML) from existing work - an analysis report, a dashboard, the project's data and scripts, a plan. A deck is a few files: the words of each group of slides in one, their visuals in another; charts, tables, hero cards, text boxes and motions are copied from the design library or made for the deck. Use for "make a deck / slides / presentation / readout on ...", or to change, restyle or refresh a deck, or to convert an older deck. Not for .pptx, and not for a written report (that is the reports skill).
---

# Presentation

A slide deck (reveal.js HTML) built from tables that exist already: a report's, a dashboard's, or a project script's. A deck works nothing out.

- What is asked before one is made or changed: `work-grill`'s `references/interviews/deck.md`. A change to this skill: review that page in the same change.
- Building is a builder's. This page is the map: what is on disk, and which reference page goes with which job. The rules are in those pages.

## A deck on disk

```
decks/<name>/
  presentation.html        the deck, put together by every build      open it, send it; never edit
  slides/                  what is edited
    page-map.json            the storyline, the slide order, the table each slide draws, the look and motion lines
    <group>.html             the words of a group of slides, one block per slide
    <group>.visual.js        that group's visuals, one block per visual; each draws the rows of its table
    slides.css               the styles of slides of the deck's own design
    commentary/              the commentary skill's: what each piece is for, and the words of each version
    dev-checked.json         the author's checked text; never edit
  support/                 the look and the drawing code               send it with the deck
  deck.js, screenshot.js   the deck's own copy of the tool             never edit
  rerun-steps.md           how to run this deck again
```

- A group is a section of the deck, the name in its bottom bar: `results.html` and `results.visual.js`. A deck with no sections: `slides.html` and `slides.visual.js`.
- A slide is a block in its group's words file, under its name. Its visual is a block of the same name in the group's visuals file. A new slide adds no file.
- Two visuals that are the same picture on other columns: written once. The second block says `same as` and names its own columns.
- A deck works nothing out and holds no calculation. Every table it draws is a report's, a dashboard's, or one a project script wrote to `data/`.
- A picture and a sentence are written as in a report and a dashboard: a picture copies between the three with no edit, and a figure has the same name on a slide as in the report it comes from.
- A deck holds its own copy of the tool, as a report and a dashboard do: moved or shared, it rebuilds where it is, with Node.js. The built deck needs nothing but `support/`.
- Send `presentation.html` and `support/`. It needs internet. One offline file: the `offline-html` skill.
- A file per slide (`<slide>.html`, `<slide>.visual.js`): the earlier form. The tool refuses it and says so. Forms older still: `references/older-decks.md`.

## Reference pages

A builder reads `references/deck-basics.md` and the one page for its job. A job that touches a picture or a sentence's figures: also `design-library/support/topics.md`. Never more.

| Job | Pages |
| --- | --- |
| A new deck | `deck-basics.md`, `add-a-slide.md`, the topics page |
| Add a slide | `deck-basics.md`, `add-a-slide.md`, the topics page |
| Reword a slide, change or replace its visual, point it at another table, move or remove it | `deck-basics.md`, `change-a-slide.md`, the topics page |
| Theme, fonts, card frame, spacing, motion, effects between slides | `deck-basics.md`, `look-and-motion.md` |
| New data | `deck-basics.md`, `refresh-the-data.md` |
| An earlier deck: the older form, loose files, no `page-map.json`, or no `slides/` | `older-decks.md` alone |

- A slide or a visual from the library: the `design-plus` skill's main page (`.claude/skills/design-plus/SKILL.md`), "Which visual".
- Written words that are not filled from the data: the `commentary` skill.

Deck engine adapted from github.com/ryanbbrown/revealjs-skill (MIT, see `LICENSE-revealjs-skill`).
