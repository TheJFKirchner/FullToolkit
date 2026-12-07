---
description: One row per group per month: paid totals that tie to the ledger.
template: table
tags: [finance, claims, pharmacy]
---

# finance_paid_summary

## Overview

- Monthly paid totals by employer group, medical and pharmacy, as booked in the general ledger. (src: finance-ledger-tieout-procedure-2026)
- Used for loss ratios and any figure that must agree with finance. It holds totals only, never claims. (src: finance-ledger-tieout-procedure-2026)

## Grain and keys

- One row per group per month. Primary key is `group_id` plus `ledger_month`. (src: finance-ledger-tieout-procedure-2026)
- Joins to [[group_master]] on `group_id`; it does not join to claim rows. (src: finance-ledger-tieout-procedure-2026)

## Traps

- `ledger_month` is the accounting month, so a claim paid on the last day of a month can land in the next one; it will not match a paid-date total from [[claims_header]] for that month. (src: finance-ledger-tieout-procedure-2026)
- Prior months are restated when the ledger reopens; a pulled total from last quarter can change. (src: finance-ledger-tieout-procedure-2026)
- Stop-loss reimbursements are not netted here. (src: finance-ledger-tieout-procedure-2026)

## Reference

- Loaded once a month, on the fifth business day after month close. (src: data-office-load-calendar-2026)
- Columns are medical paid, pharmacy paid, administration fees and premium. (src: finance-ledger-tieout-procedure-2026)
- History kept: 2019-01 to the latest closed month. (src: data-office-load-calendar-2026)

## How it fits

- Database: [[claims-warehouse]]. Hubs: [[claims-hub]], [[pharmacy-hub]]. (src: finance-ledger-tieout-procedure-2026)
- Feeds [[medical-loss-ratio]] and the finance view of [[pmpm]]. (src: finance-ledger-tieout-procedure-2026)
- Ties to [[claims_header]] and [[pharmacy_claims]] only after the date-basis differences are removed. (src: finance-ledger-tieout-procedure-2026)

## Conflicts
