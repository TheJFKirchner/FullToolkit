---
description: Year-over-year change in cost per member, on rolling 12 months, with high-cost claimants in and out.
template: metric
tags: [claims, renewals, finance]
---

# trend-analysis

## Overview

Trend is the change in cost per member from one year to the next, and it is the number clients ask about first at renewal. It is reported on PMPM, never on total dollars, so that a group that grew or shrank is not mistaken for one whose costs changed. It is shown for medical and pharmacy separately and combined. (src: team-method-review-2026-02)

## Definition

Trend = rolling 12-month PMPM / prior rolling 12-month PMPM - 1. The rolling 12 months are the latest 12 complete months; the prior period is the 12 months before them. Each trend figure is shown twice: with all members, and with high-cost claimants removed. (src: team-method-review-2026-03)

## Calculation

1. Compute [[pmpm]] for the current 12 months: summed paid cost from [[claims_header]] (latest versions) and [[pharmacy_claims]], over summed rows of [[member_months]]. (src: trend-method-note-2026-03)
2. Compute the same for the prior 12 months. (src: trend-method-note-2026-03)
3. For client reports use paid basis; for actuarial work use incurred basis with [[completion-factors]] applied. (src: team-method-review-2026-02)
4. Divide current by prior and subtract one. (src: trend-method-note-2026-03)
5. Repeat after excluding members over the 50,000 paid threshold in the window, as counted in [[high-cost-claimant-rate]]. (src: team-method-review-2026-03)

## Pitfalls

- Comparing a complete prior period with an incomplete current one understates trend; apply completion first or leave the last three months out. (src: actuarial-methods-memo-2026-03)
- A change in member mix can look like trend; when a group adds a large block of new members, say that the populations differ. (src: team-method-review-2026-07)
- One member over the threshold can turn a flat year into a double-digit increase for a small group, which is why the in-and-out pair is always shown. (src: renewal-review-2026-03)
- Broker or national trend figures are on a different basis and are not comparable with ours. (src: renewal-review-2026-03)

## Decisions

- 2026-02-11: trend is reported on paid PMPM for client reports and on incurred PMPM for actuarial work. (src: team-method-review-2026-02)
- 2026-03-04: every trend figure is shown twice, all members and excluding high-cost claimants. (src: team-method-review-2026-03)
- 2026-07-20: the comparison is the latest 12 months against the 12 months before, not calendar year against calendar year. (src: team-method-review-2026-07)

## How it fits

Built from [[pmpm]], so every pitfall there applies. Read with [[utilization-per-1000]] to separate volume from price, and with [[ibnr]] for the incurred view. Used in the [[renewal-cycle]]. Draws on [[claims-hub]], [[pharmacy-hub]] and [[membership-hub]].

## Conflicts
