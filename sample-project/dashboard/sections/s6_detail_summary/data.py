# Detail band: paid total, paid lines, average, largest and smallest paid line.
from pylib.dash import columns, one, where


def run(db, filters):
    w, params = where(filters, columns(db, "claims"), only={"status": "paid"})
    f = one(db, "SELECT coalesce(sum(paid_amount), 0) AS figure, count(*) AS figure_2, coalesce(avg(paid_amount), 0) AS figure_3, "
                f"coalesce(max(paid_amount), 0) AS figure_4, coalesce(min(paid_amount), 0) AS figure_5 FROM claims {w}", params)
    return {"rows": [f], "figures": f}
