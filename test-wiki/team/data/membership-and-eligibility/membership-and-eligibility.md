---
description: The database of who was enrolled, when and in which employer group.
template: database
tags: [membership]
---

# membership-and-eligibility

## Overview

- Holds coverage spans, the monthly member counts built from them and the employer group list. Used for every per-member rate. (src: eligibility-snapshot-procedure-2026)

## Real name

- Real name `MBR_ELIG`, in the enterprise data warehouse, schema `MBR`. (src: enrollment-platform-file-spec)

## Tables

- [[member_months]]: monthly member counts, the denominator for rates. (src: data-office-load-calendar-2026)
- [[eligibility_spans]]: coverage date ranges by member. (src: data-office-load-calendar-2026)
- [[group_master]]: employer groups and their renewal attributes. (src: data-office-load-calendar-2026)

## Loading

- Fed nightly by the enrollment platform. Weekend files are smaller. (src: enrollment-platform-file-spec)
- Month counts are taken from the snapshot on the 15th. (src: eligibility-snapshot-procedure-2026)

## Traps

- Retroactive terminations change history after the fact, so a rate reported earlier can differ from the same rate recomputed later. (src: analytics-team-trap-list-2026)
- Clients that send files monthly look flat for weeks and then jump. (src: enrollment-platform-file-spec)

## How it fits

- Tables belong to [[membership-hub]]. (src: data-office-load-calendar-2026)
- Used with [[claims-warehouse]] for [[pmpm]] and with [[stop-loss-vendor-feed]] for contract years. (src: data-office-load-calendar-2026)

## Conflicts
