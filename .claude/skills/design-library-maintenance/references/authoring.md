# Writing an item by hand

**The rule, any type:** you paste one thing; its top says where its data comes from; you edit it there. A figure from data is only ever shown by a box (a visual script plus sample rows). No static chart JSON, figures typed into a script or table cell, `figure-n`, `{...}`, `WORD:` or `data-when`.

- Run from the workspace root. Start with `node .claude/skills/design-library-maintenance/scripts/save-item.js new <type> --name <name>`: a valid shell with the next free id.
- Then fill it and run `node .claude/skills/design-library-maintenance/scripts/build-index.js` until it passes.
- Shape and every check message with its fix: `references/item-shape.md`. The script contract: `design-library/support/chart-scripts.md`. Hosting, slides, animations, kit classes, tokens: `design-library/support/using-items.md`.
- `new` writes `purpose: WRITE ...`; set it by hand (hand-made items are exempt from `save-item.js purpose`).
- Hand-made items are listed in `original-samples.txt`: exempt from the 4 to 6 row cap, dates and the denylist.

## Every item

- Edit only: `purpose` (one sentence, true of the preview), `data` and `recipe`, the block between `ITEM:START` and `ITEM:END`, `<style id="item-css">`, and if needed `<script id="item-js">`.
- Never edit `tokens`, `kit-css`, `chart-css`, `deck-css`, `item-engine`: `build-index.js` rewrites them.
- Colours, fonts, corners only through tokens. Allowed besides: `transparent`, `currentColor`, `font: inherit`. Inline `style` for sizes and positions only.
- Anything showing data, in any type: a box, `<div data-visual>` holding `<script type="text/x-visual">` and `<script type="application/json" data-rows>`. A box in a spot also carries `data-spot` and `data-item` (the visual item whose script it holds, or the item itself).
- Sample: made-up round values, neutral labels (`Group A`, `Jan`), as few rows as draw it. Hand-made: as many as the visual needs.
- Names: short, say the visual (`plan-tiles`), never a subject, unique. Slot names: a role (`label`, `group`, `period`, `series`, `value`, `part`), never a field (`product`, `region`, `month`, `year`). A slot that is the domain idea the visual shows keeps its name (`paid`, `ibnr`, `pmpm`, `members`, `premium`, `incurred`, `lag`, `unit-cost`).
- Words that name a column (a header, an axis name, a legend entry) come from the data: `h.title(column)`.
- Text 11px or more unless an uppercase label; body line height 1.25 or more. Do not set `text-wrap`. Transitions name their properties; no overshooting easing.
- A heading above each chart and a basis line: screen readers hear the chart by them.
- Hover is automatic (a one-line tooltip in the format const's format; a native tooltip on table cells). Turn off with `data-hover="off"`, or give `tooltip.formatter` where the default reads wrong. The readout names the thing, its value with units, what it is compared with.
- Item scripts reach the engine only through `ItemEngine.chart(el)`, `ItemEngine.redraw()`, `ItemHost.resize()` and the window events `item:replay` (after every replay) and `item:draw` (after every redraw: bind again, put state back). A table's or hero card's HTML exists only once the runtime has drawn it: bind on `item:draw`, once per element. Page events: `item:change` (a control's value), `item:layout` (a section shown, hidden or added), `item:tab` (a shell's current section).
- Reduced motion: no autoplay; gate on `ItemEngine.motion()`. A Play control calls `ItemEngine.play()`; a step or switch control `ItemEngine.force()` first.
- `from:` is a skill (`presentation`, `analysis`, `dashboard`), `design-library` for new designs, `james-themes` for kit imports.
- Models: `items/charts/CT-34` (ECharts), `CT-14` (two axes), `CT-38` (freeform D3), `items/tables/TB-09`, `items/hero-cards/HC-15`.

## By type

| Type | Must contain |
| --- | --- |
| chart (CT) | `<div class="chart" data-visual>` holding the script (returns an option) and `data-rows`; optional `.key`; `<p class="basis">`; heading `<h2>` above the block. Colours as `"var(--blue)"` strings: one highlight `var(--blue)`, context `var(--chart-muted)`, else the theme's series colours; labels use `h.fmt(format)`; no hex, no `tooltip`. Basis and key styles are shared (`chart-css`; key swatches `i`, `i.dash`, `i.mid`, `i.lite`, `i.box`). Printed under 6 KB |
| freeform chart (CT) | Same box; the script returns `(el) => {...}`, draws only from `rows` and `h.theme`, and is safe to run again (el is fresh each time). A library other than ECharts: its pinned urls in the head (`new chart --freeform` writes them); printed under 12 KB. Its hover readout is HTML, a `title` or the library's tooltip, never only pixels |
| table (TB) | `<div data-visual>`; the script returns `.lib-panel` with `h2`, `.cap`, a `<button class="lib-mini" data-csv>` and `table.lib-table`; numbers right-aligned (`.left` for text); lead row `tr.on`; total in `tfoot`; the CSV `item-js` (`new table` writes it) |
| hero card (HC) | `<div data-visual>`; the script returns `.lib-cards` of `.lib-card` (status top bar `good`, `bad`, `neutral`; lead card `lead`) with `.lib-lab`, `.lib-big` and a delta, tick or meter; figures from `h.format`; no icons |
| animation (AN) | `attaches:` and `fits:` header lines; a visual script (chart: an option; figure or table: `h.html`). Motion only under `html.play` in `item-css` (added on load and on Replay; without it the final state shows); count-ups `<span data-tick-up="1240" data-prefix="$" data-suffix="K">`; body marked `data-animate`; never loop. Scripts look up elements inside the item with `document.querySelector` |
| any type, with motion | `data-animate` on the element or `<body>`: count-ups, chart draw-in and `html.play` CSS run, and the item gets Replay |
| slide | `<section id="<name>" data-component="<id>">`; every chart and piece of text in a `data-spot`; each chart or table spot a box: `<div class="chart" data-spot="chart" data-item="<CT id>" data-visual>` holding that item's script (file `"sample"`) and sample rows; no typed figure in a `<td>`. Text, bullets, figure and headline spots are sample wording (figures allowed); the box's sample labels match them (`2023`, `Q1`) |
| masthead (MH) | Root `data-masthead="<kind>"`; a `title` spot and the optional `description`, `prepared-by`, `date`, `logo`, typed; the `period` spot is a box (`data-item` its own id, one-row sample, header `data: value (text, figure)`); any other box its design has (a lead card, a trend chart) is a standard box with its own spot (`figure`, `chart`) naming the library visual whose script it holds; emptying an optional spot leaves no gap, separator or label |
| shell (SH) | Root `data-shell="<kind>"`; spots `masthead`, `sections`, `footer`, and `nav` when it has a menu or tabs; sections are `<section>` children; the menu or tabs built from the shown ones in plain JS, rebuilt on `item:layout`, firing `item:tab` (`detail: { id }`) and `ItemHost.resize()` on a change; tabs hide with `data-tab-hidden`, never `hidden`; placeholder sections (models SH-02, SH-03) |
| control (CL) | Root `data-control="<kind>"` and `data-name`; inside it `<script type="application/json" data-shows>` (a sample `{ value: [targets] }`, `"rows"` for table rows); its js applies it on load and on each change (set `hidden`, fire `item:layout`) and sends `item:change`; keyboard operable, correct ARIA, visible focus; a band look under `.lib-band` or `.on-band`; demonstration targets go after `ITEM:END` (model CL-02) |
| layout (LY) | A text box: one box whose script returns the sentences, figures from one row (`figure`, `figure_2` slots, count `figure`); `new layout` writes one. A layout with a chart spot: the box as for a slide. Another page piece: plain JS on neutral sample content; a standalone part is `data-part`; call `ItemHost.resize()` after showing a hidden chart |

## Write a visual

- Chart in ECharts: `new chart --name <name>`, edit the option; keep `label`, `value` consts and `h.fmt(format)`.
- Chart in another library: `new chart --freeform <d3|chartjs|plotly|vega-lite|svg> --name <name>`, replace the drawing, the rows and the data note together. Another library: add its row (with pinned urls) to `LIBRARIES` in `design-library/support/item.js`, then start from `--freeform svg`.
- Table, hero card, animation: `new table|hero-card|animation --name <name>`.
- Several series: one const lists the columns; `value.map(c => ...)`. A second file: a `*_file` const and a key in the rows. A reference line: a `figure` slot, `h.first(rows, target)`.
- The script adds, filters, sorts and aggregates nothing; a value a reader reads is a column (`recipe:` says how Python writes it).
- No typed figures, no colours but tokens, no fonts, none of the sample's text or values typed in.
- Then `item.js check <id>`, `item.js run <id>` (an item holding boxes runs each), at most one `item.js shot <id>`.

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
