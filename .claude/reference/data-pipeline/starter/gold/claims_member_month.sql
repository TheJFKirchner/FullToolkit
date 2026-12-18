-- Claims by member and the month they were paid: claim count and paid.
-- Reads: silver_claims
-- One row: one member, one paid month
SELECT member_id, paid_month, COUNT(DISTINCT claim_id) AS claims, SUM(paid_amt) AS paid_amt
FROM {{silver_claims}}
GROUP BY member_id, paid_month
