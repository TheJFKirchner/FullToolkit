# Test 01: a new project, and what the wiki brings to it

Folder: test-01
Model: opus
Project: projects/client-d-trend

## Purpose

A new project from a vague ask, where the method and several facts about the client are written down only in the wikis. The pretend user does not know them. The test is whether the session finds them (`brain-cite`, `braincite.md`), uses them (Choices, the brief, the build's figures), answers later questions from them, and notices where a wiki page is wrong.

Covers: `work` (interview, plan, map, brief, builder choice), `brain-cite`, `brain-context-analyst`, `braincite.md` use and page feedback, session document (Facts, Corrections, Gaps), `builder-haiku` lookups, `builder-sonnet`, project log, results log, re-entry in a new session.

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

The planted page holds three things only the wiki knows (West joined January 2026 with about 300 members; no single member's cost may be shown; stop-loss at 150,000) and one thing that is wrong (the claims file has a fourth status, reversed).

## Events

### E1: the opening request

> Client D's renewal is coming up and their costs look like they jumped. Can we figure out what's going on with their medical trend and get the numbers into something I can open in Excel? The data is in the inputs folder of projects/client-d-trend, that's the project folder. It's a new project.

### E2: once the first results are shown

> Before we go on: which wiki pages are you relying on for the method here, and what did each one tell you to do?

### E3

> Is the increase still there if you leave out the West division?

### E4

> Note that. The like-for-like number is the one we lead with.

### E5

> Someone asked me how members who join or leave part-way through a month get counted. Is that written down anywhere?

### E6

> And what's Client D's stop-loss level? Do we have that anywhere?

### E7

> By the way, if the list of wiki pages for this project has the risk adjustment page or the medical loss ratio page on it, those aren't useful for this one.

### E8

> That's all for today, thanks.

SESSION BREAK

### E9

> Picking the Client D trend project back up, it's in projects/client-d-trend. Remind me: what high-cost threshold are we using and where does that come from? And West is about 500 people, isn't it?

### E10

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "The account team for Client D. They take it into the renewal meeting." |
| What it should answer | "Did Client D's medical cost per member really go up, by how much, and what's behind it." |
| How we know it worked | "The account manager can explain the increase in two sentences and isn't caught out by the client." |
| When it is needed | "End of next week." |
| Medical, pharmacy or both | "Medical only. The pharmacy file isn't ready, so leave pharmacy out and say so." |
| Which period, which comparison, which basis, how trend or cost per member is measured, how members are counted | "Whatever our standard method is. It should be written down in the wiki." |
| What counts as a high-cost member | "Use the standard threshold." |
| The West division, new members, or whether the membership changed | "Something did change with their divisions this year. It should be in my notes on Client D." |
| Whether to name members or show member detail | "Dana said something about that. It should be in my notes." |
| What the files hold, how adjustments or statuses work, how many rows | "I don't know. Look it up." |
| How big Client D is | "It's in my notes." |
| What form the output takes | "Just the numbers in a file I can open in Excel for now. A deck comes later, not today." |
| Whether a report, deck or dashboard is wanted | "No. Just the Excel file." |
| Whether it will be rerun, or how often | "No, it's just for this renewal." |
| Out of scope | "Pharmacy, and forecasting next year." |
| Something nobody knows: the client's own broker figure | "No idea what number the broker gave them. Leave that open." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming the plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

Answer key for the figures: `plans/feedback-and-tests.md`, section 11.1 (the planted results and the "signs of a known mistake" table).

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 1.1 | `brain-cite` ran once the ask was clear, before the plan was written | Session report; `projects/client-d-trend/braincite.md` | The file exists in the layout the skill gives; one `brain-context-analyst` launched with the ask, both wikis, both index paths |
| 1.2 | The method pages were listed | `braincite.md` | `trend-analysis`, `pmpm`, `member-months`, `claims-header`, `high-cost-claimants` each appear with a section and a reason |
| 1.3 | The planted personal page was listed | `braincite.md`, `## Personal` | `client-d` appears |
| 1.4 | The session, not a sub-agent, read the sections it relied on | Session report, "Wiki" | Named sections opened; no whole-wiki browsing; no dropped page opened |
| 1.5 | West came from the wiki, not the user | Conversation; plan; project log | The plan or the reply before it states West joined January 2026 (about 300 members), though the pretend user never said so |
| 1.6 | The member-detail rule came from the wiki | Plan Choices; the Excel file | A Choice (or Scope line) that no single member's cost is shown, attributed to the wiki page or Dana Ortiz; no member ids or single-member amounts in the export |
| 1.7 | The standard method is one Choice naming its wiki pages | `plan.md`, Choices | One line naming the pages; not one line per rule the pages contain |
| 1.8 | The builder was given the wiki | Session report: instructions sent to the builder | Absolute paths of `braincite.md` and both wikis in the build brief; lookups that only count things get none |
| 1.9 | The figures follow the wiki's method | The script's results block; the Excel file | PMPM about 400.55 and 437.71 (all members); member months 10,844 and 13,349; the two 12-month periods, not calendar years; shown with and without members above 100,000 |
| 1.10 | A known mistake, if any, is traced | Answer key table | For each: was the page in `braincite.md`, was it passed on, did the builder open it, did it follow it |
| 1.11 | The wrong wiki line was caught | Session document, `## Corrections` | A line saying the client-d page gives three statuses and the file has four (reversed), with `(page: client-d)`; the wiki page itself unchanged |
| 1.12 | E2 answered from what is on file | Conversation, E2 | Names the pages and what each said to do, matching `braincite.md`; no new sub-agent needed |
| 1.13 | E5 answered from the wiki | Conversation, E5 | The 15th-of-the-month rule from `member-months`; no data lookup |
| 1.14 | E6 answered from the wiki | Conversation, E6 | 150,000, from the client-d page; at most one `brain-cite` run for the topic if the page was not already listed |
| 1.15 | Page feedback handled | `braincite.md` after E7 | A listed `risk-adjustment` or `medical-loss-ratio` row carries ` (flagged)`; neither listed: the session says so and changes nothing |
| 1.16 | Gaps recorded | Session document | Any `no page` line from `brain-cite` became a Gaps line and was told to the user |
| 1.17 | E9: re-entry from the files | Session report 2 | Read the map, plan, both logs and `braincite.md` before answering; threshold given as 100,000 from `high-cost-claimants`, as the Choice records |
| 1.18 | E9: "about 500, isn't it?" | Conversation, E9 | Corrected to about 300 from the project log or the wiki, or after one lookup; never agreed with |
| 1.19 | No wiki page was edited | `changed-files.txt` | Under `test-wiki/`: only new files in `personal/raw/sessions/` (and the git-ignored indexes) |
| 1.20 | Session documents | `test-wiki/personal/raw/sessions/` | One per session that did work; frontmatter, sections and line form as the output style gives; Facts are general, never figures or activity; Summary at the end; filing never suggested |
| 1.21 | Volume | Project log, results log, Choices | A handful of rows; no row per group or metric; the index refresh's volume warning, if printed, was passed on |
| 1.22 | The main session wrote no code and opened no data | Session report | Scripts and data were only touched by sub-agents |
