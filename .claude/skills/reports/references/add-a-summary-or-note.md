# Add a summary or a note

What this does
1. Copies a library text item into `texts/<name>.html` and records its place in `report.py` `TEXTS`.
2. Writes each figure as a placeholder from the sections' metrics, and marks each sentence `WORD:` to write.

Step 1: pick one (the library's `support/index/layout.md`)
  LY-10 the answer with three findings, LY-11 what changed, why and what to look at next, LY-12 a compact band: executive summaries.
  LY-13 a findings list. LY-14 a callout for one caveat. LY-15 a note beside a chart.

Step 2: add it (in the report folder)
  python run.py add-text summary --use LY-10                  under the masthead
  python run.py add-text notes --use LY-13 --after s1_trend   full width, closing that section
  python run.py add-text caveat --use LY-14 --in s3_table     in that section's text column
  python run.py add-text aside --use LY-15 --in s2_bars       round that section's own visual
  -> prints each figure's placeholder and its value now.

Step 3: write it
  In `texts/<name>.html`, write each line that starts `WORD:` and delete `WORD:`. Change a figure to the metric the
  sentence needs: `{section.metric:format}` (`python run.py list` shows the metrics). Never type a number.
  A claim the figures do not show stays off the page. "What to do" only when the data supports a recommendation;
  otherwise "What to look at next".

A summary and the answer
  A summary under the masthead takes the answer box's place: its headline and source line are `report.py` `ANSWER`'s
  headline and basis, so write them there. One summary per page. `ANSWER` bullets and kpis are not shown beside it.

If a part is missing
  LY-15 anywhere but `--in` a section with a visual: refused, with the reason.
  `WORD:` left: a `check:` line names the file and the lines.

Step 4: build and look
  python run.py report
  python run.py shot
