---
description: Personal additions to claims_header: the 2026-12-01 feed change and load time.
template: table
twin_of: claims_header
tags: [claims]
---

# claims_header

Team page: [[claims_header]]. This page holds only my additions to it; read the team page first.

## Overview

## Grain and keys

## Traps

## Reference

## How it fits

See [[dental-claims]], [[claim-type-codes]] and [[sample-project]].

## Conflicts

- From 2026-12-01, adjusted claims arrive as a full replacement version instead of a reversal row plus a re-bill row, so each adjustment adds one new version and the old version is marked superseded, not reversed. (src: 2026-11-15-claims-feed-change-notice) The team page says each adjustment or reversal adds a row and that reversals are netted. (src: claims-platform-extract-spec-v4)
- Because of the 2026-12-01 change, queries that net reversal rows will stop finding any reversals in this table. (src: 2026-11-15-claims-feed-change-notice) The team page says to keep the highest `adjustment_no` per `claim_id`, or net the reversals. (src: analytics-team-trap-list-2026)
- From 2026-12-01, the nightly load finishes around 07:30 instead of 06:00. (src: 2026-11-15-claims-feed-change-notice) The team page says the load finishes around 06:00. (src: data-office-load-calendar-2026)
- In the sample project's made-up claims file, denied lines have an empty paid amount, so sums must treat empty as zero. (src: 2026-11-24-claims-sample-project) The team page says denied claims stay in the table with paid amount zero. (src: analytics-team-trap-list-2026)
