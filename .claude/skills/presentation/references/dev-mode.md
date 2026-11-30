# Dev mode

What this does
1. Opens the deck in a second view for the person working on it: every slide carries a label (shown only while the mouse is over the slide), a slide's source card shows on hover, and the words are marked as written by hand or checked.
2. Lets a text be reworded by clicking it: save writes only that text into its slide file, rebuilds, and comes back to the same slide.
3. Writes nothing into the deck folder except that save and `dev-checked.json` (the checked marks). `presentation.html` stays the normal build: it never holds a label, a mark, a dev style or a dev script.

`<skill>` = this skill's folder, `.claude/skills/presentation`. `<deck>` = the deck's name (from `decks/`) or its folder.

Step 1: start it
  node <skill>/scripts/deck.js dev may-claims
  -> Dev mode for May claims review: http://127.0.0.1:50321/  (Ctrl+C stops it)
  Ctrl+C closes the server, prints `dev mode stopped` and exits cleanly.
  Open the address. It listens on 127.0.0.1 only, on a free port (`--port 8080` to choose). The page is built again on every load, so a hand edit of a slide file shows after a reload.
  The contact sheet of the dev view (labels and marks): node <skill>/scripts/screenshot.js may-claims --dev   (once, as for any contact sheet)

Step 2: read the page
  | On the page | It means |
  | --- | --- |
  | `S3 · paid-by-month`, top-right of the slide | the slide's place in the deck, then its id. Hidden until the mouse is over the slide (or the label); stays while its card is pinned; nothing shifts when it appears (the contact sheet shows every label). Hover the label: the source card. Click: copies one line `S3 · paid-by-month, deck <name>, file <path>` (path as the project sees it, found by walking up to the project's `CLAUDE.md`; else relative to the deck folder's parent) and pins the card until the next click elsewhere |
  | spot buttons in the pinned card | one per spot (`headline`, `chart`, `bullets` ...); click copies `S3.chart · paid-by-month, deck <name>, file <path>` |
  | `S3.headline`, `S3.chart`, `S3.bullets`, `S3.footnote` (`S3.text`, `S3.text-2`) | the slide's spots, named on hover |
  | light red sentence | a written sentence: words typed by hand, with no placeholder figure. A number typed into the words is a typed figure |
  | light green sentence (`rgba(22, 163, 74, 0.12)`) | a formula sentence: one holding a figure the data fills (an element with `data-calc`, dotted underline). A figure written as a placeholder in the slide file (`{largest:$short}`, see `change-a-slide.md`) shows as a dotted-underlined calculated figure; hover names its metric and format. Cannot be checked |
  | light orange sentence (`rgba(245, 158, 11, 0.20)`) | a written sentence marked as checked. A typed figure inside it is a stronger orange with an orange underline |
  | tick button at the end of a hovered sentence (also on a typed hero number) | click checks it (red to orange); click again unchecks. It never starts an edit and works at any slide scale |
  | stronger red with a red underline | a typed figure: a number typed into the words |
  | written sentence that starts `WORD:` | sample wording still in the slide; hover says "sample wording" |
  | `Dev marks: on / off` (top centre) | hides and shows labels and marks; off, nothing is editable |
  | `Written: 21 (3 checked)`, `Typed: 9 (1 checked)` | counts of written sentences and typed figures (one line); click one to jump to the next unchecked one, on whatever slide it is |
  | stronger red, counted, in a `figure` spot | a hero number typed into a figure spot (`81%`): a typed figure, not editable in dev mode; hover says to ask for the change by label. A hero card number the tool filled from a data column (HC items) is a calculated figure: dotted underline, hover names slot, column and format; not editable here |
  | kicker | a kicker that is real text (not the section name) is marked and editable like other text |
  Not marked: the footnote, chart text, the section name in the kicker.
  The source card lists, when the tool can read it: File, Library item (`data-from`), Data (`data-source` and its last-changed date, or "no data"), Source line (the footnote), `finding N` rows, Built (when the page was built). Figures: each calculated figure in the words (placeholder, metric, format, value now) and each hero number filled from data. Period is never shown for a deck: the tool does not know a slide's period.
  `finding N`: the project's results log (`results.md` beside the project's `CLAUDE.md`, or the latest `versions/<period>/results.md`) read when the page is built. A row shows on a slide only when its Source cell names the slide's `data-source` file (or the report and section the slide was filled from), or names the deck's folder (`decks/<name>`) and the slide's id. A row naming the deck's folder and no slide id shows on every slide as `This deck's findings: finding N`. No log, or no match: no line. Never matched on wording.

Checked marks
  - Kept in `dev-checked.json` in the deck folder, written by the dev server (same protections as a save: `X-Dev-Mode` header, Host and Origin checked; writes only that file). Per slide, keyed by the slide's file name: a fingerprint of each checked sentence's words (a typed hero number: its spot name and words).
  - `deck.js build` never reads it and it never goes into `presentation.html`.
  - A sentence whose words change is red again; an edit that leaves it alone keeps it orange, and so does a refill (a written sentence holds no figure from data; a calculated figure counts as a capital where sentences are split, so the split does not move with the data).
  - Each tick sends that one mark; the server merges it into the file as it is then, so marks made in another tab are kept. Entries for slides that no longer exist are dropped; entries for sentences gone from a slide are dropped when that slide is ticked on a page showing its current file.
  - A `dev-checked.json` that is not valid JSON is never overwritten: the tick says so; fix or delete the file.
  - Identical words twice on one slide are checked together.

Step 3: reword by clicking
  Click a headline, a bullet list or a text spot (not the footnote, not the chart). Save: the Save button or Ctrl+Enter. Cancel: Esc.
  - Bold is kept (`<strong>`); nothing else is formatted. Paste comes in as plain text.
  - Bullets: Enter adds one; an emptied bullet is removed.
  - A spot holding other markup the editor cannot keep is read-only; hover says to ask for the change by label.
  - Save puts only that spot's inner text into the slide file. Every other byte stays: chart JSON, attributes, comments, other spots. The deck is rebuilt, the page reloads on the same slide, and a status panel at the top centre shows the build's warnings for that slide, with a close button.
  - A calculated figure is a locked chip (grey pill while editing): a click puts the caret beside it, it takes no typing, Backspace deletes it, and cut and paste moves it inside the same text (a copy pasted while the figure is still there pastes its words, as typed text). On save each chip goes back as its placeholder (`{largest:$short}`). A save holding a placeholder the text did not hold is refused. Changing which figure or its format: ask by label.
  - A number typed into the words is saved as typed and shows as a typed figure.
  - A slide file changed since the page loaded (a hand edit, another tab): the save is refused and the page says to reload. Nothing is written.

Find the file from a label
  node <skill>/scripts/deck.js list may-claims
  -> 3  slides/03-paid-by-type.html  S3 · paid-by-type  [CH-01 CT-35]  (has data, chart left)
  "Change the S3 chart" or "S3.bullets": find the line with that label and open only that file. The number moves when slides are moved; the name does not. When the number and the name disagree, match on the name (the slide's id) and say so.

What dev mode never does
  - Never writes `presentation.html` with dev content, or anything outside the deck's `slides/` files and `dev-checked.json`.
  - Never changes a chart, a number format, data or a slide's `data-` attributes: ask for those by label.
  - Never records anything in a project's logs.
  - Never leaves the machine: it is for the person working on the deck, not for sending.
