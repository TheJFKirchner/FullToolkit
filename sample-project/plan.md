# Plan: Claims sample project
- For: toolkit testers. Success: each output opens in dev mode and shows its labels, marks and source cards.
- Making: one report, one deck and one dashboard on made-up claims data
- Scope: made-up paid claims, October 2024 to September 2026, professional and facility; nothing here describes real claims
- Rerun: in place, when `inputs/claims.csv` is replaced. Versions: the dashboard's "data as of" month, named like `2026-09`; the report and deck have none
## Goals
1. Show how paid claims moved by month and by claim type.
## Choices
- Count every paid claim line, whichever version it is, because the made-up file gives no rule for which version replaces another (assumed)
