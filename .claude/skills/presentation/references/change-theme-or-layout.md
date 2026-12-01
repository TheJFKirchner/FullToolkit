# Change the theme or layout

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder.

## Theme

```
node <skill>/scripts/deck.js theme <deck> TH-04
```

- Rewrites the THEME block of `styles.css`; no build needed. Never edit that block by hand.
- A theme with its own font (TH-04 to TH-07) copies its licence beside the deck; switching away removes it.
- Ids: the library's `support/index/themes.md`. An unknown id stops.

## Spacing and sizes

The first block of `styles.css`:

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

```
node <skill>/scripts/deck.js build <deck> --title "June claims review"    (30 characters at most)
```

Then `build`, `check`, the contact sheet (`add-a-slide.md`).
