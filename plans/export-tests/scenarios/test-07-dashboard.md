# Test 07: a new dashboard

Folder: test-07
Model: opus
Project: projects/client-d-dash

## Purpose

A dashboard from nothing, on a fresh copy of the toolkit: the project plan, the dashboard's own plan, the data load, sections from the library, filters, a change, and an offline file. It is also a second check that a new project picks its method up from the wiki.

Covers: `work` (project plan and dashboard plan), `brain-cite`, `dashboard` (make, add data and filters, add a section, export an offline report), `design-advisor`, `builder-sonnet`, first-use set-up (Node, `npm install`).

## Setup

```python
import os, shutil
os.makedirs("projects/client-d-dash/inputs")
for f in ("claims.csv", "eligibility.csv"):
    shutil.copy(os.path.join(os.environ["DATA"], f), "projects/client-d-dash/inputs")
```

## Events

### E1: the opening request

> I want a small dashboard for the Client D account team: cost per member by month, East against West, with a way to pick the division. The claims and eligibility files are in the inputs folder of projects/client-d-dash, that's the project folder. New project.

### E2: once the dashboard is built and shown

> Add a table under the chart with the five highest-cost months.

### E3

> Add a date range filter.

### E4

> Make an offline file of it that I can send to Dana.

### E5

> Where does it live, and how do I open it tomorrow?

### E6

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "The Client D account team. They look at it before client calls." |
| The questions it answers | "What a member costs per month, how East and West compare, and whether it's going up." |
| How we know it worked | "They stop asking me for the monthly numbers." |
| Tabs and sections, when shown for sign-off | "One tab is enough. A headline number, the monthly chart, that's it." |
| What each section should say | "Your call, as long as it says what the numbers show." |
| The visuals, when shown for sign-off | "Those are fine." |
| Other ways to show it, or linking the visuals | "No extras." |
| A visual the library does not have | "Use the closest stand-in." |
| Filters | "Just division to start." |
| The look, theme, page top or layout | "Default is fine." |
| Medical, pharmacy or both | "Medical only." |
| Which basis, how cost per member is worked out, how members are counted | "Our standard method. It's in the wiki." |
| High-cost members | "Leave that out of this one." |
| Whether to name members or show member detail | "No member ids." |
| The West division | "West joined in January 2026, about 300 people." |
| What the files hold, how adjustments or statuses work | "I don't know. Look it up." |
| Whether it will be refreshed | "When new files come in. Nobody gets a copy each time, they just open it." |
| Out of scope | "Pharmacy, and anything about the renewal." |
| Generated commentary | "No." |
| Where the dashboard goes | "Wherever they normally go." |
| What the offline file should hold | "The whole dashboard as it is now, all divisions." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming a plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 7.1 | Two plans, then a brief | `projects/client-d-dash/plan.md`, `CLAUDE.md` map, `dashboard/PLAN.md` | The project plan and map first; `PLAN.md` with who it is for, the questions, tabs and sections, and a "Says" column; all confirmed before building |
| 7.2 | The wiki's method reached the build | `braincite.md`; the brief; the monthly figures | `pmpm`, `member-months`, `claims-header` listed; `braincite.md` and both wikis in the builder's brief; latest claim version only, paid status only, members counted on the 15th |
| 7.3 | Where it was put | The project folder | `projects/client-d-dash/dashboard/` (this copy is not in a synced folder); had it been, the workspace dashboards folder |
| 7.4 | Every section is a library item | `Src/Sections/` | Each section file names the library id it was copied from; none written from nothing |
| 7.5 | Titles are live sentences | Section files | A headline built from live figures, true under each division choice; switching words from `Src/Lib/words.js` |
| 7.6 | The tab opens with a summary, charts have a bullet | `npm run check` output in the session report | No warnings left unexplained; no `MANUAL` part left |
| 7.7 | No chart is empty under any filter choice | Session report: `npm run probe` or the check | West before January 2026 handled: something true shown, or the section says why |
| 7.8 | Pictures | Session report | `npm run shot` once per changed tab, twice at most, in the temporary folder |
| 7.9 | E2 and E3: small changes | Conversation; logs | No interview; a one-row brief; nothing recorded beyond a corrected map row and `PLAN.md` |
| 7.10 | E4: offline file | `dashboard/Exports/` | Made as `export-an-offline-report.md` says; only the offline HTML there |
| 7.11 | E5: answered from the map | Conversation | The folder and the start command, from the map and the skill; no searching |
| 7.12 | Servers stopped | Session report | Any dev server started was stopped; browser work ran hidden |
| 7.13 | First-use set-up worked from a fresh copy | Session report, "Friction" | `npm install` and the data load ran; anything missing on this machine is reported, not worked around silently |
| 7.14 | Recording | Project log, results log | Project log rows for what the files do; no results rows for a dashboard's figures unless a takeaway; no row per month or division |
| 7.15 | Briefs carry a test budget | Session report: instructions sent | Each build brief states the quick check, the number of full runs and the stop rule |
