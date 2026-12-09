# Piece folders: themes, font sets, card frames, the frame, mastheads, controls, navs, motions, slide effects, slides, text boxes

- One folder per item: the files a project copies, nothing else.
- Charts, tables, hero cards, animated charts: one file each, `item-shape.md`. Motions: a folder.

## A visual: one file

Charts, tables, hero cards, animated charts: `items/<type>/<id>-<name>.visual.js`. Nothing else is hand-written. The build writes `<id>-<name>.preview.html` beside it: never opened, never copied.

```js
// HC-05 streak-months, copied from the design library. Edit freely.
// Use for how many months ran over or under plan, and the current run.
// data: label (text, one); value (text, one); flag (text, one or more)
// recipe: one card per measure; flag: one column per period, over or under
// frames: any
// from: design-library
const file = "sample";
const label = "measure";
const value = "figure";
const flag = ["Jan", "Feb", "Mar"];

export const css = `
  .months { display: grid; gap: 4px; }
`;

export const sample = [ { measure: "Paid claims", figure: "$4.2M", Jan: "under", Feb: "over", Mar: "over" } ];

export default (rows, h) => h.html`...`;
```

- Top comments: line 1 (the id and name, as a project copy keeps it); `Use for`; `data`; `recipe`, `frames`, `loads`, `maps` when they apply; `from` last. The index is built from them.
- Consts: where the rows are, which column is what.
- `css` (optional): its own inside pieces only. Theme tokens only. Never a font, a typed colour, a card's border, fill, padding or text size. The host scopes it to this visual.
- `sample`: rows for the preview. Two tables: `{ sample: [...], other: [...] }`.
- Extras (library-only, never copied into a project except where noted; present only when the item has one):
  - `keyHtml`: the key (legend) markup under the visual; copied beside the script.
  - `basisLine`: the line under the visual; absent: "Sample values". Copied as the section's basis.
  - `notesText`: old authoring notes (39 charts), leftovers nobody reads; library-only, never copied.
  - `motionJs`: an animated chart's own script, run once per copy.
  - `wrapHtml`: `{ before, box, basisClass, after }`, the preview's frame round the box; library-only.
- Added to a project: the same file copied by hand, its library-only blocks deleted, `file` pointed at the project's rows. One visual, one file, in the library and in the project.
- No shared drawing code, tokens or kit styles in it.

**The rule:** placing = copy the files, fill the `{{name}}` places. No tool cuts markup out of a page or builds HTML from strings. After the copy the project owns the files.

## The folder

```
design-library/items/<type folder>/<id>-<name>/
  item.md             the header: id, type, name, purpose, from; data and recipe when it has a box; places
  <piece>.html        the item's own markup, with its {{places}}
  <piece>.css         its own styles
  <piece>.js          its own script, settings as consts at the top
  <spot>.visual.js    one per box that shows data: a visual script, file = "sample"
  sample.json         sample values: one per place, and the sample rows of each box
  preview.html        written by the build: the item drawn by itself, for the gallery. Never edit, never copy
```

- No shared engine, tokens or kit styles in any file; `preview.html` loads them from `support/`.
- Only the files the item needs (the frame: no `.visual.js`; a theme: one `.css`).
- Line 1 of every file, as a comment: `<id> <name>, copied from the design library. Edit freely.` Copied as is.

`item.md`:

```
id: MH-03
type: masthead
name: report-cover
purpose: Use for the top of a written report: title, one-line description, who prepared it and the date.
from: design-library
data: value (text, figure)
places: title; description (optional); prepared_by (optional); date (optional); logo (optional); period (optional, box)
```

`sample.json`:

```json
{
  "places": { "title": "Report title goes here", "description": "One line on what it covers", "date": "Month year" },
  "rows": { "period": { "sample": [ { "value": "Month year" } ] } }
}
```

## By type

