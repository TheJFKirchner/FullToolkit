# Plan: Claims sample project

This is the toolkit's sample project, on made-up claims data: one report, one deck and one dashboard, to try the toolkit's features by hand (dev mode first). Plan: [plan.md](plan.md)

## Map
- Project plan: [plan.md](plan.md)
- Refresh order: `python analytics/paid_claims.py`, then the report, then the deck `decks/claims-readout/` (it reads both)

| Folder or file | Holds |
| --- | --- |
| `inputs/` | `claims.csv`, a copy of the toolkit's made-up test data, 2026-11-30: claim lines paid 2024-10 to 2026-09 |
| `reports/claims-review/` | Report: paid claims by month and claim type; each section's chart is its `sections/sN_<name>.visual.js`. Goal 1. Refresh: the reports skill, rerun-with-new-data.md |
| `decks/claims-readout/` | Deck: five slides on paid claims by month and claim type; each visual is a `slides/NN-<name>.visual.js` (the month chart reads `data/paid_by_month.csv`, the claim type chart and tiles read the report's `paid_by_type` table). Goal 1. Refresh: the presentation skill, refresh-the-data.md |
| `dashboard/` | Dashboard: two tabs, each chart a `Src/Sections/sN_<name>.visual.js`, a claim type filter, one sample commentary unit (C1 on s2_paid_by_month, per claim_type, all and facility; hand-written sample). Goal 1. Refresh: `npm run pipeline`, then `npm run check` |
| `dashboard-plain/` | Dashboard, plain form (no npm): the same two tabs, sections and claim type filter as `dashboard/`; each section a folder `sections/<id>/` (`visual.js`, `settings.json`, `data.py`). Goal 1. Refresh: `python load.py`, then `python run.py check` |
| `analytics/paid_claims.py` | Script: paid amount by month, one row per month. Goal 1. Refresh: `python analytics/paid_claims.py` |
| `data/paid_by_month.csv` | Data table the deck's month chart reads: paid amount, one row per month. Goal 1. Refresh: written by `analytics/paid_claims.py` |

## Try it
Needs internet (charts load from a CDN), Node.js, and Python 3.10 or newer. Once per machine: `pip install pandas pyarrow fastapi uvicorn duckdb`. Run the commands from the repo root after `git clone` and checking out the branch. Open each printed address in a browser; Ctrl+C stops a server.

Report (dev mode):
- Windows: `cd sample-project\reports\claims-review` then `python run.py dev`
- Mac or Linux: `cd sample-project/reports/claims-review && python3 run.py dev`

Deck (dev mode):
- Windows: `cd sample-project` then `node ..\.claude\skills\presentation\scripts\deck.js dev claims-readout`
- Mac or Linux: `cd sample-project && node ../.claude/skills/presentation/scripts/deck.js dev claims-readout`

Dashboard (dev mode). Git leaves out `node_modules/` and `Data/`, so the first two commands recreate them:
- Windows: `cd sample-project\dashboard`, then `npm install`, then `npm run pipeline`, then `npm run dev`
- Mac or Linux: `cd sample-project/dashboard && npm install && npm run pipeline && npm run dev`
- Open the second address it prints, the one ending `?dev=1`. `npm run stop` stops it.
- The dashboard picks Python by itself: `python` on Windows, `python3` on Mac or Linux. If `npm run pipeline` cannot find that command, set `"python"` in `dashboard.config.json` to the one that works.
- Port 5173 or 8766 taken: stop the other dashboard, or change `"server": {"port"}` in `dashboard.config.json`.

Dashboard, plain form (dev mode; no Node.js needed):
- Windows: `cd sample-project\dashboard-plain`, then `python load.py`, then `python server.py --dev`
- Mac or Linux: `cd sample-project/dashboard-plain && python3 load.py && python3 server.py --dev`
- Open the printed address with `?dev=1` on the end.

What dev mode shows is in each tool's dev mode page; the way in is the dev-mode skill.
