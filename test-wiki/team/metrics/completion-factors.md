---
description: Share of eventual incurred cost already paid after n months of lag, used to complete recent months.
template: metric
tags: [reserving, claims]
---

# completion-factors

## Overview

A completion factor says how much of a service month's eventual cost has been paid after a given number of months. Actuarial publishes them; analytics loads them into a lookup table and uses them to complete the last three months of an incurred view. (src: actuarial-methods-memo-2026-03)

## Definition

Completion factor(n) = paid after n months of lag / eventual incurred cost for the same service month, a share between 0 and 1. (src: actuarial-methods-memo-2026-03)

## Calculation

1. Actuarial builds a lag triangle: service month by paid month, filled from paid date and service date on [[claims_header]]. (src: actuarial-methods-memo-2026-03)
2. For each lag, the cumulative paid share is compared with the settled share of older months to give the factor. (src: actuarial-methods-memo-2026-03)
3. Factors are delivered by line of business and lag; analytics loads them unchanged. (src: team-method-review-2026-01)
4. Completed incurred = paid to date / factor, as set out on [[ibnr]]. (src: actuarial-methods-memo-2026-03)
5. Only the last three service months get a factor; older months are treated as complete. (src: actuarial-methods-memo-2026-03)

## Pitfalls

- The one-month-lag factor is small, so dividing by it magnifies noise; label that month provisional. (src: actuarial-methods-memo-2026-03)
- Using last month's file after the refresh gives a different completed figure than a colleague's; note the file date on the output. (src: actuarial-calendar-2026-06)
- Factors cannot be applied to a single group of a few members, where paid timing is erratic; apply them at book or large-group level. (src: actuarial-methods-memo-2026-03)
- Factors assume the usual payment speed; a processing backlog breaks that assumption. (src: claims-operations-note-2026-05)

## Decisions

- 2026-01-25: analytics applies factors as delivered, no local adjustment. (src: team-method-review-2026-01)
- 2026-06-30: the file is refreshed on the fifth business day of each month. (src: actuarial-calendar-2026-06)

## How it fits

Feeds [[ibnr]], incurred [[pmpm]] and [[trend-analysis]]. The distinction between bases is on [[paid-versus-incurred]]; the lag itself is described on [[run-out]]. Source claims are in [[claims-hub]]. (src: actuarial-methods-memo-2026-03)

## Conflicts
