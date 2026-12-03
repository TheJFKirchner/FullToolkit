# Piece folders: themes, font sets, card frames, shells, mastheads, controls, slides, layouts, text boxes

- One folder per item: the files a project copies, nothing else.
- Charts, tables, hero cards, animations: one file each, `item-shape.md`.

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
- Only the files the item needs (a shell: no `.visual.js`; a theme: one `.css`).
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
| shell (SH) | `frame.html`, `frame.css`, `frame.js` | `{{masthead}}`, `{{controls}}`, `{{sections}}`, `{{footer}}` | Root `data-shell="<kind>"`. A menu or tabs: an empty `data-nav` element the js fills from the shown sections, rebuilt on `item:layout`, firing `item:tab`. Tabs hide with `data-tab-hidden` |
| masthead (MH) | `masthead.html`, `masthead.css`; `period.visual.js`; any other box its design has (`figure.visual.js`, `chart.visual.js`) | `{{title}}`, `{{description}}`, `{{prepared_by}}`, `{{date}}`, `{{logo}}`, `{{period}}`, and one per other box | Root `data-masthead="<kind>"`. Each optional place sits alone in its own element; the fill removes that element when the place is empty, so no gap, separator or label is left |
| control (CL) | `control.html`, `control.css`, `control.js` | `{{name}}`, `{{label}}` | Root `data-control="<kind>"`. `control.html` holds the sample options. `control.js` opens with `const name`, `const shows = { value: [targets] }`, `const rows = []`, then the code that applies them on load and on each change (set `hidden`, fire `item:layout`, send `item:change`). Nothing in it is specific to reports or dashboards; a tool never strips lines from it |
| slide | `slide.html`; `slide.css` only for styles the deck's own do not have; one `<spot>.visual.js` per chart or table spot | none | `slide.html` is the `<section>` as it lands in a deck: text in `data-spot` elements as sample wording; each visual spot `<div data-spot="chart" data-item="<CT id>" data-visual-file="chart.visual.js"></div>`. The spot's name is the script's file name |
| layout (LY-02 to LY-05) | `layout.html`, `layout.css`; one `<spot>.visual.js` per box | `{{chart}}`, `{{chart-2}}`, `{{bullets}}` | Headings and captions in it are sample wording. `item.md` names the library visual each box holds: `boxes: chart=CT-44; chart-2=TB-16` |
| text box (LY-10 to LY-15) | `text.visual.js`, `text.css`; LY-15 also `chart.visual.js` | none | The script reads one row of figures and returns the sentences |
| font set (FS) | `fonts.css`; an embedded font: its licence `.txt` | none | One `:root` block: `--heading-font` (headings, big figures), `--body-font` (labels, text, charts), `--mono-font` (aligned figures). Open fonts embedded as `@font-face`; system fonts (Segoe UI, Calibri, Georgia) by name with fallbacks. No colours |
| card frame (CF) | `frame.css` | none | The outside of a hero card and its sizes. Every rule starts `[data-card-frame="<name>"]`. See "Card frames and hero cards" |

## Font sets, card frames, hero cards: three separate things

- Font set: the letters, for the whole output. One per output; loaded after the theme, so it wins over a theme's own font.
- Card frame: a card's outside. Border, rules, tab, fill, radius, padding, where the label sits, and the sizes below. Knows no data.
- Hero card (HC): a card's inside. What it shows from its rows. One HTML file, as before.

### Card frames and hero cards

- A frame sets, on `[data-card-frame="<name>"]`: its box styles, and `--card-pad`, `--card-label-size`, `--card-figure-size`, `--card-delta-size`, `--card-note-size`, `--card-gap`; optional `--card-ink`, `--card-muted` (text colours a card's own pieces use as `var(--card-ink, var(--navy))`; a frame with a dark fill sets both).
- A frame may also set `--card-cell-pad` (table cell padding; default `8px 12px`). A table item's box is `.lib-card.lib-card--table`, wears the frame as a hero card does, and its title is `.lib-card-label`; kit.css styles its table parts from the variables.
- A hero card draws inside `.lib-card` with the shared parts in `support/kit.css`: `.lib-card-label`, `.lib-card-figure`, `.lib-card-delta`, `.lib-card-note`. Their sizes come from the frame's variables.
- A hero card never sets: border, background, radius, shadow or padding of `.lib-card`; a font; a size for label, figure, delta or note. Its own css: only its own inside pieces (a bar, a ring, a strip).
- A hero card of several cells (a strip, a lead with sub-items): the frame is on the outer box; cells are inside pieces.
- A hero card's header: `frames: any`, or the frame names it fits (`frames: standard; hairline`). A frame not listed: the tools warn and show that card in the standard frame.
- CF-01 `standard` is the default: the bordered card. An output with no frame chosen gets it.
- The item's own page (gallery): a frame picker beside the theme picker; CF-01 on load.
- No frame name, hero card id or font name inside any tool.

## Rules

- Tokens only for colours and fonts; no company names; ids, names, purposes as every item (`SKILL.md`, "Rules for every item").
- A `{{place}}`: a piece of the page, or a word from the page map. Never a figure; a figure shows only through a box.
- Places in the files and places in `item.md`: the same list.
- A box's `.visual.js`: `item-shape.md`, sections 2 and 3. Its sample rows: `sample.json`, under its spot's name.
- No special case by item id in any tool. A difference between two items of a type: a line in `item.md` the tools read (`once: true`, a control that works once per page; `sits: top`, a summary: the add command lists it first in the page map).

## Commands

| Task | Do |
| --- | --- |
| Start one | `save-item.js new <theme\|shell\|masthead\|control\|slide\|layout\|text> --name <name>`: writes the folder with every file its type needs, passing `item.js check` once its purpose is written |
| Check one | `node design-library/support/item.js check <id>` |
| What a tool copies | `node design-library/support/item.js files <id>`: the folder's files, less `item.md`, `sample.json` and `preview.html` |
| Rename, retire | `save-item.js rename <id> <new-name>` renames the folder; retire: delete the folder, add the id to `retired-ids.txt`, rebuild |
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
| `control.js does not open with name, shows, rows` | Add the three consts |
| `control.js names a section or a tool` | Make it read only its consts |
| A shell's, masthead's or control's behaviour checks (`item:layout`, `item:tab`, empty optional place leaves a gap) | As in `item-shape.md`, section 5 |
