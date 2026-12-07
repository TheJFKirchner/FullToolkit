---
description: Where pharmacy information lives and which source to use.
template: hub
tags: [pharmacy, finance]
---

# pharmacy-hub

## Overview

- Drug fills and drug spend: the fill-level table and the monthly ledger totals that include pharmacy. (src: pharmacy-feed-spec-2026)

## Sources

| Table | Database | Period covered | Used for |
| --- | --- | --- | --- |
| [[pharmacy_claims]] | [[claims-warehouse]] | 2021-01 to present | Fills, drugs and drug paid by fill |
| [[finance_paid_summary]] | [[claims-warehouse]] | 2019-01 to latest closed month | Pharmacy paid by group and month, as booked |

## Which to use

- Drug mix, fills per member or any member-level question: [[pharmacy_claims]]. (src: pharmacy-feed-spec-2026)
- Pharmacy paid by group for a finance report: [[finance_paid_summary]]. (src: finance-ledger-tieout-procedure-2026)

## Differences

- [[pharmacy_claims]] is cut by fill date; the ledger by accounting month, so monthly totals differ at month ends. (src: finance-ledger-tieout-procedure-2026)
- [[finance_paid_summary]] starts in 2019-01, two years before the fill-level table. (src: data-office-load-calendar-2026)

## How it fits

- Metrics: [[pmpm]] (pharmacy component), [[utilization-per-1000]], [[medical-loss-ratio]]. (src: data-office-load-calendar-2026)
- Related hubs: [[claims-hub]], [[stop-loss-hub]]. (src: data-office-load-calendar-2026)

## Conflicts
