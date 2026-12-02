# Using an item in a project

What a copied item needs from the page it lands in, how its columns are named, and what the item script prints. Each skill (reports, presentation, dashboard) has its own add command built on this. Commands here run in the library folder. Writing or saving items: the `design-library-maintenance` skill.

**The rule, for every item type:** you paste one thing; its top says where its data comes from; you edit it there. Anything that shows a figure from data is a box (a visual script and, in the library, its sample rows); nothing is filled in from a separate place in a different form. `support/chart-scripts.md` (section 14 for slides, text boxes, mastheads, shells, controls, filters and themes) wins over this page.

## Adding an item to a project

A project copies an item, never links to it: its block in a wrapper, its data note, its own CSS and script. A script names the real columns in its visual's header; after that the copy is edited freely.

### The data note

Every chart, table and hero card carries one header line, and a recipe line when the data must be shaped first:

```
data: label (text, one); value (number, one or more); target (figure, optional)
recipe: share: value as a % of the largest value
```

- Slots are separated by `; `, each `<name> (<kind>, <count>)`. Names: lowercase words, hyphens or underscores (`figure_2`).
- Kind: `text` (a column of labels), `number` (a column of numbers), `figure` (one value, not a column).
- Count: `one`, `one or more`, `optional` (none or one), `any` (none or more), `figure` (one value: a column's first; text boxes and the masthead's period, `figure (number, figure)`).
- The data is one table of rows. A column slot takes one column per count; a figure takes a value given as is, or the first value of a column. Columns may differ in length: trailing empty values are dropped.
- The recipe says, in plain words, how to make columns the item can take: a waterfall's invisible base, a running total, a share, a bar's position on its scale.

### How the columns reach an item

Every chart, table, hero card and animation is a visual script (`support/chart-scripts.md`, which wins over this page). Each slot of the data note is one const in the script's header, naming a column; `file` names the rows. Nothing in the block is marked with slots.

### Drawing with another library

A chart may draw with D3, Chart.js, Plotly, Vega-Lite or SVG by hand: its script returns a draw function `(el) => { ... }`, called on load, theme change, resize and data change. Colours and fonts from `h.theme`. The pinned library files go on its `// loads:` line; an offline copy of a page needs them packed in too.

### Slides

Each slide marks its parts with `data-spot`: `kicker`, `headline`, `chart`, `bullets` (a list, one item a line), `text` (a sentence or label), `figure` (a big number), `table`, `footnote`. Repeats are numbered in page order (`chart-2`, `text-3`). Every chart and every piece of visible text sits in a spot. Commentary goes in the `bullets` and `text` spots.

- Words in `text`, `bullets`, `figure` and `headline` spots are sample wording the author overwrites (figures allowed); a box's sample labels match them.
- Every chart or table spot is a box naming the library visual whose script it holds: `<div class="chart" data-spot="chart" data-item="CT-35" data-visual>` with that item's script and sample rows. No static chart JSON, no typed figures in cells.
- `node support/item.js <slide id> --json` gives `html` with each box emptied to `<div data-spot=".." data-item=".." data-visual-file="">` and `visuals: [{ spot, id, script, data }]`; the deck writes one `.visual.js` per box (`chart`: `NN-name.visual.js`, `chart-2`: `.visual-2.js`) and fills `data-visual-file`.
- Another visual in a spot: `node support/item.js script <new id> --from <NN-name.visual.js>` (a swap: keeps `file` and every `*_file`, carries the slots the new item also has); `swap` puts an empty box in a slide's spot.

### Visual items

The block holds `<div class="chart" data-visual>` (a table or hero card: `<div data-visual>`) with the script in `<script type="text/x-visual">` and its sample rows in `<script type="application/json" data-rows>{"sample": [...]}</script>`, then an optional key and the basis line.

