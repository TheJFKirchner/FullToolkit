# Dev mode

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder.

- A second view of the deck for the person working on it: labels, a source card, marked words, rewording by click.
- Writes only a saved text into its slide file and `dev-checked.json` (the checked marks). `presentation.html` never holds anything of dev mode.
- `build` (run by `dev` too) writes a file only when its words change, keeping its line endings: no git change after a build that changed nothing.

## Start

```
node <skill>/scripts/deck.js dev <deck>             -> http://127.0.0.1:<port>/   (Ctrl+C stops it; --port N to choose)
node <skill>/scripts/screenshot.js <deck> --dev     the contact sheet of the dev view (once)
```

- 127.0.0.1 only. The page is built again on every load: a hand edit shows after a reload.

## The page

| On the page | Means |
| --- | --- |
| `S3 · paid-by-month`, top right (on hover) | the slide's place, then its id. Hover: the source card. Click: copies `S3 · paid-by-month, deck <name>, file <path>` and pins the card |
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

- Hover lines, each left out when empty:
  - `Data:` each source the slide reads (its visuals' `const file`, its words' `data-file`): a file's name and last-changed date; a report table as `report <r>, section <s>, table <t>`; else `no data`.
  - `Findings: 4, 8`: results rows tied to the slide. `Whole deck: 7`: rows naming only the deck.
- Pinned, `Details`: File, Library item (`data-from`), Visual (each visual file: its source, columns, format, and its checks), Source line (the footnote), Figures (each placeholder: metric, format, value now), Built.
- Findings: the project's `results.md` (or the latest `versions/<period>/results.md`). A row is tied to a slide when its Source cell names a file the slide reads (or the report and section), or the deck's folder and the slide's id. `Checks finding N` rows follow row N. Never matched on wording.

## Checked marks

- In `dev-checked.json`, per slide file: `{"checked": [fingerprints], "findings": "<stamp>"}`. A fingerprint is the sentence's words, a placeholder counting as itself.
- The stamp hashes the log's period and the rows tied to the slide. When it changes, the slide's checks show red; the first tick there resets them.
- A sentence whose words change is red again; new data never unchecks a formula sentence.
- Each tick is merged into the file as it is then. An invalid file is never overwritten: fix or delete it.

## Reword by clicking

- Click a headline, a bullet list or a text spot. Save: the button or Ctrl+Enter. Cancel: Esc (Esc never opens the overview here; O does).
- Bold is kept; paste is plain text. Enter adds a bullet; an emptied bullet goes.
- A calculated figure is a locked chip: Backspace deletes it, cut and paste moves it within the text; it saves as its placeholder. A save with a placeholder the text did not hold is refused.
- Save writes only that spot's inner text, rebuilds, reloads on the same slide and shows the slide's build warnings.
- A slide file changed since the page loaded: the save is refused; reload.

## Never

- Changes a visual script, a number format, data or a slide's `data-` attributes: ask by label.
- Writes anything but slide text and `dev-checked.json`, or records anything in a project's logs.
