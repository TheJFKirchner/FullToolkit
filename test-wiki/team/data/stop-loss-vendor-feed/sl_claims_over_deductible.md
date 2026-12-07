---
description: One row per member per contract year over the carrier's specific deductible.
template: table
tags: [stop-loss, claims]
---

# sl_claims_over_deductible

## Overview

- The carrier's list of members whose accumulated paid claims have passed the specific deductible. (src: stop-loss-vendor-feed-guide-2026)
- Used to reconcile our own list of [[high-cost-claimants]] against the carrier's. (src: stop-loss-vendor-feed-guide-2026)

## Grain and keys

- One row per member per contract year. Primary key is `contract_id`, `member_id` and `contract_year_start`. (src: stop-loss-vendor-feed-guide-2026)
- Joins to [[sl_contracts]] on `contract_id` and to [[claims_header]] on `member_id`. (src: stop-loss-vendor-feed-guide-2026)

## Traps

- The carrier's accumulated paid is built from the claims it received, so it trails our [[claims_header]] total by the submission lag. (src: stop-loss-vendor-feed-guide-2026)
- A member can appear before any reimbursement has been paid; do not read presence here as money received. (src: stop-loss-vendor-feed-guide-2026)
- The 50,000 high-cost threshold is not the specific deductible; the two sets of members differ. (src: analytics-team-trap-list-2026)

## Reference

- Loaded monthly from the carrier file, with [[sl_reimbursements]]. (src: data-office-load-calendar-2026)
- Each load replaces the whole contract year for the contracts in the file. (src: stop-loss-vendor-feed-guide-2026)

## How it fits

- Database: [[stop-loss-vendor-feed]]. Hub: [[stop-loss-hub]]. (src: stop-loss-vendor-feed-guide-2026)
- Compared with [[high-cost-claimant-rate]] and the work behind [[stop-loss]]. (src: stop-loss-vendor-feed-guide-2026)

## Conflicts
