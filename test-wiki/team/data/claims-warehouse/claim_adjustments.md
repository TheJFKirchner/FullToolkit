---
description: One row per claim adjustment or reversal, with the reason.
template: table
tags: [claims]
---

# claim_adjustments

## Overview

- Explains why each version of a claim after the original exists: the reason code and who initiated it. (src: claims-platform-extract-spec-v4)
- Used to separate provider re-bills, corrections and recoveries when a paid total moves. (src: claims-platform-extract-spec-v4)

## Grain and keys

- One row per adjustment. Primary key is `claim_id` plus `adjustment_no`, the same key as the matching version in [[claims_header]]. (src: edw-clm-design-note-2025)
- Originals (`adjustment_no` 0) have no row here. (src: edw-clm-design-note-2025)

## Traps

- An inner join from [[claims_header]] drops every original claim; use a left join. (src: analytics-team-trap-list-2026)
- A reversal and its re-bill are two rows with different reason codes; read both before calling a claim a duplicate. (src: analytics-team-trap-list-2026)
- Recovery reasons (overpayment, subrogation) can arrive long after service and move closed months. (src: finance-ledger-tieout-procedure-2026)

## Reference

- Loaded nightly with [[claims_header]]. (src: data-office-load-calendar-2026)
- Reason codes are a fixed list of about 40 values owned by the claims platform team. (src: claims-platform-extract-spec-v4)
- History kept: the same seven years as [[claims_header]]. (src: edw-clm-design-note-2025)

## How it fits

- Database: [[claims-warehouse]]. Hub: [[claims-hub]]. (src: claims-platform-extract-spec-v4)
- Joins to [[claims_header]] on `claim_id` plus `adjustment_no`. (src: claims-platform-extract-spec-v4)
- Context for [[paid-versus-incurred]] movements and [[run-out]] restatements. (src: claims-platform-extract-spec-v4)

## Conflicts
