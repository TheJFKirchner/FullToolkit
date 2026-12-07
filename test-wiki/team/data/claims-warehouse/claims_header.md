---
description: One row per medical claim version; the main source for paid and allowed amounts.
template: table
tags: [claims, finance]
---

# claims_header

## Overview

- Holds the header of every professional and facility claim, one row for the original and one for each adjustment or reversal. (src: claims-platform-extract-spec-v4)
- Main source for paid, allowed and billed amounts and for claim counts. (src: claims-platform-extract-spec-v4)
- Pharmacy claims are not here; they are in [[pharmacy_claims]]. Column definitions are in the dictionary file beside this page. (src: claims-platform-extract-spec-v4)

## Grain and keys

- One row per claim version: `claim_id` repeats and `adjustment_no` counts up, 0 for the original. Primary key is `claim_id` plus `adjustment_no`. (src: edw-clm-design-note-2025)
- Each adjustment or reversal adds a row; the reason is in [[claim_adjustments]], joined on `claim_id` plus `adjustment_no`. (src: claims-platform-extract-spec-v4)
- Join key to [[claims_line]] is `claim_id` plus `adjustment_no`; join to [[member_months]] on `member_id` and the service month. (src: claims-platform-extract-spec-v4)

## Traps

- Summing every version double counts adjusted claims; keep the highest `adjustment_no` per `claim_id`, or net the reversals. (src: analytics-team-trap-list-2026)
- Denied claims stay in the table with paid amount zero; they count in claim volume unless filtered. (src: analytics-team-trap-list-2026)
- `service_from_date` is the first date of service on the header; long facility stays span months. (src: claims-platform-extract-spec-v4)
- `paid_amt` excludes member cost share; `allowed_amt` includes it. (src: claims-platform-extract-spec-v4)
- Claims for terminated members can arrive months later; do not drop rows outside eligibility without checking. (src: analytics-team-trap-list-2026)
- Paid basis uses `paid_date`; incurred basis uses the service date and needs [[completion-factors]] for the last three months. See [[paid-versus-incurred]]. (src: analytics-team-trap-list-2026)

## Reference

- Loaded nightly from the claims platform extract; the load finishes around 06:00, with a full refresh on the first Sunday of each month. (src: data-office-load-calendar-2026)
- Retention: seven years online, older years in the archive schema. (src: edw-clm-design-note-2025)
- Status values: paid, denied, pending, reversed. (src: claims-platform-extract-spec-v4)
- A backfill of 2024 facility claims ran on 2026-05-17; totals for that year changed slightly. (src: data-office-load-calendar-2026)
- The claims platform team owns the extract; raise load failures in their queue. (src: data-office-load-calendar-2026)

## How it fits

- Database: [[claims-warehouse]]. Hub: [[claims-hub]]. (src: claims-platform-extract-spec-v4)
- Feeds [[pmpm]], [[medical-loss-ratio]], [[trend-analysis]], [[high-cost-claimant-rate]] and [[utilization-per-1000]]. (src: analytics-team-trap-list-2026)
- Lag triangles for [[ibnr]] are built from paid date and service date on this table. (src: analytics-team-trap-list-2026)
- Stop-loss work nets reversals here before summing toward a deductible: [[stop-loss]]. (src: stop-loss-vendor-feed-guide-2026)

## Conflicts
