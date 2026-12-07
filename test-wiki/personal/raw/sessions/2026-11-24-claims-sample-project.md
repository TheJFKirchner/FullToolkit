---
date: 2026-11-24
user: Sam Okafor
project: sample-project
folder: sample-project
filed: true
---

# Session: claims-sample-project

## Goal

Start the claims sample project: show how paid claims moved by month and by claim type, in a report, a deck and a dashboard.

## Facts

- 2026-11-24: Paid PMPM for the most recent month reads lower than a later rerun of the same month, because claims for terminated members arrive months late. (page: pmpm)
- 2026-11-24: In the claims platform extract, claim type is coded P for professional and F for facility. (topic: claim type codes)
- 2026-11-24: Monthly claims views are labelled by paid month, so a December service paid in January appears in January. (topic: reporting month convention)

## Corrections

- 2026-11-24: The claims_header page says denied claims stay in the table with a paid amount of zero; in the made-up claims file the denied lines have an empty paid amount, so sums must treat empty as zero. (page: claims_header)

## Findings

- 2026-11-24: Monthly paid claims in the made-up file were about 6% higher in September 2026 than in October 2024, professional and facility, paid basis.

## Project page

- Goals: show how paid claims moved by month and by claim type.
- Who: Sam Okafor does the work; toolkit testers asked for it.
- Audience: toolkit testers, who check that each output opens and shows its labels, marks and source cards.
- Deadlines: none set.
- Outputs: one report, one deck and one dashboard on made-up claims data, October 2024 to September 2026.

## Project update

- 2026-11-24: Added a claim type split to the monthly paid view, because the audience compares professional and facility separately.

## Summary

Set up the claims sample project and built the first monthly paid view with a claim type split. The report, deck and dashboard are in the project folder.
