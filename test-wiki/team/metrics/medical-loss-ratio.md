---
description: Share of premium spent on claims and quality improvement; regulated for fully insured business.
template: metric
tags: [claims, finance, reserving]
---

# medical-loss-ratio

## Overview

Medical loss ratio (MLR) is the share of premium spent on medical claims and quality improvement. It is regulated for fully insured plans and reported internally for self-funded plans using premium equivalents. Finance and actuarial own the official filing; analytics builds the monthly view. (src: finance-mlr-guidance-2026-03)

## Definition

MLR = (incurred claims + quality improvement spend) / (premium - taxes and fees). (src: finance-mlr-guidance-2026-03)

## Calculation

1. Paid claims by month: sum of paid amount from [[claims_header]], latest version of each claim, for the group and months. (src: mlr-monthly-view-spec-2026-03)
2. Add the IBNR estimate for the period, built from [[ibnr]] and [[completion-factors]], to get incurred claims. (src: mlr-monthly-view-spec-2026-03)
3. Add the quality improvement spend: a fixed monthly amount supplied by finance. (src: finance-mlr-guidance-2026-03)
4. Premium, taxes and fees come from the finance premium file, by month and group; [[finance_paid_summary]] is used only to tie the claims side to the ledger. (src: mlr-monthly-view-spec-2026-03)
5. Divide step 1 plus 2 plus 3 by premium less taxes and fees. (src: finance-mlr-guidance-2026-03)

## Pitfalls

- Paid claims without IBNR understate MLR for recent months. (src: mlr-monthly-view-spec-2026-03)
- Stop-loss reimbursements are not deducted from claims in the regulatory MLR; see [[stop-loss-recovery-ratio]] for the separate measure. (src: finance-mlr-guidance-2026-03)
- Premium refunds and rebates belong in a separate line; do not net them from premium. (src: finance-mlr-guidance-2026-03)
- For self-funded groups the premium is an equivalent rate, so the ratio is not comparable with a fully insured group's. (src: renewal-file-guide-2026-05)

## Decisions

- 2026-03-18: the monthly view uses paid claims plus an IBNR estimate from actuarial. (src: team-method-review-2026-03)
- 2026-05-09: self-funded MLR uses premium equivalent rates from the renewal file. (src: team-method-review-2026-05)

## How it fits

Related to [[pmpm]], which expresses cost per member instead of per premium dollar, and to [[trend-analysis]]. Claims come from [[claims-hub]]. Regulatory minimums are 80% for small group and individual and 85% for large group; the official filing uses a three-year average and the monthly view does not. Questions about the official filing go to finance, not analytics. (src: finance-mlr-guidance-2026-03)

## Conflicts
