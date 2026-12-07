---
description: The carrier's stop-loss files: contracts, deductible lists and reimbursements.
template: database
tags: [stop-loss, finance]
---

# stop-loss-vendor-feed

## Overview

- Holds what the stop-loss carrier sends: contract terms, who has passed the deductible and what has been reimbursed. Used by analytics and account managers. (src: stop-loss-vendor-feed-guide-2026)

## Real name

- Real name `SLX_FEED`, in the vendor feed schema of the enterprise data warehouse. (src: stop-loss-vendor-feed-guide-2026)

## Tables

- [[sl_reimbursements]]: payments received from the carrier. (src: data-office-load-calendar-2026)
- [[sl_contracts]]: deductible rules and basis per contract year. (src: data-office-load-calendar-2026)
- [[sl_claims_over_deductible]]: the carrier's list of members over the specific deductible. (src: data-office-load-calendar-2026)

## Loading

- Carrier files arrive monthly in the first week and are loaded as received; contract rows come from the summary sheet at renewal. (src: data-office-load-calendar-2026)

## Traps

- The carrier's numbers come from its own copy of the claims and trail ours; see the differences on [[stop-loss-hub]]. (src: stop-loss-vendor-feed-guide-2026)
- Reimbursements lag claims by one to three months. (src: stop-loss-vendor-feed-guide-2026)

## How it fits

- Tables belong to [[stop-loss-hub]]. (src: data-office-load-calendar-2026)
- Used with [[claims-warehouse]] for paid claims and [[membership-and-eligibility]] for contract years; background in [[stop-loss]]. (src: data-office-load-calendar-2026)

## Conflicts
