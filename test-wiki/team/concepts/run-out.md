---
description: The months after a service or contract period during which claims are still being paid.
template: concept
tags: [reserving, claims, stop-loss]
---

# run-out

## Overview

Run-out is the period after a service month, or after a contract ends, during which claims for that earlier time are still being submitted and paid. It is why recent months look low on a paid or incurred view. (src: actuarial-methods-memo-2026-03)

## What is known

- Most claims for a service month are paid within three months; the remainder arrive later and are small. (src: actuarial-methods-memo-2026-03)
- The lag between service date and paid date is shown in the lag triangle that produces [[completion-factors]]. (src: actuarial-methods-memo-2026-03)
- Analytics treats service months older than three months as complete. (src: actuarial-methods-memo-2026-03)
- In a stop-loss contract basis such as 12/15, the second number is the paid window: claims incurred in the 12 contract months count if they are paid within 15 months. Months after the contract end are its run-out. (src: stop-loss-summary-sheet-2026-04)
- Reimbursements from the carrier arrive one to three months after the claim is paid, which adds a second delay on top of the claim run-out. (src: stop-loss-reporting-guide-2026-03)
- A claims platform backlog lengthens run-out for a few months, and recent months then appear lower than usual. (src: claims-operations-note-2026-05)
- Adjustments and reversals add rows to [[claims_header]] long after the service, with reasons in [[claim_adjustments]]. (src: claims-warehouse-guide-2026-02)
- When a client leaves, the run-out of their claims still has to be reported until the paid window closes. (src: renewal-calendar-2026-01)

## How it fits

Underlies [[ibnr]] and [[paid-versus-incurred]]. It affects [[trend-analysis]] on any basis that includes recent months, and the timing of [[stop-loss-recovery-ratio]]. Applies to [[stop-loss]] contracts decided at the [[renewal-cycle]].

## Conflicts
