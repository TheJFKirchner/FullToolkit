# Rerun steps: sample project scripts

- Supply: a new `inputs/claims.csv` (same name, same columns) replacing the old one.
- Settings: `STATUS` in `analytics/paid_claims.py`, under "Choices": the claim status counted, now `paid`.
- First: none

Paid by month (`analytics/paid_claims.py`):

1. Rebuild the paid-by-month table: `python analytics/paid_claims.py`, from `sample-project`. Writes `data/paid_by_month.csv` and prints the results block.

- Updates: `data/paid_by_month.csv`, all months in the new file.
- Stays: the `STATUS` setting and the script.
