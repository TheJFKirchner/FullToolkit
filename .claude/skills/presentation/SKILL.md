---
name: presentation
description: Build or change a slide deck (reveal.js HTML) from existing work - an analysis report, a dashboard, the project's data and scripts, a plan. Each slide is a small file; charts, tables, hero cards, text boxes and motions are copied from the design library or made for the deck. Use for "make a deck / slides / presentation / readout on ...", or to change, restyle or refresh a deck. Not for .pptx, and not for a written report (that is the reports skill).
---

# Presentation

This page is for the main conversation. Builders work from `references/`.

## A deck on disk

```
decks/<name>/
  presentation.html        the deck, put together by every build      open it, send it; never edit
  slides/                  what is edited
    page-map.json            the storyline, the slide order, the look and motion lines
    <slide>.html             one slide: its words, and where its visual sits
    <slide>.visual.js        the slide's visual; reads a table in the project's data/ or a report table
    <slide>.css              the styles of a slide of the deck's own design
    commentary/              the commentary skill's: what each piece is for, and the words of each version
    dev-checked.json         the author's checked text; never edit
  support/                 the look and the drawing code               send it with the deck
  rerun-steps.md           how to run this deck again
```

- One slide is its `.html`, its `.visual.js` files and its `.css`. Slides share no file but the map.
- Several builders at once: each makes its own slides' files only. One last item lists them in the map, builds and checks.
- Send `presentation.html` and `support/`. It needs internet. One offline file: the `offline-html` skill.

## The storyline

Yours to write and keep: `"purpose"` in `slides/page-map.json`.

```json
"purpose": {
  "paid-by-month": "Paid rose every month; sets up the cost question.",
  "next-steps": "What the room is asked to decide."
}
```

- One line per slide, in deck order: the slide's name, then why it is there. Two sentences at most; fewest words.
- The name is the name of the slide's files.
- Agree it with the user before anything is built: the audience, the one message, the slides and their purposes.
- A slide added, dropped or given a new job: change its line first.
- No deck yet: the storyline goes in the brief; the builder writes it into the map as given.

## Settle with the user

- What is asked: `work-grill`'s `references/interviews/deliverable.md`.
- Every chart, table and figure comes from a table a project script wrote. A deck works nothing out.
- A table or a number that does not exist yet: its own brief item, for the script, before the deck's.
- What the deck is for: a decision, agreement or a discussion. The last slide asks for it.
- One use, said in every brief. Presented live: few words, strong visuals. Sent to be read: the slides carry the whole argument.
- The shape: the main message first, then the slides that support it, then what is asked. One message per slide.
- A long deck gets a divider slide per section. A short one needs no introduction.
- Per slide: what it shows, and the table it reads.
- Told "just do it": list what you assumed.
- Written words that are not filled from the data: the `commentary` skill.

## Builder pages

A builder reads two pages of this skill, never more: `references/deck-basics.md` and the one page for its job. Name both in its brief.

| Job | Pages, in `references/` |
| --- | --- |
| A new deck | `deck-basics.md`, `add-a-slide.md` |
| Add a slide copied from the library | `deck-basics.md`, `add-a-slide.md` |
| Add a slide of the deck's own design | `deck-basics.md`, `add-a-slide.md` |
| Reword a slide, change or replace its visual, move or remove it | `deck-basics.md`, `change-a-slide.md` |
| Theme, fonts, card frame, spacing, motion, effects between slides | `deck-basics.md`, `look-and-motion.md` |
| New data | `deck-basics.md`, `refresh-the-data.md` |
| An earlier deck: loose files, no `page-map.json`, or no `slides/` | `deck-basics.md`, `older-decks.md` |
| Save a slide to the library | no builder: `save-a-visual-to-the-library.md` is yours |

Deck engine adapted from github.com/ryanbbrown/revealjs-skill (MIT, see `LICENSE-revealjs-skill`).
