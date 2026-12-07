---
description: One row per pharmacy fill; the source for drug cost and fills.
template: table
tags: [pharmacy, claims]
---

# pharmacy_claims

## Overview

- Holds each pharmacy fill with the drug, days supplied and paid amount. (src: pharmacy-feed-spec-2026)
- Used for drug spend, fills per member and specialty drug analysis. Medical claims are in [[claims_header]]. (src: pharmacy-feed-spec-2026)

## Grain and keys

- One row per fill. Primary key is `fill_id` plus `transaction_seq`; a reversed fill arrives as a new row with the next `transaction_seq` and a negative paid amount. (src: pharmacy-feed-spec-2026)
- Join to [[member_months]] on `member_id` and the fill month; join to [[group_master]] on `group_id`. (src: pharmacy-feed-spec-2026)

## Traps

- Summing paid amounts across all transactions nets the reversals correctly; counting rows overstates fills, so count fills with a positive final total. (src: analytics-team-trap-list-2026)
- Fill date and paid date differ by up to two weeks, so a month on a fill-date basis does not tie to [[finance_paid_summary]]. (src: finance-ledger-tieout-procedure-2026)
- Specialty drugs billed under the medical benefit are in [[claims_header]], not here. (src: pharmacy-feed-spec-2026)
- Pharmacy paid counts toward a specific stop-loss deductible only when the contract says so. (src: reinsurance-contract-summary-template)

## Reference

- Loaded nightly from the pharmacy benefit manager feed, after the claims load finishes. (src: data-office-load-calendar-2026)
- Retention: five years online. (src: edw-clm-design-note-2025)
- National drug codes are 11 digits with no dashes. (src: pharmacy-feed-spec-2026)

## How it fits

- Database: [[claims-warehouse]]. Hubs: [[pharmacy-hub]], [[claims-hub]]. (src: pharmacy-feed-spec-2026)
- Feeds [[pmpm]] for the pharmacy component and [[utilization-per-1000]]. (src: pharmacy-feed-spec-2026)
- Related: [[stop-loss]] for how drug cost counts toward deductibles. (src: pharmacy-feed-spec-2026)

## Conflicts
