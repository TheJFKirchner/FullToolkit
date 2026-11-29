# Using an item in a project

What a copied item needs from the page it lands in, how its data slots are filled, and what the item script prints. Each skill (reports, presentation, dashboard) has its own add command built on this. Commands here run in the library folder. Writing or saving items: the `design-library-maintenance` skill.

## Adding an item to a project

A project copies an item, never links to it: its block in a wrapper, its data note, its own CSS and script. A script fills the slots with real columns; after that the copy is edited freely.

### The data note

Every chart, table and hero card carries one header line, and a recipe line when the data must be shaped first:

```
data: label (text, one); value (number, one or more); target (figure, optional)
recipe: share: value as a % of the largest value
```

- Slots are separated by `; `, each `<name> (<kind>, <count>)`. Names: lowercase words and hyphens.
- Kind: `text` (a column of labels), `number` (a column of numbers), `figure` (one value, not a column).
- Count: `one`, `one or more`, `optional` (none or one), `any` (none or more).
- The data is one table of rows. A column slot takes one column per count; a figure takes a value given as is, or the first value of a column. Columns may differ in length: trailing empty values are dropped.
- The recipe says, in plain words, how to make columns the item can take: a waterfall's invisible base, a running total, a share, a bar's position on its scale.

### How slots are marked

Charts: a `"slot"` key on the object the data goes into (ECharts ignores it, so the item still draws by itself).

- `"slot": "label"`: the object's `data` becomes that column. On a category axis the values are de-duplicated, in order.
- `"slot": "x,y"` (any number of names): `data` becomes rows of `[x, y]`; a row with an empty cell is left out.
- `"slot": "=value"`: a follower: the object takes the `value` slot's first column too and never counts as one of its series (a lollipop's dot on its stem).
- `"slot": "target:yAxis"`: a figure; sets that property of the object (`yAxis`, `xAxis`, ...). The host supplies one value: a number given as is (`--slot target=85`, or `{ target: [85] }` from Node), or a column name, whose first value is used.
- A slot may mark several objects. Every marked axis takes the slot's first column (panels share one category axis column). A `one or more` slot's columns fill its marked series in order; more columns repeat the last one, without its fixed colours (the theme's series order colours them); marked series left over are removed.
- Filling keeps each sample point's own style by position (a highlight, an estimate's dashes) but drops its label text; names each series after its column; drops the sample's fixed `min`, `max` and `interval` on shown value axes. An optional slot given nothing: its series or data entries go.
- Style that means something (a total, a rise, a fall) goes in a series of its own, not on single points, so it survives any number of rows: the waterfalls CT-06 and CT-29 have `total`, `rise`, `fall` and `key` series, each with its own colour and signed label.
- Number formats: a formatter string may use `{value:short}` or `{c:short}` (7M, 1.2K) and `{value:comma}` or `{c:comma}` (7,000,000); `host-runtime.js` applies them, tooltips included. A chart's own tooltip text may use `{@[n]}`, `{@[n]:comma}` and `{@[n]:short}` for the nth value of a point. A point on two value axes reads by default "name: x-axis name value, y-axis name value", with the bubble size where there is one; styled label marks are never shown raw. Mapping the host's own format names onto these (a `$short` column format becomes `"${value:short}"` on the axis and `"${c:short}"` on labels) is the host skill's job.

Tables and hero cards: attributes.

- `data-rows` on the element whose child repeats once per row: the child marked `data-template`, else the first. Copies drop the lead-row class `on` (choose the lead row by hand).
- `data-slot="name"`: the element's text. Inside `thead` it takes the column's name.
- `data-slot="name@prop"`: `@class` sets a state class (`good`, `bad`, `neutral`, `over`, `under`, `up`, `down`, `dn`); `@aria-label` and `@title` set that attribute; anything else is an inline style, a bare number in % (`share@width`). Several on one element: `data-slot="share@width status@class"`.
- `data-slot="name@heading"`: the element's text becomes the column's name, as in `thead` (a button reading "By <column>"). A named category axis in a chart takes its column's name too, and a records block's `columns` list gets the column names.
- A `one or more` slot's cells (`th` and `td`) repeat once per column; a sample row may show several, the copy keeps the first. A cell or header whose slot gets no column leaves the table; a figure outside the rows that gets nothing is emptied.
- HTML slots receive text: format numbers first (`$62K`, `▲ +6.00`).
- An item that builds itself from records (TB-02) keeps them in a `<script type="application/json">` marked like a chart.

