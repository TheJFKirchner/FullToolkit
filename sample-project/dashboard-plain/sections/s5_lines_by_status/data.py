# Claim lines by status, every status.
from pylib.dash import count_by, extremes


def run(db, filters):
    rows = count_by(db, "claims", by="status", name="rows", filters=filters)
    return {"rows": rows, "figures": extremes(rows, "status", "rows")}
