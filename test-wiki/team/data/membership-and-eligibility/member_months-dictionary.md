---
description: Data dictionary for the member_months table. Maintained by the data platform team only.
---

# member_months dictionary

| Column | Type | Description | Allowed values |
|---|---|---|---|
| member_id | varchar(15) | Member identifier |  |
| group_id | varchar(10) | Employer group identifier on the snapshot date |  |
| month_start | date | First day of the counted month |  |
| snapshot_date | date | Eligibility snapshot the row was counted from; the 15th of the month |  |
| product_code | varchar(6) | Plan product on the snapshot date |  |
| relationship_code | char(1) | Subscriber or dependent | S, D |
| age_band | varchar(5) | Age band on the snapshot date | 0-17, 18-34, 35-49, 50-64, 65+ |
| load_ts | timestamp | Time the row was loaded |  |

## Change history

- 2026-02-14: counting rule fixed to the 15th-of-month snapshot.
- 2026-07-30: dependents counted as separate members.

## Load notes

- Source: eligibility snapshot taken on the 15th of each month.
- Open months are rebuilt nightly; closed months only change on a retroactive termination.
- Owner: data platform team.
- Last reviewed 2026-10-12.
