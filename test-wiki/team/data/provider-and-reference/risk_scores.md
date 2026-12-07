---
description: One row per member per score run: risk score and model version.
template: table
tags: [risk-adjustment, membership]
---

# risk_scores

## Overview

- The risk score for each member from the scoring vendor. (src: risk-score-vendor-spec-2026)
- Used to adjust for illness burden when comparing groups; see [[risk-adjustment]]. (src: risk-score-vendor-spec-2026)

## Grain and keys

- One row per member per score run. Primary key is `member_id`, `score_date` and `model_version`. (src: risk-score-vendor-spec-2026)
- Joins to [[member_months]] on `member_id`; group scores are member-month weighted. (src: risk-score-vendor-spec-2026)

## Traps

- Scores from different model versions are not comparable; filter to one version. (src: risk-score-vendor-spec-2026)
- Members with under six months of history get a default score of 1.00. (src: risk-score-vendor-spec-2026)
- A simple average across members ignores how long each was enrolled; weight by member months. (src: analytics-team-trap-list-2026)

## Reference

- Scored quarterly, loaded within three weeks of the run. (src: data-office-load-calendar-2026)
- History kept: all runs since 2022-01. (src: risk-score-vendor-spec-2026)

## How it fits

- Database: [[provider-and-reference]]. No hub. (src: risk-score-vendor-spec-2026)
- Used with [[member_months]] for [[risk-adjustment]]; it can adjust [[pmpm]] comparisons. (src: risk-score-vendor-spec-2026)

## Conflicts
