# Writing an item by hand

For anyone filling the library by hand. Run every command from the workspace root (the folder that holds `.claude`). Start every item with `node .claude/skills/design-library-maintenance/scripts/save-item.js new <type> --name <name>`; it writes a valid shell with the next free id. Then fill it, and run `node .claude/skills/design-library-maintenance/scripts/build-index.js` until it passes. A worked item, a checklist for making a copied chart fit, and every check message with its fix: `references/item-shape.md`. How a project fills and hosts an item (the data note, slot markers, slide spots, animations, kit classes, tokens): `design-library/support/using-items.md`.

## Every item

- Edit only: the `purpose:` line (one sentence, true of the preview), the `data:` and `recipe:` lines (`design-library/support/using-items.md`, "The data note"), the markup between `ITEM:START` and `ITEM:END`, `<style id="item-css">` and, if needed, `<script id="item-js">`. Never edit `tokens`, `kit-css`, `chart-css`, `deck-css` or `item-engine`: `build-index.js` rewrites them.
- Charts, tables and hero cards: a data note and slot markers; slides: spot markers. See `design-library/support/using-items.md`.
- Colours, fonts, corners only through tokens. Allowed besides: `transparent`, `currentColor`, `font: inherit`. Inline `style` for sizes and positions only (`width: 80%`).
- Data: as little as draws the visual properly, made-up round values, neutral labels (`Group A`, `Measure B`, `Jan`). Label it as sample (`<p class="lib-source">Sample values</p>`).
- Slot names say the role the column plays, never a field: `label`, `group`, `second-group`, `category`, `period`, `series`, `value`, `part`. A grouping, category or period slot is never `product`, `region`, `state`, `claimant`, `month`, `quarter` or `year`; when a period needs a grain (calendar months), the recipe says so. A slot that is the domain idea the visual shows keeps its name (`paid`, `ibnr`, `pmpm`, `members`, `member-months`, `premium`, `incurred`, `ultimate`, `lag`, `utilisation`, `unit-cost`, `excess`).
- Wording that names a column (a button, key, column header, axis name) comes from the data: a `thead` cell with `data-slot`, an element marked `data-slot="<slot>@heading"`, a named category axis, or a records block's `columns` list; otherwise word it neutrally ("By first group"). A purpose describes the shape and its use; an example may follow as "such as ...".
- Text is 11px or more unless it is an uppercase label (`text-transform: uppercase` in the same rule); body line height 1.25 or more (headings, figures of 20px or more and `nowrap` lines may be tighter). Headings and paragraphs wrap through the shared styles: do not set `text-wrap`. Name the properties in a transition, never `all`; no easing that overshoots.
- Keep a real heading above each chart and a basis line: screen readers hear the chart by them, and the engine adds a hidden table of its values.
- Name: short, says the visual (`plan-tiles`, `ledger-meters`), never a subject. Unique in the library.
- Item scripts reach the engine only through its public hook: `ItemEngine.chart(el)` (the ECharts instance of the chart holding `el`) and `ItemEngine.redraw()`; on `window`, `item:replay` fires after every replay (load, Replay, the index) and `item:draw` after every redraw (theme, resize: put any chosen state back). Never use `box._chart`, the Replay button or index messages directly.
- Reduced motion means no autoplay; an explicit action always plays. Gate autoplay on `ItemEngine.motion()` (never on the media query yourself); an item's own Play control calls `ItemEngine.play()`, its step or switch controls call `ItemEngine.force()` before moving.
- Hover is automatic on every chart (a one-line tooltip in the chart's own label format, a light mark emphasis) and table cell (a native tooltip); turn it off with `data-hover="off"` on the chart or `"tooltip": {"show": false}`, or give `"tooltip": {"formatter": ...}` where the default would read wrong. An item's own `tooltip.formatter` or `valueFormatter` is never replaced. Every chart must give a readout that names the thing, its value with units and what it is compared with: the add-test hovers each one.
- `from:` says where the item came from: a skill (`presentation`, `analysis`, `dashboard`), `design-library` for new designs, `james-themes` for kit imports.
- Worked examples to copy: the plain items `items/charts/CT-34` to `CT-37`, `items/tables/TB-09`, `items/hero-cards/HC-15`; and `items/hero-cards/HC-01`, `items/tables/TB-01`, `items/animations/AN-01`, `items/layout/LY-04` (chart/table flip, CSV).

## By type

| Type | Must contain |
| --- | --- |
| chart (CT) | The block holds only: a `<div class="chart" data-echart><script type="application/json">{ECharts option}</script></div>`, an optional `<div class="key">` and a `<p class="basis">` (a wrapper `div` round a chart and its key is allowed). Colours as `"var(--blue)"` strings; one highlight in `var(--blue)`, context in `var(--chart-muted)` (plain items use the theme's series colours); value labels with units; no `tooltip`, no hex. Basis and key styles are shared (`chart-css`, key swatches `i`, `i.dash`, `i.mid`, `i.lite`, `i.box`); `item-css` only for anything else, tokens only. `node design-library/support/item.js <id>` must print under 6 KB |
| freeform chart (CT) | `<div class="chart" data-draw="<id>">` holding only `<script type="application/draw+json">` with `names`, `figures`, `rows` in slot-name shape, an optional key, the basis line; `<script id="item-js">` registering `(window.ItemDraw = window.ItemDraw \|\| {})['<id>'] = function (el, data, theme) {...}`, which empties `el`, draws only from `data` and `theme`, and is safe to call again; the library's pinned script tag(s) in the head; prints under 12 KB. A hand-made sample holds as many rows as the visual needs. Its hover readout is HTML or a `title`, never only pixels on a canvas, so it can be read and tested |
| table (TB) | `table.lib-table` inside `.lib-panel` with a finding `h2` and `.cap`; numbers right-aligned (`.left` for text); lead row `tr.on`; total in `tfoot`; a `<button class="lib-mini" data-csv>` (the shared CSV script, which `new` writes, reads the rows as shown) |
| hero card (HC) | `.lib-card` (status top bar: `good`, `bad`, `neutral`; lead card: `lead`) with `.lib-lab`, `.lib-big`, and a delta, tick or meter; several in `.lib-cards` (marked `data-rows`, one card a row); no icons |
| slide | `<section id="<name>" data-component="<id>">`; every chart and piece of visible text in a `data-spot` (`design-library/support/using-items.md`, "Slides") |
| animation (AN) | `attaches:` and `fits:` header lines and, if it carries data, a data note and slots (`design-library/support/using-items.md`, "Adding an animation"); scripts look up elements with `document.querySelector` inside the item, never by page position. Motion only under `html.play` in `item-css` (the engine adds `play` on load and on Replay; without it the final state shows); count-ups as `<span data-tick-up="1240" data-prefix="$" data-suffix="K">$1,240K</span>`; charts draw in automatically. The shell marks the body `data-animate`; never loop |
| any type, with motion | Mark the element (or `<body>`) `data-animate`: count-ups, chart draw-in and `html.play` CSS then run, and the item gets the Replay control like an animation |
| masthead (MH) | Root marked `data-masthead="<kind>"`; a `title` spot, and the five optional spots (`description`, `prepared-by`, `date`, `period`, `logo`) wherever the design has them; emptying any optional spot leaves no gap, separator or empty label |
| shell (SH) | Root marked `data-shell="<kind>"`; spots `masthead`, `sections` and `footer`, plus `nav` when it has a menu or tabs; sections as `<section>` children, the menu built from them in plain JS; neutral placeholder sections |
| control (CL) | Root marked `data-control="<kind>"` and `data-name`; keyboard operable with correct ARIA and visible focus; on a change sends a bubbling `item:change` with `detail: { id, value }`; shows the change only on its own sample line; a band look under `.lib-band` or `.on-band` |
| layout (LY) | One page piece, text item or control, working in plain JS (no frameworks), on neutral sample content; a text item marks every piece of text with a `data-spot` and each figure in a sentence as its own `figure-n` span; a part meant to stand alone is marked `data-part` (LY-15's note) with CSS that does not depend on its sample neighbour; after changing a chart's JSON or showing a hidden chart, call `window.itemRedraw()` |

## A theme's embedded font

- Only in a theme item, as `<style id="theme-fonts">` holding `@font-face` rules whose `src` is `url(data:font/woff2;base64,...) format("woff2")`, one per weight in use (usually 400, 600, 700; Latin subset). Expect about 22 KB per weight, about 30 KB as base64: roughly 90 KB added to the theme item. The index and the engine carry it to every item; nothing else is copied.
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
