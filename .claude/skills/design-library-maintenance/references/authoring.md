# Writing an item by hand

**The rule, any type:** you paste one thing; its top says where its data comes from; you edit it there. A figure from data is only ever shown by a box (a visual script plus sample rows). No static chart JSON, figures typed into a script or table cell, `figure-n`, `{...}`, `WORD:` or `data-when`.

- Run from the workspace root. `node .claude/skills/design-library-maintenance/scripts/build-index.js --next-id <type>` gives the next free id. Copy the nearest item of that type under that id and a new name; edit its line 1 to match.
- Then change it into the new item and run `node .claude/skills/design-library-maintenance/scripts/build-index.js` until it passes. Each message names its fix.
- Shape and every check message with its fix: `references/item-shape.md`. The script contract: `design-library/support/chart-scripts.md`. Hosting, slides, motion, kit classes, tokens: `design-library/support/using-items.md`.
- The purpose: its `// Use for ....` line (a folder: `purpose:` in `item.md`).
- The older hand-made items are listed in `support/original-samples.txt`, a closed list: they keep more sample rows. A new item holds 4 to 6 made-up rows, no dates, and stays under its type's size limit.

## Every item

- A chart, table, hero card or animated chart is one `.visual.js` file: `references/item-shape.md`. A theme, font set, card frame, masthead, frame, control, nav, motion, slide or text box is a folder: `references/piece-folders.md`.
- Edit only the item's `.visual.js`: `purpose`, `data`, `recipe`, the consts, `css`, `sample`, the script. `<id>-<name>.preview.html` is written by `build-index.js`; never edit it.
- Colours, fonts, corners only through tokens. Allowed besides: `transparent`, `currentColor`, `font: inherit`. Inline `style` for sizes and positions only.
- Anything showing data, in a visual item: the script (its `sample` rows beside it). In a folder item: a `<spot>.visual.js` file, its rows in `sample.json` (`piece-folders.md`).
- Sample: made-up round values, neutral labels (`Group A`, `Jan`), as few rows as draw it. Hand-made: as many as the visual needs.
- Names: short, say the visual (`plan-tiles`), never a subject, unique. Slot names: a role (`label`, `group`, `period`, `series`, `value`, `part`), never a field (`product`, `region`, `month`, `year`). A slot that is the domain idea the visual shows keeps its name (`paid`, `ibnr`, `pmpm`, `members`, `premium`, `incurred`, `lag`, `unit-cost`).
- Words that name a column (a header, an axis name, a legend entry) come from the data: `h.title(column)`.
- Text 11px or more unless an uppercase label; body line height 1.25 or more. Do not set `text-wrap`. Transitions name their properties; no overshooting easing.
- A heading above each chart and a basis line: screen readers hear the chart by them.
- Hover is automatic (a one-line tooltip in the format const's format; a native tooltip on table cells). Turn off with `data-hover="off"`, or give `tooltip.formatter` where the default reads wrong. The readout names the thing, its value with units, what it is compared with.
- Item scripts reach the engine only through `ItemEngine.chart(el)`, `ItemEngine.redraw()`, `ItemHost.resize()` and the window events `item:replay` (after every replay) and `item:draw` (after every redraw: bind again, put state back). A table's or hero card's HTML exists only once the runtime has drawn it: bind on `item:draw`, once per element. Page events: `item:change` (a control's value), `item:layout` (a section shown, hidden or added), `item:tab` (the nav's current section).
- Reduced motion: no autoplay; gate on `ItemEngine.motion()`. A Play control calls `ItemEngine.play()`; a step or switch control `ItemEngine.force()` first.
- `from:` is a skill (`presentation`, `analysis`, `dashboard`), `design-library` for new designs, `james-themes` for kit imports.
- Models: `items/charts/CT-34` (ECharts), `CT-14` (two axes), `CT-38` (freeform D3), `items/tables/TB-09`, `items/hero-cards/HC-15`.

## By type

| Type | Must contain |
| --- | --- |
| chart (CT) | The script returns an option. The heading is the `wrapHtml.before` default (`<h2>`) and the basis line is `basisLine`; the key is `keyHtml` (swatches `i`, `i.dash`, `i.mid`, `i.lite`, `i.box`). Colours as `"var(--blue)"` strings: one highlight `var(--blue)`, context `var(--chart-muted)`, else the theme's series colours; labels use `h.fmt(format)`; no hex, no `tooltip`. Printed under 6 KB |
| freeform chart (CT) | The script returns `(el) => {...}`, draws only from `rows` and `h.theme`, and is safe to run again (el is fresh each time). A library other than ECharts: its pinned urls on the item's `// loads:` line; printed under 12 KB. Its hover readout is HTML, a `title` or the library's tooltip, never only pixels |
| table (TB) | The script returns `.lib-panel` with `h2`, `.cap`, a `<button class="lib-mini" data-csv>` and `table.lib-table`; numbers right-aligned (`.left` for text); lead row `tr.on`; total in `tfoot`; the shared runtime makes every `button[data-csv]` work, so the item carries no script for it |
| hero card (HC) | The script returns `.lib-cards` of `.lib-card` (status top bar `good`, `bad`, `neutral`; lead card `lead`) with `.lib-card-label`, `.lib-card-figure` and a delta, tick or meter; figures from `h.format`; no icons. Its `css`: inside pieces only (`piece-folders.md`, "Card frames and hero cards") |
| animated chart (AN) | A chart or hero card whose own script and `css` move it. Motion only under `html.play` in `css` (added on load and on Replay; without it the final state shows); count-ups `<span data-tick-up="1240" data-prefix="$" data-suffix="K">`; body marked `data-animate`; never loop. Scripts look up elements inside the item with `document.querySelector`. A movement any chart can take is a motion (MO), not an animated chart |
| any type, with motion | `data-animate` on the element or `<body>`: count-ups, chart draw-in and `html.play` CSS run, and the item gets Replay |
| slide, masthead (MH), frame (SH-01), control (CL), nav (NV), motion (MO), text box (LY), theme (TH) | A folder, not one file: files, places and rules in `references/piece-folders.md`. Also: a slide is `<section id="<name>" data-component="<id>">` with every chart and piece of text in a `data-spot`; the frame's sections are `<section>` children; nav (tabs or rail) calls `ItemHost.resize()` on a change; a control is keyboard operable with correct ARIA and visible focus, a band look under `.lib-band` or `.on-band` (model CL-02); a text box's figures come from one row (`figure`, `figure_2` slots, count `figure`); a layout part that stands alone is `data-part`, and calls `ItemHost.resize()` after showing a hidden chart |

## Write a visual

- Chart in ECharts: copy a model (`CT-34`), edit the option; keep the `label`, `value` consts and `h.fmt(format)`.
- Chart in another library: copy a freeform model (`CT-38`, D3), replace the drawing, the rows, the data note and the `// loads:` line together. A library the list lacks: add its row (with pinned urls) to `LIBRARIES` in `design-library/support/item.js`.
- Table, hero card, animation: copy the nearest of that type. First read its type's index page: change an existing item if the job is the same. A table or hero card author reads `chart-scripts.md` sections 1, 2 (form), 3 (helpers; number formats are its "Number formats" table) and 5.
- Several series: one const lists the columns; `value.map(c => ...)`. A second file: a `*_file` const and a key in the rows. A reference line: a `figure` slot, `h.first(rows, target)`.
- The script adds, filters, sorts and aggregates nothing; a value a reader reads is a column (`recipe:` says how Python writes it).
- No typed figures, no colours but tokens, no fonts, none of the sample's text or values typed in.
- Then `item.js check <id>`, `item.js run <id>` (an item holding boxes runs each), at most one `item.js shot <id>`.

## A theme's embedded font

- Only in a theme item, as `theme-fonts.css` in its folder, holding `@font-face` rules whose `src` is `url(data:font/woff2;base64,...) format("woff2")`, one per weight in use (usually 400, 600, 700; Latin subset). Expect about 22 KB per weight, about 30 KB as base64: roughly 90 KB added to the theme item. The index and the engine carry it to every item; nothing else is copied.
- Only a font whose licence allows embedding (SIL Open Font License or similar). Start the block with a comment giving the copyright line, the licence name and `items/themes/<font>-OFL.txt`, and put that full licence text file in `items/themes/` (the OFL requires it with every copy). `build-index.js` fails a font block without its licence file, with anything but woff2 `data:` faces, or outside a theme item.

## james-themes mapping (TH-04 to TH-07)

| james-themes | Library | | james-themes | Library |
| --- | --- | --- | --- | --- |
| `--primary` | `--blue` | | `--track` | `--track` |
| `--ink` | `--navy` and `--ink` | | `--leadTint` (and `--rowTint`) | `--tint` |
| `--muted` | `--muted` | | `--shadow` | `--shadow` |
| `--hair` | `--rule` | | `--band` | `--band` (text on it: `--on-band`, white) |
| `--page` | `--wash` (cards stay `--paper`, white) | | `--menuBg`, `--menuFg` | `--menu`, `--on-menu` |
| `--prior` | `--neutral`; chart `dim` is `--chart-muted` | | `--tick` | `--orange` |
| chart `grid` | `--chart-grid` | | `--cat1` to `--cat5` | series `--navy --blue --teal --green --orange` (`--teal` = cat3, `--green` = cat4; the dark themes' cat5 becomes their tick colour) |
| `--good`, `--bad` (groundwork) | `--good`, `--bad` | | `--r-card` 14px | `--radius` |
| Barlow (embedded, see below) | `--heading-font`, `--body-font` (Barlow first, safe fallbacks) | | not mapped | `--menuSub`, `--menuEdge`, `--actBg/Fg`, `--menuHover`, `--leadTrack`, `--bandSoft`, `--goodMark/--badMark`, chart `ramp` |

TH-05 and TH-07 are made fully dark in the kit's navy and teal families (the kit's "dark" variants only darken the band and menu). In the light kit themes the series use darker shades of the kit cyan, green and amber so every series colour reads at 3:1 or more on cards; the bright amber stays `--orange` for the band tick. Focus ring: `--ink` (`--on-band` on the band).
