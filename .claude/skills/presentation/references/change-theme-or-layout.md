# Change the theme or layout

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder.

Slide order and the deck's title: `page-map.json` (the skill's "The page map").

## Theme

```
node <skill>/scripts/deck.js theme <deck> TH-04
```

- Copies the theme to the deck's `theme.css` (the file the map's `theme` line names); the next build picks it up. The one before is kept as `theme.css.old.txt` (nothing reads it).
- Line 1 names the library theme it came from. Edit a colour there freely; every visual follows (`"var(--blue)"` in scripts).
- A theme with its own font (TH-04 to TH-07) copies its licence beside the deck; switching away removes it.
- A theme with a paired font set (`fonts:` in its library item) also writes `fonts.css` and a `fonts` map line, unless the map already has a font set you chose with `fonts` (one line names the pairing). A set a theme brought is replaced by the next theme's. `--no-fonts` skips it. Existing decks change only when you run `theme`.
- Ids: the library's `support/index/themes.md`. An unknown id stops.

## Font set and card frame

```
node <skill>/scripts/deck.js fonts <deck> <FS id>
node <skill>/scripts/deck.js card-frame <deck> <CF id> [--in <slide>]
```

- `fonts`: the whole deck's fonts, in `fonts.css`. Send it with the deck.
- `card-frame`: the outside of hero cards (border, fill), in `card-frame.css`; `--in` for one slide. Send it with the deck.

## Spacing and sizes

`styles.css`:

| Setting | Spaces |
| --- | --- |
| `--slide-padding`, `--slide-padding-top`, `--slide-padding-bottom` | slide edges (bottom leaves room for the bar) |
| `--content-gap` | headline to body |
| `--split-gap` | chart to commentary |
| `--text-size`, `--h2-size`, `--footnote-size` | body, headlines, footnotes (pt) |
| `--acronyms: "LOB SNF"` | the deck's own acronyms in names built from columns |

## Where the chart sits

```
node <skill>/scripts/deck.js list <deck>                     -> ... (has data, chart left)
node <skill>/scripts/deck.js place <deck> paid-by-lob right   left, right, or full (bullets side by side under it)
```

- Works when chart and commentary sit side by side in a grid; otherwise swap the two blocks and widths in its `grid-template-columns` by hand.

## Title

`"title"` in `page-map.json` (30 characters at most), then build.

Then `build`, `check`, the contact sheet (`add-a-slide.md`).
