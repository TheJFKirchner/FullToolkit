---
description: One row per claim line; procedure, revenue code, units and line-level amounts.
template: table
tags: [claims, providers]
---

# claims_line

## Overview

- Holds the lines of each claim: what was billed, how many units and what each line paid. (src: claims-platform-extract-spec-v4)
- Used for utilization by service type, DRG and procedure analysis and for line-level audits of large claims. (src: claims-platform-extract-spec-v4)

## Grain and keys

- One row per claim line. Primary key is `claim_id`, `adjustment_no` and `line_no`. (src: edw-clm-design-note-2025)
- Join to [[claims_header]] on `claim_id` plus `adjustment_no`; a line belongs to exactly one header version. (src: edw-clm-design-note-2025)
- Facility inpatient lines carry the DRG code, which joins to [[drg_reference]]. (src: drg-grouper-release-notes-2026)

## Traps

- A new header version repeats its lines, so summing lines across all versions double counts; filter to the same version as the header. (src: analytics-team-trap-list-2026)
- Line paid amounts add up to the header paid amount only on the latest version. (src: analytics-team-trap-list-2026)
- Units mean different things by procedure type (visits, minutes, days); never sum units across types. (src: claims-platform-extract-spec-v4)
- Counting rows as claims overstates claim volume; count distinct `claim_id` on [[claims_header]] instead. (src: analytics-team-trap-list-2026)

## Reference

- Loaded nightly with [[claims_header]], in the same extract. (src: data-office-load-calendar-2026)
- Retention matches [[claims_header]]: seven years online. (src: edw-clm-design-note-2025)
- Revenue codes are filled on facility lines only. (src: claims-platform-extract-spec-v4)

## How it fits

- Database: [[claims-warehouse]]. Hub: [[claims-hub]]. (src: claims-platform-extract-spec-v4)
- Joins to [[claims_header]], [[drg_reference]] and [[provider_master]]. (src: claims-platform-extract-spec-v4)
- Feeds [[utilization-per-1000]] and the service-type cuts of [[trend-analysis]]. (src: claims-platform-extract-spec-v4)

## Conflicts
