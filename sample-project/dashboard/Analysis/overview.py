"""overview: the analytics for this tab's sections (one function per section)."""
import pandas as pd
from Shared.registry import section


@section("s1_summary", tables=["claims_paid"])
def summary(t):
    """Summary: paid total, paid claim lines, paid per line, the peak month and how many months."""
    d = t.claims_paid
    months = d.assign(month=pd.to_datetime(d["paid_date"]).dt.strftime("%Y-%m")).groupby("month")["paid_amount"].sum()
    return {
        "data": {"rows": []},
        "metrics": {
            "figure": float(d["paid_amount"].sum()),
            "figure_2": int(len(d)),
            "figure_3": float(d["paid_amount"].mean()) if len(d) else 0.0,
            "figure_4": float(months.max()) if len(months) else 0.0,
            "figure_5": int(len(months)),
        },
    }