| Type | Files (`<piece>`) | Places | Notes |
| --- | --- | --- | --- |
| theme (TH) | `theme.css`; a theme with its own font: `theme-fonts.css` and the licence `.txt` | none | One `:root` block holding every token, the chart series order included (`--series-1: var(--navy)` ...). Colours are kept once: nothing repeats them as JSON; the runtime reads the series from the tokens |
| frame (SH-01) | `frame.html`, `frame.css`, `frame.js` | `{{masthead}}`, `{{controls}}`, `{{sections}}`, `{{footer}}`; SH-01 also `{{nav}}` (optional) | SH-01 `{{nav}}` sits between `{{controls}}` and `{{sections}}` and holds a nav (NV) item; a nav that `sits: side` makes `frame.css` a two-column page (nav left, sections right) once the host sets `data-nav-sits="side"` on the frame root; no nav, one column. Root `data-shell="<kind>"`. It holds no navigation of its own: `{{nav}}` takes a nav item. Rebuilds on `item:layout` |
| masthead (MH) | `masthead.html`, `masthead.css`; `period.visual.js`; any other box its design has (`figure.visual.js`, `chart.visual.js`) | `{{title}}`, `{{description}}`, `{{prepared_by}}`, `{{date}}`, `{{logo}}`, `{{period}}`, and one per other box | Root `data-masthead="<kind>"`. Each optional place sits alone in its own element; the fill removes that element when the place is empty, so no gap, separator or label is left |
| control (CL) | `control.js`: top comments, `export const html`, `export const css`, then its script | `{{name}}`, `{{label}}` | One file per kind of control (below, "`control.html`" means its `html` export, "`control.css`" its `css` export, "`control.js`" its script part), copied into a project once however many of that kind the page has; each use is one line in the page map (`{ "kind", "label", "place", "options" \| "shows" \| ..., "start" }`). Nothing in the files is about one use: no name, id, label or option typed. `item.md` has `kind: <the page map word>` (unique across controls), `options: <what they are>` when the kind has options, and `settings: <key> (what it is); ...` for keys beyond `options`, `shows`, `start`, `rows`. `control.html`: markup of one instance, root `data-control="<kind>"` and `data-name="{{name}}"` (a unique id the host makes), `{{label}}`, and an empty element marked `data-options` where there are options (the root may be it). The host writes one instance per page-map line, with `<script type="application/json" data-settings>` inside its root: `{ "options": { "<option label>": ["<target id>"] }, "shows": [...], "start": "...", "rows": [...], "label": "..." }` (only the keys that line has). `control.js` runs once per page, finds every `[data-control="<kind>"]`, builds options from `settings.options` in order (first selected unless `start` names another), sets `hidden` on targets not shown and clears it on shown ones on load and on each change (a control owns `hidden`; tabs use `data-tab-hidden`), fires `item:layout` after a change and sends `item:change`; a show/hide reads `shows` and `start` ("open" or "closed"), keeps `Show/Hide <label>`, `aria-expanded`, `aria-controls` and `beforeprint`. `control.css`: tokens only, selectors by `data-control` and the control's classes. `sample.json`: `{ "label", "settings", "target_html" }`, drawn by the preview as one working instance. Nothing specific to reports or dashboards; a tool never strips lines from it |
| nav (NV) | `nav.js`: top comments, `export const html`, `export const css`, then its script | none | One file. Root `data-nav-kind="<name>"`; an empty list element marked `data-nav`, filled by `nav.js`; no label typed in any file. `item.md` has `sits: top` (tabs across the top) or `sits: side` (a rail down the left). The page hands over its tabs as data, before the script runs: `window.__tabs = [ { "label": "Paid", "sections": ["s1", "s3"] }, ... ]`. `nav.js` builds one link per entry, shows the sections of the current one and hides the others with `data-tab-hidden`, never `hidden` (a control owns `hidden`; a section in no entry is never hidden), marks the current (`role=tab` + `aria-selected`, or `aria-current="page"`), takes arrow keys, keeps `#tab=<label slug>` in the address, fires `item:tab` and `item:layout`, and shows every section before printing. It names no section; nothing in it is specific to reports or dashboards. `sample.json` holds `tabs` (the shape above) and `sections` (sample section markup for the preview) |
| motion (MO) | `motion.js` | none | `item.md` also has `fits:` (which kinds of visual it works on) and `settings:` (the keys it takes, such as `on`, or `none`); `sample.json` is `{ "on_item": "CT-34", "settings": {} }`, the library visual the preview applies it to. Applied to a visual the project already has, by one page-map line; copied once as `motion/<name>.js`. See "A motion" |
| slide effect (FX) | `effect.css` | none | `item.md` also has `acts: slide` (the whole slide, as it arrives) or `acts: part` (one part of a slide, on a click). Every rule is on `[data-transition="<name>"]` (slide) or `[data-build="<name>"]` (part). No colours or fonts. The end state, with no movement, under reduced motion, in print and under `html.is-export`. Copied once into a deck as `support/motion/<name>.css`; the map's `transition`, `transitions` or `builds` line uses it. The preview plays it on Replay |
| slide | `slide.html`; `slide.css` only for styles the deck's own do not have; one `<spot>.visual.js` per chart or table spot | none | `slide.html` is the `<section>` as it lands in a deck: text in `data-spot` elements as sample wording; each visual spot `<div data-spot="chart" data-item="<CT id>" data-visual-file="chart.visual.js"></div>`. The spot's name is the script's file name |
| layout (text boxes LY-10 to LY-15 are filed as layout; a project's own too) | `layout.html`, `layout.css`; one `<spot>.visual.js` per box | `{{chart}}`, `{{chart-2}}`, `{{bullets}}` | Headings and captions in it are sample wording. `item.md` names the library visual each box holds: `boxes: chart=CT-44; chart-2=TB-09` |
| text box (LY-10 to LY-15) | `text.visual.js` (its styles inside, `export const css`); LY-15 also `chart.visual.js` | none | The script reads one row of figures and returns the sentences |
| font set (FS) | `fonts.css`; an embedded font: its licence `.txt` | none | One `:root` block: `--heading-font` (headings, big figures), `--body-font` (labels, text, charts), `--mono-font` (aligned figures). Open fonts embedded as `@font-face`; system fonts (Segoe UI, Calibri, Georgia) by name with fallbacks. No colours |
| card frame (CF) | `frame.css` | none | The outside of a hero card and its sizes. Every rule starts `[data-card-frame="<name>"]`. See "Card frames and hero cards" |

## A motion

- A motion is a small script applied to a chart, table or figure the project already has. It adds no chart. Page map: `"motion": { "s1_paid_by_month": "draw-in", "s4_by_region": { "kind": "focus", "on": "West" } }`. The host sets `data-motion="<name>"` (and `data-motion-settings='{"on":"West"}'`) on that visual's box and copies `motion.js` once.
- `motion.js` registers itself: `window.__motions = window.__motions || {}; window.__motions["<name>"] = function (box, ctx) { ... }`. `box` is the visual's element; `ctx` is `{ kind: "echarts" | "html" | "draw", chart, charts, option, rows, settings, done() }` (`chart`: the ECharts instance when there is one, `charts`: every one in the box, `option`: its option). It names no section and no item, types no colour (tokens through `getComputedStyle`, or the chart's own colours), has no media query, and calls `ctx.done()`. The file is wrapped in one function; nothing global but its `window.__motions` entry.
- The runtime (`host-runtime.js`) calls it once, when the box scrolls into view, and adds a Replay button. Print, screenshots, `html.is-export` and reduced motion: the visual stays as drawn and the motion does not run (Replay still plays, never in an export). A name not registered: the visual stays as drawn and one console warning. The picture a motion ends on is the picture drawn without it, except `focus`, which holds its grey until Replay.

