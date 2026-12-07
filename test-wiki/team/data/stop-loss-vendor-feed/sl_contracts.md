---
description: One row per stop-loss deductible rule per contract year.
template: table
tags: [stop-loss, renewals]
---

# sl_contracts

## Overview

- The deductible and basis terms of each group's stop-loss contract, as summarized at renewal. (src: reinsurance-contract-summary-template)
- Used to know which attachment point and basis to apply to a member. (src: reinsurance-contract-summary-template)

## Grain and keys

- One row per deductible rule per contract year: a group-wide rule plus one row per lasered member. Primary key is `contract_id` plus `contract_year_start` plus `rule_no`. (src: stop-loss-vendor-feed-guide-2026)
- Joins to [[group_master]] on `group_id`. (src: stop-loss-vendor-feed-guide-2026)

## Traps

- The specific deductible applies per member per contract year, not per calendar year. (src: reinsurance-contract-summary-template)
- A lasered member's row has a higher deductible than the group; applying the group row overstates reimbursement. (src: reinsurance-contract-summary-template)
- The basis is written as incurred/paid months, for example 12/12 or 12/15; the second number is the paid window and sets the [[run-out]]. (src: reinsurance-contract-summary-template)
- When the summary sheet and the contract disagree, the contract wins. (src: reinsurance-contract-summary-template)

## Reference

- Loaded from the summary sheet the account team sends at renewal; updated when a contract is amended. (src: data-office-load-calendar-2026)
- Aggregate corridor is stored as a percentage of expected claims, commonly 125%. (src: reinsurance-contract-summary-template)

## How it fits

- Database: [[stop-loss-vendor-feed]]. Hub: [[stop-loss-hub]]. (src: reinsurance-contract-summary-template)
- Renewal context: [[renewal-cycle]]. Terms explained in [[stop-loss]]. (src: reinsurance-contract-summary-template)

## Conflicts
