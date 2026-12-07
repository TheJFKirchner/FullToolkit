---
description: Members whose paid claims pass a cost threshold in a rolling year; how they are found and reported.
template: concept
tags: [claims, stop-loss, renewals]
---

# high-cost-claimants

## Overview

A high-cost claimant (HCC) is a member whose paid claims in a rolling 12 months reach 50,000. A small number of them drive a large share of cost in most groups. (src: team-method-review-2026-01)

## What is known

- The threshold is 50,000 of paid claims in a rolling 12 months (decided 2026-01-18); the rolling 12 months are the last twelve complete paid months. (src: team-method-review-2026-01)
- Thresholds are on paid, not allowed; mixing them changes who qualifies. (src: hcc-method-note-2026-01)
- Paid amounts come from [[claims_header]], latest versions only. Pharmacy cost is included only if the client's report definition says so. (src: hcc-method-note-2026-01)
- Reports go to account managers monthly with a diagnosis category, never with member names. (src: renewal-review-2026-03)
- Since 2026-05-27 only the diagnosis category is shown, with no codes for groups under 100 members. (src: privacy-guidance-2026-05)
- In groups under 50 members an HCC can be identified without a name, so detail is suppressed. (src: privacy-guidance-2026-05)
- Diagnosis category is the grouper's top-level category for the member's highest-cost condition. (src: risk-scoring-guide-2026-02)
- Account managers want lists before renewal meetings, so plan for the request in the month before. (src: renewal-review-2026-03)
- Members above a stop-loss deductible are a subset of HCCs when the deductible is at or above the threshold. (src: stop-loss-summary-sheet-2026-04)
- Their cost swings small-group [[pmpm]], so [[trend-analysis]] is shown with and without them. (src: team-method-review-2026-03)

## How it fits

Counted by [[high-cost-claimant-rate]]. Drives exposure under [[stop-loss]], with contracts in [[sl_contracts]]. Moves scores in [[risk-adjustment]]. A common topic at the [[renewal-cycle]]. Uses [[claims-hub]].

## Conflicts

The earlier page gave a default threshold of 100,000, with 50,000 as a client option (src: team-method-review-2026-01). The agreed team figure is 50,000 for all reports (src: sample-wiki-fixed-facts-2026-12); this page follows the latter.
