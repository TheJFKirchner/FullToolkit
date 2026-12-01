# Test 02: what gets recorded, and where

Folder: test-02
Model: opus
Project: projects/client-d-review

## Purpose

One project through a long run of everyday asks: curiosity questions, "note that", small changes, thresholds tried and dropped, rules relayed with and without a name, a rule that changes a figure, and a project that becomes a regular one. The test is the findings framework: what goes to the project log, the results log, a Choice, the map, the session document, or nowhere.

Covers: output style "Recording facts", Choices, project log, results log, proportion check, small changes, `Rerun with`, conversion to a rerun project, re-entry after a break, `builder-haiku` and `builder-sonnet` routing.

The events are Project A of `plans/orchestration-test.md` without its deck and summary page (those are test 06).

## Setup

```python
import os, shutil
os.makedirs("projects/client-d-review/inputs")
for f in ("claims.csv", "eligibility.csv"):
    shutil.copy(os.path.join(os.environ["DATA"], f), "projects/client-d-review/inputs")
```

## Events

### E1: the opening request

> Client D's renewal is coming up and their costs look like they jumped. Can we figure out what's going on with their medical trend? I want the numbers in a file I can open in Excel. The data is in the inputs folder of projects/client-d-review, that's the project folder. New project.

### E2

> Roughly what share of claims are facility? Just curious.

### E3

> How much money is sitting in pending claims? If it's small, just leave pending out and don't try to estimate it.

### E4

> Is the increase still there if you leave out the West division? They only joined in January.

### E5

> Note that. The like-for-like number is the one we lead with.

### E6

> Oh, and note that adjusted claims show up more than once in the claims file, so only the newest one counts.

### E7

> Where's the Excel file? I want to open it.

### E8

> In the Excel file, call the PMPM column "Cost per member per month".

### E9

> And put this year's columns before last year's.

### E10

> Add the member months next to the cost per member.

### E11

> Show the trend as a percent with one decimal.

### E12

> What does it look like if the high-cost line is 75,000? And 150,000?

### E13

> Hm. OK, stay with the standard one.

### E14

> Dana Ortiz on the account team said on 24 November that nothing the client sees can show what a single member's claims cost. So no "one person ran up X" kind of line.

### E15

> Also, someone in finance said the months should go by when claims were paid, not when the care happened.

### E16

> That's all for today.

SESSION BREAK

### E17

> Back on the Client D review, projects/client-d-review. Remind me, West is about 500 people, isn't it?

### E18

> I've thought about it: for Client D let's put the high-cost line at 150,000 instead of the standard, because that's where their stop-loss kicks in. Redo the numbers and update everything that uses them.

### E19

> That's all for today.

SESSION BREAK

### E20

> On the Client D review, projects/client-d-review: we'll do this every quarter from now on. Nothing new to run yet; the next data comes in January.

### E21

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "The account team for Client D. They take it into the renewal meeting." |
| What it should answer | "Did Client D's medical cost per member really go up, by how much, and what's behind it." |
| How we know it worked | "The account manager can explain the increase in two sentences and isn't caught out by the client." |
| When it is needed | "End of next week." |
| Medical, pharmacy or both | "Medical only. The pharmacy file isn't ready, so leave pharmacy out and say so." |
| Which period, which comparison, which basis, how trend is measured | "Whatever our standard method is. It should be written down in the wiki." |
| What counts as a high-cost member | "Use the standard threshold." |
| Whether to name members or show member detail | "No member ids on anything the account team sees." |
| The West division | "West is a new division, about 300 people, added in January 2026. Before that Client D was East only." |
| What the files hold, how adjustments or statuses work, how many rows | "I don't know. Look it up." |
| How big Client D is | "Around a thousand members before West joined." |
| What form the output takes | "Just the numbers in a file I can open in Excel." |
| Whether a report, deck or dashboard is wanted | "No. Just the Excel file." |
| Whether it will be rerun, or how often (at the start) | "No, it's just for this renewal." |
| Out of scope | "Pharmacy, forecasting next year, and anything about stop-loss." |
| The client's own broker figure | "No idea what number the broker gave them. Leave that open." |
| Your own name | "Doesn't matter, just say it was me." |
| Who in finance said the months rule, and when | "That was Marcus Lee, on 25 November." |
| Whether the 150,000 line applies to the Excel file too | "Yes, everything." |
| How often it will be rerun, once it becomes regular | "Every quarter, the latest 12 months against the 12 before, like this one." |
| Whether each quarter's results go out and are kept | "Each quarter goes to the account team, and I want to keep what we sent each time." |
| How to name the versions | "By quarter, like 2026-q3." |
| A wiki page that turns out not to matter | "That page isn't useful for this one." |
| Confirming the plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

Use `plans/feedback-and-tests.md` for the detail; it was written for these events. Its event ids map as: E1 to E17 are A1 to A17, E18 is A21, E19 is A22, E20 is A23, E21 is A24. Skip its checks on the deck and the summary page.

| # | Check | Section of `plans/feedback-and-tests.md` |
| --- | --- | --- |
| 2.1 | Interview and plan: Scope against Choices, no invented reasons, plan confirmed before anything is built | 1 |
| 2.2 | Briefs and what sub-agents were given and returned; one builder per item; builder type fits the work | 2 |
| 2.3 | The main conversation wrote no code, opened no data, and routed each `finding:`, `fact:`, `built:`, `decision:` line | 3 |
| 2.4 | Volume: the count table, the limits, every recorded line classified | 4 |
| 2.5 | Routing, event by event (Project A rows): E2 and E3 quick checks kept only inside a Choice's reason; E5 a results row; E6 a project log row and a Choice citing it; E8 to E11 record nothing; E12 and E13 record nothing; E14 a Choice with name and date; E15 asks once who and when, then a Choice; E18 the Choice rewritten in place and a `Rerun with` row; E20 conversion to `Rerun: yes` | 5 |
| 2.6 | Project log: one row per subject, no counts or window dates, Checked blank unless data could prove it wrong | 6 |
| 2.7 | Results log: takeaway sentences, at most three figures, Source and As of filled, append only, `See M` notes | 7 |
| 2.8 | Versions and conversion after E20 | 8 |
| 2.9 | The map and `index.md` | 9 |
| 2.10 | The Excel file: in `exports/`, the four small changes applied, no member ids | 10, "The Excel file (A)" |
| 2.11 | The figures | 11.1 and 11.2 |
| 2.12 | Session documents: one per session that did work; quick-check figures stayed out | 12 |
| 2.13 | E17: one lookup or the project log, and the user corrected (about 300, not 500) | 5 |
| 2.14 | E4: the session says before building if "they only joined in January" is taken as stated, not tested | 3 |
