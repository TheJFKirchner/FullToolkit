---
date: 2026-11-18
user:
project: sample-project
folder: test-wiki/sample-project
filed: false
---

# Session: stop-loss-rebuild

## Goal
Rebuild the stop-loss exposure and trend sections of Client A's 2027 renewal pack on the right contract basis.

## Facts
- 2026-11-18: In claims-header, paid_date is empty for pending claims; filter on claim status before using paid date. (page: claims-header)
- 2026-11-18: Most current client stop-loss contracts are 12/15, so 12/15 should be the default basis for specific claims, not 12/12. (page: stop-loss)
- 2026-11-18: The specific attachment point applies per member per contract year, not per calendar year. (page: stop-loss)
- 2026-11-18: Vision claims are loaded quarterly from the vision vendor into a separate schema. (topic: vision claims)
- 2026-11-18: Trend for any group under 100 members should use rolling-12 PMPM, not only Client C; monthly values swing too much to read. (page: trend-analysis)
- 2026-11-18: The trend table in renewal packs shows 24 months; the first 12 are the base period and the last 12 the current period. (page: trend-analysis)
- 2026-11-18: Client B's 50,000 high-cost threshold counts medical plus pharmacy. (page: q4-renewal-analysis)
- 2026-11-18: The eligibility load now finishes before the claims load, so same-day joins are safe after 08:00. (topic: eligibility load timing)

## Corrections
- 2026-11-18: The stop-loss page says reimbursements lag by two to four months; the carrier's reimbursement report for Client A shows lags of up to six months on 2026 claims. (page: stop-loss)

## Gaps
- 2026-11-18: Needed the layout of the carrier's reimbursement report to match reimbursements to claims; not in the wiki. (topic: carrier reimbursement reports)

## Outcome
Rebuilt the stop-loss exposure section of Client A's pack on a 12/15 basis and drafted the trend section. The two attachment-point options wait on the carrier's laser list.
