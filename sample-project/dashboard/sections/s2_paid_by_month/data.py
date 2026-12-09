# Paid amount by paid month, paid claim lines only.
from pylib.dash import extremes, sum_by


def run(db, filters):
    rows = sum_by(db, "claims", by="paid_date", value="paid_amount", month=True, filters=filters, only={"status": "paid"})
    top = extremes(rows, "paid_date", "paid_amount")
    last = rows[-1] if rows else {}
    first = rows[0] if rows else {}
    return {"rows": rows, "figures": {"largest": top["largest"], "largest_label": top["largest_label"],
                                      "latest": last.get("paid_amount"), "latest_label": last.get("paid_date"),
                                      "first_month": first.get("paid_date"), "last_month": last.get("paid_date")}}
