-- Claim lines paid in the load's dates: only the columns and rows needed.
-- Reads: raw.claims.claim_lines
-- One row: one claim line
SELECT claim_id, line_no, member_id, DATE_TRUNC('month', paid_date) AS paid_month, paid_amt
FROM raw.claims.claim_lines
WHERE paid_date BETWEEN DATE '{{start_date}}' AND DATE '{{end_date}}'
  AND paid_amt IS NOT NULL
