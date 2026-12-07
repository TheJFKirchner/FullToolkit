---
description: One row per employer group: funding type, contract year and renewal date.
template: table
tags: [membership, renewals]
---

# group_master

## Overview

- The list of employer groups the team reports on, with the attributes that drive grouping and renewal timing. (src: enrollment-platform-file-spec)
- Used to roll members and claims up to a group and to find which groups renew when. (src: enrollment-platform-file-spec)

## Grain and keys

- One row per employer group. Primary key is `group_id`. (src: enrollment-platform-file-spec)
- Joins to [[member_months]], [[eligibility_spans]], [[claims_header]] and [[finance_paid_summary]] on `group_id`. (src: enrollment-platform-file-spec)

## Traps

- Only the current values are kept; a changed renewal date or funding type overwrites the old one, so history is not reproducible from this table. (src: enrollment-platform-file-spec)
- Terminated groups stay in the table with an inactive flag; filter them out of current-membership counts. (src: analytics-team-trap-list-2026)
- Contract year start can differ from the renewal date after a short-term extension. (src: reinsurance-contract-summary-template)

## Reference

- Refreshed nightly from the enrollment platform. (src: data-office-load-calendar-2026)
- Funding type values are self-funded, fully insured and level-funded. (src: enrollment-platform-file-spec)

## How it fits

- Database: [[membership-and-eligibility]]. Hub: [[membership-hub]]. (src: enrollment-platform-file-spec)
- Renewal timing: [[renewal-cycle]]. Stop-loss contracts per group: [[sl_contracts]]. (src: enrollment-platform-file-spec)

## Conflicts
