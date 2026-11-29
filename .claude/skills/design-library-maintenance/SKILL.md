---
name: design-library-maintenance
description: Maintain the design library - write a new item by hand, add a new type or charting library, add or change a theme, rename or retire an item, change the engine or shared styles, rebuild the gallery and indexes, or prove every item can still be added to a report, deck and dashboard. Not for using the library (pick from its index and add by id through the reports, presentation or dashboard skill), and not for "save that" on a visual the user likes, which goes straight to the design-librarian agent.
---

# Design library maintenance

Everyday use of the library needs none of this: read `design-library/support/index.md`, add by id through a skill. Load this skill only to change the library itself.

## Where things are

| Place | Holds |
| --- | --- |
| `design-library/gallery.html` | Every item in every theme, to look through. Written by the build |
| `design-library/items/<type folder>/` | One HTML file per item: `slides`, `charts`, `tables`, `hero-cards`, `animations`, `layout`, `mastheads`, `shells`, `controls`, `themes` |
| `design-library/support/` | What projects use: `item.js` (print, fill, theme, swap, shot), `host-runtime.js`, `host-motion.js`, `host.css`, the text indexes (`index.md`, `index/<type>.md`), `using-items.md` |
| `design-library/support/thumbs/` | One picture per item (`<id>.webp`, default theme, finished state) and `thumbs.json` (their fingerprints). Written by the build; committed with the library |
| This skill's `scripts/` | `save-item.js`, `build-index.js` (checks, indexes), `build-gallery.js` (writes the gallery; the build calls it), `build-thumbs.js` (the gallery's pictures; `build-gallery.js` runs it), `sweep-add.js` |
| This skill's folder | `retired-ids.txt`, `original-samples.txt`, `denylist.json` (hashed words from saved sources; made on the first save) |
| This skill's `references/` | `authoring.md` (writing an item by hand, themes' fonts), `item-shape.md` (the exact shape, making a copied chart fit, every check message) |

- Run every command from the workspace root (the folder that holds `.claude`).
- The scripts find the library by themselves: `design-library` beside `.claude`. Another library: add `--library <folder>`.
- The library folder is the only copy of the items: edit them there.

## Rules for every item

- One item = one HTML file in its type folder, `<id>-<name>.html`, that renders by itself (ECharts from its CDN is the only outside file; a freeform chart may also load the pinned files of its library, listed in `LIBRARIES` in `design-library/support/item.js`).
- Header block at the top: `id`, `type`, `name`, `purpose` (one sentence), `from` (the skill or kit it came from); charts, tables and hero cards add `data` (the data note) and, when the data must be shaped first, `recipe`.
- Ids: two capitals, a hyphen, two digits; never changed, never reused (`retired-ids.txt`). Slides by group (FR EX LV CH CP BD UN DE BK); CT chart, TB table, HC hero card, AN animation, LY layout, MH masthead, SH shell, CL control, TH theme.
- Colours and fonts only as tokens (`var(--blue)`, `var(--good)`, `var(--body-font)` ...), so every item takes any theme. No company names, except the imported themes TH-04 to TH-07, named by the owner.
- Charts, tables and hero cards mark where data goes (slots); a chart's block is only its options, key and basis line; slides mark their chart and text spots; mastheads and shells mark their fields and regions as spots; a control sends `item:change`. Wording and markers: `design-library/support/using-items.md`.
- Saved items (by the librarian): sample data of 4 to 6 points, made-up round values, no dates, no real names or wording.
- Hand-made items (`original-samples.txt`): as little data as draws the visual properly, made-up round values, no real names.
- A saved report or dashboard section becomes the chart, table or hero card it showed, with its data note and slots; never the project's calculation, and no recreate commands.

## Tasks

