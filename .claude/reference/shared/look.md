# The look

The look of a report, deck or dashboard is its `theme/` folder and a few lines of its map. A section or slide file holds none of it.

| Part | Where it is | To change it |
| --- | --- | --- |
| Colours, rounding, the order of chart colours | `theme/theme.css` | Copy a library theme's `.css` over it |
| Fonts | `theme/fonts.css` | Copy a library font set's `.css` over it |
| One colour or size, for this output only | `theme/theme.css` | Edit the value there |
| The words at the top | `title`, `description`, `source` in the map | Edit them |
| The page top | built into the tool, or a masthead in `theme/masthead/` | "A masthead", below |
| A row of tabs, or a rail down the side | `"nav"` in the map | `"nav": "rail"`. `"tabs"`, or no line: the row |
| A logo | `theme/logo.svg` | Put the file there. Every masthead shows it |
| A chart's own look: bar width, labels, axes | its block in the section's or slide's file | Edit the block |
| A filter's control | the filter's line in the map | `../dashboard/filters.md` |
| A deck's transitions, build steps and motion | the deck's map | `../deck/motion.md` |

- Which theme, font set or masthead: your job names it. It names none: the kind's list in the library, `../design-library/index.md`.
- A theme or font set that is a folder: copy its `theme.css` over `theme/theme.css`, its `fonts.css` over `theme/fonts.css`.
- Copy with a copy command. Never open a file that holds fonts: `fonts.css`, `theme-fonts.css`, any `.css` in a font set.
- A theme names the font set made for it on its line 3 (`/* fonts: FS-05 */`). Your job names a theme and no font set: copy that one too.
- A deck has no masthead and no rail. Its title is a slide.
- A change to the look changes no figure. It needs no check: a picture, when your job asks for one.

## A masthead

For a dashboard or a report.

1. Copy the masthead's folder, as it is, from the library's `items/mastheads/` into `theme/masthead/`: `theme/masthead/MH-03-report-cover/`.
2. Name it in the map: `"masthead": "report-cover"`.
3. One that shows a figure (MH-01): name its figures in the map, then set the column names at the top of its `figure.visual.js` and `chart.visual.js` to your figures' columns.

```json
"masthead": { "item": "lead-figure-trend", "figure": "monthly.headline", "chart": "monthly.trend" }
```

4. Delete the sample parts you do not want (a sample chip, a button) from the copied folder's `masthead.html`. The folder is yours.
5. Only then the check or picture your job names.

- It fills itself from the map: the `title`, the `description`, the day the data was last refreshed, and the period (the map's `version`, or the last value of the period filter).
- Also allowed in the longer form: `"prepared_by": "Planning and Analysis"`, and `"period": "<script>.<function>"` for a period worked out by a figure.
- A place with nothing to fill it stays empty.
- Back to the built-in top: remove the `"masthead"` line.

## The tool, refreshed from the starter

Only when your job asks for it. It brings in fixes to the tool, and styles for library items newer than the output.

- Copy from the output's own starter, file over file: `tool/`, `package.json`, `vite.config.js`, and where the starter has them `requirements.txt` and `app.yaml`. Nothing else.
- `package.json` changed: `npm install`. Then the check your job names.

## Your reply

What changed, and which library item each part came from.
