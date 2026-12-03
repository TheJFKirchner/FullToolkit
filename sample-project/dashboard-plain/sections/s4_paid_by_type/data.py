# Paid amount by claim type, paid claim lines only; shows every type (settings.json ignores claim_type).
from pylib.dash import extremes, sum_by


def run(db, filters):
    rows = sum_by(db, "claims", by="claim_type", value="paid_amount", filters=filters, only={"status": "paid"})
    return {"rows": rows, "figures": extremes(rows, "claim_type", "paid_amount")}
