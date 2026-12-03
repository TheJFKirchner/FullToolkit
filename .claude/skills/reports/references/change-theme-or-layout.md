# Change the theme, the page top, the frame, spacing or where a visual sits

Order, places, title: `page-map.json` (the skill's "The page map"). Here: swapping or restyling a piece.

Commands (in the report folder; theme, masthead and shell need Node.js)
| Change | Do |
| --- | --- |
| Order of sections and texts, a control's place | `page-map.json`: move the line |
| Where a section sits on the page (rows, widths) | `SKILL.md` "The page map". Any other placement: `page/settings.css`, with `[data-row="2"]` (row number) and `[data-section="<id>"]` |
| Hide a section's title (a hero card that repeats it) | `SKILL.md` "The page map", `no_title` |
| Masthead words | `page-map.json`: `title` (also the page's `<title>`), `description`, `prepared_by`, `date`, `logo` |
| Theme | `python run.py theme TH-02` (ids: the library's `support/index/themes.md`; a new report: `--theme TH-02`): copies the theme to `page/theme.css`. A theme with its own font copies the font's licence beside the report. Also applies the theme's paired font set unless one was chosen; `--no-fonts` skips |
| Masthead (page top) | `python run.py masthead MH-02` (`support/index/mastheads.md`): copies it to `page/masthead.html` and `.css`; the words stay, they are in the map |
| A period from the data | `python run.py masthead MH-04 --file s1_paid_by_month::metrics --col value=last_month`: also writes `page/masthead.visual.js`, the `{{period}}` box |
| Font set | `python run.py fonts FS-02`: whole page; `page/fonts.css` |
| Card frame | `python run.py card-frame CF-02 [--in SECTION]`: outside of hero cards; `page/card-frame.css` |
| Shell (frame) | `python run.py shell SH-01` (the only shell: one column): copies it to `page/frame.html`, `.css` and `.js` |
| Tabs or a side rail | first `python run.py nav NV-01` (across the top) or `NV-02` (down the side), then `page-map.json` `tabs` (each: `label`, `sections`). The answer box sits above the tabs, in no tab, always shown. `shot` writes one picture per tab (`_<tab>` in the name) |
| Spacing, widths | `page/settings.css`, the "Page settings" block: `--section-gap`, `--text-share`, `--visual-share`, `--page-width`, `--chart-height` |
| A coloured controls band | `page/settings.css`: `.sh-controls { --controls-bg: var(--band); --controls-ink: var(--on-band); }` (both together; the controls follow) |
| Where a visual sits | the section's `.py`: `LAYOUT = "side"` (text left), `"flip"` (visual left), `"above"`, `"below"` |
| One chart taller | the section's `.py`: `HEIGHT = 420` |

The copies in `page/`
- `theme`, `masthead`, `shell`, `nav`: replace the copy; the one before stays as `<file>.old.txt` (redo hand edits, then delete it).
- Line 1 names the library item: `/* TH-01 light, copied from the design library. Edit freely. */`.
- Edit freely: a colour in `theme.css`, a class in `masthead.css`. Keep the `{{...}}` places.
- The map names these files. Two themes kept (say `page/theme-print.css`): switch by changing the map's line.

The masthead
- Its words are in the map; an empty one closes up.
- A logo: `"logo": "logo.png"` (a file beside the page; the build puts it in).
- The period box, `page/masthead.visual.js`: one row of figures, returned as words.
- A masthead's other boxes (MH-01's figure, chart): `page/masthead.<spot>.visual.js`. Point each header at the report's data.

```js
// MH-04 compact-bar, copied from the design library. Edit freely.
// data: value (text, figure)
const file   = "s1_paid_by_month::metrics";
const value  = "last_month";
const format = "month";
export default (rows, h) => h.html`Data through ${h.format(h.first(rows, value), format)}`;
```

Layouts
- No `LAYOUT` line: side. A section with no bullets: its visual takes the full width. Side and flip stack on a narrow window.
- Colours inside a visual come from the theme: `"var(--blue)"` in its script. Never a hex code.
- `host-runtime.js`, `host.css`, `host-motion.js` are the report's own copies: never edit them. `python run.py update-library` refreshes them.

If something is off
- Not a theme id, or a retired one: the command stops; nothing changes.
- Library not found: add `--library <folder>` to the command.
- An old-form report: the build stops and names `convert`; the skill's Rules say how.

Build and look
- `python run.py report`, `python run.py shot`: check colours, gaps and placement.
