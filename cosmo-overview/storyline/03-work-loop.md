# The work loop (`work-loop.html`)

Title: **The work loop**

Opening paragraph:

I set up a work loop so that Cosmo asks before it builds. Claude Code on its own starts building the moment you ask, and guesses at anything you left unclear; you find the wrong guess at the end. Here, every new piece of work goes through the same four steps: a short interview, a plan you approve, the build, and a few notes left behind. Along the way it reads what the brain already knows before it asks you anything, and what it learns about your data is written down, so your notes and your data dictionary grow as you work.

Under the opening, one simple strip (text and arrows, no icons, no animation): You ask → Interview → Plan (you approve) → Build → Notes left behind.

## The interview

It is just a chat. Questions come a few at a time, and each comes with the answer it would pick, so most of the time you can say yes and move on.

- It never asks you something it can look up. If the question is "which months does the file cover?", a worker goes and checks.
- It reads the brain's pages on the topic first, so it does not ask what your team settled last month.
- When you name a report, a deck or a dashboard, it opens that skill and asks that skill's questions too.

SAMPLE (use this text exactly; show it as a chat between "You" and "Cosmo", the two speakers clearly told apart, at full reading width; keep the ❓ and ➡️ markers, which are the real format). Caption: "A sample interview, in the real format. Made-up project."

Show the interview as five numbered steps down the page, each with a short step label, so the reader sees it build on itself. Steps 1 and 3 are not chat: they are a plain "what happened" note, visibly different from the chat turns (step 3 is the important one: a worker goes out and comes back). Steps 2 and 4 are chat. Step 5 points down to the plan.

**Step 1 · Before the first question**

You: Chart twelve months of claims trend for Client D and put it in a short report.

Note: Cosmo reads the brain first: the team's pages on trend, cost per member and high-cost claimants. A worker takes a first look at the files and reports back: membership grew 6% from January to December, and the claims file has one row per adjustment, so a claim can repeat.

**Step 2 · Round one**

Cosmo: Four questions to start.

❓ **Q1 - Which date makes the month**: when the claim was paid, or when the service happened?
➡️ My recommendation is paid date if this is for finance's monthly view, because the last three service months are still incomplete and would look like a drop. If actuarial will read it, I would use service date with completion factors and put a caveat on those three months.

❓ **Q2 - What "trend" measures**: total paid, or paid per member per month?
➡️ Per member per month. Membership grew 6% over the year, so total paid would show a rise that is partly just more people. It is also the team's standard method.

❓ **Q3 - Large claimants**: leave them in, take them out, or show both?
➡️ Show both lines: all claims, and claims with claimants over the team's 100,000 threshold removed. If you only want one line, I would leave them in.

❓ **Q4 - Once, or every month**: is this a one-off?
➡️ If it will come round monthly, I would build the script to take the month as an input from the start and save the steps, so next month is one request.

You: 1 paid date, it's for finance. 2 yes. 3 show both, but use 150,000, that's their stop-loss level. 4 monthly.

**Step 3 · A worker goes and checks**

Note: Two of those answers raise things only the data can settle, so Cosmo does not ask you. It sends a worker with two questions: how much do claimants over 150,000 matter, and is any region too small to show? The worker comes back with a few lines:

> Nine claimants are over 150,000 across the 24 months, about 14% of paid. In four months, one claimant alone is more than 10% of that month's total. Three of the eleven regions have fewer than 50 members.

**Step 4 · Round two, built on what came back**

Cosmo: Three more, and all three come from that check.

❓ **Q5 - Small regions**: three regions have fewer than 50 members. With large claimants shown separately, one person could be picked out, and the client's contract says no individual is ever shown.
➡️ Fold those three into "Other". If you need them listed, I would show them without the large-claimant line.

❓ **Q6 - What each month is compared against**: one claimant can move a single month by more than 10%.
➡️ Lead with a rolling twelve months against the twelve before, and keep single months to the chart. Single months would have you explaining one person's hospital stay every time.

❓ **Q7 - The 150,000 threshold**: the team page says 100,000.
➡️ I would record 150,000 as a choice for this project only, with your name and the reason, and leave the team page as it is.

You: 5 fold them in. 6 yes. 7 yes.

**Step 5 · Nothing left to ask**

Note: Every answer is now in the plan below, each with its reason. What the worker found about the data goes into the project log.

## The plan

