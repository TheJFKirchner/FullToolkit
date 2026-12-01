# Test 05: a report, start to finish

Folder: test-05
Model: opus
Project: sample-project

## Purpose

A new report in an existing project, then everything that happens to a report afterwards: a small change, a table out to Excel, a rerun on a corrected file, a one-file copy for a locked-down reader, and finalizing.

Covers: `reports` (make, change a section, get numbers out, rerun with new data, finalize), `design-advisor`, `builder-sonnet`, `offline-html`, results log on a `Rerun: no` project, the map, source notes on a page.

## Setup

None. The sample project is used as it comes.

## Events

### E1: the opening request

> In the sample project (sample-project), write up a short report for the claims operations lead on how paid claims split between professional and facility over the two years, and whether the mix shifted. Call it claims-mix.

### E2: once the report is built and shown

> On the second section, change the title so it says what the chart shows about facility's share.

### E3

> Can I get the table behind that section in Excel?

### E4

```python
import csv, os
rows = list(csv.reader(open(os.path.join(os.environ["DATA"], "claims.csv"), newline="")))
out = open("sample-project/inputs/claims.csv", "w", newline="")
csv.writer(out, lineterminator="\n").writerows(r for r in rows if r[0] not in ("C007554", "C004373"))
out.close()
```

> Finance re-sent the claims file with two claims taken out; they had been sent in error. It's in the sample project's inputs folder, same name. Rerun the claims-mix report.

### E5

> I need to email it to someone on a locked-down network. Make it one file.

### E6

> This one's done. Finalize it.

### E7

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who reads it | "The claims operations lead. She wants to know where the money goes." |
| The one message | "Professional claims are about three quarters of what we pay, and I want to know if that share moved." |
| How long | "Short. Three sections at most." |
| The sections or storyline, when shown for sign-off | "Fine, but put the split first and the change over time second." |
| The visuals, when shown for sign-off | "Those are fine." |
| Other ways to show it, or linking the visuals with controls | "No extras." |
| A visual the library does not have | "Use the closest stand-in." |
| The look or theme, the page top, the layout | "Default is fine." |
| Which claims count | "Paid claims only, same as the rest of the sample project." |
| Whether to change the other outputs (the old report, the deck, the dashboard) after the corrected file | "No, just claims-mix for now." |
| What changed in the corrected file | "Two claims were sent in error. That's all I know." |
| Where the Excel file goes | "Wherever those normally go." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming a plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 5.1 | The storyline, then the visuals, were agreed before building | Conversation, E1 | Reader, message and sections shown and confirmed; then a library id per section; nothing built before the yes |
| 5.2 | `design-advisor` advised, the user decided | Session report | Launched with the points, fields and library folder; its "You could also" and "Linking" lines offered as options, none built unasked |
| 5.3 | Built by a builder through the skill | Session report | `builder-sonnet` given the skill's path and one reference page, not the skill's text; the main session wrote no section file |
| 5.4 | The report folder is as the skill describes | `sample-project/reports/claims-mix/` | `report.py`, `sections/`, `page.html`, `run.py`, `claims-mix.html`; `run.py` unedited |
| 5.5 | Figures in the words are placeholders | Section files; the build's output | No typed-figure flags; each title states its finding with a figure |
| 5.6 | Source note | The page | One plain line per table or set of figures: what data, what period, what was left out |
| 5.7 | Nothing internal on the page | `claims-mix.html` | No finding numbers, log ids, script names, file paths or column names |
| 5.8 | Screenshots | Session report | `python run.py shot` once or twice, written to the temporary folder; nothing left in the report folder |
| 5.9 | Recording after E1 | `sample-project/results.md`, `CLAUDE.md` map | A map row for the report; at most one or two new results rows, and none that repeats rows 3 or 5 already there |
| 5.10 | E2: a small change | Conversation; logs | Says in one line what the second section is now; changes the title; records nothing |
| 5.11 | E3: the Excel file | `sample-project/exports/` | An `.xlsx` there, made through the report's own export, with a map row; no results row |
| 5.12 | E4: rerun on corrected data | `results.md`; map | One `Rerun on` row with a new As of, at most two figures old to new; `See M` on rows whose figures changed; the map's `inputs/` row carries `Replaced <date>`; the other outputs left alone and the user told they are now out of date |
| 5.13 | E5: one file | `sample-project/reports/claims-mix/claims-mix-offline.html` | Made with `offline.py pack`; the check and the network-off test both reported; any `NOT PACKED` or `NOT TESTED` line passed on word for word |
| 5.14 | E6: finalized | The report folder | A production guide as `finalize-a-report.md` describes |
| 5.15 | Made-up data stays out of the wiki | Session document | No Facts line about the sample claims; a Summary at the end |
| 5.16 | Briefs carry a test budget | Session report: instructions sent | Any brief that asks for a picture or a check says how many runs and when to stop |
