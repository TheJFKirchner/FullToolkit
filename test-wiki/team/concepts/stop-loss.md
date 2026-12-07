---
description: Excess-loss insurance that caps a self-funded employer's claim cost; how analytics measures and reports it.
template: concept
tags: [stop-loss, claims, finance]
---

# stop-loss

## Overview

Stop-loss is insurance a self-funded employer buys so that very large claims do not land fully on the employer. There are two kinds: specific, per member, and aggregate, for the whole group. Most of our clients buy specific only. (src: stop-loss-reporting-guide-2026-03)

## What is known

- Specific deductible: the claim cost per member per contract year above which the carrier pays; it is not per calendar year. (src: stop-loss-summary-sheet-2026-04)
- Aggregate attachment point: total group claims, as a percentage of expected claims (commonly 125%), above which the carrier pays; it is a percentage of expected claims, not of premium. (src: stop-loss-summary-sheet-2026-04)
- Lasering: a higher deductible set for one named member at renewal; using the group value for that member overstates reimbursement. (src: stop-loss-summary-sheet-2026-04)
- Contract basis is written as incurred/paid months, for example 12/12, 12/15 or 15/12. The second number is the paid window, so months after the contract ends still count (see [[run-out]]). (src: stop-loss-summary-sheet-2026-04)
- Reimbursement = max(0, member paid in the contract period - member deductible). (src: stop-loss-reporting-guide-2026-03)
- Reimbursements arrive from the carrier one to three months after the claim is paid and never appear in the claims tables. (src: stop-loss-reporting-guide-2026-03)
- Specific claims are measured on a paid basis within the contract period unless the contract says otherwise. (src: stop-loss-summary-sheet-2026-04)
- A claim reversed and re-billed appears twice in [[claims_header]]; net it before counting toward the deductible. (src: claims-warehouse-guide-2026-02)
- Pharmacy counts toward the specific deductible only when the contract says so; default is medical only (decided 2026-09-01). (src: team-method-review-2026-09)
- Lasered members get their own report row (decided 2026-06-15), and reports show gross and net side by side (decided 2026-03-02). (src: team-method-review-2026-06)
- Open stop-loss claims are not part of [[ibnr]]; actuarial reserves for them separately. (src: actuarial-methods-memo-2026-03)
- Contract terms live with the account team; analytics receives a summary sheet at renewal, and where the sheet and contract disagree, the contract wins. (src: stop-loss-summary-sheet-2026-04)

## How it fits

Exposure is driven by [[high-cost-claimants]]. Measured by [[stop-loss-recovery-ratio]]. Contracts, claims over deductible and reimbursements are in [[sl_contracts]], [[sl_claims_over_deductible]] and [[sl_reimbursements]], gathered in [[stop-loss-hub]]. Reimbursements change [[pmpm]] and [[medical-loss-ratio]] only when a report says "net". Contract terms are set at the [[renewal-cycle]].

## Conflicts
