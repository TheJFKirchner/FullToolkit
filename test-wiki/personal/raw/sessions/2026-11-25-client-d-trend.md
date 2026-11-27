---
date: 2026-11-25
user: James
project: client-d-trend
folder: test-runs/client-d-trend
filed: false
---

# Session: client-d-trend

## Goal

Work out why Client D's medical costs appear to have jumped ahead of their renewal, and put together something the account team can use.

## Facts

- 2026-11-25: In Client D's claims extract (claims.csv, paid dates October 2024 to September 2026), paid_date is blank on exactly the rows with status pending, and those pending rows still carry a paid_amount. (page: claims-header)
- 2026-11-25: Client D added a West division of about 300 members in January 2026 and was East only before that, with around a thousand members; told by the user, and the eligibility file shows 300 West and 1,000 East enrolment spans. (topic: Client D membership)
- 2026-11-25: In Client D's claims extract (claims.csv, paid dates October 2024 to September 2026), a reversal is a second version of the claim with status reversed and paid amount zero, and an adjustment is a second version with status paid and a new amount in the same calendar month, so keeping the latest version of each claim nets both. (page: claims-header)
- 2026-11-25: Client D's medical paid PMPM for all members was 437.71 for October 2025 to September 2026 against 400.55 for October 2024 to September 2025 (up 9.3%), and 423.32 against 400.55 (up 5.7%) for the East division alone; paid-date basis with no completion, pharmacy not included, from the client-d-trend project's trend review script on claims paid to September 2026. (page: pmpm)

## Gaps

- 2026-11-25: The wiki does not say whether claim rows with status pending count toward paid cost. (page: claims-header)
- 2026-11-25: The wiki says to net claim reversals but does not say how a reversal row is entered in the claims header table. (page: claims-header)
- 2026-11-25: The wiki does not say whether the rule to apply completion or leave out the last three months applies to trend measured on paid PMPM by paid date; the pmpm page limits it to incurred PMPM and the trend-analysis page states no basis. (page: trend-analysis)

## Outcome

Set up the client-d-trend project with a plan, a quarterly trend review script, an Excel file of the numbers and a six-slide deck for the account team. The results are in the project's findings.md (findings 1 to 8); the broker's own figure is still open.
