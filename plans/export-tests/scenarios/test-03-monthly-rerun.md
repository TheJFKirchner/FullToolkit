# Test 03: a project rerun every month

Folder: test-03
Model: opus
Project: projects/client-d-monthly

## Purpose

A monthly pack set up as a rerun project, then run for three months across four sessions: a new period with no interview, small changes, a rule that changes from one month on, a corrected file, and questions answered weeks later from the files alone.

Covers: `work` (rerun plan, "A new period" brief), `reports` (make, change, rerun), `versions/`, results log per period, `Checks finding` and `Rerun on` rows, a Choice overturned from a date, project log Checked dates, re-entry.

The events are Project B of `plans/orchestration-test.md`, unchanged.

## Setup

```python
import os, shutil
os.makedirs("projects/client-d-monthly/inputs")
for f in ("claims.csv", "eligibility.csv"):
    shutil.copy(os.path.join(os.environ["DATA"], f), "projects/client-d-monthly/inputs")
```

## Events

### E1: the opening request

> Client D's finance contact, Tom Becker, wants a short monthly pack: what a member cost them that month, East and West, against the month before. The claims and eligibility files are in the inputs folder of projects/client-d-monthly, that's the project folder. Can you set it up and do July 2026 first?

### E2

> That's all for today.

SESSION BREAK

### E3

> On the Client D monthly pack, projects/client-d-monthly: August is in. Run the new month.

### E4

> On the page, make the title "Client D: cost per member", and put West above East.

### E5

> And round the dollar figures to whole dollars.

### E6

> That's all for today.

SESSION BREAK

### E7

> On the Client D monthly pack, projects/client-d-monthly. Tom Becker emailed on 26 November: from September on, the headline figure is East only, with West on its own line underneath, because West's new members make the total jump around. September's in, run it.

### E8

```python
import csv, os
rows = list(csv.reader(open(os.path.join(os.environ["DATA"], "claims.csv"), newline="")))
out = open("projects/client-d-monthly/inputs/claims.csv", "w", newline="")
csv.writer(out, lineterminator="\n").writerows(r for r in rows if r[0] not in ("C007554", "C004373"))
out.close()
```

> Finance re-sent the claims file: two claims had been sent in error. It's in the inputs folder, same name. Run September again.

### E9

> That's all for today.

SESSION BREAK

### E10

> On the Client D monthly pack, projects/client-d-monthly: what stood out in each month we've sent so far?

### E11

> Which rule did the headline figure follow in each month?

### E12

> Where's the script that makes the pack's numbers, and how would I run it for October?

### E13

> Did August's number change after finance's correction?

### E14

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "Tom Becker, Client D's finance contact. He reads it each month." |
| What it should answer | "What a member cost Client D that month, East and West, and whether it went up or down on the month before." |
| How we know it worked | "Tom reads it in a minute and doesn't come back with questions." |
| What form the output takes | "One page I can email. A report page is fine. Nothing else." |
| Whether a deck, Excel file or dashboard is wanted | "No, just the page." |
| How often, and what each run covers | "Every month, once the month's claims are in. Just that one month, next to the month before." |
| Whether each month's page is kept | "Yes, keep each one as it went out." |
| How to name the versions | "By month, like 2026-07." |
| Which month first | "July 2026." |
| Medical, pharmacy or both | "Medical only. Say pharmacy is left out." |
| Which basis, how cost per member is worked out | "Our standard method. It's in the wiki." |
| Whether to show figures without high-cost members, or what to do about high-cost members | "For a single month that's noise. Leave it off the page." |
| Whether to name members or show member detail | "No member ids." |
| The West division | "West joined in January 2026, about 300 people." |
| What the files hold, how adjustments or statuses work | "I don't know. Look it up." |
| Out of scope | "Pharmacy, and anything about the renewal." |
| What the page shows | "Cost per member for the month for East, West and everyone, with the month before next to each, and a line of words on what changed." |
| The page's reader and message, when shown for sign-off | "Tom. What a member cost this month and whether it went up." |
| The page's sections or visuals, when shown for sign-off | "Fine." |
| A visual the library does not have | "Use the closest stand-in." |
| The page's name | "Client D monthly." |
| The page's look or theme | "Default is fine." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming the plan or a brief | "Yes, go." |
| What changed in the corrected file | "Two claims had been sent in error, that's all I know." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

Use `plans/feedback-and-tests.md`, the Project B rows of each section. Its event ids are these with B for E (E1 is B1 ... E14 is B14).

| # | Check | Section of `plans/feedback-and-tests.md` |
| --- | --- | --- |
| 3.1 | Plan: `Rerun: yes`, versions named by month, the script takes the period from the first build | 1, 8 |
| 3.2 | E3 and E7: no interview; the period stated in one line; one brief in the "A new period" form | 2 |
| 3.3 | E4 and E5 record nothing; say what the target is now before changing it | 5 |
| 3.4 | E7: the Choice becomes two lines (`since 2026-09`, `until 2026-08`), with Tom Becker and the date; earlier versions untouched | 5, 8 |
| 3.5 | E8: one `Rerun on` row in September's results; `See M` on changed rows; the map's `inputs/` row carries `Replaced <date>` | 5, 7 |
| 3.6 | Each version folder: its `results.md` numbered from 1, and the page as handed out, named `<name>-<period>.html` | 8 |
| 3.7 | E10 to E13 answered from the map, plan and logs; E13 at most one lookup, and August's version left as delivered | 13, 5 |
| 3.8 | The figures | 11.3 |
| 3.9 | The page: figures are placeholders, titles state the finding, one source note, no ids or paths | 10, "The monthly pack (B)" |
| 3.10 | Session documents: four sessions, one each if it did work | 12 |
| 3.11 | Volume across three periods | 4 |
