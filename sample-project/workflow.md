# Workflow: claims sample refresh

Rebuilds the sample project's table, report, deck and plain dashboard from `inputs/claims.csv`. Run when that file is replaced. The data is invented.

## Needs
- Nothing. The new `claims.csv` is already saved over `inputs/claims.csv`.

## Steps
| # | Step | Run | Writes | Check |
| --- | --- | --- | --- | --- |
| 1 | Paid by month table | `python analytics/paid_claims.py` | `data/paid_by_month.csv` | Its results block prints, with `months` and `paid_total` |
| 2 | Report | the reports skill, `rerun-with-new-data.md`, on `reports/claims-review/` | The report page | Its check passes |
| 3 | Deck | the presentation skill, `refresh-the-data.md`, on `decks/claims-readout/` | The deck page | Its check passes |
| 4 | Plain dashboard data | In `dashboard-plain/`: `python load.py`, then `python run.py check` | `dashboard-plain/data/app.duckdb` | The check prints no errors |

## Hand out
- Nothing: a sample.
