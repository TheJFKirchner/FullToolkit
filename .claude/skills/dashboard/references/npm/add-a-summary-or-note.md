# Add a summary or a note

A text box is a section like a hero card: its `.visual.js` reads one row of figures and returns the sentences. Run in the dashboard folder.

| Id | Is |
| --- | --- |
| LY-10 | the answer with three findings |
| LY-11 | what changed, why, what to look at next |
| LY-12 | a compact summary band |
| LY-13 | a findings list |
| LY-14 | a callout for one caveat |
| LY-15 | a chart with a note beside it (`--chart CT-xx`; default CT-34) |

Each tab opens with a summary (LY-10, LY-11 or LY-12); the first tab's is the executive summary.

```
npm run new-section -- summary --use LY-10 --page overview --top --tables claims
npm run new-section -- caveat --use LY-14 --page overview --tables claims --slot figure=paid_amount
npm run new-section -- trend_note --use LY-15 --chart CT-35 --page overview --tables claims --slot label=paid_date --slot value=paid_amount --slot note.figure=paid_amount
```

- `--page`: the tab's id in `page-map.json`. `--top`: the section's line goes first in that tab's `sections`.
- No `--slot`: a stub analytic in `Analysis/<tab>.py` returns one row (`figure`, `figure_2` ...: placeholders) and the same values as metrics. Work out the real figures there.
- `--slot figure=<col>`: the column added up over the filtered table, one row. A text column (a label) is its first value, `format = "text"`; which value it is (the largest, the latest) is the analytic's job: check it.
- Writes `sN_<name>.visual.js`: `file` = the section id, one `figure`, `figure_2` ... const per figure (a column, its first value used), `format` / `figure_2_format`.
- LY-15: the chart is `sN_<name>.visual.js`, the note `sN_<name>.visual-2.js`; both read the section's rows. The note's figures are columns on every row (`--slot note.figure=<col>` adds it to `figures` in `meta`). Check the note's `format` const (a money column may get `","`).
- Swap LY-15's chart: `npm run swap -- <id> CT-xx`; its note: `--spot note`.

## Write the words

- In the script: rewrite the library's sentences; each figure `h.format(h.first(rows, figure), format)`, never typed.
- True under every filter: a word that depends on a figure (rose or fell) is a text column from Python, read like a figure.
- The heading (`headline` in the `.jsx`) is the author's words, as for any section.

## Check

- `npm run check`: the sample-wording check flags the library's sentences until rewritten; a typed figure is flagged too.
- `npm run shot -- <tab>` once.
