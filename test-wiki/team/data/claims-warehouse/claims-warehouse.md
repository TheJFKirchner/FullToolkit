---
description: The warehouse database holding medical and pharmacy claims and the monthly paid totals.
template: database
tags: [claims, pharmacy, finance]
---

# claims-warehouse

## Overview

- Holds paid claims for the self-funded book: medical headers and lines, pharmacy fills, adjustment reasons and finance totals. Used by every analyst on the team. (src: edw-clm-design-note-2025)

## Real name

- Real name `EDW_CLM_PRD01`, in the production enterprise data warehouse, schema `CLM`; older years are in the archive schema. (src: edw-clm-design-note-2025)

## How to query

- Connection file `claims-warehouse`, in `connection-code/connections/`. The sample database is a local file and speaks SQLite. Queries run only through `connection-code/run_sql.py`. (src: claims-warehouse connection file)

## Tables

- [[claims_header]]: the claim-level source for paid, allowed and claim counts. (src: data-office-load-calendar-2026)
- [[claims_line]]: the line detail behind each claim. (src: data-office-load-calendar-2026)
- [[pharmacy_claims]]: drug fills. (src: data-office-load-calendar-2026)
- [[claim_adjustments]]: why a claim was adjusted or reversed. (src: data-office-load-calendar-2026)
- [[finance_paid_summary]]: monthly paid totals that tie to the ledger. (src: data-office-load-calendar-2026)

## Loading

- Claims tables load nightly from the claims platform and the pharmacy benefit manager; the load calendar lists the exceptions. (src: data-office-load-calendar-2026)
- The finance summary loads once a month after close. (src: data-office-load-calendar-2026)

## Traps

- Mixing a claims total with the finance total for the same month without removing the date-basis differences gives a gap that is not an error. (src: finance-ledger-tieout-procedure-2026)
- Querying while the nightly load runs (until about 06:00) can return half-loaded days. (src: data-office-load-calendar-2026)

## How it fits

- Tables belong to [[claims-hub]]; two also to [[pharmacy-hub]]. (src: data-office-load-calendar-2026)
- Used with [[membership-and-eligibility]] for rates per member and with [[stop-loss-vendor-feed]] for net cost. (src: data-office-load-calendar-2026)

## Conflicts
