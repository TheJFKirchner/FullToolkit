# Dev mode: a deck

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder.

- A second view of the deck for the person working on it: labels, a source card, marked words, rewording by click.
- Writes only a saved text into its slide's block in the group's words file, and `slides/dev-checked.json` (the checked marks). `presentation.html` never holds anything of dev mode.
- `build` (run by `dev` too) writes a file only when its words change, keeping its line endings: no git change after a build that changed nothing.

## Start

```
node deck.js dev                 -> http://127.0.0.1:<port>/   (Ctrl+C stops it; --port N to choose)
node screenshot.js --dev         the contact sheet pages of the dev view (once)
```

- 127.0.0.1 only. The page is built again on every load: a hand edit shows after a reload.

## The page

| On the page | Means |
| --- | --- |
| `S3 · paid-by-month`, top right (always shown) | the slide's place in the map's `slides` list, then its id. Hover: the source card. Click: copies `S3 · paid-by-month, deck <name>, file <path>, reads slides/page-map.json "draws" <slide>: <table>` and pins the card |
| `Parts:` buttons (pinned card) | one per spot; click copies `S3.chart · paid-by-month, deck <name>, file <path>` |
| `S3.headline`, `S3.chart`, `S3.text-2` ... | the spots, named on hover |
| light red sentence | written by hand, no placeholder |
| light green sentence | a formula sentence: holds a figure the data fills. The figure itself: stronger green; hover names its metric and format |
| light orange sentence | checked (a written sentence, or a formula sentence with a typed figure) |
| stronger red | a typed figure; in a `figure` spot, a typed hero number (not editable here) |
| stronger green in a table or hero card | its figures, all from the visual's rows; hover names the source and the visual file |
| tick at the end of a hovered sentence | check or uncheck it; never starts an edit |
| `WORD:` sentence | sample wording |
| `Dev marks: on / off` | hides labels and marks; off, nothing is editable |
| `Written: 21 (3 checked)`, `Typed: 9 (1 checked)` | deck-wide counts; click jumps to the next unchecked one. Green when all are checked |

Not marked: the footnote, a chart's own text, the section name in the kicker.

## The source card

- Hover line, left out when empty:
  - `Data:` each table the slide reads (its `draws` line in the map, a visual's `*_file` const, its words' `data-file`): a file's name and last-changed date; a report table as `report <r>, section <s>, table <t>`; else `no data`.
- Pinned, `Details`: File, Library item (`data-from`), Visual (each visual file: its source, columns, format, and its checks), Source line (the footnote), Figures (each placeholder: metric, format, value now), Built.

## Checked marks

- In `dev-checked.json`, per slide, under its name: `{"checked": [fingerprints]}` (a stored `findings` field from earlier is ignored). A fingerprint is the sentence's words, a placeholder counting as itself.
- A sentence whose words change is red again; new data never unchecks a formula sentence.
- Each tick is merged into the file as it is then. An invalid file is never overwritten: fix or delete it.

## Reword by clicking

- Click a headline, a bullet list or a text spot. Save: the button or Ctrl+Enter. Cancel: Esc (Esc never opens the overview here; O does).
- Bold is kept; paste is plain text. Enter adds a bullet; an emptied bullet goes.
- A calculated figure is a locked chip: Backspace deletes it, cut and paste moves it within the text; it saves as its placeholder. A save with a placeholder the text did not hold is refused.
- Save writes only that spot's inner text, inside that slide's block: every other slide in the file stays byte for byte. Then it rebuilds, reloads on the same slide and shows the slide's build warnings.
- The slide's own block changed on disk since the page loaded: the save is refused; reload. A change to another slide in the same file does not refuse it.

## Never

- Changes a visual script, a number format, data or a slide's `data-` attributes: ask by label.
- Writes anything but slide text and `dev-checked.json`, or records anything in a project's logs.
