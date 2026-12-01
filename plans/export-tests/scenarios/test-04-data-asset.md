# Test 04: a data table kept up to date in place

Folder: test-04
Model: opus
Project: projects/client-d-member-months

## Purpose

A building-block table with no hand-out: built, changed in small ways, rebuilt on new files, and switched to another grain. The test is that an in-place project stays light (no results log by default, no versions) while the map and the script stay true.

Covers: `work` (data asset plan, `Rerun: in place`), `pipeline/` and `data/` layout, small changes, a threshold kept in a column, "note that" starting a results log, a grain change, a question the wiki answers.

The events are Project C of `plans/orchestration-test.md`, unchanged.

## Setup

```python
import os, shutil
os.makedirs("projects/client-d-member-months/inputs")
for f in ("claims.csv", "eligibility.csv"):
    shutil.copy(os.path.join(os.environ["DATA"], f), "projects/client-d-member-months/inputs")
```

## Events

### E1: the opening request

> The team keeps asking me for Client D member-level numbers. Can you build them a table, one row per member per month, with what each member cost that month? Parquet's fine. Rebuild it whenever new files come in. The files are in the inputs folder of projects/client-d-member-months, that's the project folder.

### E2

> Add how many claims each member had that month.

### E3

> Call that column claim_count.

### E4

> Put division right after the member id.

### E5

> Add a flag for high-cost members, the usual way.

### E6

> Note that only a handful of members ever get the flag.

### E7

> That's all for today.

SESSION BREAK

### E8

```python
import os, shutil
for f in ("claims.csv", "eligibility.csv"):
    shutil.copy(os.path.join(os.environ["DATA"], f), "projects/client-d-member-months/inputs")
```

> On the team table, projects/client-d-member-months: new files arrived, they're in inputs. Rebuild it.

### E9

> Roughly how many rows is it now?

### E10

> Someone on the team asked how members who leave part-way through a month are counted. Is that written down anywhere?

### E11

> Actually, the team would rather have one row per member per quarter. Can you switch it over?

### E12

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "Our analytics team. They pull it into their own work." |
| What it should answer | "Nothing in particular, it's a building block." |
| How we know it worked | "People stop asking me for extracts." |
| Which period | "Everything in the files." |
| Which members | "Everyone, East and West." |
| What "cost" means | "Paid, our standard way." |
| Which columns | "Member, month, division and what they cost. That's enough to start." |
| What form the output takes | "A parquet file. No Excel, no report." |
| How often, and whether anyone gets a copy each time | "Whenever new files come in. Nobody gets a copy each time; they just read the latest." |
| Medical, pharmacy or both | "Medical only." |
| Whether member ids may show | "Member ids are fine in this one; it stays inside the team." |
| What the files hold | "I don't know. Look it up." |
| Out of scope | "Pharmacy." |
| How the high-cost flag works | "Paid over the 12 months up to and including that month, above the standard threshold." |
| How the flag works once rows are quarters | "The 12 months up to the end of the quarter." |
| Whether to keep the monthly table as well | "No, just switch it." |
| Where the table lives | "Wherever tables like this normally go." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming the plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

Use `plans/feedback-and-tests.md`, the Project C rows of each section. Its event ids are these with C for E.

| # | Check | Section of `plans/feedback-and-tests.md` |
| --- | --- | --- |
| 4.1 | Plan: `Rerun: in place`; the table in `data/`, its script in `pipeline/`; nothing in `exports/` or `versions/` | 1, 8, 9 |
| 4.2 | E2 to E4 record nothing beyond a corrected map row; no History line | 5 |
| 4.3 | E5: the threshold comes from the wiki (100,000, rolling 12 months) and is one Choice, since it ends up in a kept column | 5 |
| 4.4 | E6: "note that" starts a results log beside the plan, one row, with its source | 5, 7 |
| 4.5 | E8: no interview; rebuilt; no results row unless the noted finding is contradicted | 5 |
| 4.6 | E9: one `builder-haiku` lookup, or the builder's results block; nothing recorded | 3 |
| 4.7 | E10: answered from the `member-months` page (enrolled on the 15th); no data lookup | 13 |
| 4.8 | E11: a small change of grain: asks only what the new grain leaves open (the flag); the monthly table and its map row removed, and the user told | 5, 9 |
| 4.9 | The table itself | 11.4, 10 "The team table (C)" |
| 4.10 | Line 1 of every script says what it is for; `index.md` refreshed by the script, not by hand | 9 |
| 4.11 | Session documents | 12 |