- `node support/item.js <id>` prints `script:` (lines 1 and 2 added, plus `// recipe:`, `// loads:`, `// maps:`), `key:` and `basis:`; `--json` gives `{ id, type, name, purpose, library, data, dataLine, recipe, css, js, script, key, basis, scripts, maps }`, no `html`.
- `node support/item.js script <id> --file <source> --data <rows.csv|rows.json> --col label=claim_type --col value=paid_amount [--format value=$short] [--json]`: the script with its header filled, on stdout; `MANUAL:`, `info:` and `note:` lines on stderr (`--json`: `{ script, manual, info, notes }`). A column not in `--data` stops with the source's columns listed. A second source: `--col plan_file=data/plan.csv`.
- `--spot <spot>`: an item holding several boxes (a slide, a layout, a masthead): fill the box in that spot; with one box it may be left out.
- `node support/item.js script <new id> --from <old.visual.js> [--spot <spot>] [--col ...]`: a swap. Keeps `file` and every `*_file` (one the new header lacks is kept under `const file`), carries each slot the new item also has and its format; asks only for its other slots (`--col`, else a `MANUAL:` line). `--data` is found beside the old script when not given.
- `node support/item.js run <id|file.visual.js> [...] [--spot <spot>] [--data <rows>] [--theme <TH id>]`: runs each in Node, one line each (an item holding boxes: one per box), what it returned, then `checks: none` or the count and one `check:` line each; `warning:` lines apart.
- `node support/item.js check <id> [...]`: build-index's checks for those items only; writes nothing.
- `swap` puts the empty box `<div data-item="<id>" data-visual-file="NN-<name>.visual.js">` in a slide's spot (`--file` names it).
- From Node: `require('<library>/support/item.js')` adds `scriptOf(it, { file, rows, cols, formats, spot, from })`, `runOne(target, { data, theme, spot })`, `loadRows(file)` (the row-value rule; over 10,000 rows throws), `visualProblems(it)`, `boxProblems(script, rows, rowsError, dataLine)`, `visualParts(block)`, `isVisual(block)` (the block is one box), `holdsBoxes(block)`, `boxesOf(block, id)`, and `CORE` (the runtime's core: `header`, `run`, `lint`, `checks`, `format`, `tokens`).

### The item script

Run in the library folder (the one holding `gallery.html`).

- `node support/item.js <id> [<id> ...]` prints, for each: id, name and type; `data:`, `recipe:`, `spots:` (slides); `css:` (its own CSS, every selector prefixed `[data-item="<id>"]`); `js:` (its own script); `html:` (the block inside `<div data-item="<id>">`, each box emptied), then `visual <spot> (<id>):` and each box's script. Never the engine. Under 6 KB for every chart.
- `--json`: an array, one object per id: `{ id, type, name, purpose, library, data: [{ name, kind, count }], dataLine, recipe, css, js, html }`, plus `spots` for a slide, `visuals: [{ spot, id, script, data, dataLine, recipe, scripts, maps }]` for an item holding boxes, and `scripts` (the pinned library files the page loads once) for a freeform chart.
- `node support/item.js swap <slide id> <item id> [--spot chart-2]`: the slide with the item in that spot, plus the item's CSS and its basis line (for the footnote).
- `node support/item.js theme <TH id> [--json] [--fonts]`: the theme's tokens as `<style id="tokens">:root { ... }</style>`; `--json` gives `{ id, name, css, series, hasFonts, licence, fonts }`; `--fonts` adds its embedded font (about 90 KB), which travels with its licence file.
- From Node: `require('<library>/support/item.js')` gives `copyOf(get(id))`, `swap(slideHtml, copy, spot)`, `parseNote(line)`.

### What the host page provides

A copied block draws as it does in the library when the page carries, once:

1. ECharts from `https://cdn.jsdelivr.net/npm/echarts@6.1.0/dist/echarts.min.js`, before the runtime. A visual's `// loads:` files, once each, after ECharts.
2. The theme's tokens on `:root` (`node support/item.js theme <id>`), `--series` included.
3. `host.css`, copied verbatim (the library build writes it): the wrapper, a chart height (`--chart-height`, 340px; in a box with a set height the chart fills it), the basis line and key, and the kit classes tables and hero cards use. Headings wrap balanced and paragraphs avoid a lone last word, page-wide.
4. Each item's own `css` once, and its `js` after its block. Keep the wrapper `<div data-item="<id>">`: the CSS is scoped to it. An item script that uses element ids (TB-02's pickers) works once per page.
5. Each map an item draws, once: `--json` lists them as `maps` (`node support/item.js <id>` prints `maps:`), each the file `support/maps/<name>.js` (with its licence file beside it), before `host-runtime.js`. It sets `window.ItemMaps[name]`; the runtime registers it and draws a `"type": "map"` series on it (pre-projected shapes drawn as given; names by code or full name, an unknown or repeated one listed under the map; `label`, `group`, `small`, `chosen`, and a piecewise `visualMap`'s `breaks`, as the comment in `host-runtime.js` says). A page drawing with its own ECharts registers `ItemHost.maps()` first. A map visual's script builds one `{ name, value, ... }` object per row. Another map is one more file in `support/maps/`. The reports, presentation and dashboard skills copy the file in when they add such an item.
6. `host-runtime.js`, copied verbatim, after the blocks. It resolves `var(--x)` strings in chart JSON, registers the theme (series colours, axes, fonts), adds a default grid and the one-line hover tooltip, applies the number formats above (a series label with no format prints `{c:comma}`; on a point `[value, "name"]` `{c}` is the value), wraps line end labels to the room `grid.right` leaves and pushes close labels apart at both ends of the lines, keeps an item's own `tooltip.formatter` and `valueFormatter`, names each chart for screen readers from its nearest heading and basis line with a hidden table of its values (`ItemHost.describe(box, option)` for a page drawing its own charts; `data-a11y="own"` on a box makes the engine skip it), dims a map's other regions to 50% on a dark page and 25% on a light one, gives table cells a native tooltip, draws every `.chart[data-echart]` on load and resizes them with the window. `ItemHost.draw()` redraws after a theme or data change; `ItemHost.prepare(option, box)` returns a ready option for a page that draws its own charts (with `ItemHost.theme()` for `echarts.registerTheme`). Item scripts keep their `ItemEngine` hook; nothing moves on a host page.

It also draws every `[data-visual]` box (a visual script and its rows, `support/chart-scripts.md`): an option as above, a draw function into an empty element (again on resize), HTML into the box; a script that fails shows `This chart failed: <message>`; its checks go to the box's `data-checks` and the console (`check:`). `ItemHost.drawVisual(box, text, files)` draws one box with a page's own script text and rows; `ItemHost.run(text, files)` runs one without drawing; a page drawing with its own ECharts build sets `ItemHost.echarts` first.

The library's own engine is built from the same `host-runtime.js`, plus fit, motion, Replay, theme fonts and the gallery's messages. Changing either file is maintenance: the `design-library-maintenance` skill.

## Adding an animation

Every animation carries `attaches:` (what it moves: `figure`, `chart`, `table`, `blocks`, `steps`) and `fits:` (`deck`, `report`, `deck, report`, or `none: <why>`), plus a data note when it carries data, in the grammar above. It brings its own content: a host adds it by id like a chart and fills its slots; it never reaches into the rest of the page.

| Id | Moves | Fits | Data |
| --- | --- | --- | --- |
| AN-01 | figure, chart | deck, report | columns (figures, a monthly line) |
| AN-02 | chart | deck, report | columns (waterfall by role; bars land in row order) |
| AN-03 | chart | deck, report | columns (one column per series, such as a year; the buttons follow the columns) |
| AN-04 | chart | deck, report | columns (the full-year readout is a figure column) |
| AN-05 | table | deck, report | columns (empty cells become gaps) |
| AN-06 | chart | deck, report | columns (focus bar by position) |
| AN-07 | chart | deck, report | columns |
| AN-08 | blocks | deck, report | columns (colours follow the first grouping's order; the buttons name the two columns) |
| AN-09 | steps | none | a whole slide with its own Space/Enter steps: in a deck use the deck's step reveal |
| AN-10 | figure, blocks | deck, report | columns |

What a host does:

1. `node support/item.js AN-xx --json` gives the usual copy object plus `attaches` and `fits`; its `css` is scoped (the `.play` motion rules and keyframe names included) and its `js` comes wrapped in `ItemMotion.attach('AN-xx', function (document, window, ItemEngine, addEventListener) { ... })`, so the script sees only its own copy. Its visual script is added like a chart's (`item.js script`).
2. The page carries, once, `host-motion.js` before the first animation's script, as well as the tokens, `host.css` and `host-runtime.js` (last). Put the block where the animation shows, its `css` once, its `js` right after the block.
3. Trigger: a report needs nothing (each copy plays once when it scrolls into view). A deck marks the wrapper `data-trigger="manual"` and calls `ItemMotion.play(el)` when its slide shows. Every copy gets a Replay button (`data-replay="off"` removes it).
4. Until it plays, and in print, `html.is-export` or a static screenshot, a copy shows its end state: motion lives only under its wrapper's `.play` class, count-ups are written as their final value, charts draw finished.
5. Reduced motion: nothing autoplays; Replay and the item's own buttons still play.

## Folder items: themes, shells, mastheads, controls, slides, layouts, text boxes

These seven types are one folder each (`items/<type folder>/<id>-<name>/`; files per type: `support/chart-scripts.md` 14.0).

- `node support/item.js files <id>` lists the files a project copies (every file less `item.md`, `sample.json`, `preview.html`). Copy them, then fill the `{{name}}` places.
- A place is a piece of the page or a word from the page map (`{{title}}`, `{{sections}}`, `{{name}}`), never a figure; a figure shows only through a box (`<spot>.visual.js`, its rows in `sample.json`).
- `item.md` carries the header and the lines a tool reads: `places`, `boxes` (the library visual each box holds), `sits: top`, `once: true`.
- `node support/item.js check <id>`, `run <id>` (each box on its sample), `shot <id>` (a picture of `preview.html`).
- `preview.html` in each folder is written by the build for the gallery; never edit it, never copy it.
- Today `node support/item.js <id> --json`, `script`, `theme` and `swap` still read the one-file form of these types in `items/_old/`; the bullets below describe those outputs.

## Mastheads, shells, controls and text boxes

Each follows the rule above: words are typed where they show; a figure from data is a box (`support/chart-scripts.md` 14.1 to 14.5).

### Mastheads (MH)

The top of a report or dashboard page. The root carries `data-masthead="<kind>"`. In the folder each field is a `{{place}}` (the spot names below, `prepared-by` written `{{prepared_by}}`), sample words in `sample.json`:

| Spot | Holds |
| --- | --- |
| `title` | The page title. Required |
| `description` | One or two lines saying what the page answers |
| `prepared-by` | Who made it |
| `date` | When it was made or last updated |
| `period` | The data's period: a box (`data-item` the masthead's id, `data-visual`), its script reading one row (`data: value (text, figure)`), e.g. `Data through ${h.format(h.first(rows, value), format)}` |
| `logo` | An `<img src="<file beside the page>">` or an `<svg>`, or nothing |
| `figure`, `chart` | MH-01 only: its lead card (HC-01's box) and trend (CT-47's box), each a standard box naming its library visual; filled with `--spot figure`, `--spot chart` |

- Every spot but `title` may be emptied or removed: the masthead closes up, with no gap, separator or empty label left. In the folder each optional place sits alone in its own element (a label is that element's `data-label`), so removing the element when the place is empty leaves nothing behind.
- `node support/item.js MH-xx --json`: `html` with every box emptied (`data-visual-file=""`), `visuals` their scripts. Report: `reports/<r>/masthead.visual.js`; dashboard: `Src/Shell/masthead.visual.js` (`file = "meta"`, `value = "as_of"`). With no source the period is its sample words as plain text.

### Shells (SH)

The page skeleton. The root carries `data-shell="<kind>"`. Places in `frame.html`: `{{masthead}}` (any masthead's markup), `{{controls}}`, `{{sections}}`, `{{footer}}`; a side menu or tabs has an empty `data-nav` element its js fills. Each section is a `<section>` child of the `sections` spot; the menu links or tabs are built from them (a section's `data-label`, else its first heading), so a host fills only the sections.

- Rebuilt on `item:layout` (fire it on `document` or any element after a section is shown, hidden or added); a section with `hidden` gets no link or tab.
- A tab change (tabs), or a new section in view (side menu), fires `item:tab` from the shell with `detail: { id }`; the tabs shell then calls `ItemHost.resize()`.
- The tabs shell hides the other tabs' sections with `data-tab-hidden`, never `hidden` (that is a control's), and prints every section.

### Controls (CL)

Reader inputs. The root carries `data-control="<kind>"` and `data-name="<name>"`; give each copy on a page its own name.

- What it shows and hides is in the three consts that open its `control.js`: `const name = "region"; const shows = {"north": ["s2_trend"], "south": ["s3_south", "south_note"]}; const rows = [];`. Keys are values; targets are section ids or text names. The library's map is a sample. The root's `data-name` is `{{name}}`, its label `{{label}}`.
- One-value controls (CL-02, 04, 05, 08; a toggle's keys `true` and `false`): a listed target shows only while the current value lists it. List controls (CL-01, 06): while any chosen value lists it, or nothing is chosen.
- `const rows = ["s3_table"]` (any control): those sections' table rows (`tbody tr`) are matched by each row's `data-value` (choice, list, range, date) or by its text (search); a table visual writes `data-value="${r[col]}"` on its rows.
- A target listed nowhere is always shown; an id not on the page is skipped. The item's js sets `hidden` and fires `item:layout` (the page resizes its charts on it); the starting state is applied on load.
- On a change it also sends a bubbling `item:change` from its root, `detail: { id: <data-name>, value }`, for a page that wants it.
- On a band of the host's own, add the class `on-band` to the root. A control's folder holds only the control: no demonstration readout to delete.

| Control | `detail.value` |
| --- | --- |
| CL-01 filter-chips | the chip labels left after a removal (array) |
| CL-02 period-switch | `'m'`, `'q'` or `'y'` |
| CL-03 range-gate | `{ low, high }`, sent when a slider is let go (its rows hide live while it moves) |
| CL-04 buttons | the pressed button's `data-value` |
| CL-05 dropdown | the chosen option's value |
| CL-06 multi-select | the chosen values (array); empty means all |
| CL-07 date-range | `{ from, to, preset }`, ISO dates; nothing sent while the start is after the end |
| CL-08 toggle | `true` or `false` |
| CL-09 search-box | the trimmed text, after a short pause or on Enter; `''` on clear |

In a report: `run.py add-control <name> --use CL-05 [--in <s>] --shows <value>=<target>[,<target>] ... [--rows <s>]` (the reports skill). In a dashboard a filter is its own `Src/Filters/<name>.filter.jsx`, its column named at its top (`chart-scripts.md` 14.6).

### Text boxes (LY-10 to LY-15)

Summaries (LY-10, LY-11, LY-12) and notes (LY-13, LY-14, LY-15) are a hero card: one box whose script reads one row of figures and returns the sentences, figures included, as `h.html`. Slots `figure`, `figure_2`, ... (count `figure`; formats `format`, `figure_2_format`, ...). The library's sentences are sample wording, flagged in a copy until rewritten. No `figure-n` spans, `{...}` placeholders or `WORD:` markers. LY-15 holds two boxes: the chart (its own `data-item`) and the note. In a report: `run.py add-text <name> --use LY-14 [--in|--after <s>]` (file `<s>::metrics` by default). In a deck: a `.visual.js` in a slide's `text` spot. In a dashboard: `npm run new-section -- <name> --use LY-14`, its analytic returning one row.

## Kit classes (in every table, hero card, animation and layout item)

| For | Classes |
| --- | --- |
| Labels, text | `.lib-lab` (small caps label), `.lib-big` (the number), `.lib-sub`, `.lib-said`, `.lib-foot`, `.lib-good`, `.lib-bad` |
| Cards | `.lib-cards` (row), `.lib-card` + `good` / `bad` / `neutral` / `lead` |
| Deltas | `.lib-delta.good` / `.bad` / `.neutral` with `&#9650;` or `&#9660;` |
| Meters | `.lib-meter > b` (width in %; `b.bad`, `b.good`); `.lib-tick > .a` (actual, `.a.bad`) `.p` (plan tick) `.l` (last year) |
| Tables | `.lib-table`, `.left`, `tr.on`, `tfoot`, `.lib-bar` (title row with a button) |
| Controls | `.lib-btn.pri` / `.sec` (on white), `.lib-btn.solid` / `.line` (on the band), `.lib-mini`, `.lib-seg` (buttons with `aria-pressed`), `.lib-chips` / `.lib-chip`, `.lib-gate` (range sliders) |
| Page pieces | `.lib-panel`, `.lib-panelhead`, `.cap`, `.lib-pair`, `.lib-note`, `.lib-source`, `.lib-band`, `.lib-rail`, `.lib-btnrow` |

## Tokens

`--blue` primary and highlight · `--navy` headings, strong text, borders · `--green` `--teal` `--orange` accents (orange also focus) · `--ink` body text · `--muted` notes, axes · `--rule` lines · `--wash` page ground · `--paper` cards · `--chart-muted` context marks, last year · `--chart-grid` gridlines · `--good` `--bad` `--neutral` status · `--track` meter and tick background · `--tint` lead card, lead row, hover · `--shadow` hover shadow (`3px 3px 0 var(--shadow)`, nothing moves) · `--band` `--on-band` header band and its text · `--menu` `--on-menu` side menu · `--radius` corners · `--heading-font` `--body-font` `--heading-weight` · `--series-1`, `--series-2` ... chart colour order, each `var(--<colour token>)` in a theme's `theme.css` (an older page may carry `--series`, a list of token names; the runtime reads either).