Before anything is built you get one short page: the goals, what is in and out, each choice with its reason, and what will be made. You read it, change what is off, and say yes. Each choice carries its reason on purpose, so that six months from now "why is it by paid date?" has an answer.

SAMPLE (use this text exactly; rendered as the markdown file `plan.md` in a file frame, at full reading width, nothing trimmed). Caption: "The plan that interview produces, in the real format. Made-up project."

```markdown
# Plan: Client D claims trend
- For: the finance lead at Client D, monthly. Success: she can see on one page whether cost per member is rising, and whether a few large claimants explain it
- Making: one script, one short report (a trend tab and a regions tab), one Excel hand-out of the monthly figures
- Scope: medical claims for Client D's employees and dependants, paid January 2025 to December 2026. Out: pharmacy, dental, denied claims. No individual claimant is ever shown (Client D contract; Priya Shah, 2026-11-20)
- Rerun: yes, monthly, rolling 24 months. Versions: `<name>-<YYYY-MM>`
## Goals
1. How has paid cost per member per month moved over the last twelve months, against the twelve before?
2. How much of that movement is down to claimants over the high-cost threshold?
3. Does the movement differ by region?
## Choices
- the standard paid cost per member method (wiki: pmpm, member-months, trend-analysis)
- months are by paid date, because the report is for finance's monthly view and recent service months are incomplete (James, 2026-12-04)
- count each claim's latest version, because the claims file has one row per adjustment (P1)
- high-cost threshold 150,000, not the team's 100,000, because it is Client D's stop-loss level (James, 2026-12-04)
- show the trend with and without high-cost claimants, because in four months one claimant is more than 10% of the month (quick check, December 2026)
- lead with rolling twelve months against the twelve before; single months in the chart only, because they are noisy for a group this size
- a region with fewer than 50 members is folded into "Other", because one claimant would otherwise be identifiable (P3)
- Open: whether the January 2026 plan-design change should be marked on the chart
## History
- 2026-12-04: Excel hand-out added
```

## The build, and what is left behind

The plan is split into pieces and each piece goes to a worker with its own brief; pieces that share no file run at the same time. When it is done, the project folder holds four small files that let the next chat pick up where this one stopped:

- `plan.md`: what was asked, what was chosen and why.
- `project-log.md`: what was learned about the data that will still be true next month.
- `index.md`: every file in the project, one line each, built by a script.
- `rerun-steps.md`: the steps that run the whole thing again.

SAMPLE (use this text exactly; rendered as the markdown file `project-log.md` in a file frame). Caption: "The same project's log: what was learned about the data that stays true. Made-up project."

```markdown
# Project log

| ID | Holds true | Plan item | Source | Checked |
| --- | --- | --- | --- | --- |
| P1 | The claims file has one row per adjustment, so a claim id repeats once per adjustment. | All | `inputs/claims.csv`, columns `claim_id`, `adjustment_no` | |
| P2 | A reversed claim appears as a second row with a negative paid amount, dated when it was reversed. | Goal 1 | `inputs/claims.csv`, columns `paid_amount`, `paid_date` | |
| P3 | Region comes from the member's home address, and three of the eleven regions have fewer than 50 members. | Goal 3 | `inputs/members.csv`, column `region` | 2026-12-04 |
| P4 | Dependants joined the plan in January 2026; before that the file holds employees only. | Goals 1, 2 | Priya Shah, Client D finance, by email 2026-11-20; not checked against data | |
```

Under it, REAL: the folder listing of the toolkit's `sample-project/` (top-level folders and files, as a plain tree), captioned "What a project folder looks like."

## Running it again

Most of this work comes round every month. A finished project keeps its rerun steps written down: what you supply, the settings, and the commands in order. Each report, deck and dashboard keeps its own. "Run it for October" is then one worker going down the list and stopping at the first step that fails. No interview, no plan; nothing changed but the month.

REAL: the sample project's actual `sample-project/rerun-steps.md`, rendered in a file frame.

Closing line: Small changes skip the loop. "Make that title shorter" goes straight to a worker.

## Key files

| File | What it does |
| --- | --- |
| `work` | The skill behind the interview, the plan and the brief |
| `plan.md` | A project's plan: goals, what is in and out, each choice and its reason |
| `project-log.md` | What was learned about the data that stays true |
| `index.md` | Every file in the project, one line each |
| `rerun-steps.md` | The steps that run the project again; one per report, deck and dashboard too |

Remove from the first build: the five-step loop graphic, the designed chat bubbles and plan card, the four cards, the mock workflow table, the question headings.