| Task | Do |
| --- | --- |
| Save a visual the user liked | Launch the `design-librarian` agent with the source files. Never by hand |
| Write an item by hand | `node .claude/skills/design-library-maintenance/scripts/save-item.js new <chart\|table\|hero-card\|animation\|layout\|masthead\|shell\|control\|slide> --name <name>`, then fill it as `references/authoring.md` says |
| Write a chart in another library | `node .claude/skills/design-library-maintenance/scripts/save-item.js new chart --freeform <d3\|chartjs\|plotly\|vega-lite\|svg> --name <name>` writes a working shell; then replace its drawing, sample and data note together (`references/authoring.md`, "By type"; the contract: `design-library/support/using-items.md`, "Freeform items") |
| Add a theme | `node .claude/skills/design-library-maintenance/scripts/save-item.js theme --from TH-01 --name <name>`, then edit its tokens (list: `design-library/support/using-items.md`, "Tokens"; embedded fonts: `references/authoring.md`) |
| Rename an item, change its purpose or recipe | `save-item.js rename <id> <new-name>`, `purpose <id> "<sentence>."`, `recipe <id> "<line>"`. Never rename a file by hand |
| Retire an item | Delete its file, add its id to `retired-ids.txt`, rebuild |
| Change the engine | Edit `design-library/support/host-runtime.js` or `host-motion.js` by hand, rebuild (the item engine inside every item is built from the first), then run the add-test |
| After any change | Rebuild, below |

## Themes

- A theme is an item (`items/themes/TH-nn-<name>.html`) whose JSON block holds every token and the chart series order. TH-01 is the default every item carries.
- A theme may embed its font (TH-04 to TH-07 carry Barlow, licence in `items/themes/barlow-OFL.txt`); copying a theme into a template means copying its `theme-fonts` block and that licence file with its tokens.

## Rebuild

`node .claude/skills/design-library-maintenance/scripts/build-index.js`

- Writes, never to be edited by hand: `gallery.html`, `support/index.md`, `support/index/`, `support/host.css`, `support/thumbs/`, and the shared blocks inside every item.
- Fails on: a bad id or name, a missing purpose, a slot named after a field (product, region, month ...), an outside file, a hard-coded colour or font; a chart, table or hero card without a data note whose slots are all marked; a chart block holding more than its options, key and basis line, or printing over 6 KB; a slide without its spots; an animation without valid `attaches:` and `fits:` lines; and in saved items a date, over 6 points or a word recorded from the source (`denylist.json`, hashed); a freeform chart whose sample does not match its data note, whose draw function is not registered under its id, that holds a colour, font or sample word of its own, draws with a library it does not load, or prints over 12 KB.
- Retakes the gallery picture of any item whose file, or the TH-01 theme, changed, and deletes the pictures of retired items. Needs Chrome or Edge (Chrome is tried first). No working browser: the old pictures are kept, one line says so, and the build does not fail.
- `--no-gallery` rebuilds everything but `gallery.html` and the pictures.
- The gallery alone: `node .claude/skills/design-library-maintenance/scripts/build-gallery.js` (`--force` retakes every picture, `--only <ids>` some, `--no-thumbs` none).
- Each message and its fix: `references/item-shape.md`, section 4.
- Each item's library (`ECharts`, `HTML/CSS`, ...) is detected from what the item draws with, never typed, and written into the index lines and the gallery. A new charting library: add its row to `LIBRARIES` in `design-library/support/item.js`, with its pinned urls.
- `--skip MH,SH` leaves items with those id prefixes untouched and lists their problems without failing: for when someone else is part-way through writing them.

## Add-test

`node .claude/skills/design-library-maintenance/scripts/sweep-add.js [--target report|deck|dashboard] [--only ids]`

- Builds a scratch report, deck and dashboard in a temp folder and adds every item through each skill's own add command (all slots, optional slots left out, one required slot left out).
- Prints PASS, MANUAL or FAIL per case and a summary, writes `results.txt` in that temp folder, and exits 1 on any FAIL.
- Run it after changing the library's engine or scripts, or any skill's add command.
