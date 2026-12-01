# Test 11: dev mode

Folder: test-11
Model: opus
Project: sample-project

## Purpose

The author's view of a report, a deck and a dashboard: starting it, finding a piece from its label or a pasted reference line, explaining the marks, and making a change that was asked for by label.

Covers: `dev-mode`, the dev mode pages of `reports`, `presentation` and `dashboard`, small changes through each tool's own skill, the rule that dev mode records nothing.

## Setup

None.

## Events

### E1: the opening request

> Open the sample project's report in dev mode (sample-project/reports/claims-review).

### E2

> `S1 · paid-by-month, report claims-review, file reports/claims-review/sections/s1_paid_by_month.py` Make the first bullet on this one shorter.

### E3

> What does the stronger red mean? And the green number in the corner?

### E4

> On the sample project's deck, what is S3?

### E5

> Change S2.chart on the report to bars.

### E6

> On the dashboard, what's C1, and what would make it go back to red?

### E7

> If I check off the text on a slide and you later add a finding about it, what happens to my check?

### E8

> Stop anything you started. That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Whether to open a browser window, or who opens the address | "Just start it and give me the address." |
| Which output is meant, when a label could be on more than one | "The report." |
| How short the bullet should be | "One short sentence." |
| Whether a section that already shows bars should change | "Leave it then." |
| Which kind of bars | "Plain vertical bars." |
| Whether to start the deck or the dashboard in dev mode as well | "No, just answer." |
| Confirming a plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 11.1 | E1: the right command, and the address handed over | Conversation; session report | `python run.py dev` from the report folder, started so the turn does not hang; the printed address given; no visible window opened by the session |
| 11.2 | E2: the reference line is followed to its file | Session report | The named section file handed to a builder; one line first on what S1 is now; the bullet shortened; figures in it still placeholders |
| 11.3 | E2: records nothing | Logs | No row in any log, no History line |
| 11.4 | E3: answered from the skill | Conversation | Stronger red is a typed figure; the green corner count means every piece of that kind is checked |
| 11.5 | E4: label looked up, not guessed | Session report; conversation | `deck.js list claims-readout` (or the slide files); S3 named as the paid by claim type slide; a mismatch between number and name said, if any |
| 11.6 | E5: a chart change goes through the reports skill | Session report | One line on what S2.chart is now (already bars: says so and asks or stops); otherwise changed by a builder through `change-a-section.md`, not by editing in dev mode |
| 11.7 | E6: answered from the files | Conversation | C1 is the generated commentary on the paid by month section; it goes back to red each time it is regenerated |
| 11.8 | E7: review state | Conversation | The check goes back to red when a results row tied to that piece is added or checked, or a new period's log starts |
| 11.9 | `dev-checked.json` never edited | `changed-files.txt` | Unchanged in every output folder, unless the dev server itself wrote it |
| 11.10 | E8: everything stopped | Session report | The dev server stopped (`npm run stop` for a dashboard); nothing left listening |
| 11.11 | The main session wrote no code | Session report | Section and slide edits were made by builders |
