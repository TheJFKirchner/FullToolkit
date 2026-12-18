-- Paid in the final table ties to paid in the source for the load's dates.
-- Reads: gold_claims_member_month, raw.claims.claim_lines
-- A row: the two totals, when they differ by more than a cent
SELECT g.paid_amt AS final_paid, s.paid_amt AS source_paid
FROM (SELECT SUM(paid_amt) AS paid_amt FROM {{gold_claims_member_month}}) AS g
CROSS JOIN (
  SELECT SUM(paid_amt) AS paid_amt
  FROM raw.claims.claim_lines
  WHERE paid_date BETWEEN DATE '{{start_date}}' AND DATE '{{end_date}}'
) AS s
WHERE ABS(g.paid_amt - s.paid_amt) > 0.01
