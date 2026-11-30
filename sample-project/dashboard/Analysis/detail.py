"""detail: the analytics for this tab's sections (one function per section)."""
from Shared.registry import section


@section("s6_detail_summary", tables=["claims_paid"])
def detail_summary(t):
    """Detail summary: paid total, paid claim lines, average, largest and smallest paid line."""
    d = t.claims_paid
    a = d["paid_amount"]
    return {
        "data": {"rows": []},
        "metrics": {
            "figure": float(a.sum()),
            "figure_2": int(len(d)),
            "figure_3": float(a.mean()) if len(d) else 0.0,
            "figure_4": float(a.max()) if len(d) else 0.0,
            "figure_5": float(a.min()) if len(d) else 0.0,
        },
    }
