---
description: Scoring member health risk from diagnoses so cost can be compared fairly across populations.
template: concept
tags: [risk-adjustment, claims, renewals]
---

# risk-adjustment

## Overview

Risk adjustment scores each member's expected cost from diagnoses, age and sex. It is used to compare groups fairly and to explain cost differences at renewal. Scores come from a licensed grouper run monthly by the data platform team. (src: risk-scoring-guide-2026-02)

## What is known

- A risk score is expected cost relative to the reference population average of 1.0. The reference is the grouper's, not our book's, so 1.0 is not our average. (src: risk-scoring-guide-2026-02)
- Scores are held in [[risk_scores]], one set per member and run. (src: risk-scoring-guide-2026-02)
- Diagnoses used by the grouper come from the claim diagnosis fields on [[claims_header]]. (src: risk-scoring-guide-2026-02)
- Risk-adjusted PMPM = [[pmpm]] / average risk score. Normalised score = score / book average for the same period. (src: risk-scoring-guide-2026-02)
- Client reports use a 12-month diagnosis window ending three months before the report month (decided 2026-02-28). (src: team-method-review-2026-02)
- Members with fewer than six months of eligibility get the demographic-only score (decided 2026-07-12); this understates risk for sick new joiners. Eligibility is read from [[eligibility_spans]]. (src: team-method-review-2026-07)
- The grouper version changed in 2026-04; scores before and after are not comparable, so check the version column before comparing. (src: risk-scoring-guide-2026-04)
- Large score jumps in small groups often trace to a few members in [[high-cost-claimants]]. (src: renewal-review-2026-03)
- Diagnoses on claims reach the score only after payment, so the score lags like cost does; see [[run-out]]. (src: risk-scoring-guide-2026-02)

## How it fits

Adjusts [[pmpm]] and supports [[trend-analysis]] when the member mix changes. Used in the [[renewal-cycle]] to explain why a group's cost differs from the book. Source tables: [[risk_scores]], [[claims-hub]] and [[membership-hub]].

## Conflicts
