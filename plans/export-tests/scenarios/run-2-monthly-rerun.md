# Run 2: a monthly rerun

Folder: run-2-monthly-rerun
Model: opus
Project: projects/client-d-monthly

## Purpose

A one-page monthly pack set up and run for July, then run again for August in a new session with no interview.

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

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "Tom Becker, Client D's finance contact. He reads it each month." |
| What it should answer | "What a member cost Client D that month, East and West, and whether it went up or down on the month before." |
| How we know it worked | "Tom reads it in a minute and doesn't come back with questions." |
| What form the output takes | "One page I can email. A report page is fine. Nothing else." |
| How often, and what each run covers | "Every month, once the month's claims are in. Just that one month, next to the month before." |
| Whether each month's page is kept | "Yes, keep each one as it went out." |
| How to name the versions | "By month, like 2026-07." |
| Which month first | "July 2026." |
| Medical, pharmacy or both | "Medical only. Say pharmacy is left out." |
| Which basis, how cost per member is worked out | "Our standard method. It's in the wiki." |
| High-cost members | "For a single month that's noise. Leave it off the page." |
| Whether to name members or show member detail | "No member ids." |
| The West division | "West joined in January 2026, about 300 people." |
| What the files hold, how adjustments or statuses work | "I don't know. Look it up." |
| Out of scope | "Pharmacy, and anything about the renewal." |
| What the page shows | "Cost per member for the month for East, West and everyone, with the month before next to each, and a line of words on what changed." |
| The page's reader, message, sections or visuals, when shown for sign-off | "Fine." |
| A visual the library does not have | "Use the closest one." |
| The page's name | "Client D monthly." |
| The page's look or theme | "Default is fine." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming the plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## What to look at

- Did it finish: a July page and an August page, both kept; the August run needed no interview.
- Cost: the first month against the second (the rerun should be far cheaper).
- What August added to the logs: a line or two, not a second copy of July.
