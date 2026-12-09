# Paid amount by claim type, paid claim lines only; shows every type (settings.json ignores claim_type).
from pylib.dash import columns, extremes, one, sum_by, where


def run(db, filters):
    rows = sum_by(db, "claims", by="claim_type", value="paid_amount", filters=filters, only={"status": "paid"})
    w, params = where(filters, columns(db, "claims"), only={"status": "paid"})
    span = one(db, "SELECT strftime(min(paid_date), '%Y-%m') AS first_month, "
                   "strftime(max(paid_date), '%Y-%m') AS last_month FROM claims " + w, params)
    return {"rows": rows, "figures": {**extremes(rows, "claim_type", "paid_amount"), **span}}
