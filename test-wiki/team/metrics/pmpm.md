---
description: Per member per month cost; the headline cost metric in every client report.
template: metric
tags: [claims, finance, membership]
---

# pmpm

## Overview

PMPM is plan cost divided by member months for the same period and population. It is the headline number on every client cost report and the renewal deck, and it lets groups of different size and different periods be compared. (src: team-method-review-2026-01)

## Definition

PMPM = plan paid amount / member months, for one period and one population. Paid basis is the default; an incurred figure must be labelled "incurred PMPM". (src: team-method-review-2026-01)

## Calculation

1. Pick the population (group) and the months. (src: pmpm-calculation-note-2026-01)
2. Numerator, medical: sum of paid amount from [[claims_header]] for the months, latest version of each claim only (highest `adjustment_no` per `claim_id`), by paid date. (src: pmpm-calculation-note-2026-01)
3. Numerator, pharmacy: sum of paid amount from [[pharmacy_claims]], by fill paid date; net of rebates only when the figure is labelled "net". (src: pmpm-calculation-note-2026-01)
4. Check the numerator total against [[finance_paid_summary]] for the same groups and months; it ties to the ledger. (src: finance-reconciliation-procedure-2026-02)
5. Denominator: count of rows in [[member_months]] for the same population and months. (src: pmpm-calculation-note-2026-01)
6. Divide. For a period of several months, sum cost and sum member months first, then divide once. (src: pmpm-calculation-note-2026-01)

## Pitfalls

- Numerator and denominator must cover exactly the same members; a mismatch inflates PMPM for small groups. (src: pmpm-calculation-note-2026-01)
- Summing every row of [[claims_header]] counts adjusted and reversed claims more than once; keep the latest version only. (src: claims-warehouse-guide-2026-02)
- One high-cost claimant can move a small group's PMPM by 30% or more; look at [[high-cost-claimant-rate]] first. (src: renewal-review-2026-03)
- Incurred PMPM for the last three months is incomplete until [[completion-factors]] are applied. (src: actuarial-methods-memo-2026-03)
- Do not average monthly PMPM values; recompute from summed cost and summed member months. (src: pmpm-calculation-note-2026-01)

## Decisions

- 2026-01-10: client reports use paid PMPM; actuarial reports use incurred PMPM with completion. (src: team-method-review-2026-01)
- 2026-04-22: medical and pharmacy PMPM are shown separately and combined. (src: team-method-review-2026-04)
- 2026-08-05: capitation payments are included in medical PMPM. (src: team-method-review-2026-08)

## How it fits

Draws on [[claims-hub]], [[pharmacy-hub]] and [[membership-hub]]. It is the base of [[trend-analysis]] and [[medical-loss-ratio]] comparisons, and it is read together with [[utilization-per-1000]] to see whether cost moves with volume or with price. Account managers often ask for PMPM without claimants over the stop-loss deductible; see [[stop-loss]]. Typical commercial medical PMPM in our book runs 380 to 520. (src: renewal-review-2026-03)

## Conflicts
