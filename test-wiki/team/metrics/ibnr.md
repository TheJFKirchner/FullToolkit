---
description: Estimate of claims incurred but not yet paid, applied to recent months of an incurred view.
template: metric
tags: [reserving, claims, finance]
---

# ibnr

## Overview

IBNR is the estimated cost of claims already incurred but not yet paid. Actuarial sets it each month; analytics applies it and never computes it for official numbers. It is needed for any incurred-basis view of the last three months. (src: actuarial-methods-memo-2026-03)

## Definition

IBNR for a month = completed incurred cost - paid to date, where completed incurred = paid to date / completion factor for that month's lag. (src: actuarial-methods-memo-2026-03)

## Calculation

1. Take paid to date by service month from [[claims_header]], latest versions only. (src: actuarial-methods-memo-2026-03)
2. Look up the completion factor for each of the last three service months in [[completion-factors]], by line of business. (src: actuarial-methods-memo-2026-03)
3. Divide paid to date by the factor to get completed incurred. (src: actuarial-methods-memo-2026-03)
4. Subtract paid to date; the difference is IBNR for that month. (src: actuarial-methods-memo-2026-03)
5. Months older than three are taken as paid-complete, so no factor is applied. (src: actuarial-methods-memo-2026-03)

## Pitfalls

- The factor for the latest month is very large; do not show that month on an incurred basis without a caveat. (src: actuarial-methods-memo-2026-03)
- A claims backlog at the platform makes recent months look low; check the paid-lag report first. (src: claims-operations-note-2026-05)
- Factors are by line of business; applying the commercial factor to Medicare business is wrong. (src: actuarial-methods-memo-2026-03)
- IBNR does not cover open stop-loss reimbursements, which actuarial reserves for separately. (src: actuarial-methods-memo-2026-03)

## Decisions

- 2026-01-25: analytics uses actuarial completion factors as delivered, with no local adjustment. (src: team-method-review-2026-01)
- 2026-06-30: factors are refreshed on the fifth business day of each month. (src: actuarial-calendar-2026-06)

## How it fits

Completes incurred [[pmpm]] and the [[medical-loss-ratio]] for recent months, and is the reason [[trend-analysis]] on an incurred basis needs care. See [[paid-versus-incurred]] for the two bases and [[run-out]] for why claims arrive late. Uses [[claims-hub]]. (src: actuarial-methods-memo-2026-03)

## Conflicts
