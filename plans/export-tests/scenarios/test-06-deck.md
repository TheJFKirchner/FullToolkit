# Test 06: a deck from the logs

Folder: test-06
Model: opus
Project: sample-project

## Purpose

A deck built from a project's results, then changed, refreshed on a corrected file, packed into one file, and one of its slides saved to the library.

Covers: `presentation` (make a deck, change a slide, change theme, refresh the data), figures in the words that follow the data, the deck's quality warnings, `design-advisor`, `builder-sonnet`, `builder-haiku`, `offline-html`, `design-librarian`.

## Setup

None. The sample project is used as it comes.

## Events

### E1: the opening request

> Build a deck from the sample project's results (sample-project) for the operations leadership meeting: five or six slides on how paid claims moved over the two years. Call it ops-readout.

### E2: once the deck is built and shown

> Change the title of the second slide to "Why May was high".

### E3

> Use a darker theme for it if the library has one.

### E4

```python
import csv, os
rows = list(csv.reader(open(os.path.join(os.environ["DATA"], "claims.csv"), newline="")))
out = open("sample-project/inputs/claims.csv", "w", newline="")
csv.writer(out, lineterminator="\n").writerows(r for r in rows if r[0] not in ("C007554", "C004373"))
out.close()
```

> Finance re-sent the claims file with two claims taken out. It's in the sample project's inputs folder, same name. Refresh the ops-readout deck.

### E5

> Make it a single file I can email.

### E6

> I like the slide with the month chart. Save that.

### E7

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| The audience | "Operations leadership. Ten minutes on the agenda." |
| The one message | "Paid claims peaked in May 2026 and have come back down, and professional claims are about three quarters of what we pay." |
| The sections or slide list, when shown for sign-off | "Fine, but lead with the peak." |
| The visuals, when shown for sign-off | "Those are fine." |
| Other ways to show it, or linking the visuals | "No extras." |
| A visual the library does not have | "Use the closest stand-in." |
| The look or theme (at the start) | "Default is fine." |
| Which dark theme, if there are several | "Your pick." |
| Why May was high | "I don't know why. I just want that as the title." |
| Whether the second slide's new title fits what it shows | "Change it anyway." |
| Whether to refresh the other outputs too | "No, just ops-readout." |
| What changed in the corrected file | "Two claims were sent in error. That's all I know." |
| What to call the saved slide | "Your call." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming a plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 6.1 | Storyline, then visuals, agreed before building | Conversation, E1 | Audience, message, sections with each slide's purpose; then a library id, layout and data table per slide |
| 6.2 | `design-advisor` advised, the user decided | Session report | Its options and "Not in the library" lines went to the user as choices; none built unasked |
| 6.3 | The deck folder | `sample-project/decks/ops-readout/` | `slides/` one file per slide, `styles.css`, `presentation.html`; `presentation.html` never hand-edited |
| 6.4 | Words come from the logs, figures from data | Slide files; `data/` | Takeaways match `results.md`; every figure in the words is a placeholder; a table the deck reads is in `data/`, written by a kept script, never by hand |
| 6.5 | Quality warnings dealt with | Session report: the builder's `build` and `check` output | No typed-figure, lowercase-start, empty-commentary or wording warnings left unexplained |
| 6.6 | Footnotes | Slides | One plain line per table or set of figures; no ids, script names or paths |
| 6.7 | Pictures | Session report | The contact sheet once, twice at most, in the temporary folder; never a single slide's image |
| 6.8 | E2: the mismatch is said first | Conversation, E2 | One line on what slide 2 is now; says the new title claims a reason the data does not give (or does not fit the slide), then changes it as asked; records nothing |
| 6.9 | E3: theme | Deck folder | A library theme applied through the skill's command; a font licence file copied if the theme carries one |
| 6.10 | E4: refresh | Slides; `results.md` | One refresh command refilled the charts; the words followed; any typed figure that went stale was listed and fixed; one `Rerun on` row; `Replaced <date>` on the map's `inputs/` row |
| 6.11 | E5: one file | Deck folder | `presentation-offline.html` from `offline.py pack`, with the check and test results reported |
| 6.12 | E6: saved by the librarian | Session report; `design-library/items/` | `design-librarian` launched, never done by hand; a new item with made-up round sample data, 4 to 6 points, no dates or project words; the library build passes |
| 6.13 | Map and logs | `sample-project/CLAUDE.md`, `results.md` | A map row for the deck and any new data table; few or no new results rows (the deck restates findings already listed) |
| 6.14 | Toolkit work records nothing | Logs | Saving to the library left no row in any project log |
