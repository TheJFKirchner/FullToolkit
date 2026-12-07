---
description: The two ways to date a claim, by when it was paid or by when the service happened.
template: concept
tags: [claims, reserving, finance]
---

# paid-versus-incurred

## Overview

A claim can be placed in a month by its paid date or by its service date. The two give different totals for the same month, and a report must say which one it uses. (src: team-method-review-2026-01)

## What is known

- Paid basis uses paid date; incurred basis uses service date. (src: team-method-review-2026-01)
- Client reports use the paid basis; actuarial reports use incurred with completion (decided 2026-01-10). (src: team-method-review-2026-01)
- Incurred basis needs [[completion-factors]] for the last three months, because claims for recent services are still arriving. (src: actuarial-methods-memo-2026-03)
- Paid totals tie to the ledger via [[finance_paid_summary]]; incurred totals do not, since they include an estimate. (src: finance-reconciliation-procedure-2026-02)
- Both dates are on [[claims_header]]; for pharmacy the fill date and paid date are on [[pharmacy_claims]]. (src: claims-warehouse-guide-2026-02)
- Paid months can be distorted by a payment backlog or a large batch of adjustments, which show as an unusually low or high month. (src: claims-operations-note-2026-05)
- Stop-loss specific claims are measured on a paid basis inside the contract period unless the contract says otherwise. (src: stop-loss-summary-sheet-2026-04)
- Rolling 12-month figures for [[high-cost-claimant-rate]] use the last twelve complete paid months. (src: hcc-method-note-2026-01)
- Mixing bases in one comparison, such as a paid current period against an incurred prior period, gives a false trend. (src: team-method-review-2026-03)

## How it fits

Applies to [[pmpm]], [[trend-analysis]], [[medical-loss-ratio]] and [[ibnr]]. The delay between the two dates is described on [[run-out]]. Data is in [[claims-hub]].

## Conflicts
