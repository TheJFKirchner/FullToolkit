# Claim lines by status, every status.
from pylib.dash import columns, count_by, extremes, one, where


def run(db, filters):
    rows = count_by(db, "claims", by="status", name="rows", filters=filters)
    w, params = where(filters, columns(db, "claims"))
    span = one(db, "SELECT strftime(min(paid_date), '%Y-%m') AS first_month, "
                   "strftime(max(paid_date), '%Y-%m') AS last_month FROM claims " + w, params)
    return {"rows": rows, "figures": {**extremes(rows, "status", "rows"), **span}}
