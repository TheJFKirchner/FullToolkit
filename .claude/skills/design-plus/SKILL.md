---
name: design-plus
description: The design library - the shared charts, tables, hero cards, text boxes, slides, controls, mastheads, motions and themes that reports, decks and dashboards copy from. Use to add a library item to a report, deck or dashboard ("add chart CT-05 to my deck"), to save a visual the user likes ("save that"), or to add, change, rename or retire a library item. Not for choosing the visuals of a storyline (the design-advisor agent).
---

# Design plus: the design library

Ready-made pieces in `design-library/`, beside `.claude`. A report, deck or dashboard copies a piece and owns the copy.

For the builder. The main conversation needs this page only to save a visual or change the library itself.

## Which visual

1. Your brief names one (`CT-05`): use it.
2. It names none: read the type's list, `design-library/support/index/charts.md` (`tables.md`, `slides.md`, ...; `support/index.md` names every list). One fits: use it, and say which in your reply.
3. None fits: write the output's own, as that output's add page says. Never a new library item.

## Add a library item to a report, deck or dashboard

- Find it: the type's list, `design-library/support/index/charts.md` (`tables.md`, `slides.md`, ...), one line per item. Given an id: go straight to it.
- Open it: `design-library/items/charts/<id>-<name>` (the folder has the list's name). Read it: its top lines say what it is for and the columns it needs.
- Copy its code to where the output keeps its pictures. That output's own page says where. Leave behind the sample rows (`sample`) and any `basisLine`, `keyHtml`, `wrapHtml`.
- At the top, name your columns in place of the sample ones, and set the number format.
- Replace any sample heading or caption.
- Run the output's check.

## Where things are

| In `design-library/` | Holds |
| --- | --- |
| `support/index.md` | The types, each with its list |
| `support/index/<type>.md` | One line per item: id, name, what it is for, the columns it needs |
| `items/<type>/` | The items |
| `gallery.html` | Every item in every theme, to look through |
| `previews/` | Written by the check. Never read, never copied |

- An item is one file: `<id>-<name>.visual.js` when it shows data, else `.css` or `.js`.
- A piece of several files is a small folder: a slide, a masthead, the page frame, a theme or font set with its own font. Its `item.md` says what it is; copy the other files, never `item.md` or `sample.json`.
- The top of every item: its id and name; `Use for`, what it is for; `data:`, the columns it needs.
- A slide names the chart it uses (`data-item="CT-44"`): copy the slide, then that chart.
- Colours and fonts are theme names (`var(--blue)`), never typed, so every item takes any theme.

## Add an item to the library

1. Copy the nearest item of that type under the next free id and a new name. The id: the check with `--next-id chart` (or `table`, `hero-card`, ...). The library already has one for the job: change that one instead.
2. Change it, its top lines too.
3. Made-up sample rows inside it: 4 to 6 round rows, columns named for their role (`group`, `measure_a`). No real names, no dates, nothing from a project.
4. Run the check until clean. Each failure names its fix.

- "Save that" on a visual in a project: launch the `design-librarian` agent with the library folder and the visuals. It does the same four steps.
- Rename: the file or folder, and its line 1. Retire: delete it and add its id to `support/retired-ids.txt`.
- Writing a picture's code from scratch: `references/writing-a-picture.md`.

## The check

`node .claude/skills/design-plus/scripts/build-index.js`, from the workspace root.

- Checks every item, then writes the lists, the previews and the gallery.
- One item: `node design-library/support/item.js check <id>`. A picture of it: `shot <id> --out <file>.png`.
