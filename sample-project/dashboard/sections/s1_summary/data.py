# Summary band: paid total, paid lines, paid per line, the peak month, months with paid claims.
from pylib.dash import columns, one, sum_by, where


def run(db, filters):
    w, params = where(filters, columns(db, "claims"), only={"status": "paid"})
    f = one(db, "SELECT coalesce(sum(paid_amount), 0) AS figure, count(*) AS figure_2, "
                f"coalesce(avg(paid_amount), 0) AS figure_3 FROM claims {w}", params)
    months = sum_by(db, "claims", by="paid_date", value="paid_amount", month=True, filters=filters, only={"status": "paid"})
    f["figure_4"] = max((m["paid_amount"] for m in months), default=0.0)
    f["figure_5"] = len(months)
    return {"rows": [f], "figures": f}
