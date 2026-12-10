# Change the look

Goes with `report-basics.md`. Each piece is a file copied from `<lib>/items/` and, where shown, one line in `page-map.json`. The lists: `<lib>/support/index/` (`themes.md`, `font-sets.md`, `card-frames.md`, `mastheads.md`, `shells.md`, `nav.md`, `controls.md`, `motion.md`).

| Piece | Copy | Map line |
| --- | --- | --- |
| Theme (TH) | `themes/<id>-<name>.css` over `page/theme.css`. A theme with its own font is a folder: its `theme.css`, with its `theme-fonts.css` and licence `.txt` | `"theme": "page/theme.css"` |
| Font set (FS) | `font-sets/<id>-<name>.css` to `page/fonts.css`. One with its own font is a folder: its `fonts.css` and licence `.txt` | `"fonts": "page/fonts.css"` |
| Card frame (CF) | `card-frames/<id>-<name>.css` to `page/card-frame.css` | `"card_frame": "page/card-frame.css"` |
| Page top (MH) | `mastheads/<id>-<name>/masthead.html` and `masthead.css` to `page/`; `period.visual.js` to `page/masthead.visual.js` | `"masthead": "page/masthead.html"` |
| Frame (SH) | `shells/<id>-<name>/frame.html` and `frame.css` to `page/` | `"frame": "page/frame.html"` |
| Tabs' look (NV) | `nav/<id>-<name>.js` to `page/nav.js` | `"nav": "page/nav.js"`, with `tabs` |
| Reader input (CL) | `controls/<id>-<name>.js` to `controls/<kind>.js`, once per kind | a line in `controls` |
| Motion (MO) | `motion/<id>-<name>.js` to `motion/<name>.js` | `"motion": { "<section>": "<name>" }` |

- The check names a copied file the map does not name, a map line with no file, and a page top or frame whose two files come from different items.
- Theme: edit a colour in the report's copy freely; every visual follows. Keep the `{{...}}` places in the page top and frame.
- A hero card never sets a font, a border, a fill or a text size: change the font set or the card frame.
- One card in another frame: copy it as `page/card-frame-<name>.css`; `"card_frames": { "<section>": "page/card-frame-<name>.css" }`.

## The page top

- Its words are in the map: `title`, `description`, `prepared_by`, `date`, `logo` (`"logo": "logo.png"`, a file beside the page).
- Its period box, `page/masthead.visual.js`, reads one row of figures: `const file = "paid.by_month::figures"; const value = "last_month";`. Any other box: `page/masthead.<spot>.visual.js`.

## Where things sit

- Rows and order: the map (`report-basics.md`, "The map"). Any other placement: `page/settings.css`, with `[data-section="<id>"]` and `[data-row="<n>"]`.
- Spacing and widths: `page/settings.css`, the "Page settings" block: `--section-gap`, `--text-share`, `--visual-share`, `--page-width`, `--chart-height`.
- Where a section's visual sits, and one chart taller: `layout` and `height` in the map (`report-basics.md`, "The map").

## A reader input

A control changes what is shown, never the data. One file per kind; one line per control:

```json
"controls": [
  { "kind": "dropdown", "label": "View", "place": "masthead", "options": { "Region": ["s1_by_region"], "Month": ["s2_by_month", "s3_detail"] } },
  { "kind": "show-hide", "label": "detail chart", "place": "s3_detail", "shows": ["s3_detail.body"], "start": "closed" }
]
```

- `place`: `"masthead"` or a section's name. `options`: the option, then what it shows. The first option is chosen at load. A target under no chosen option is hidden; a target in no option is always shown.
- A target: a section's name, `<section>.body`, `<section>.visual`, a text's name.
- `shows`: what a show-hide shows when open. `start`: `"closed"` or `"open"`.
- Another look for a kind: copy `controls/<kind>.js` as `<kind>-2.js`, edit it, `"kind": "<kind>-2"`.

## Motion

Only when the brief asks for it.

- Plays once on a visual the section already has, as it scrolls into view. Print and pictures show the end state.
- The four: `draw-in` (lines), `grow` (bars), `count-up` (figures), `focus` (one group kept in colour: `{ "kind": "focus", "on": "West" }`). A section's second box: `"<section>.visual-2"`.

## The tool's own files

- A report keeps its own copy of the tool and of the drawing code. Bring them up to date only when asked, or when a copied piece does not draw right.
- The tool: copy `<skill>/starter-report/run.py` and `pylib/` over the report's, file over file. Never over the report's own `load.py`, `report.py`, map, `calculations/`, `words/`, `visuals/`, `texts/`, `page/`, `controls/`, `commentary/`.
- The drawing code: copy `host-runtime.js`, `host-motion.js` and `host.css` from `<lib>/support/` over the report's.
