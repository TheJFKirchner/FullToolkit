---
description: Checks every query behind a client-facing number must pass: filters, joins, labels and suppression.
template: concept
tags: [claims, membership]
---

# client-number-sql-checks

## Overview

A checklist for any query that feeds a client-facing number. (src: 2026-11-20-notes-eligibility-and-sql-checks)

## What is known

- Denied claims are excluded from cost and kept in volume only when asked; they sit in [[claims_header]]. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Paid and allowed amounts must be used consistently within one query. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Pharmacy must be included or excluded on purpose and labelled as such; see [[pharmacy-hub]]. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Group ids must be checked against the current client list, and a merged group has two ids; see [[group_master]]. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Small-cell suppression applies to any table with member counts under 11, per the data use agreement. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Joining claims to eligibility on member id alone duplicates rows for members with two spans; see [[eligibility_spans]]. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- A left join from members to claims followed by a WHERE on a claim column becomes an inner join. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Some SQL engines use integer division that truncates [[pmpm]], so values must be cast to decimal first. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- The standard date window for renewal queries is 24 complete paid months. (src: 2026-11-20-notes-eligibility-and-sql-checks)
- Checks must be re-run after any change to the date window. (src: 2026-11-20-notes-eligibility-and-sql-checks)

## How it fits

See [[claims-hub]], [[membership-hub]] and [[renewal-cycle]].

## Conflicts
