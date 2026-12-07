---
description: Count of services per 1,000 members per year, to separate volume from price in cost changes.
template: metric
tags: [claims, membership, providers]
---

# utilization-per-1000

## Overview

Utilization per 1,000 counts services used per thousand members, annualised. It shows whether a change in [[pmpm]] comes from more services or from a higher price per service. Analytics reports it for inpatient admissions, emergency visits and prescriptions. (src: utilization-method-note-2026-04)

## Definition

Utilization per 1,000 = (service count / member months) x 12 x 1,000, for one service category, one population and one period. (src: utilization-method-note-2026-04)

## Calculation

1. Pick the service category and the period, on paid basis. (src: utilization-method-note-2026-04)
2. Admissions: count distinct `claim_id` of inpatient claims in [[claims_header]], latest version only; emergency visits are counted from [[claims_line]] by place-of-service line. (src: utilization-method-note-2026-04)
3. Prescriptions: count fills in [[pharmacy_claims]], one row per fill. (src: utilization-method-note-2026-04)
4. Group hospitals and facilities using [[provider_master]] and classify inpatient stays using [[drg_reference]]. (src: utilization-method-note-2026-04)
5. Denominator: rows of [[member_months]] for the same members and months. (src: utilization-method-note-2026-04)
6. Apply the formula in the definition. (src: utilization-method-note-2026-04)

## Pitfalls

- Counting rows of [[claims_header]] instead of distinct claims counts adjustments as extra visits. (src: claims-warehouse-guide-2026-02)
- Counting lines in [[claims_line]] as visits inflates the figure; a visit has several lines. (src: utilization-method-note-2026-04)
- Pharmacy fills of 30 and 90 days count equally; adjust to days supply if comparing prescriptions across plans. (src: utilization-method-note-2026-04)
- Small groups give unstable rates; show them over 24 months. (src: utilization-method-note-2026-04)

## Decisions

- 2026-04-14: utilization is reported on paid basis and annualised to 12 months. (src: team-method-review-2026-04)
- 2026-09-22: emergency visits that end in an admission count as admissions only. (src: team-method-review-2026-09)

## How it fits

Read next to [[pmpm]] and [[trend-analysis]]: if utilization is flat and PMPM rises, price drives it. Draws on [[claims-hub]], [[pharmacy-hub]] and [[membership-hub]].

## Conflicts
