---
description: Data dictionary for the claims_header table. Maintained by the data platform team only.
---

# claims_header dictionary

| Column | Type | Description | Allowed values |
|---|---|---|---|
| claim_id | varchar(20) | Claim identifier from the claims platform |  |
| adjustment_no | int | Counts up with each adjustment or reversal; 0 is the original claim | 0 and up |
| member_id | varchar(15) | Member identifier |  |
| group_id | varchar(10) | Employer group identifier |  |
| service_from_date | date | First date of service on the header |  |
| service_to_date | date | Last date of service on the header |  |
| paid_date | date | Date this version was paid |  |
| claim_status | varchar(10) | Status of this version | paid, denied, pending, reversed |
| claim_type | char(1) | Professional or facility | P, F |
| billed_amt | decimal(12,2) | Amount billed by the provider |  |
| allowed_amt | decimal(12,2) | Contracted allowed amount |  |
| paid_amt | decimal(12,2) | Amount paid by the plan |  |
| member_resp_amt | decimal(12,2) | Deductible, copay and coinsurance |  |
| provider_id | varchar(15) | Billing provider identifier |  |
| place_of_service | char(2) | Place of service code |  |
| primary_dx | varchar(8) | Primary diagnosis code |  |
| load_ts | timestamp | Time the row was loaded |  |

## Change history

- 2026-05-17: backfill of 2024 facility rows.
- 2025-11-04: member_resp_amt added.

## Load notes

- Source: claims platform nightly extract.
- Full refresh on the first Sunday of each month.
- Rows are never deleted; an adjustment or reversal arrives as a new row.
- Owner: data platform team; change requests go through the data platform intake form.
- Last reviewed 2026-10-12.
- Analysts read the table page for traps.
