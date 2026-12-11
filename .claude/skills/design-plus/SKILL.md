---
name: design-plus
description: The design library - the shared charts, tables, hero cards, text boxes, slides, controls, mastheads, motions and themes that reports, decks and dashboards copy from. Use to add a library item to a report, deck or dashboard ("add chart CT-05 to my deck"), to save a visual the user likes ("save that"), or to add, change, rename or retire a library item. Not for choosing the visuals of a storyline (the design-advisor agent).
---

# Design plus: the design library

Ready-made pieces in `design-library/`, beside `.claude`. A report, deck or dashboard copies a piece and owns the copy.

For the builder. The main conversation needs this page only to save a visual or change the library itself.

## Which visual

1. Your brief names one (`CT-05`): use it.
2. It names none: read the type's list, `design-library/support/index/charts.md` (`tables.md`, `hero-cards.md`, `slides.md`, ...; `support/index.md` names every list). One fits: use it, and say which in your reply.
3. None fits: write the output's own, as that output's add page says. Never a new library item.

## Add a library item to a report, deck or dashboard

- Find it: the type's list, one line per item. Given an id: go straight to it.
- Open it: `design-library/items/<type>/<id>-<name>` (the folder has the list's name). Its top lines say what it is for and the columns it needs.
- Which file:

| Type | File | Copied how |
| --- | --- | --- |
| A chart | `<id>-<name>.visual.js` | pasted whole into its own block in the section's or slide's file |
| A hero card, a table, a text box | `<id>-<name>.jsx` | its component function, with the columns passed as props |
| A slide | `<id>-<name>.jsx` | its layout function; the slide's words go inside it |
| A filter control | none: it is part of the dashboard tool | a `control` on the filter's line in the map |
| A theme, a font set | its `.css` | over the output's `theme/theme.css` or `theme/fonts.css` |
| A motion, an effect | its `.js` or `.css` | into a deck's `theme/motion/` |

- Leave behind the sample rows (`sample`), the `Preview`, and any `basisLine`.
- Name your columns in place of the sample ones, and set the number format. Replace any sample heading or caption.
- The steps in full: the `dashboard` skill's `references/add-a-section.md`, "A library piece"; a slide or a motion: the `presentation` skill's pages.
- Run the output's check.

## Where things are

| In `design-library/` | Holds |
| --- | --- |
| `support/index.md` | The types, each with its list |
| `support/index/<type>.md` | One line per item: id, name, what it is for, the columns it needs, and `React form` when it has one |
| `items/<type>/` | The items |
| `gallery.html` | Every item, to look through |
| `previews/` | Written by the check. Never read, never copied |

- A chart is one file, `<id>-<name>.visual.js`: settings for the charting engine, the same in all three outputs.
- A hero card, table or text box has two files of one id: `.visual.js` (the original, which the gallery draws) and `.jsx` (the React form, the one an output copies). A newer item may be `.jsx` only.
- A slide is a folder (its original) and `<id>-<name>.jsx` beside it.
- The top of every item: its id and name; `Use for`, what it is for; `data:`, the columns it needs.
- Colours and fonts are theme names (`var(--blue)`), never typed, so every item takes any theme.

## Add an item to the library

1. The next free id: the check with `--next-id chart` (or `table`, `hero-card`, `slide`, ...). The library already has one for the job: change that one instead.
2. A chart: copy the nearest chart's `.visual.js` under the new id and name, and change it. `references/writing-a-picture.md`.
3. A hero card, table, text box or slide: `<id>-<name>.jsx` alone. Copy the nearest item's `.jsx`. It needs: the three top lines; `export const sample`; `export default function Preview()`; `data-lib="<id>"` on its outer element (a slide: `<Slide layout="<id>">`).
4. Made-up sample rows: 4 to 6 round rows, columns named for their role (`group`, `measure_a`). No real names, no dates, nothing from a project.
5. Run the check until clean. Each failure names its fix.

- "Save that" on a visual in a project: launch the `design-librarian` agent with the library folder and the visuals. It does the same steps.
- Rename: the file or folder, and its line 1. Retire: delete it and add its id to `support/retired-ids.txt`.

## The check

`node .claude/skills/design-plus/scripts/build-index.js`, from the workspace root.

- Checks every item, then writes the lists, the previews and the gallery. It also keeps the three starters' shared tool files in step.
- Some items only: `--only CT-05,HC-12`, comma-separated; it writes nothing.
- One item, drawn from its sample: `node design-library/support/item.js check <id>`. A picture of it: `shot <id>`; `--react` for the React form of an item that has both. The first draw installs the tool's packages once (internet).
