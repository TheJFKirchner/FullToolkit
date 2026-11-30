# Results
| # | Finding | Plan item | Source | As of | Added |
| --- | --- | --- | --- | --- | --- |
| 1 | Paid claims peaked at $719,393 in May 2026, against $320,472 in December 2025 (months are when claims were paid; paid claims only). | Goal 1 | `reports/claims-review/run.py`: `python run.py s1_paid_by_month` | Claims paid to Sep 2026 | 2026-11-30 |
| 2 | Paid claims totalled $10,996,297 over 24 months (paid claims only). | Goal 1 | `reports/claims-review/run.py`: `python run.py report` | Claims paid to Sep 2026 | 2026-11-30 |
| 3 | Professional claims paid $8,228,157 and facility claims $2,768,140 (paid claims only). | Goal 1 | `reports/claims-review/run.py`: `python run.py s2_paid_by_type` | Claims paid to Sep 2026 | 2026-11-30 |
| 4 | September 2026 paid $527,869, below the May 2026 peak of $719,393 (paid claims only). | Goal 1 | `decks/claims-readout`, slide `paid-by-month`; `data/paid_by_month.csv`, written by `analytics/paid_claims.py`: `python analytics/paid_claims.py` | Claims paid to Sep 2026 | 2026-11-30 |
| 5 | Professional claims were 74.8% of paid claims ($8.2M of $11.0M; paid claims only). | Goal 1 | `dashboard`, section `s4_paid_by_type`: `python Analysis/check.py --show s4_paid_by_type` in the dashboard folder | Claims paid to Sep 2026 | 2026-11-30 |
