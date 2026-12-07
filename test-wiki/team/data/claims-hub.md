---
description: Where medical claim information lives and which table to use for what.
template: hub
tags: [claims, finance]
---

# claims-hub

## Overview

- Everything about what the plan paid for care: claim headers, lines, adjustments, drug fills and the ledger totals. (src: edw-clm-design-note-2025)

## Sources

| Table | Database | Period covered | Used for |
| --- | --- | --- | --- |
| [[claims_header]] | [[claims-warehouse]] | 2019-01 to present | Paid, allowed and claim counts |
| [[claims_line]] | [[claims-warehouse]] | 2019-01 to present | Procedure, units and DRG detail |
| [[claim_adjustments]] | [[claims-warehouse]] | 2019-01 to present | Reason for each adjustment |
| [[finance_paid_summary]] | [[claims-warehouse]] | 2019-01 to latest closed month | Totals that must tie to the ledger |
| [[pharmacy_claims]] | [[claims-warehouse]] | 2021-01 to present | Drug cost and fills |

## Which to use

- Claim counts, paid and allowed by claim: [[claims_header]], latest version only. (src: analytics-team-trap-list-2026)
- Service or procedure detail: [[claims_line]]. (src: edw-clm-design-note-2025)
- Why a total moved: [[claim_adjustments]]. (src: analytics-team-trap-list-2026)
- Any figure shown next to finance: [[finance_paid_summary]], because it ties to the ledger. (src: finance-ledger-tieout-procedure-2026)
- Drug cost: [[pharmacy_claims]]; see [[pharmacy-hub]]. (src: pharmacy-feed-spec-2026)

## Differences

- Claim-level totals use paid date; the ledger uses accounting month, so a month will not tie exactly. (src: finance-ledger-tieout-procedure-2026)
- Claim-level totals are current as of last night; the finance totals are restated when the ledger reopens. (src: finance-ledger-tieout-procedure-2026)
- Medical tables and [[pharmacy_claims]] are separate benefits; add both for total paid. (src: pharmacy-feed-spec-2026)
- On an incurred basis the last three months need [[completion-factors]]; none of these tables hold completed figures. (src: analytics-team-trap-list-2026)

## How it fits

- Metrics: [[pmpm]], [[medical-loss-ratio]], [[trend-analysis]], [[ibnr]], [[high-cost-claimant-rate]], [[utilization-per-1000]]. (src: data-office-load-calendar-2026)
- Related hubs: [[pharmacy-hub]], [[membership-hub]], [[stop-loss-hub]]. See [[paid-versus-incurred]]. (src: data-office-load-calendar-2026)

## Conflicts
