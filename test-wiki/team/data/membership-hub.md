---
description: Where enrollment information lives and which table to use.
template: hub
tags: [membership, renewals]
---

# membership-hub

## Overview

- Who was covered, when, and in which employer group. (src: eligibility-snapshot-procedure-2026)

## Sources

| Table | Database | Period covered | Used for |
| --- | --- | --- | --- |
| [[member_months]] | [[membership-and-eligibility]] | 2019-01 to current month | Counts for per-member rates |
| [[eligibility_spans]] | [[membership-and-eligibility]] | 2015 to present | Coverage on a specific date |
| [[group_master]] | [[membership-and-eligibility]] | Current values only | Group attributes and renewal timing |

## Which to use

- Any rate per member: [[member_months]]. (src: eligibility-snapshot-procedure-2026)
- Was this member covered on this date, or what coverage did they have: [[eligibility_spans]]. (src: enrollment-platform-file-spec)
- Group funding type or renewal date: [[group_master]]. (src: enrollment-platform-file-spec)

## Differences

- [[member_months]] counts the 15th only; [[eligibility_spans]] counts any day, so the two do not give the same membership for a month. (src: eligibility-snapshot-procedure-2026)
- [[group_master]] has no history, while the other two do. (src: enrollment-platform-file-spec)

## How it fits

- Metrics: [[pmpm]], [[utilization-per-1000]], [[high-cost-claimant-rate]]. Related: [[renewal-cycle]]. (src: data-office-load-calendar-2026)
- Related hubs: [[claims-hub]], [[stop-loss-hub]]. (src: data-office-load-calendar-2026)

## Conflicts
