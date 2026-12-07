---
description: Where stop-loss information lives and which source to use.
template: hub
tags: [stop-loss, finance]
---

# stop-loss-hub

## Overview

- Stop-loss terms, the members over the deductible and the money recovered. (src: stop-loss-vendor-feed-guide-2026)

## Sources

| Table | Database | Period covered | Used for |
| --- | --- | --- | --- |
| [[sl_reimbursements]] | [[stop-loss-vendor-feed]] | 2021-01 to present | Money received from the carrier |
| [[sl_contracts]] | [[stop-loss-vendor-feed]] | Current and past contract years | Deductible and basis terms |
| [[sl_claims_over_deductible]] | [[stop-loss-vendor-feed]] | Current and past contract years | The carrier's list over the deductible |

## Which to use

- What was recovered: [[sl_reimbursements]]. (src: stop-loss-vendor-feed-guide-2026)
- Which deductible and basis applies to a member: [[sl_contracts]]. (src: reinsurance-contract-summary-template)
- Reconciling the members over the deductible: [[sl_claims_over_deductible]] beside our own list from [[claims_header]]. (src: stop-loss-vendor-feed-guide-2026)

## Differences

- The carrier's accumulated paid and our claims total differ because the carrier sees claims after a submission lag. (src: stop-loss-vendor-feed-guide-2026)
- A reimbursement lags the claim by one to three months, so compare over a contract year, not a month. (src: stop-loss-vendor-feed-guide-2026)
- Pharmacy counts toward a deductible only when the contract says so. (src: reinsurance-contract-summary-template)

## How it fits

- Metric: [[stop-loss-recovery-ratio]]. Concepts: [[stop-loss]], [[run-out]], [[high-cost-claimants]]. (src: data-office-load-calendar-2026)
- Related hubs: [[claims-hub]], [[membership-hub]]. (src: data-office-load-calendar-2026)

## Conflicts
