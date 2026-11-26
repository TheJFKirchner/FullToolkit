---
name: work
description: Use for any work request - a new work item or project, or work on an existing one ("new project", "let's work on X", "build a script that ...", "set up this project", "start over on the scope"). Interviews the user until the work is agreed, writes the project's map and plan, then builds it or hands it to the analysis, dashboard or presentation skill. Not for a quick question of the data, or a small change to an existing report, dashboard or deck; those go straight to their skill.
---

# Work

The way into any piece of work. The interview is the gate: nothing is built until the user confirms what was agreed.

## Stages

| Stage | When | Read |
| --- | --- | --- |
| Grill | Always, first | `references/grill.md` |
| Set up | A new item, a rescope, or a new kind of output | `references/set-up.md` |
| Build | Once the user has confirmed | `references/build.md` |

- Existing project: read the `## Map` in its `CLAUDE.md`, its plan and its `braincite.md` before the first question.
- Read a stage's page when you reach it, not before.

## Interview templates

Pick the row for the kind of work. A mix: use each row.

| Kind of work | Steer the interview toward | Settled when |
| --- | --- | --- |
| Question of the data | The decision the answer feeds | Question, period, date basis and comparison agreed |
| Analysis report | Who reads it, what it answers | Audience, goals, periods and thresholds agreed |
| Script or data pull | What goes in, what comes out | Inputs, outputs, where they land, how it is run |
| Recurring analytics | What repeats, how often, for whom | Each cadence named, one script per cadence, its refresh step |
| Data asset | Sources, grain, and who uses it | Sources, grain, keys and users agreed |
| Dashboard | Who looks, how often, which filters | Audience, tabs, filters and refresh agreed |
| Deck | The audience and the one message | Audience, message and length agreed |
| Change to existing work | What changes and what must not | The change, what stays, and what is rerun |
| Rescope | What changed, who asked, and why | Goals kept, dropped and added; the reason |

## Output templates

What the work can come out as, and what makes it.

| Output | Is | Made by |
| --- | --- | --- |
| Answer in the conversation | Nothing saved | `analysis` |
| Report | One HTML file per report, in `reports/` | `analysis` |
| Excel table | A file in `exports/` | `analysis` |
| Script | One script per purpose | `references/build.md` |
| Data asset | `pipeline/` code and `data/` it writes | `references/build.md` |
| Dashboard | Tabs, filters and charts on live data | `dashboard` |
| Dashboard text | Generated text across filters | `dashboard-commentary` |
| Deck | A reveal.js slide deck, in `deck/` | `presentation` |
| Findings | Cited rows in `findings.md` | The main conversation |

- Anything else: agree its form in the interview, then build it by `references/build.md`.
