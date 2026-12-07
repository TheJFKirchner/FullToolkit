---
description: Share of members, and of cost, from claimants over 50,000 paid in a rolling 12 months.
template: metric
tags: [claims, stop-loss]
---

# high-cost-claimant-rate

## Overview

The high-cost claimant rate shows how many members pass the cost threshold and what share of paid cost they carry. Account managers use it before renewal meetings and analysts use it to explain swings in small-group PMPM. (src: renewal-review-2026-03)

## Definition

A high-cost claimant is a member with 50,000 or more of paid claims in a rolling 12 months. The rate is high-cost claimants / members with at least one member month in the window, and the cost share is their paid cost / total paid cost. (src: team-method-review-2026-01)

## Calculation

1. Take paid amounts by member from [[claims_header]], latest versions only, over the last twelve complete paid months. (src: hcc-method-note-2026-01)
2. Add [[pharmacy_claims]] paid amounts only when the client's report definition includes pharmacy. (src: hcc-method-note-2026-01)
3. Sum per member and keep members at or above 50,000. (src: team-method-review-2026-01)
4. Count members from [[eligibility_spans]] or [[member_months]] for the same window as the denominator. (src: hcc-method-note-2026-01)
5. Divide to get the rate; divide their cost by total paid for the cost share. (src: hcc-method-note-2026-01)

## Pitfalls

- The threshold is on paid, not allowed; mixing them changes who qualifies. (src: hcc-method-note-2026-01)
- For groups under 50 members a claimant can be identified even without a name; suppress detail. (src: privacy-guidance-2026-05)
- A claim reversed and re-billed appears twice in [[claims_header]]; net it before summing. (src: claims-warehouse-guide-2026-02)
- Members over the stop-loss deductible are a subset only when the deductible is above the threshold; check the contract in [[sl_contracts]]. (src: stop-loss-summary-sheet-2026-04)

## Decisions

- 2026-01-18: the threshold is 50,000 paid in a rolling 12 months for all reports. (src: team-method-review-2026-01)
- 2026-05-27: reports show diagnosis category only, no diagnosis codes for groups under 100 members. (src: privacy-guidance-2026-05)

## How it fits

Defined further on [[high-cost-claimants]]. It is the reason [[trend-analysis]] is shown with and without these members and it explains movement in [[pmpm]]. Related to [[stop-loss-recovery-ratio]] and the [[stop-loss]] concept. Uses [[claims-hub]]. (src: team-method-review-2026-03)

## Conflicts
