# Add a summary or a note

What this does
1. Copies a library text item into a new section with no chart of its own, and adds it to the tab's list.
2. Writes a small number function for it in `Analysis/<tab>.py`: its figure spots read `m.figure`, `m.figure_2` ...
3. Leaves each sentence as the library's sample wording, marked MANUAL until you write it.
Run every command in the dashboard folder.

Step 1: pick one (the library's `support/index/layout.md`)
  LY-10 the answer with three findings, LY-11 what changed, why and what to look at next, LY-12 a compact band: summaries.
  LY-13 a findings list. LY-14 a callout for one caveat. LY-15 a note beside a chart.
  Each tab opens with a summary; the first tab's is the dashboard's executive summary.

Step 2: add it
  npm run new-section -- summary --use LY-10 --page overview --top --tables claims
  npm run new-section -- caveat --use LY-14 --page states --tables claims
  npm run new-section -- trend_note --use LY-15 --chart CT-35 --page overview --tables claims --slot ...
  | Part | Where it comes from |
  | --- | --- |
  | `--top` | puts it first on its tab |
  | `--chart CT-35` | LY-15 only: the chart drawn beside the note (a blank chart if left out) |
  | the rest | as for any section (`add-a-section.md`) |

Step 3: write it
  In `Analysis/<tab>.py`, make the function return the figures the sentences need (and the words that switch with
  them). In the section file, write each sentence around those figures; `Src/Lib/words.js` has the helpers
  (rose or fell, above or below, `place()` for "National" when nothing is chosen).
  Every sentence must stay true under every filter choice. A caveat is checked against the data before it is used.

Step 4: check
  npm run check     -> a MANUAL line while sample wording is left; wording lines name a long dash, a listed phrase
                       or unfilled text, with the filter choice it showed under
  npm run shot -- <tab>

If a part is missing
  A text item that brings its own panel sits in a section with `frame: 'bare'`; any section may use it.
