---
description: One row per member per month, counted from the eligibility snapshot on the 15th.
template: table
tags: [membership]
---

# member_months

## Overview

- Counts each enrolled member for each month; the denominator for [[pmpm]] and other per-member rates. (src: eligibility-snapshot-procedure-2026)

## Grain and keys

- One row per member per month. Primary key is `member_id` plus `month_start`. (src: eligibility-snapshot-procedure-2026)
- A member is counted for a month if enrolled on the 15th of that month; the row comes from that snapshot. (src: eligibility-snapshot-procedure-2026)
- Dependents are separate rows with their own `member_id`; subscribers are not weighted. (src: eligibility-snapshot-procedure-2026)
- Join to [[claims_header]] on `member_id` and service month; group attributes join through [[group_master]]. (src: eligibility-snapshot-procedure-2026)

## Traps

- Counting a member for any day of the month overstates member months by 1 to 2 percent. (src: analytics-team-trap-list-2026)
- Retroactive terminations remove past rows; reports run before the retro change will not match. (src: analytics-team-trap-list-2026)
- A member can sit in two groups in one month on a transfer; the snapshot keeps only the group on the 15th. (src: eligibility-snapshot-procedure-2026)

## Reference

- Open months are rebuilt nightly after the enrollment platform load; closed months change only on a retro termination. (src: data-office-load-calendar-2026)
- Retro terminations are allowed up to 60 days back under most client contracts. (src: enrollment-platform-file-spec)
- Average membership is member months divided by the number of months. (src: eligibility-snapshot-procedure-2026)
- History kept: 2019-01 to the current month. (src: data-office-load-calendar-2026)

## How it fits

- Database: [[membership-and-eligibility]]. Hub: [[membership-hub]]. (src: eligibility-snapshot-procedure-2026)
- Built from [[eligibility_spans]]; the denominator of [[pmpm]], [[utilization-per-1000]] and [[high-cost-claimant-rate]]. (src: eligibility-snapshot-procedure-2026)

## Conflicts
