# Plan: Claims sample project
- Updates and documentation: [[sample-project]] (personal wiki page)

This is the toolkit's sample project, on made-up claims data: one report, one deck and one dashboard, to try the toolkit's features by hand (dev mode first). Plan: [plan.md](plan.md)

## Map
- Project plan: [plan.md](plan.md)
- Every file: [index.md](index.md)
- Rerun steps: [rerun-steps.md](rerun-steps.md)

| Folder or key file | Holds |
| --- | --- |
| `inputs/` | `claims.csv`, a copy of the toolkit's made-up test data, 2026-11-30: claim lines paid 2024-10 to 2026-09 |
| `analytics/` | Scripts: paid amount by month. Goal 1 |
| [analytics/paid_claims.py](analytics/paid_claims.py) | The paid-by-month table the deck is filled from |
| `data/` | Tables the deck is filled from, written by the scripts in `analytics/`. Goal 1 |
| `reports/claims-review/` | Report: paid claims by month and claim type; each section's chart is its `sections/sN_<name>.visual.js`. Goal 1. Rerun: [rerun-steps.md](reports/claims-review/rerun-steps.md) |
| `decks/claims-readout/` | Deck: five slides on paid claims by month and claim type; each visual is a `slides/NN-<name>.visual.js` (the month chart reads `data/paid_by_month.csv`, the claim type chart and tiles read the report's `paid_by_type` table). Goal 1. Rerun: [rerun-steps.md](decks/claims-readout/rerun-steps.md) |
| `dashboard/` | Dashboard: two tabs, each section a folder `sections/<id>/` (`visual.js`, `settings.json`, `data.py`); a claim type filter (fast) and a "Data as of" filter (slow, the version: 2026-07 to 2026-09 saved). Commentary: C1 on the paid-by-month section, per claim type; kept per version in `commentary/`. Goal 1. Rerun: [rerun-steps.md](dashboard/rerun-steps.md) |

## Try it
Needs internet (charts load from a CDN), Node.js for the deck, and Python 3.10 or newer. Once per machine: `pip install pandas pyarrow fastapi uvicorn duckdb`. Run the commands from the repo root after `git clone` and checking out the branch. Open each printed address in a browser; Ctrl+C stops a server.

Report (dev mode):
- Windows: `cd sample-project\reports\claims-review` then `python run.py dev`
- Mac or Linux: `cd sample-project/reports/claims-review && python3 run.py dev`

Deck (dev mode):
- Windows: `cd sample-project` then `node ..\.claude\skills\presentation\scripts\deck.js dev claims-readout`
- Mac or Linux: `cd sample-project/decks && node ../../.claude/skills/presentation/scripts/deck.js dev claims-readout`

Dashboard (dev mode). Git leaves out its `data/`, so the first step pulls the three saved months again (its `rerun-steps.md` gives the commands):
- Windows: `cd sample-project\dashboard`, then the load commands, then `python server.py --dev`
- Mac or Linux: `cd sample-project/dashboard`, then the load commands, then `python3 server.py --dev`
- Open the printed address with `?dev=1` on the end. Switch "Data as of" to see each month's own commentary.

What dev mode shows: the dev-mode skill.
