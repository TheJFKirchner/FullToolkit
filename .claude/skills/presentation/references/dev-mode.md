# Dev mode

What this does
1. Opens the deck in a second view for the person working on it: every slide carries a label (shown only while the mouse is over the slide), a slide's source card shows on hover, and the words are marked as written by hand or checked.
2. Lets a text be reworded by clicking it: save writes only that text into its slide file, rebuilds, and comes back to the same slide.
3. Writes nothing into the deck folder except that save and `dev-checked.json` (the checked marks). `presentation.html` stays the normal build: it never holds a label, a mark, a dev style or a dev script.
4. `build` (run by `dev` too) writes `presentation.html`, `styles.css` and the host copies only when their words change, with one kind of line ending (the one the file has; LF for a new file), so git shows no change after a build that changed nothing, on Windows too.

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
  | `S3 · paid-by-month`, top-right of the slide | the slide's place in the deck, then its id. Hidden until the mouse is over the slide (or the label); stays while its card is pinned; nothing shifts when it appears (the contact sheet shows every label). Hover the label: the source card. Click: copies one line `S3 · paid-by-month, deck <name>, file <path>` (path as the project sees it, found by walking up to the project's `CLAUDE.md`; else relative to the deck folder's parent) and pins the card until the next click elsewhere; the label reads "copied" for a moment |
  | `Parts:` buttons in the pinned card | one per spot (`headline`, `chart`, `bullets` ...); click copies `S3.chart · paid-by-month, deck <name>, file <path>`; the button reads "copied" for a moment |
  | `S3.headline`, `S3.chart`, `S3.bullets`, `S3.footnote` (`S3.text`, `S3.text-2`) | the slide's spots, named on hover |
  | light red sentence | a written sentence: words typed by hand, with no placeholder figure. A number typed into the words is a typed figure |
  | light green sentence (`rgba(22, 163, 74, 0.12)`) | a formula sentence: one holding a figure the data fills (an element with `data-calc`). A figure written as a placeholder in the slide file (`{largest:$short}`, `{row[West]}`, see `change-a-slide.md`) shows as a calculated figure: a stronger green highlight (`rgba(22, 163, 74, 0.30)`), no underline; hover names its metric and format. A text slide's data for its words fills them the same way. Cannot be checked, unless it also holds a typed figure |
  | light orange sentence (`rgba(245, 158, 11, 0.20)`) | a written sentence, or a formula sentence holding a typed figure, marked as checked. A typed figure inside it is a stronger orange highlight |
  | tick button at the end of a hovered sentence (written, or formula with a typed figure; also on a typed hero number) | click checks it (red to orange); click again unchecks. It never starts an edit and works at any slide scale |
  | stronger red highlight (`rgba(220, 38, 38, 0.30)`) | a typed figure: a number typed into the words. Every mark is a highlight; none is underlined. A % or $ typed beside a calculated figure is its unit, not a typed figure |
  | written sentence that starts `WORD:` | sample wording still in the slide; hover says "sample wording" |
  | `Dev marks: on / off` (top centre) | hides and shows labels and marks; off, nothing is editable |
  | `Written: 21 (3 checked)`, `Typed: 9 (1 checked)` | counts of written sentences and typed figures for the whole deck (one line, top centre); click one to jump to the next unchecked one, on whatever slide it is. A count turns green when it has at least one and every one is checked (a click then does nothing); a count of 0 stays neutral |
  | stronger red, counted, in a `figure` spot | a hero number typed into a figure spot (`81%`): a typed figure, not editable in dev mode; hover says to ask for the change by label. A hero card number the tool filled from a data column (HC items), or a figure spot written as a placeholder (`{latest:,}`), is a calculated figure: the stronger green highlight, hover names its slot and column, or its metric, and format; not editable here |
  | kicker | a kicker that is real text (not the section name) is marked and editable like other text |
  Not marked: the footnote, chart text, the section name in the kicker.
  The source card (hover the label): the slide's label as its heading, then up to three lines, each `Key: value` and left out when empty (dates are this machine's local time):
    `Data: paid_by_month.csv (2026-11-29)`: each `data-source` file as its name and last-changed date (a text slide's data for its words too: the slide counts as one with data); one filled from a report: `report claims-review, section paid_by_type, table by_claim_type` (no date: the tool has none for it); a slide without data: `no data`.
    `Findings: 4, 8`: the numbers of the results rows tied to the slide.
    `Whole deck: 7`: the numbers of the whole deck's rows (a slide with only these shows only this line).
  Pinned (click the label): the heading, the same lines, `Parts:` (the spot buttons), then a closed `Details` that opens to File, Library item (`data-from`), Source line (the footnote), Figures (each calculated figure in the words: placeholder, metric, format, value now; each hero number filled from data), Built (when the page was built, `2026-11-29 19:40`). Each finding number is a button: a click opens `finding N: <its sentence>` under the line, a second click closes it; several can be open. Period is never shown for a deck: the tool does not know a slide's period.
  Findings: the project's results log (`results.md` beside the project's `CLAUDE.md`, or the latest `versions/<period>/results.md`) read when the page is built and at each tick. A row is tied to a slide when its Source cell names the slide's `data-source` file (or the report and section the slide was filled from), or names the deck's folder (`decks/<name>`) and the slide's id. A row naming the deck's folder and no slide id is the whole deck's: shown on every slide as `Whole deck: N`. A row whose Finding begins `Checks finding N` is also tied to every slide row N is. No log, or no match: no line. Never matched on wording.

Checked marks
  - Kept in `dev-checked.json` in the deck folder, written by the dev server (same protections as a save: `X-Dev-Mode` header, Host and Origin checked; writes only that file). Per slide, keyed by the slide's file name: `{"checked": [fingerprints], "findings": "<stamp>"}`. A fingerprint is of the checked sentence's words, a calculated figure counting as its placeholder (a typed hero number: its spot name and words).
  - The stamp: a short hash over the results log's period (the `versions/<period>` folder name, empty for a log beside the plan) and the number and Finding words of each row tied to the slide; a slide with no `data-source` also takes the whole deck's rows. No row tied: empty, and findings never reset that slide.
  - Findings changed since the checks were made (a new row naming the slide, a `Checks finding N` row against one of its rows, a new period's log): every check on that slide shows red. The first tick there drops the old checks and stores the current stamp with the new one. A row naming only the deck resets only the slides with no data.
  - A file in the earlier shape (a bare list per slide) is read as is: its checks show, and the slide's entry is rewritten in the new shape at its next tick.
  - `deck.js build` never reads it and it never goes into `presentation.html`.
  - A sentence whose words change is red again; an edit that leaves it alone keeps it orange, and so does a refill or any change to the slide's data (a calculated figure counts as its placeholder, and as a capital where sentences are split, so neither moves with the data).
  - Each tick sends that one mark; the server merges it into the file as it is then, so marks made in another tab are kept. Entries for slides that no longer exist are dropped. Entries for sentences gone from a slide are dropped when that slide is ticked, and after a save on it, on a page showing its current file: retyping a checked sentence's old words does not bring its check back.
  - A `dev-checked.json` that is not valid JSON is never overwritten: the tick says so; fix or delete the file.
  - Identical words twice on one slide are checked together.

Step 3: reword by clicking
  Click a headline, a bullet list or a text spot (not the footnote, not the chart). Save: the Save button or Ctrl+Enter. Cancel: Esc.
  In dev mode Esc only cancels an open edit; it never opens or closes the slide overview (use O for that). The normal deck keeps Esc for the overview.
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
