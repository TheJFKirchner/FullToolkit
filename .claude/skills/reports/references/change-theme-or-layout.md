# Change the theme, the page top, the frame, spacing or where a visual sits

Commands (in the report folder; theme, masthead and shell need Node.js)
| Change | Do |
| --- | --- |
| Theme | `python run.py theme TH-02` (ids: the library's `support/index/themes.md`; a new report: `--theme TH-02`). A theme with its own font copies the font's licence beside the report |
| Masthead words | type them in `page.html`'s masthead block: title (also the page's `<title>`), description, prepared by, date, period, logo |
| Masthead (page top) | `python run.py masthead MH-02` (`support/index/mastheads.md`): the words of every spot both bands share are kept |
| A period from the data | `python run.py masthead MH-04 --file s1_paid_by_month::metrics --col value=last_month`: writes `masthead.visual.js`, the period spot's box |
| Shell (frame) | `python run.py shell SH-03` (`support/index/shells.md`); a side menu or tabs list "The answer", then each section by `LABEL`; tabs print and `shot` every section |
| Spacing, widths | `page.html`, the "Page settings" block: `--section-gap`, `--text-share`, `--visual-share`, `--page-width`, `--chart-height` |
| Where a visual sits | the section's `.py`: `LAYOUT = "side"` (text left), `"flip"` (visual left), `"above"`, `"below"` |
| A library layout round it | `add-section NAME --layout LY-04 ...`: `LAYOUT = "LY-04"` and its markup in `FRAME`; a second box is `sN_<name>.visual-2.js` |
| One chart taller | the section's `.py`: `HEIGHT = 420` |

The masthead
- Its words are plain text in `page.html`; an empty spot closes up.
- A logo: `<img src="logo.png">` (a file beside the page; the build puts it in) or `<svg>` typed in the logo spot.
- The period box, `masthead.visual.js`: one row of figures, returned as words.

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
- With an LY layout, the visual fills the frame's `chart` spot, `.visual-2.js` its `chart-2`; the bullets go under it. Edit the frame's words in `FRAME`; the layout's sample headings and captions left there are a `check:` line.
- Colours inside a visual come from the theme: `"var(--blue)"` in its script. Never a hex code.
- `page.html`'s host styles and `host-runtime.js` come from the library at every build: never edit them.

If something is off
- Not a theme id: the command stops; nothing changes.
- Library not found: `--library <folder>` once; remembered.
- A `page.html` from before mastheads and shells: `masthead` and `shell` stop and say how to take the template's.
- `TITLE`, `DESCRIPTION`, `PERIOD` ... still in `report.py`: the build stops; `python run.py convert` types them into `page.html`.

Build and look
- `python run.py report`, `python run.py shot`: check colours, gaps and placement.
