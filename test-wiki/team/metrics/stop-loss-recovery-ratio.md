---
description: Reimbursements received from the stop-loss carrier as a share of claim cost over the deductible.
template: metric
tags: [stop-loss, claims, finance]
---

# stop-loss-recovery-ratio

## Overview

The recovery ratio shows how much of the cost above the specific deductible has actually been reimbursed by the carrier. Account managers and the actuarial team use it to see money still owed to a client and to spot disputed claims. (src: stop-loss-reporting-guide-2026-03)

## Definition

Recovery ratio = reimbursements received / claim cost above the specific deductible, for one contract year. Reimbursements arrive one to three months after the claim is paid, so a recent period is incomplete. (src: stop-loss-reporting-guide-2026-03)

## Calculation

1. Find the contract and deductible per member per contract year in [[sl_contracts]]; a lasered member has their own higher deductible. (src: stop-loss-summary-sheet-2026-04)
2. Sum member paid claims within the contract period from [[claims_header]], latest versions only, netting reversals. (src: stop-loss-reporting-guide-2026-03)
3. Expected reimbursement = max(0, member paid - member deductible), also listed in [[sl_claims_over_deductible]]. (src: stop-loss-reporting-guide-2026-03)
4. Received reimbursement: the sum in [[sl_reimbursements]] for the same members and contract year. (src: stop-loss-reporting-guide-2026-03)
5. Divide received by expected. (src: stop-loss-reporting-guide-2026-03)

## Pitfalls

- Reimbursements lag payment by one to three months; do not compare them with claims paid in the same month. (src: stop-loss-reporting-guide-2026-03)
- Using the group deductible for a lasered member overstates the expected amount. (src: stop-loss-summary-sheet-2026-04)
- The deductible applies per member per contract year, not per calendar year. (src: stop-loss-summary-sheet-2026-04)
- Pharmacy counts toward the deductible only when the contract says so; check before adding [[pharmacy_claims]]. (src: team-method-review-2026-09)
- Reimbursements are never in the claims tables; do not look for them in [[claims_header]]. (src: stop-loss-reporting-guide-2026-03)

## Decisions

- 2026-03-02: account manager reports show gross and net side by side, never net alone. (src: team-method-review-2026-03)
- 2026-06-15: lasered members are reported in their own row. (src: team-method-review-2026-06)
- 2026-09-01: pharmacy claims count toward the specific deductible only when the contract says so. (src: team-method-review-2026-09)

## How it fits

Draws on [[stop-loss-hub]] and [[claims-hub]]. The concept is explained on [[stop-loss]]; members over the deductible are described under [[high-cost-claimants]]. It changes net [[pmpm]] when a report is labelled "net". (src: stop-loss-reporting-guide-2026-03)

## Conflicts
