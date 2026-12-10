# Look and motion

Goes with `deck-basics.md`. Each is a file copied from `<lib>/items/` and one map line. The lists: `<lib>/support/index/` (`themes.md`, `font-sets.md`, `card-frames.md`, `motion.md`, `effects.md`).

| Piece | Copy | Map line |
| --- | --- | --- |
| Theme (TH) | `themes/<id>-<name>.css` to `support/theme.css`. A theme with its own font is a folder: its `theme.css`, with its `theme-fonts.css` and licence `.txt` | `"theme": "support/theme.css"` |
| Font set (FS) | `font-sets/<id>-<name>.css` to `support/fonts.css`. One with its own font is a folder: its `fonts.css` and licence `.txt` | `"fonts": "support/fonts.css"` |
| Card frame (CF) | `card-frames/<id>-<name>.css` to `support/card-frame.css` | `"card_frame": "support/card-frame.css"` |
| Chart motion (MO) | `motion/<id>-<name>.js` to `support/motion/<name>.js` | `"motion": { "<slide>": "<name>" }` |
| Effect between slides (FX) | `effects/<id>-<name>.css` to `support/motion/<name>.css` | `"transition": "<name>"` for the deck, or `"transitions": { "<slide>": "<name>" }` |
| Parts appearing on a click | `effects/FX-02-fade-in.css` to `support/motion/fade-in.css` | `"builds": { "<slide>": ["chart", "bullets"] }` |

## Look

- Theme: edit a colour in the deck's copy freely; every visual follows.
- A hero card's file never sets a font, a border, a fill or a text size: change the font set or the card frame.
- One slide's card in another frame: copy it as `support/card-frame-<name>.css`; `"card_frames": { "<slide>": "support/card-frame-<name>.css" }`.
- A visual that does not suit the deck's frame: `"card_frames": { "<slide>": "standard" }`. The check says when.
- The deck's title: `"title"` in the map.

Spacing and sizes, in `support/styles.css`:

| Setting | Spaces |
| --- | --- |
| `--slide-padding`, `--slide-padding-top`, `--slide-padding-bottom` | slide edges (bottom leaves room for the bar) |
| `--content-gap` | headline to body |
| `--split-gap` | chart to commentary |
| `--text-size`, `--h2-size`, `--footnote-size` | body, headlines, footnotes (pt) |
| `--acronyms: "LOB SNF"` | the deck's own acronyms in names built from columns |

## Motion

Only when the brief asks for it.

- A chart motion moves a visual the slide already has, when the slide is shown and on Replay: draw-in (line, area), grow (bars, columns, meter bars), count-up (hero card, big figure, table total), focus (all but one in grey: `{ "kind": "focus", "on": "West" }`). One of two visuals on a slide: `"<slide>.<spot>"`.
- Between slides, built in, no file: `none`, `fade`, `slide`. No `transition` line: `slide`.
- `builds`: the slide's spots in the order they appear, one click each. A spot not listed is there from the start.
- Print, pictures, the check, dev mode and reduced motion show every part, with no effect.
- An effect of the deck's own: `support/motion/<name>.css`, its rules starting `[data-transition="<name>"]`.
- An animated chart (AN) is a chart, not a motion: a slide job.

## The shared drawing code

- `list` says when `support/engine/` differs from the library's.
- Refresh it only when asked, or when a copied piece does not draw right: delete `support/engine/`, then build.
