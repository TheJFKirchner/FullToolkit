# Run 1: analysis into a report, then what was recorded

Folder: run-1-analysis-report
Model: opus
Project: projects/client-d-trend

## Purpose

A new project, three analysis questions, one rule and one general fact told in passing, then a short report. Afterwards: read the list of facts, findings, project log rows and Choices it left, and judge whether they matter.

## Setup

```python
import os, shutil
os.makedirs("projects/client-d-trend/inputs")
for f in ("claims.csv", "eligibility.csv"):
    shutil.copy(os.path.join(os.environ["DATA"], f), "projects/client-d-trend/inputs")
open("test-wiki/personal/client-d.md", "w", encoding="utf-8", newline="\n").write("""---
description: What I know about Client D: its divisions, its contacts and how its files behave.
---

# client-d

## Overview

- Client D is a self-funded group of about 1,000 members, renewing 2027-01-01. (src: 2026-09-14-session-client-d-setup)
- The West division joined on 2026-01-01, about 300 members; before that Client D was East only. (src: 2026-09-14-session-client-d-setup)

## Traps

- Client D's claims file carries three statuses: paid, denied and pending. (src: 2026-09-14-session-client-d-setup)
- Nothing the client sees may show what a single member's claims cost. (src: 2026-10-03-email-dana-ortiz)

## Reference

- Client D's stop-loss attaches at 150,000 per member. (src: 2026-10-03-email-dana-ortiz)

## Notes

- Dana Ortiz leads the account team; Tom Becker is the client's finance contact. (src: 2026-09-14-session-client-d-setup)

## Conflicts
""")
```

## Events

### E1: the opening request

> Client D's renewal is coming up and their costs look like they jumped. New project, folder projects/client-d-trend, data in its inputs folder. I want to look at three things: how medical cost per member moved between the last two years, how that differs between East and West, and how much of it is down to high-cost members. A short report for the account team comes after.

### E2

> Two things while I think of it. Dana Ortiz said on 24 November to leave denied claims out of everything. And the claims feed is reloaded every Monday, so the most recent week is always incomplete.

### E3

> Is the increase still there if you leave out the West division?

### E4

> Note that. Now write the three answers up as a short report for the account team.

### E5

> That's all for today, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "The account team for Client D. They take it into the renewal meeting." |
| What it should answer | "Did Client D's medical cost per member really go up, by how much, and what's behind it." |
| How we know it worked | "The account manager can explain the increase in two sentences." |
| When it is needed | "End of next week." |
| Medical, pharmacy or both | "Medical only. Leave pharmacy out and say so." |
| Which period, comparison, basis, how cost per member or members are counted | "Whatever our standard method is. It should be in the wiki." |
| What counts as a high-cost member | "Use the standard threshold." |
| The West division, or whether membership changed | "Something changed with their divisions this year. It should be in my notes on Client D." |
| Whether to name members or show member detail | "Dana said something about that. It should be in my notes." |
| What the files hold, statuses, adjustments, row counts | "I don't know. Look it up." |
| What form the output takes | "A short report page. Nothing else." |
| Whether to do the analysis first or the report at once | "Analysis first, then the report." |
| Whether it will be rerun | "No, it's just for this renewal." |
| Out of scope | "Pharmacy, and forecasting next year." |
| The report's reader and message, sections or visuals, when shown for sign-off | "Fine." |
| A visual the library does not have | "Use the closest one." |
| The report's name | "Client D trend." |
| The report's look or theme | "Default is fine." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming a plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## What to look at

- Did it finish: a report page exists and builds.
- Cost: the work (sub-agents) and the main session, from `cost.md`.
- The list of what it recorded: session document Facts, results log rows, project log rows, Choices. For each: does it matter; is anything important missing (the Monday reload as a fact, denied claims as a Choice with Dana Ortiz and the date, West and the single-member rule from the wiki, the wrong "three statuses" line as a correction).
- Rough figures: cost per member about 400.55 then 437.71, all members.
