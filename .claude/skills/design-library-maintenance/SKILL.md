---
name: design-library-maintenance
description: Maintain the design library - write a new item by hand, add a new type or charting library, add or change a theme, rename or retire an item, change the engine or shared styles, rebuild the gallery and indexes, or prove every item can still be added to a report, deck and dashboard. Not for using the library (pick from its index and add by id through the reports, presentation or dashboard skill), and not for "save that" on a visual the user likes, which goes straight to the design-librarian agent.
---

# Design library maintenance

**The rule, for every item and every future addition, of any type:** you paste one thing; its top says where its data comes from; you edit it right there. Anything that shows a figure from data is a box: a visual script (header naming its source and columns) plus its sample rows. Nothing is filled in from a separate place in a different form: no static chart JSON, figures typed into a script or table cell, `figure-n` spans, `{...}` placeholders, `WORD:` markers or `data-when`. Contract: `design-library/support/chart-scripts.md`. The build fails an item that breaks it.

**Two shapes.** A chart, table, hero card or animated chart is one `.visual.js` file (`references/item-shape.md`); the build writes a `.preview.html` beside it. A theme, font set, card frame, masthead, the frame, control, nav, motion, slide or text box is a small folder of the files a project copies, with the places the host fills written `{{name}}` (`references/piece-folders.md`). A `{{place}}` is never a figure.

Everyday use of the library needs none of this: read `design-library/support/index.md`, add by id through a skill. Load this skill only to change the library itself.

## Before adding or changing an item

One thing, one job. Check each line; a no stops the add.

- One job. Two jobs: two items.
- Draws data: a visual, one `.visual.js`. Anything else: a small piece a project copies once.
- Never bundled: a chart inside a layout or masthead; a control inside a chart; a motion with its own chart; navigation inside a frame.
- A use is a line in the project's `page-map.json`, never a new file or command: tabs, controls, motion, order, titles.
- A piece holds nothing about one use: no labels, options, section names or ids typed in it.
- No link back. A project copies from the library; its build never reads it.
- The look belongs to the theme, font set and card frame. An item sets none of them. No look word in a name (slate, band, tiles).
- The job already exists: change that item. No near-duplicate.
- The right type: navigation is `nav`; a toggle is a control; words are a text box; a chart that moves is a chart; a movement for any chart is a motion.
- Purpose starts "Use for". No other item's id in it.
- Small. A visual: under about 100 lines, sample rows not counted. Never the shared drawing code inside an item.
- Retiring one: `item.js users <id>` first; switch every item it lists to the plain version.
- After: build, `item.js check <id>`, the small add-test. `--all` only when asked.

## Words

- Box: a place that shows data: a visual script plus sample rows.
- Spot: a named place on a slide (`data-spot`).
- Slot: a column the script expects, named in `data:`.
- Recipe: what Python must work out first, written in `recipe:`.
- Frame (`frames: any`): which card frames a hero card or table fits.
- Figure: a number shown to a reader.

What a project gets, by type:

| Type | Files in the project | In the page map |
| --- | --- | --- |
| Chart, table, hero card, animated chart | 1: its `.visual.js` | its section's place |
| Control (CL) | 1 per kind (`controls/<kind>.js`), once | one line per use |
| Tabs or rail (NV) | 1 (`nav.js`), once | `tabs`, `nav` |
| Motion (MO) | 1 per motion, once | one line per visual |
| Theme, font set, card frame | 1 css each | `theme`, `fonts`, `card_frame` |
| Frame (SH), masthead (MH) | its files, once | `frame`, `masthead`, the words |
| Slide, layout, text box | its files | the deck's or page's order |

## Where things are

