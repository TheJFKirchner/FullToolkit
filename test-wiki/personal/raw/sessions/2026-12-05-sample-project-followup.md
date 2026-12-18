---
date: 2026-12-05
user: Sam Okafor
project: sample-project
folder: sample-project
filed: false
---

# Session: sample-project-followup

## Summary

Added a yearly comparison to the claims sample project's report, because testers wanted to see one year against another. The comparison uses the same months of each year. The report was rebuilt and its check passed; a regional version of the comparison was left for later. Two small changes to the look of the trend page were made along the way.

## Links

- Project: [sample-project](C:/work/sample-project)
- Plan: [plan.md](C:/work/sample-project/plan.md)
- Brief: [2026-12-05-yearly-view](C:/work/sample-project/docs/2026-12-05-yearly-view.md)
- Report: [claims-review](C:/work/sample-project/reports/claims-review/claims-review.html)
- Script: [yearly.py](C:/work/sample-project/reports/claims-review/analysis/yearly.py)

## Goal

Add the yearly view to the claims sample project.

## Work

### 1. A yearly comparison in the claims review
- Asked: show the latest twelve months against the twelve before.
- Done: new section S7 with a two-line chart and a table; the report rebuilt and its check passed.
- Result: paid claims for October 2025 to September 2026 were about 5% above the prior twelve months, professional and facility, made-up file, paid basis.
- Decided: compare the same months of each year (Choice 4 in the plan).
- Left open: the same comparison by region, after the testers have seen this one.
- Links: [brief](C:/work/sample-project/docs/2026-12-05-yearly-view.md) · [report](C:/work/sample-project/reports/claims-review/claims-review.html) · [script](C:/work/sample-project/reports/claims-review/analysis/yearly.py)

### 2. Which months the claims file covers
- Asked: does the file hold a full two years?
- Result: yes, October 2024 to September 2026, 24 months, made-up file.

### 3. Small changes
- Look: retitled S5 to "Paid trend", recoloured the trend chart to the house blue.
- Content: dropped the footnote on S2.

## Facts

- 2026-12-05: Year-over-year paid change should compare the same months of each year, not full years of unequal length. (topic: year comparison convention)
- 2026-12-05: Member months for a quarter are the sum of its three monthly member month counts, never an average of them. (page: pmpm)

## Project update

- 2026-12-05: Added a yearly comparison section, because testers wanted to see a view that compares years.
