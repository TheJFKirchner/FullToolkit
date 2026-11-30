"""overview: the analytics for this tab's sections (one function per section)."""
from Shared.registry import section


@section("s1_summary", tables=["claims"])
def summary(t):
    """Summary: the figures LY-12's sentences need. Each is a placeholder; work out the real one (a
    change on the year, a rank, a share) and add any other metric the sentences use."""
    d = t.claims
    return {
        "data": {"rows": []},
        "metrics": {
            "figure": float(d["version"].sum()),   # sum of version: a placeholder
            "figure_2": int(len(d)),   # rows: a placeholder
            "figure_3": float(d["version"].mean()),   # mean of version: a placeholder
            "figure_4": float(d["paid_amount"].sum()),   # sum of paid_amount: a placeholder
            "figure_5": float(d["version"].max()),   # max of version: a placeholder
        },
    }
