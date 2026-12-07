---
description: One row per provider: specialty, network status and taxpayer id.
template: table
tags: [providers]
---

# provider_master

## Overview

- The provider reference list that claims join to for specialty, network status and location. (src: provider-data-governance-note-2026)

## Grain and keys

- One row per provider. Primary key is `provider_id`. (src: provider-data-governance-note-2026)
- Joins to [[claims_header]] and [[claims_line]] on `provider_id`. (src: provider-data-governance-note-2026)

## Traps

- Only the current network status is kept, so an old claim shows today's status, not the status on its service date. (src: provider-data-governance-note-2026)
- One practice can have several `provider_id` values, one per billing location; group by taxpayer id to see the practice. (src: provider-data-governance-note-2026)
- Specialty is the provider's primary specialty only. (src: provider-data-governance-note-2026)

## Reference

- Refreshed monthly from the credentialing system. (src: data-office-load-calendar-2026)
- Terminated providers stay in the table with an end date. (src: provider-data-governance-note-2026)

## How it fits

- Database: [[provider-and-reference]]. No hub: this is the only provider source. (src: provider-data-governance-note-2026)
- Used with [[claims_header]] in [[utilization-per-1000]] and [[trend-analysis]] cuts by specialty. (src: provider-data-governance-note-2026)

## Conflicts