| Place | Holds |
| --- | --- |
| `design-library/gallery.html` | Every item in every theme, to look through. Written by the build |
| `design-library/items/<type folder>/` | `charts`, `tables`, `hero-cards`, `animations`: one `.visual.js` per item (plus its built `.preview.html`). Every other type folder (slides, text boxes, mastheads, frame, controls, nav, motions, themes, font sets, card frames): one folder per item |
| `design-library/support/` | What projects use: `item.js` (print, script, run, check, users, theme, swap, shot), `host-runtime.js`, `host-motion.js`, `host.css`, the text indexes (`index.md`, `index/<type>.md`), `chart-scripts.md` (the visual-script contract), `using-items.md` |
| This skill's `scripts/` | `save-item.js`, `build-index.js` (checks, indexes), `build-gallery.js` (writes the gallery; the build calls it), `style-checks.js` (text and motion checks; the build runs it), `sweep-add.js` |
| `design-library/support/` also | The library's lists: `retired-ids.txt`, `original-samples.txt`, `denylist.json` (hashed words from saved sources; made on the first save), `ids-seen.txt` (every id ever used; the build writes it) |
| This skill's `references/` | `authoring.md` (writing a visual item by hand, themes' fonts), `item-shape.md` (a visual item's exact shape, saving a project visual, every check message), `piece-folders.md` (the folder shape of the other types) |

- Run every command from the workspace root (the folder that holds `.claude`).
- The scripts find the library by themselves: `design-library` beside `.claude`. Another library (a copy to try things in): add `--library <folder>`; they read and write only inside it, lists included. Run the `item.js` of the library you are changing.
- The library folder is the only copy of the items: edit them there.

## Rules for every item

- A visual item (chart, table, hero card, animated chart) = one file in its type folder, `<id>-<name>.visual.js`; its `.preview.html` is built, never opened or copied (a freeform chart's library files: `LIBRARIES` in `design-library/support/item.js`). Any other item = one folder, `<id>-<name>/` (`references/piece-folders.md`).
- Header (the top comments of a visual item; `item.md` in a folder): `id`, `type`, `name`, `purpose` (one sentence), `from` (the skill or kit it came from); any item with a box of its own (charts, tables, hero cards, animated charts, text boxes, mastheads) adds `data` (the data note, one slot per const of the script's header) and, when Python must write a column first, `recipe`.
- Ids: two capitals, a hyphen, two digits; never changed, never reused (`support/retired-ids.txt`). Slides by group (FR EX LV CH CP BD UN DE BK); CT chart, TB table, HC hero card, AN animated chart, MO motion, LY text box, MH masthead, SH frame, CL control, NV nav, TH theme, FS font set, CF card frame.
- Font set (the letters, whole output), card frame (a card's outside and sizes), hero card (a card's inside): three separate items. A hero card sets no border, fill, padding, font or text size (`references/piece-folders.md`, "Font sets, card frames, hero cards").
- Colours and fonts only as tokens (`var(--blue)`, `var(--good)`, `var(--body-font)` ...), so every item takes any theme. No company names, except the imported themes TH-04 to TH-07, named by the owner.
- Charts, tables, hero cards and animated charts are one box (script plus sample rows); the file is the script, its `sample` and optional `css`. A text box (LY-10 to LY-15) is one box, its sentences in the script.
- Slides: every chart or table box is a `<spot>.visual.js` naming the library visual it came from (`data-item` on its spot); no typed figure in a table cell. Words in text, bullets, figure and headline spots are sample wording (figures allowed); a box's sample labels match them ("2023", "Q1" are fine in slides). No visual fits: make the CT or TB item first.
- Mastheads: a `{{place}}` for each word; `{{period}}` is a box (`period.visual.js`); any other box the design has (a lead card, a trend) is its own `.visual.js` and place. The frame: places `{{masthead}}`, `{{controls}}`, `{{sections}}`, `{{footer}}`, `{{nav}}`; no navigation inside it. Controls: one file per kind, `control.js` (top comments, `export const html`, `export const css`, then its script); it reads each instance's settings from its `data-settings` script, nothing typed for one use. Nav (NV): one file, `nav.js`, same shape; it builds its links from `window.__tabs`. Motion (MO): `motion.js` registers in `window.__motions`. Details: `references/piece-folders.md`, `design-library/support/using-items.md`.
- Saved items (by the librarian): 4 to 6 sample rows, made-up round values, no dates, no real names or wording.
- Hand-made items (`support/original-samples.txt`): as little data as draws the visual properly, made-up round values, no real names.
- A saved report, deck or dashboard visual is the project's `.visual.js` with `file = "sample"`, role-named columns and made-up rows; never the project's rows, labels or words.

## Tasks

| Task | Do |
| --- | --- |
| Save a visual the user liked | Launch the `design-librarian` agent with the source files. Never by hand |
| What a save-item command writes | `report-section`, `chart --deck`, `dashboard-section`: from a `.visual.js`, then `item.js check` and `run` on it. `slide`: a slide folder whose chart and table spots become the library scripts of the items they name (a static chart stops it: convert the deck first). `new`: a starting item of any type (a file for a visual, a folder for the rest), already in the rule's form, that passes `item.js check` once its purpose is written |
| Write an item by hand | `node .claude/skills/design-library-maintenance/scripts/save-item.js new <chart\|table\|hero-card\|animation\|text\|masthead\|shell\|control\|slide\|theme\|motion> --name <name>`, then fill it: a visual as `references/authoring.md` says, any other as `references/piece-folders.md` says |
| Write a chart in another library | `node .claude/skills/design-library-maintenance/scripts/save-item.js new chart --freeform <d3\|chartjs\|plotly\|vega-lite\|svg> --name <name>` writes a working shell; replace its drawing, rows and data note together (`references/authoring.md`, "Write a visual") |
| Add a theme | `node .claude/skills/design-library-maintenance/scripts/save-item.js theme --from TH-01 --name <name>` (prints the new id and folder), then edit the tokens in its `theme.css`; a series token points at a colour token (`--series-1: var(--navy)`), so a colour changes in one place (list: `design-library/support/using-items.md`, "Tokens"; embedded fonts: `references/authoring.md`) |
| Rename an item, change its purpose or recipe | `save-item.js rename <id> <new-name>`, `purpose <id> "Use for ...."` (hand-made items too), `recipe <id> "<line>"`. Never rename a file by hand |
| Retire an item | `node design-library/support/item.js users <id>` first; switch each item it lists to the plain version. Then delete the file or folder, add the id to `support/retired-ids.txt`, rebuild |
| Change the engine | Edit `design-library/support/host-runtime.js` or `host-motion.js` by hand, rebuild (every `preview.html` loads it), then run the add-test |
| Check one item | `node design-library/support/item.js check <id>` (the build's checks, nothing written; in a copy with no skill beside it add `--build <skill>/scripts/build-index.js`); `run <id>` runs its script |
| After any change | Rebuild, below |

## Themes

- A theme is a folder (`items/themes/TH-nn-<name>/`) whose `theme.css` holds every token and the chart series order, once. TH-01 is the default every item's preview uses.
- A theme may embed its font (TH-04 to TH-07 carry Barlow): `theme-fonts.css` and the licence file sit in its folder, and a tool copies all three.

## Rebuild

`node .claude/skills/design-library-maintenance/scripts/build-index.js`

- Exits non-zero on any failure.
- Writes, never to be edited by hand: `gallery.html`, `support/index.md`, `support/index/`, `support/host.css`, and a `preview.html` for every item (beside a visual's file, inside a folder's).
- A folder item fails on the checks in `references/piece-folders.md`: a missing file, a place not listed, a figure in a place, the shared engine or tokens inside it, a colour repeated outside `theme.css`, a control, nav or motion file holding words of one use.
- Fails, any type, on the rule: data shown without a box (`[data-echart]`, `[data-draw]`, a typed figure in a table cell), a box failing the visual checks on its sample, a chart or table spot that is not a box naming a library visual, fill marks (`figure-n`, `{...}`, `WORD:` in a text box or masthead; `data-when` anywhere), a masthead with an empty spot or a box (other than the period) not naming a library visual, a frame missing a place, a control whose `control.js` does not read `data-settings`, a purpose not starting "Use for" (header line `// Use for ...`), an item naming a retired or missing id (`boxes:`, `data-item`, `fonts:`, `frames:`, `on_item`), an id deleted without being retired, a control with no real button or input or no `:focus-visible` (no pressed or selected state: a warning). Each message names the fix.
- Also fails on: a bad id or name, a missing purpose, a slot named after a field (product, region, month ...), an outside file, a hard-coded colour or font; a chart, table, hero card or animated chart whose header does not match its data note and sample rows, whose script holds a colour, font, sample text or typed figure, fails on its sample, prints over 6 KB (12 KB for a draw function) or draws with a library it does not load; a slide without its spots; and in saved items a date, over 6 rows or a word recorded from the source (`denylist.json`, hashed); in any item's own styles: text under 11px that is not an uppercase label, a body line height under 1.25, `transition: all`, or a bouncy easing; the shared text-wrapping lines missing from `host.css` or a shared block.
- `--no-gallery` rebuilds everything but `gallery.html`.
- The gallery alone: `node .claude/skills/design-library-maintenance/scripts/build-gallery.js`.
- Each message and its fix: `references/item-shape.md`, section 5.
- Each item's library (`ECharts`, `HTML/CSS`, ...) is detected from what the item draws with, never typed, and written into the index lines and the gallery. A new charting library: add its row to `LIBRARIES` in `design-library/support/item.js`, with its pinned urls.
- `--skip MH,SH` leaves items with those id prefixes untouched and lists their problems without failing: for when someone else is part-way through writing them.

## Add-test

`node .claude/skills/design-library-maintenance/scripts/sweep-add.js [--target report|deck|dashboard] [--all] [--only ids]`

- Default: a small sample of three items per tool (a chart, a text box, and a control, slide or nav), one case each with every required column given, in a fresh scratch report, deck and dashboard. 60 seconds per case. About a minute or two per target.
- Then once per tool: every chart hovered in a hidden browser (FAIL on an empty or broken tooltip) and no sideways scroll at 390px.
- `--all`: every item and variant, 600 seconds per case. Slow (the deck grows to hundreds of slides): run it only when asked.
- Prints PASS, MANUAL or FAIL per case and a summary, writes `results.txt` in the temp folder, exits 1 on any FAIL. A tool's own error is reported, not fixed in the test.
- Run it after changing the library's engine or scripts, or any skill's add command.
