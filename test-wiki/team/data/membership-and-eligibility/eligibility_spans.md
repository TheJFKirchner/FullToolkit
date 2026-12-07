---
description: One row per member coverage span: group, product and dates.
template: table
tags: [membership]
---

# eligibility_spans

## Overview

- Holds the date ranges during which each member was covered under a group and product. (src: enrollment-platform-file-spec)
- Used to check coverage on a given date and as the source for [[member_months]]. (src: enrollment-platform-file-spec)

## Grain and keys

- One row per member per coverage span. Primary key is `member_id` plus `span_start`. (src: enrollment-platform-file-spec)
- An open span has no `span_end`; a term sets it. (src: enrollment-platform-file-spec)
- Joins to [[group_master]] on `group_id`. (src: enrollment-platform-file-spec)

## Traps

- Overlapping spans for one member must be merged before counting. (src: analytics-team-trap-list-2026)
- A retroactive termination changes `span_end` in place and the old value is not kept. (src: enrollment-platform-file-spec)
- Some clients send eligibility by file only once a month; their spans change in steps. (src: enrollment-platform-file-spec)
- Counting spans as members overstates membership for anyone who changed product mid-year. (src: analytics-team-trap-list-2026)

## Reference

- Loaded nightly from the enrollment platform; weekend files are smaller. (src: data-office-load-calendar-2026)
- History kept: all spans back to 2015. (src: enrollment-platform-file-spec)

## How it fits

- Database: [[membership-and-eligibility]]. Hub: [[membership-hub]]. (src: enrollment-platform-file-spec)
- Source of [[member_months]]; used with [[claims_header]] to test claims against coverage. (src: enrollment-platform-file-spec)
- The span dates also decide which contract year a member falls in for [[stop-loss]]. (src: enrollment-platform-file-spec)

## Conflicts
