---
description: One row per stop-loss reimbursement payment received from the carrier.
template: table
tags: [stop-loss, finance]
---

# sl_reimbursements

## Overview

- The money the carrier has paid back on stop-loss claims, by contract and member. (src: stop-loss-vendor-feed-guide-2026)
- Used for net plan cost and for [[stop-loss-recovery-ratio]]. (src: stop-loss-vendor-feed-guide-2026)

## Grain and keys

- One row per reimbursement payment per member per contract. Primary key is `reimbursement_id`; join keys are `contract_id` and `member_id`. (src: stop-loss-vendor-feed-guide-2026)
- Joins to [[sl_contracts]] on `contract_id`. (src: stop-loss-vendor-feed-guide-2026)

## Traps

- Reimbursements arrive one to three months after the claim is paid, so a month's claims and that month's reimbursements do not belong together. (src: stop-loss-vendor-feed-guide-2026)
- A correction from the carrier arrives as a negative row, not an update. (src: stop-loss-vendor-feed-guide-2026)
- Reimbursements never appear in the claims tables, so claims totals are gross. (src: stop-loss-vendor-feed-guide-2026)

## Reference

- Loaded monthly from the carrier file, in the first week after month end. (src: data-office-load-calendar-2026)
- History kept: 2021-01 onward. (src: stop-loss-vendor-feed-guide-2026)

## How it fits

- Database: [[stop-loss-vendor-feed]]. Hub: [[stop-loss-hub]]. (src: stop-loss-vendor-feed-guide-2026)
- Feeds [[stop-loss-recovery-ratio]] and the net view of [[pmpm]] and [[medical-loss-ratio]]; background in [[stop-loss]]. (src: stop-loss-vendor-feed-guide-2026)

## Conflicts
