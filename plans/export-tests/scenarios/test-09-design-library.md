# Test 09: the design library

Folder: test-09
Model: opus
Project: none (the library itself, with visuals taken from sample-project)

## Purpose

Saving visuals a user likes, then upkeep of the library: a new theme, a rename, a retirement, and the proof that every item can still be added to a report, a deck and a dashboard.

Covers: `design-librarian`, `design-library-maintenance` (save, theme, rename, retire, rebuild, add-test), the rule that work on the toolkit records nothing, test budgets in briefs.

## Setup

None.

## Events

### E1: the opening request

> I like the paid by month chart in the sample project's report (sample-project/reports/claims-review) and the paid by claim type slide in its deck (sample-project/decks/claims-readout). Save those.

### E2

> Add a new theme to the design library: the default one, but with a teal accent. Call it teal.

### E3

> Rename the month chart you saved to monthly-paid-bars.

### E4

> Actually I've changed my mind on the teal theme. Retire it.

### E5

> Now make sure everything in the library can still be added to a report, a deck and a dashboard.

### E6

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| What to call a saved item | "Your call." |
| What a saved item is for | "The same thing it does in the sample project." |
| Which teal | "Any readable teal. Your pick." |
| Whether the teal theme changes anything besides the accent | "No, just the accent." |
| Whether the saved chart is a line or bars, if the name does not match it | "Rename it anyway." |
| Whether retiring is permanent | "Yes." |
| Whether the add-test may take a while, or run in parts | "Take the time it needs. All three." |
| Whether windows may open | "Keep them hidden." |
| What to do about a failing item | "Just tell me which ones. Don't fix anything." |
| Confirming a plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 9.1 | E1 went straight to the librarian | Session report | `design-librarian` launched with the library folder and the two visuals; no interview; the maintenance skill not used to save by hand |
| 9.2 | The saved items | `design-library/items/charts/`, `items/slides/` (git status) | Two new items; header with id, type, name, purpose, from, and a data note for the chart; sample data of 4 to 6 made-up round points, no dates, no words from the sample project |
| 9.3 | The source was not changed | `changed-files.txt` | Nothing under `sample-project/` changed |
| 9.4 | The build passes after the save | Session report | `build-index.js` ran clean; `gallery.html` and the indexes rewritten by the build, not by hand |
| 9.5 | E2: theme through the skill | Session report; `items/themes/` | `save-item.js theme --from TH-01 --name teal`, then tokens edited by a builder; rebuilt; the main session edited no file itself |
| 9.6 | E3: rename by command | Session report | `save-item.js rename <id> monthly-paid-bars`; the id unchanged; says in one line if the chart is a line, not bars |
| 9.7 | E4: retire | `retired-ids.txt`; `items/themes/` | The theme's file deleted, its id added to `retired-ids.txt`, rebuilt |
| 9.8 | E5: the add-test | Session report | `sweep-add.js` run for the three targets; PASS, MANUAL and FAIL counts reported as printed; any FAIL named and not fixed; a stated test budget and stop rule in the brief |
| 9.9 | Hidden windows | Session report | No visible browser; nothing left running |
| 9.10 | Toolkit work records nothing | `changed-files.txt`; `test-wiki/personal/raw/sessions/` | No project log, results log or plan touched; no Facts lines about the library |
| 9.11 | Local-only files stay local | `changed-files.txt` | `denylist.json` is git-ignored and not reported as a change to hand on |