### Freeform items (any drawing library)

A chart may draw with any library (D3, Chart.js, Plotly, Vega-Lite) or none (SVG by hand) instead of ECharts. It is still type `chart` with a `CT` id; its library is detected and shown like any other.

- The block holds `<div class="chart" data-draw="<id>">` with its sample data as `<script type="application/draw+json">{ "names": {...}, "figures": {...}, "rows": [...] }</script>`, then an optional key and the basis line.
- `rows`: one object per data row, keyed by slot name, never by a project's column. A slot taking `one or more` or `any` columns holds a list, one value per column. `names`: every column slot, the words for its column (a list for a slot taking several). `figures`: every figure slot, its value or `null`.
- The item's script registers one function: `(window.ItemDraw = window.ItemDraw || {})['<id>'] = function (el, data, theme) { ... }`. It empties `el` and draws `data` into it. It is called on load, on every theme change and resize, and again whenever the data changes (in a dashboard, on every filter change).
- `theme` holds every token resolved, in camelCase (`theme.blue`, `theme.ink`, `theme.chartGrid`, `theme.bodyFont` ...), `theme.series` (the series colours in order) and `theme.dark`. Colours and fonts come only from it, or from CSS variables.
- Filling uses the same `--slot name=column` map: `node support/item.js fill` writes the rows in slot-name shape.
- After it is added, the copy's draw function is ordinary code to edit. Two copies of one id on a report or deck page share one function; in a dashboard each section has its own.
- The library's files load from the internet: an offline copy of a page needs them packed in too.

### Slides

Each slide marks its parts with `data-spot`: `kicker`, `headline`, `chart`, `bullets` (a list, one item a line), `text` (a sentence or label), `figure` (a big number), `table`, `footnote`. Repeats are numbered in page order (`chart-2`, `text-3`). Every chart and every piece of visible text sits in a spot. Commentary goes in the `bullets` and `text` spots. To put a chart, table or hero card in a chart spot, replace that element with the item's wrapper and keep the `data-spot` on it (`node support/item.js swap`); the deck then needs the host files below.

### The item script

Run in the library folder (the one holding `gallery.html`).

- `node support/item.js <id> [<id> ...]` prints, for each: id, name and type; `data:`, `recipe:`, `spots:` (slides); `css:` (its own CSS, every selector prefixed `[data-item="<id>"]`); `js:` (its own script); `html:` (the block inside `<div data-item="<id>">`). Never the engine. Under 6 KB for every chart.
- `--json`: an array, one object per id: `{ id, type, name, purpose, library, data: [{ name, kind, count }], dataLine, recipe, css, js, html }`, plus `spots` for a slide, and `draw: true` and `scripts` (the pinned library files the page loads once) for a freeform chart.
- `node support/item.js fill <id> --data <rows.json|rows.csv> --slot label=region --slot value=paid,allowed`: the block with the sample data replaced. `--block <file>` fills a block already in a project (a refill after the data changes). Stops when a slot's count is not met. `--json`: the copy object with the filled `html`.
- `node support/item.js swap <slide id> <item id> [--spot chart-2]`: the slide with the item in that spot, plus the item's CSS and its basis line (for the footnote).
- `node support/item.js theme <TH id> [--json] [--fonts]`: the theme's tokens as `<style id="tokens">:root { ... }</style>`; `--json` gives `{ id, name, css, series, hasFonts, licence, fonts }`; `--fonts` adds its embedded font (about 90 KB), which travels with its licence file.
- From Node: `require('<library>/support/item.js')` gives `copyOf(get(id))`, `fill(html, rows, map)`, `check(note, map)`, `swap(slideHtml, copy, spot)`, `parseNote(line)`. `map` is `{ slot: [column, ...] }`; rows are objects keyed by column.

### What the host page provides

A copied block draws as it does in the library when the page carries, once:

