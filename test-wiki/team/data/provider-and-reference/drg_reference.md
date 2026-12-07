---
description: One row per DRG code per grouper version, with relative weight.
template: table
tags: [providers, claims]
---

# drg_reference

## Overview

- The diagnosis related group codes with their descriptions and relative weights. (src: drg-grouper-release-notes-2026)
- Used to group inpatient facility claims and to compare cost per case. (src: drg-grouper-release-notes-2026)

## Grain and keys

- One row per DRG code per grouper version. Primary key is `drg_code` plus `grouper_version`. (src: drg-grouper-release-notes-2026)
- Joins to [[claims_line]] on `drg_code`, with the version that was in force on the discharge date. (src: drg-grouper-release-notes-2026)

## Traps

- Joining on `drg_code` alone returns one row per version and multiplies claims; pick the version first. (src: drg-grouper-release-notes-2026)
- Weights change with each version, so case mix across years is comparable only on one version. (src: drg-grouper-release-notes-2026)

## Reference

- A new grouper version takes effect each 10-01 and is loaded in the weeks before. (src: drg-grouper-release-notes-2026)
- History kept: every version since 2018. (src: drg-grouper-release-notes-2026)

## How it fits

- Database: [[provider-and-reference]]. No hub. (src: drg-grouper-release-notes-2026)
- Joins to [[claims_line]]; used in the facility cuts of [[trend-analysis]]. (src: drg-grouper-release-notes-2026)

## Conflicts
