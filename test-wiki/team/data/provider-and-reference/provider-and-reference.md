---
description: Reference data: providers, DRG codes and member risk scores.
template: database
tags: [providers, risk-adjustment]
---

# provider-and-reference

## Overview

- Holds the lookup data claims are joined to, plus the risk scores. Used for cuts by specialty, DRG and illness burden. (src: provider-data-governance-note-2026)

## Real name

- Real name `REF_PROD`, in the reference schema of the enterprise data warehouse. (src: provider-data-governance-note-2026)

## Tables

- [[provider_master]]: provider specialty and network status. (src: data-office-load-calendar-2026)
- [[drg_reference]]: DRG codes and weights by grouper version. (src: data-office-load-calendar-2026)
- [[risk_scores]]: vendor risk score per member. (src: data-office-load-calendar-2026)

## Loading

- Provider data refreshes monthly, DRG yearly and risk scores quarterly. (src: data-office-load-calendar-2026)

## Traps

- Reference tables hold current values or versioned values; joining without picking the right version multiplies rows. (src: drg-grouper-release-notes-2026)

## How it fits

- No hub: each table is the only source of its kind. (src: data-office-load-calendar-2026)
- Used with [[claims-warehouse]] and [[membership-and-eligibility]]; see [[risk-adjustment]]. (src: data-office-load-calendar-2026)

## Conflicts