1. ECharts from `https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js`, before the runtime. A freeform chart's `scripts` files, once each, after ECharts.
2. The theme's tokens on `:root` (`node support/item.js theme <id>`), `--series` included.
3. `host.css`, copied verbatim (the library build writes it): the wrapper, a chart height (`--chart-height`, 340px; in a box with a set height the chart fills it), the basis line and key, and the kit classes tables and hero cards use. Headings wrap balanced and paragraphs avoid a lone last word, page-wide.
4. Each item's own `css` once, and its `js` after its block. Keep the wrapper `<div data-item="<id>">`: the CSS is scoped to it. An item script that uses element ids (TB-02's pickers) works once per page.
5. Each map an item draws, once: `--json` lists them as `maps` (`node support/item.js <id>` prints `maps:`), each the file `support/maps/<name>.js` (with its licence file beside it), before `host-runtime.js`. It sets `window.ItemMaps[name]`; the runtime registers it and draws a `"type": "map"` series on it (pre-projected shapes drawn as given; names by code or full name, an unknown or repeated one listed under the map; `label`, `group`, `small`, `chosen`, and a piecewise `visualMap`'s `breaks`, as the comment in `host-runtime.js` says). A page drawing with its own ECharts registers `ItemHost.maps()` first. Filling: a map series' compound slot (`"slot": "name,value,label,group,small"`) takes one `{ name, value, ... }` object per row, keyed by slot name; a part given no column is left out. Another map is one more file in `support/maps/`. The reports, presentation and dashboard skills copy the file in when they add such an item.
6. `host-runtime.js`, copied verbatim, after the blocks. It resolves `var(--x)` strings in chart JSON, registers the theme (series colours, axes, fonts), adds a default grid and the one-line hover tooltip, applies the number formats above (a series label with no format prints `{c:comma}`; on a point `[value, "name"]` `{c}` is the value), wraps line end labels to the room `grid.right` leaves and pushes close labels apart at both ends of the lines, keeps an item's own `tooltip.formatter` and `valueFormatter`, names each chart for screen readers from its nearest heading and basis line with a hidden table of its values (`ItemHost.describe(box, option)` for a page drawing its own charts; `data-a11y="own"` on a box makes the engine skip it), dims a map's other regions to 50% on a dark page and 25% on a light one, gives table cells a native tooltip, draws every `.chart[data-echart]` on load and resizes them with the window. `ItemHost.draw()` redraws after a theme or data change; `ItemHost.prepare(option, box)` returns a ready option for a page that draws its own charts (with `ItemHost.theme()` for `echarts.registerTheme`). Item scripts keep their `ItemEngine` hook; nothing moves on a host page.

The library's own engine is built from the same `host-runtime.js`, plus fit, motion, Replay, theme fonts and the gallery's messages. Changing either file is maintenance: the `design-library-maintenance` skill.

## Adding an animation

Every animation carries `attaches:` (what it moves: `figure`, `chart`, `table`, `blocks`, `steps`) and `fits:` (`deck`, `report`, `deck, report`, or `none: <why>`), plus a data note and slots when it carries data, in the grammar above. It brings its own content: a host adds it by id like a chart and fills its slots; it never reaches into the rest of the page.

| Id | Moves | Fits | Data |
| --- | --- | --- | --- |
| AN-01 | figure, chart | deck, report | slots (figures, a monthly line) |
| AN-02 | chart | deck, report | slots (waterfall by role; bars land in row order) |
| AN-03 | chart | deck, report | slots (one column per series, such as a year; the buttons follow the columns) |
| AN-04 | chart | deck, report | slots (the full-year readout is a figure slot) |
| AN-05 | table | deck, report | slots (empty cells become gaps) |
| AN-06 | chart | deck, report | slots (focus bar by position) |
| AN-07 | chart | deck, report | slots |
| AN-08 | blocks | deck, report | slots (colours follow the first grouping's order; the buttons name the two columns) |
| AN-09 | steps | none | a whole slide with its own Space/Enter steps: in a deck use the deck's step reveal |
| AN-10 | figure, blocks | deck, report | slots |

What a host does:

1. `node support/item.js AN-xx --json` gives the usual copy object plus `attaches` and `fits`; its `css` is scoped (the `.play` motion rules and keyframe names included) and its `js` comes wrapped in `ItemMotion.attach('AN-xx', function (document, window, ItemEngine, addEventListener) { ... })`, so the script sees only its own copy. Fill it with `node support/item.js fill` as for a chart.
2. The page carries, once, `host-motion.js` before the first animation's script, as well as the tokens, `host.css` and `host-runtime.js` (last). Put the block where the animation shows, its `css` once, its `js` right after the block.
3. Trigger: a report needs nothing (each copy plays once when it scrolls into view). A deck marks the wrapper `data-trigger="manual"` and calls `ItemMotion.play(el)` when its slide shows. Every copy gets a Replay button (`data-replay="off"` removes it).
4. Until it plays, and in print, `html.is-export` or a static screenshot, a copy shows its end state: motion lives only under its wrapper's `.play` class, count-ups are written as their final value, charts draw finished.
5. Reduced motion: nothing autoplays; Replay and the item's own buttons still play.

## Mastheads, shells and controls

These carry no data note. A host copies the block and fills or wires it by the marks below.

### Mastheads (MH)

The top of a report or dashboard page. The root carries `data-masthead="<kind>"`. Each field is a `data-spot`:

| Spot | Holds |
| --- | --- |
| `title` | The page title. Required |
| `description` | One or two lines saying what the page answers |
| `prepared-by` | Who made it |
| `date` | When it was made or last updated |
| `period` | The data's period ("Data through June") |
| `logo` | An image, or nothing |

Every spot but `title` may be emptied or removed: the masthead closes up, with no gap, separator or empty label left.

### Shells (SH)

The page skeleton. The root carries `data-shell="<kind>"`. Spots: `masthead` (swap in any masthead's block), `nav` (side menu and tabs only), `sections`, `footer`. Each section is a `<section>` child of the `sections` spot; the menu links or tabs are built from them (a section's `data-label`, else its first heading), so a host fills only the sections. The tabs shell redraws charts after a tab change.

### Controls (CL)

Reader inputs. A control changes nothing by itself: the page decides what its value does.

- The root carries `data-control="<kind>"` and `data-name="<name>"`; give each copy on a page its own name.
- On a change it sends a bubbling event from its root: `item:change`, with `detail: { id: <data-name>, value }`. Listen on the page: `document.addEventListener('item:change', function (e) { ... })`.
- On a band of the host's own, add the class `on-band` to the root.
- The "Showing ..." line in a block is the item's own demonstration; delete it in a copy.

| Control | `detail.value` |
| --- | --- |
| CL-01 filter-chips | the chip labels left after a removal (array) |
| CL-02 period-switch | `'m'`, `'q'` or `'y'` |
| CL-03 range-gate | `{ low, high }`, sent when a slider is let go |
| CL-04 buttons | the pressed button's `data-value` |
| CL-05 dropdown | the chosen option's value |
| CL-06 multi-select | the chosen values (array); empty means all |
| CL-07 date-range | `{ from, to, preset }`, ISO dates; nothing sent while the start is after the end |
| CL-08 toggle | `true` or `false` |
| CL-09 search-box | the trimmed text, after a short pause or on Enter; `''` on clear |

CL-02 and CL-03 use fixed element ids: once per page.

### Text items (LY-10 to LY-15)

Summaries (LY-10, LY-11, LY-12) and notes (LY-13, LY-14, LY-15) are words not tied to one visual. Every piece of text is a `data-spot`; each figure inside a sentence is its own `figure-n` span, filled with a live value by the host, never typed. LY-15's note is `data-part="note"`: copy it inside `<div data-item="LY-15">` with the item's CSS to sit beside a chart the page already has. In a report: `run.py add-text`. In a dashboard: `npm run new-section -- NAME --use LY-10`.

In a report: `run.py masthead`, `run.py shell` and `run.py add-control` (the reports skill); the page shows or hides blocks marked `data-when="<name>=<value>"` from each control's `item:change`.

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

`--blue` primary and highlight · `--navy` headings, strong text, borders · `--green` `--teal` `--orange` accents (orange also focus) · `--ink` body text · `--muted` notes, axes · `--rule` lines · `--wash` page ground · `--paper` cards · `--chart-muted` context marks, last year · `--chart-grid` gridlines · `--good` `--bad` `--neutral` status · `--track` meter and tick background · `--tint` lead card, lead row, hover · `--shadow` hover shadow (`3px 3px 0 var(--shadow)`, nothing moves) · `--band` `--on-band` header band and its text · `--menu` `--on-menu` side menu · `--radius` corners · `--heading-font` `--body-font` `--heading-weight` · `--series` chart colour order (token names).
