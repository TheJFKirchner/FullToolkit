---
description: The eligibility file layouts clients send and the quirks to check before using the counts.
template: concept
tags: [membership]
---

# eligibility-file-layouts

## Overview

Clients send eligibility in more than one layout, and several quirks change counts if they are not caught. (src: 2026-11-20-notes-eligibility-and-sql-checks)

## What is known

- Standard eligibility files have one row per member per coverage span, with effective and termination dates. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Change-file layouts hold adds, changes and terms since the last file, marked with action codes A (add), C (change) and T (term). (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Full-file layouts hold every active member as of the file date. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- One client sends full-file replacements named like change files, so the file name does not show the layout. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Some files put the subscriber's id in the dependent id column for children. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Some clients send a last-day-of-month termination as the first day of the next month. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Weekend files can be partial, so a smaller file must not be read as terminations until checked; the enrollment platform team can resend a partial file. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- When member counts move more than 2 percent month to month, the raw file counts should be compared first. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Most quirks appear in the first file after a plan year starts. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Duplicate spans for one member usually come from a layout change in the middle of the year. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Merged groups can send two files for one month during the transition. (src: 2026-11-20-notes-eligibility-and-sql-checks)

## How it fits

See [[eligibility_spans]], [[member_months]] and [[membership-hub]].

## Conflicts
