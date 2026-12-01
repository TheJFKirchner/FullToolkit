# Open a report in dev mode

What this does
1. `python run.py dev` builds the report in memory and serves it on 127.0.0.1 (a free port, printed). The only dev file written into the report folder is `dev-checked.json` (checked sentences); `python run.py report` still writes a page with no label, mark, style or script in it.
2. Every section, text and control has a label in its top-right corner, shown only while the mouse is over the piece (or the label) and while its card is pinned; the words are marked by kind; a click on a title, bullet or text piece edits it and saves into its source file; a tick at the end of a sentence marks it checked.
3. Standard library only. The page is rebuilt when a file in the folder, or a data file it reads, changes (reload to see it).

Step 1: start it (in the report folder)
  python run.py dev                 prints `Dev mode: http://127.0.0.1:<port>/`; open it; Ctrl+C stops it (when it runs in a terminal's foreground)
  python run.py dev --port 8765     a port of your choice
  python run.py shot --dev          the picture of the dev page (temporary folder, like `shot`); once, after the sections are in

Step 2: read the labels (the same label is in `python run.py list`, beside the file)
  | Label | Piece | Comes from |
  | --- | --- | --- |
  | `S5 · paid-by-month` | a section | its file `sections/s5_paid_by_month.py` |
  | `T1 · exec-summary` | a text box (summary, note, callout) | its order on the page and `texts/exec-summary.visual.js` |
  | `F1 · region` | a control | its order on the page and `controls/region.html` |
  | `A · answer` | the answer box | fixed; its card: Whole report; Details: File `report.py`, Figures, Built |
  Parts show on hover: `S5.title`, `S5.chart` (or `.table`, `.tiles`, `.animation`), `S5.bullets`, `S5.bullet-2`, `S5.basis`; a text's `T1.headline`, `T1.bullet-2`; the answer box `A.headline`, `A.bullet-1` (the `A.bullet-N` parts exist only when the answer has bullets).
  A label is hidden until the mouse is over its piece or the label itself, or a text in the piece is being edited (nothing on the page moves when it appears); it stays while its card is pinned.
  Hovering any part shows its name.
  Clicking a label copies one line for the agent and pins the card: `S5 · paid-by-month, report <report folder name>, file <path>`. The path is as the project sees it (found like the results log: up to the project's `CLAUDE.md`), else relative to the report folder's parent. The label shows "copied" for a moment, at the same size; "not copied", in red, when the browser refuses the clipboard.
  The pinned card lists the piece's parts as small buttons (title, chart, bullets, basis ...); each copies the same line for that part: `S5.chart · paid-by-month, report <name>, file <path>`; the visual's part (`S5.chart`, `.table`, `.tiles`) names its `sections/s5_<name>.visual.js`.
  Hovering a label shows the source card beside the mouse (it follows the mouse): the label and at most three lines, Data, Findings and Whole report (Step 4), each left out when empty. Clicking pins it, selectable, until a click elsewhere: the same lines, the part buttons, then a closed "Details".
  The corner switch "Dev marks: on / off" hides and shows labels and marks; the choice is remembered across reloads. Beside it: "4 written (2 checked)", "1 typed (0 checked)" (a formula count is not shown); clicking one jumps to the next that is not checked (skipping any in a hidden tab or section). A count turns green when it has at least one and all are checked (the whole page, hidden sections included); a green count does nothing on a click. A count of 0 is plain text, neither red nor green.

Step 3: read the marks (decided per sentence)
  | Look | Meaning |
  | --- | --- |
  | stronger green | a figure filled from the data; hover names the metric and format |
  | light green | a formula sentence: it holds at least one such figure; cannot be checked |
  | light red | a written sentence: no figure from the data |
  | stronger red | a number typed into the words (years and numbers equal to a PARAMS value are not marked, as in the build's warning) |
  | light orange | a written sentence marked checked; a typed figure in a checked sentence turns a stronger orange |
  Not marked: basis lines, axis names, legends, table headings, the page top, kickers and footnotes of texts.
  A sentence ends at . ! or ? followed by a capital, a digit or a figure; not after an abbreviation (e.g., vs., Sep.) or an initial.

Step 3b: mark text as checked
  Hover a written sentence, or a sentence holding a typed figure (even a formula sentence): a small tick button shows at its end. Click it: red turns orange. Click again: unchecked. Clicking the tick never starts an edit.
  The tick overlaps the edge of the sentence's last letter and can cover the first letters of the next one; it goes a quarter second after the mouse leaves the sentence and the tick, and on a scroll. No tick while a text is edited or the switch is off.
  State is kept in `dev-checked.json` in the report folder (the only file dev mode writes there): per piece file (`sections/s5_paid_by_month.py`, `texts/exec-summary.visual.js`, `report.py` for the answer box, so a text renumbered from T1 to T2 keeps its checks), `{"checked": [...], "findings": "<stamp>"}`: a fingerprint of each checked sentence's words, a calculated figure counting as its placeholder, so new data does not clear a check and changed words do; and the piece's findings stamp when it was checked. The dev server writes it only for a request with the page's token, Host and Origin; it is never read by `python run.py report`, never shown on a page and never served.
  Findings send checks back to red: the stamp is a short hash over the results log's period (its `versions/<period>` folder, empty beside the plan) and the number and Finding words of each row tied to the piece (Step 4). When it differs from the stored one, every check of that piece shows red; the next tick on it drops them and stores the new stamp. So a new row naming the piece, a `Checks finding N` row against one of its findings (tied wherever row N is, and wherever its own Source points), or a new period's log resets it. A row for the whole report (it names the folder and no piece) resets only the answer box and the texts. A piece with no tied row never resets.
  An entry in the earlier shape (a bare list) is read with its checks intact and rewritten in the new shape at the next tick on that piece.
  After an edit that changes a checked sentence's words it is red again; an edit that leaves the sentence alone keeps it orange. Entries for sentences that are no longer on a piece of the page are dropped at each tick and after each save, so retyping old words does not bring a check back; a piece not on the page (taken out of `SECTIONS`, say) keeps its entries. Two sentences with the same words in one piece check together.
  A `dev-checked.json` that is not as dev mode writes it (damaged by hand, a merge conflict) shows as nothing checked and is never overwritten: a click on a tick says so; fix the file or delete it. `shot --dev` shows the checks too.

Step 4: the source card (hover a label)
  | Line | Where | Filled from |
  | --- | --- | --- |
  | Data | hover and pinned | sections: each source the calculation read as file name and local last-changed date, then the table the visual reads (its `file`): `claims.csv (2026-11-29), table by_paid_date` |
  | Findings | hover and pinned | the numbers of the results log rows tied to this piece: `Findings: 1, 3` |
  | Whole report | hover and pinned | the numbers of the rows that name the folder and no piece: `Whole report: 2`. On the pinned card the numbers on both lines are buttons; a click shows that row's sentence under its line, a second click hides it |
  | File | Details | the section or text file |
  | Visual | Details | the section's `.visual.js` |
  | Library item | Details | line 1 of the visual (`CT-35 plain-line`, or `own`) |
  | Period | Details | sections: the masthead's period spot in `page.html` (the tool does not read a window from the data) |
  | Source line | Details | the section's `BASIS` |
  | Figures | Details | each calculated figure in the section's title and bullets (or the text): metric, format, value now |
  | Checks | Details | the visual's checks: static ones, and its run checks when Node is on the path (`none` when clean); the page also writes them on the box |
  | Built | Details | when this dev build ran, local time: `2026-11-29 20:38` |
  The card is headed by the piece's label; each line reads `Key: value`; an opened finding reads `finding 1: <sentence>`, and several can be open.
  A control's card is short and unchanged: File, Name, Library item, Type (`select`, `toggle` ...), Values (how many), Built.
  A row is tied to a piece when its Source cell names this report's folder as the project sees it (`reports/may-rise`, or `reports/may-rise/run.py`) and this piece: a section by its command (`python run.py s1_monthly`) or its file (`s1_monthly`, `sections/s1_monthly.py`), a text by its file (`exec-summary.visual.js`). A row starting `Checks finding N` is also tied wherever row N is. `\` in a path reads as `/`.
  The results log is `results.md` beside the project's `CLAUDE.md` (found by walking up from the report folder), else the latest `versions/<period>/results.md`; read at each dev build. No log or no match: the line is left out. Never matched from wording.

Step 5: reword by clicking
  Click a title, bullet, headline or text piece. Save: the Save button or Ctrl+Enter. Cancel: Esc.
  - A calculated figure is a locked chip: delete it, or cut and paste it inside the same text. On save it goes back as its placeholder, format included (`{largest:$short}`). Changing which figure or format is not a dev edit: ask for it by label.
  - A typed number is saved as typed. Bold (`**x**`; `<b>` in a texts file) is kept, and so are a texts file's own tags in that piece. Pasting gives plain text, except a cut or copied chip pasted back into the same text (the same title, list or piece), which stays a chip.
  - In a bullet list Enter adds a bullet, an emptied bullet is removed; past 3 bullets the page says so and saves nothing.
  - A save writes only that text: a section's `TITLE` or `BULLETS`, report.py `ANSWER` headline or bullets, or one piece of a text box's words (a bullet, headline or text spot) inside its script's `h.html` template. The rest of the file stays byte for byte (comments, spacing, the other bullets). Then the page rebuilds and reloads at the same place (the same tab in a tabbed page; a control is back at its first value); the build's warnings about that text show at the bottom left.
  - A text box: each `${...}` in a piece is a locked chip, saved back as the same code; a new or doubled figure is refused. Each bullet is saved on its own (no Enter to add one; add or remove bullets in the script). No sentence marks or ticks on a text box. Not editable: a piece with a `${...}` inside a tag, the kicker and footnote spots, words built by code in `${...}`; change those in the script.
  - A title or bullets that is not a plain string (made by code: an f-string, a name assigned twice) is not editable; hovering says to ask for the change by label. Nor is a piece of a texts file whose words cannot be found at its place in the file (a tag left unclosed): change it in the file.
  - A save is refused when the page is older than the server's build, or the same file changed on disk since the page was built (a change to another file does not refuse it; reload, then edit again; the typed words stay in the box to copy), when a figure is not one the text held, for a stray `{` or `}` (type braces freely in the page: they are saved doubled), when the result would not read back as exactly the text saved, and when the build would stop (the file is put back).

Step 6: ask for a change by label (agents)
  python run.py list        each section's label beside its file, then `Texts and controls` with their labels and files (not for a report with a live query: it would run it)
  A part named `S5.chart` (or `.table`, `.tiles`) is `sections/s5_<name>.visual.js`; any other part is in `S5`'s `.py` (`change-a-section.md`).

What dev mode never does
  - Write anything dev into the report folder (except `dev-checked.json`), or into the page that is sent.
  - Change a figure's metric or format, a source line, a visual script's code (only a text box's words) or the calculation.
  - Listen on anything but 127.0.0.1; a save or a check needs the page's own token and writes only text parts of files in this folder, or `dev-checked.json`.
  - Record anything in a project's logs.

If a part is missing
  A report made before dev mode: copy the skill's `template/run.py` over the report's `run.py` (nothing else changes: `page.html`, `report.py` and the section files are used as they are).
  No browser for `shot --dev`: it looks for Chrome, Edge, then Playwright's Chromium; open the printed address by hand instead.
  Charts show "did not load" with no internet: the labels and marks still work.
  The answer box's headline in a summary text (`{answer.headline}`) shows as one figure chip: edit it in report.py `ANSWER`.
