---
description: Personal additions to pmpm: swing checks, pharmacy jumps and small-group display.
template: metric
twin_of: pmpm
tags: [claims, pharmacy]
---

# pmpm

Team page: [[pmpm]]. This page holds only my additions to it; read the team page first.

## Overview

## Definition

## Calculation

## Pitfalls

- Before explaining any PMPM swing over 15 percent, [[high-cost-claimants]] must be checked. (src: 2026-11-20-notes-pmpm-and-trend)
- Pharmacy trend jumps in the month a specialty drug starts for one member, so the pharmacy claimant list is checked before reading a pharmacy increase. (src: 2026-11-20-notes-pmpm-and-trend)
- Pharmacy rebates arrive quarterly, so net pharmacy PMPM jumps in rebate months. (src: 2026-11-20-notes-pmpm-and-trend) #hunch

- Paid PMPM for the most recent month reads lower than a later rerun of the same month, because claims for terminated members arrive months late. (src: 2026-11-24-claims-sample-project)

## Decisions

- For any group under 500 members, rolling-12 PMPM is shown next to the monthly value. (src: 2026-11-20-notes-pmpm-and-trend)
- 2026-10-12: use rolling-12 PMPM for Client C because the group is too small for monthly values. (src: 2026-11-20-notes-stop-loss-and-q4-renewal)

## How it fits

See [[client-number-sql-checks]] and [[renewal-deck-conventions]].

## Conflicts