## Font sets, card frames, hero cards: three separate things

- Font set: the letters, for the whole output. One per output; loaded after the theme, so it wins over a theme's own font.
- Card frame: a card's outside. Border, rules, tab, fill, radius, padding, where the label sits, and the sizes below. Knows no data.
- Hero card (HC): a card's inside. What it shows from its rows. One `.visual.js`.

### Card frames and hero cards

- A frame sets, on `[data-card-frame="<name>"]`: its box styles, and `--card-pad`, `--card-label-size`, `--card-figure-size`, `--card-delta-size`, `--card-note-size`, `--card-gap`; optional `--card-ink`, `--card-muted` (text colours a card's own pieces use as `var(--card-ink, var(--navy))`; a frame with a dark fill sets both).
- A frame may also set `--card-cell-pad` (table cell padding; default `8px 12px`). A table item's box is `.lib-card.lib-card--table`, wears the frame as a hero card does, and its title is `.lib-card-label`; kit.css styles its table parts from the variables.
- A hero card draws inside `.lib-card` with the shared parts in `support/kit.css`: `.lib-card-label`, `.lib-card-figure`, `.lib-card-delta`, `.lib-card-note`. Their sizes come from the frame's variables.
- A hero card never sets: border, background, radius, shadow or padding of `.lib-card`; a font; a size for label, figure, delta or note. Its own css: only its own inside pieces (a bar, a ring, a strip).
- A hero card of several cells (a strip, a lead with sub-items): the frame is on the outer box; cells are inside pieces.
- A hero card's header: `frames: any`, or the frame names it fits (`frames: standard; hairline`). A frame not listed: the tools warn and show that card in the standard frame. A name that is no card frame fails the build.
- CF-01 `standard` is the default: the bordered card. An output with no frame chosen gets it.
- The item's own page (gallery): a frame picker beside the theme picker; CF-01 on load.
- No frame name, hero card id or font name inside any tool.

## Rules

- Tokens only for colours and fonts; no company names; ids, names, purposes as every item (`SKILL.md`, "Rules for every item").
- A `{{place}}`: a piece of the page, or a word from the page map. Never a figure; a figure shows only through a box.
- Places in the files and places in `item.md`: the same list.
- A box's `.visual.js`: `item-shape.md`, sections 2 and 3. Its sample rows: `sample.json`, under its spot's name.
- No special case by item id in any tool. A difference between two items of a type: a line in `item.md` the tools read (`once: true`, a control that works once per page; `sits: top`, a summary: it goes first in the page map).
- `fonts: <FS id>` in a theme's `item.md`: its paired font set, copied with the theme when the output has no `fonts` line. The check errors on an id that is not a font-set item.

## Commands

| Task | Do |
| --- | --- |
| Start one | `build-index.js --next-id <type>` for the next free id; copy the nearest item's folder under that id and a new name; delete its `preview.html`; edit `item.md` and line 1 of each file; rebuild until it passes |
| Check one | `node design-library/support/item.js check <id>` |
| What a project copies | Every file in the folder but `item.md`, `sample.json` and `preview.html` |
| Rename, retire | Rename: the folder, the name in `item.md`, line 1 of each file, and for a slide its section id and `slide.css` selectors; the build names a mismatch. Retire: `item.js users <id>` first, then delete the folder, add the id to `support/retired-ids.txt`, rebuild |
| Rebuild | `build-index.js` writes each `preview.html`, the gallery and the indexes |

## Checks (the build fails on each)

| Message | Fix |
| --- | --- |
| `<file> is missing` | Add the file its type needs (table above) |
| `place {{x}} is not listed in item.md` / `place x is listed but in no file` | Make the two agree |
| `a figure in a {{place}}` | Show it through a box |
| `<spot>.visual.js has no sample rows` | Add them to `sample.json` under `rows.<spot>` |
| `a spot names <x>.visual.js, not in the folder` | Add the script, or fix the name |
| `the shared engine, tokens or kit styles are in <file>` | Delete them; `preview.html` loads them |
| `theme: a colour repeated outside theme.css` | Keep it in `theme.css` only |
| `control.js opens with consts typed for one use` | Read them from `script[data-settings]` |
| `control.js names a section or a tool` | Ids come from the settings |
| The frame's, a nav's, masthead's or control's behaviour checks (`item:layout`, `item:tab`, empty optional place leaves a gap) | As in `item-shape.md`, section 5 |
