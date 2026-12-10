# Open a report in dev mode

What this does
1. `python run.py dev` builds the report in memory and serves it on 127.0.0.1 (a free port, printed). The only dev file written into the report folder is `dev-checked.json` (checked sentences); `python run.py report` still writes a page with no label, mark, style or script in it.
2. Every section, text and control has a label in its top-right corner, shown all the time in dev mode; the words are marked by kind; a click on a headline, note line, basis or text piece edits it and saves into its source file; a tick at the end of a sentence marks it checked.
3. Standard library only. The page is rebuilt when a file in the folder, or a data file it reads, changes (reload to see it).

Step 1: start it (in the report folder)
  python run.py dev                 prints `Dev mode: http://127.0.0.1:<port>/`; open it; Ctrl+C stops it (when it runs in a terminal's foreground)
  python run.py dev --port 8765     a port of your choice
  python run.py shot --dev          the picture of the dev page (temporary folder, like `shot`); once, after the sections are in

Step 2: read the labels (the same label is in `python run.py status`)
  | Label | Piece | Comes from |
  | --- | --- | --- |
  | `S5 · paid-by-month` | a section | its entry in `words/<topic>.json`, its table in `calculations/<topic>.py`, its picture: the block `s5_paid_by_month` in `visuals/<topic>.visual.js` |
  | `T1 · exec-summary` | a text box (summary, note, callout) | its place in the map and `texts/exec-summary.visual.js` |
  | `F1 · region` | a control | its line in the map's `controls` and `controls/<kind>.js` |
  | `A · answer` | the answer box | fixed; its card: Details: File `report.py`, Figures, Built |
  Parts show on hover: `S5.title`, `S5.chart` (or `.table`, `.tiles`), `S5.note`, `S5.note-2`, `S5.basis`; a text's `T1.headline`, `T1.bullet-2`; the answer box `A.headline`, `A.bullet-1` (the `A.bullet-N` parts exist only when the answer has bullets).
  A label is always shown, on every piece, the whole time dev mode is on (it sits over the corner; nothing on the page moves). Hover adds more: the part names and the source card.
  Hovering any part shows its name.
  Clicking a label copies one line for the agent and pins the card: `S5 · paid-by-month, report <report folder name>, file <path>`. The path is as the project sees it (found by walking up from the report folder to the project's `CLAUDE.md`), else relative to the report folder's parent. The label shows "copied" for a moment, at the same size; "not copied", in red, when the browser refuses the clipboard.
  The pinned card lists the piece's parts as small buttons (title, chart, note, basis ...); each copies the same line for that part: `S5.chart · paid-by-month, report <name>, file <path>`; the visual's part (`S5.chart`, `.table`, `.tiles`) names its block, `visuals/<topic>.visual.js#s5_<name>`.
  Hovering a label shows the source card beside the mouse (it follows the mouse): the label and the Data line (Step 4), left out when empty. Clicking pins it, selectable, until a click elsewhere: the same line, the part buttons, then a closed "Details".
  The corner switch "Dev marks: on / off" hides and shows labels and marks; the choice is remembered across reloads. Beside it: "4 written (2 checked)", "1 typed (0 checked)" (a formula count is not shown); clicking one jumps to the next that is not checked (skipping any in a hidden tab or section). A count turns green when it has at least one and all are checked (the whole page, hidden sections included); a green count does nothing on a click. A count of 0 is plain text, neither red nor green.

Step 3: read the marks (decided per sentence)
  | Look | Meaning |
  | --- | --- |
  | stronger green | a figure filled from the data; hover names the metric and format |
  | light green | a formula sentence: it holds at least one such figure; cannot be checked |
  | light red | a written sentence: no figure from the data |
  | stronger red | a number typed into the words (years and numbers equal to a PARAMS value are not marked, as in the build's warning) |
  | light orange | a written sentence marked checked; a typed figure in a checked sentence turns a stronger orange |
  Not marked: axis names, legends, table headings, the page top, kickers and footnotes of texts.
  A sentence ends at . ! or ? followed by a capital, a digit or a figure; not after an abbreviation (e.g., vs., Sep.) or an initial.

Step 3b: mark text as checked
  Hover a written sentence, or a sentence holding a typed figure (even a formula sentence): a small tick button shows at its end. Click it: red turns orange. Click again: unchecked. Clicking the tick never starts an edit.
  The tick overlaps the edge of the sentence's last letter and can cover the first letters of the next one; it goes a quarter second after the mouse leaves the sentence and the tick, and on a scroll. No tick while a text is edited or the switch is off.
  State is kept in `dev-checked.json` in the report folder (the only file dev mode writes there): per piece (`words/<topic>.json#s5_paid_by_month` for a section, `texts/exec-summary.visual.js`, `report.py` for the answer box, so a text renumbered from T1 to T2 keeps its checks), `{"checked": [...]}`: a fingerprint of each checked sentence's words, a calculated figure counting as its placeholder, so new data does not clear a check and changed words do. A `findings` field left in an entry by an earlier version is ignored. The dev server writes it only for a request with the page's token, Host and Origin; it is never read by `python run.py report`, never shown on a page and never served.
  An entry in the earlier shape (a bare list) is read with its checks intact and rewritten in the new shape at the next tick on that piece.
  After an edit that changes a checked sentence's words it is red again; an edit that leaves the sentence alone keeps it orange. Entries for sentences that are no longer on a piece of the page are dropped at each tick and after each save, so retyping old words does not bring a check back; a piece not on the page (dropped from the map's `sections`, say) keeps its entries. Two sentences with the same words in one piece check together.
  A `dev-checked.json` that is not as dev mode writes it (damaged by hand, a merge conflict) shows as nothing checked and is never overwritten: a click on a tick says so; fix the file or delete it. `shot --dev` shows the checks too.

Step 4: the source card (hover a label)
  | Line | Where | Filled from |
  | --- | --- | --- |
  | Data | hover and pinned | sections: each source the calculation read as file name and local last-changed date, then the table the visual reads (its `file`): `claims.csv (2026-11-29), table by_paid_date` |
  | File | Details | the section's words file and entry, or the text file |
  | Visual | Details | the section's block, `visuals/<topic>.visual.js#<id>`; a `same as` block also names the block it reuses |
  | Library item | Details | line 1 of the block (`CT-35 plain-line`, or `own`); a `same as` block: of the block it reuses |
  | Period | Details | sections: `page/masthead.visual.js`, the masthead's period box (the tool does not read a window from the data) |
  | Source line | Details | the section's `basis` |
  | Figures | Details | each calculated figure in the section's headline and note (or the text): metric, format, value now |
  | Checks | Details | the visual's checks: static ones, and its run checks when Node is on the path (`none` when clean); the page also writes them on the box |
  | Built | Details | when this dev build ran, local time: `2026-11-29 20:38` |
  The card is headed by the piece's label; each line reads `Key: value`.
  A control's card is short and unchanged: File, Name, Library item, Type (`select`, `toggle` ...), Values (how many), Built.

Step 5: reword by clicking
  Click a section's headline, a note line or its basis, the answer, or a text piece. Save: the Save button or Ctrl+Enter. Cancel: Esc.
  - A calculated figure is a locked chip: delete it, or cut and paste it inside the same text. On save it goes back as its placeholder, format included (`{largest|$brief}`). Changing which figure or format is not a dev edit: ask for it by label.
  - A typed number is saved as typed. Bold (`**x**`; `<b>` in a texts file) is kept, and so are a texts file's own tags in that piece. Pasting gives plain text, except a cut or copied chip pasted back into the same text (the same title, list or piece), which stays a chip.
  - In a bullet list Enter adds a bullet, an emptied bullet is removed; past 3 note lines the page says so and saves nothing.
  - A save writes only that text: a section's `headline`, one `note` line or its `basis` inside its entry in the words file, report.py `ANSWER` headline or bullets, or one piece of a text box's words (a bullet, headline or text spot) inside its script's `h.html` template. The rest of the file stays byte for byte (comments, spacing, the other bullets). Then the page rebuilds and reloads at the same place (the same tab in a tabbed page; a control is back at its first value); the build's warnings about that text show at the bottom left.
  - A text box: each `${...}` in a piece is a locked chip, saved back as the same code; a new or doubled figure is refused. Each bullet is saved on its own (no Enter to add one; add or remove bullets in the script). A text box's sentences are marked and ticked like a section's: light green for a sentence holding a `${...}` figure, red for a written one. A note (`[[C1]]`) in a text box is ticked too, like a note in a section: its tick is kept against its id and exact words, and is shared wherever that note appears. Not editable: a piece with a `${...}` inside a tag, the kicker and footnote spots, words built by code in `${...}`; change those in the script.
  - A piece of a texts file whose words cannot be found at its place in the file (a tag left unclosed) is not editable; hovering says to ask for the change by label: change it in the file.
  - A save is refused when the page is older than the server's build, or the same file changed on disk since the page was built (a change to another file does not refuse it; reload, then edit again; the typed words stay in the box to copy), when a figure is not one the text held, for a typed `{` or `}`, when the result would not read back as exactly the text saved, and when the build would stop (the file is put back).

Step 6: ask for a change by label (agents)
  python run.py status      each section's label beside its table and files, then `Texts and controls` with their labels and files (not for a report with a live query: it would run it)
  A part named `S5.chart` (or `.table`, `.tiles`) is the block `s5_<name>` in `visuals/<topic>.visual.js`; any other part is in its entry in `words/<topic>.json`; its data is its table in `calculations/<topic>.py` (the reports skill's `change-a-section.md`).

What dev mode never does
  - Write anything dev into the report folder (except `dev-checked.json`), or into the page that is sent.
  - Change a figure's metric or format, a visual script's code (only a text box's words) or the calculation.
  - Listen on anything but 127.0.0.1; a save or a check needs the page's own token and writes only text parts of files in this folder, or `dev-checked.json`.
  - Record anything in a project's logs.

If a part is missing
  An earlier-form report (a picture file per section, or a calculation file per section): the tool stops and says which. The reports skill's front page says what to do.
  No browser for `shot --dev`: it looks for Chrome, Edge, then Playwright's Chromium; open the printed address by hand instead.
  Charts show "did not load" with no internet: the labels and marks still work.
  The answer box's headline in a summary text (`{answer.headline}`) shows as one figure chip: edit it in report.py `ANSWER`.
