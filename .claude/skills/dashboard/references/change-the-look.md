# Change the look

Goes with `dashboard-basics.md`. Each is a file copied from `<lib>/items/` and, where shown, one line in `page-map.json`. The lists: `<lib>/support/index/` (`themes.md`, `font-sets.md`, `card-frames.md`, `mastheads.md`, `nav.md`, `motion.md`).

| Piece | Copy | Map line |
| --- | --- | --- |
| Theme (TH) | `themes/<id>-<name>.css` over `theme.css`. A theme with its own font is a folder: its `theme.css`, with its `theme-fonts.css` and licence `.txt` | `"theme": "theme.css"` |
| Font set (FS) | `font-sets/<id>-<name>.css` as `fonts.css`. One with its own font is a folder: its `fonts.css` and licence `.txt` | `"fonts": "fonts.css"` |
| Card frame (CF) | `card-frames/<id>-<name>.css` as `card-frame.css` | `"card_frame": "card-frame.css"` |
| Page top (MH) | `mastheads/<id>-<name>/masthead.html` and `masthead.css`; `period.visual.js` as `masthead.visual.js` | `"masthead": "masthead.html"` |
| Tabs' look (NV) | `nav/<id>-<name>.js` as `nav.js` | `"nav": "nav.js"` |
| Motion (MO) | `motion/<id>-<name>.js` to `motion/<name>.js` | `"motion": { "<section>": "<name>" }` |

- The check names a copied file the map does not name, and a map line with no file.
- Theme: edit a colour in the dashboard's copy freely; every visual follows.
- A hero card never sets a font, a border, a fill or a text size: change the font set or the card frame.
- One section's card in another frame: copy it as `card-frame-<name>.css`; `"card_frames": { "<section>": "card-frame-<name>.css" }`.
- The page top's words are in the map. Its period box: in `masthead.visual.js`, `const value = "data_through";`, and `TABLE` and `DATE_COLUMN` in `masthead.py`. No `masthead` line: the plain page top.
- Tabs: NV-01 across the top, NV-02 a rail down the side. No `nav` line: the plain tab row.
- Motion: only when the brief asks for it. Plays once; a filter change does not replay it. Pictures show its end state.

## The tool's own files

- A dashboard keeps its own copy of the tool. Bring it up to the skill's only when asked, or when a copied piece does not draw right.
- Copy from `<skill>/starter-plain/` over the dashboard's: `app.js`, `index.html`, `styles.css`, `data.*.js`, `server.py`, `run.py`, `pylib/`, `lib/` (leave `lib/maps/`), `tools/`.
- File over file, deleting nothing first.
- Never copy over the dashboard's own files: `load.py`, `prepare/`, the map, `dashboard.config.json`, `calculations/`, `words/`, `visuals/`, `commentary/`, `reports/`, `controls/`, `motion/`, the theme and look files, `masthead*`, `rerun-steps.md`, `dev-checked.json`.
