"""EXAMPLE cards (summary tiles, revenue trend) on the synthetic sales_monthly table. Replace with real ones."""
from Shared.periods import change, distinct, last_periods, month_label, sum_by, top_key, total
from Shared.registry import section


def t12(df, offset=0):
    """Trailing 12 months (offset=12: the 12 before that)."""
    return last_periods(df, 12, offset=offset)


@section("s1_summary", tables=["sales_monthly"])
def summary(t):
    """Two tiles (HC-15): one row each, with the words under the figure worked out here."""
    sales = t.sales_monthly
    months = distinct(sales, "month")
    by_month = sum_by(sales, "month", "revenue")
    cur, prior = t12(sales), t12(sales, 12)
    t12_now = total(cur, "revenue") if len(cur) else None
    moved = change(t12_now, total(prior, "revenue"))
    latest = months[-1] if months else None
    said = None if moved is None else f"{'Up' if moved >= 0 else 'Down'} {abs(moved):.1%} on the year before"
    return {
        "data": {"rows": [
            {"measure": "Revenue, trailing 12 months", "figure": t12_now, "note": said},
            {"measure": f"Revenue in {month_label(latest)}" if latest else "Revenue, latest month", "figure": by_month.get(latest), "note": None},
        ]},
        "metrics": {
            "latest_month": month_label(latest) if latest else None,
            "revenue_t12": t12_now,
            "revenue_change": moved,
        },
    }


@section("s2_revenue_trend", tables=["sales_monthly"])
def revenue_trend(t):
    sales = t.sales_monthly
    months = distinct(sales, "month")
    by_month = sum_by(sales, "month", "revenue")
    latest = months[-1] if months else None
    year_ago = months[-13] if len(months) >= 13 else None
    peak = top_key(sum_by(t12(sales), "month", "revenue"))
    return {
        "data": {"rows": [{"month": month_label(m), "revenue": by_month[m]} for m in months]},   # one row per point (CT-35)
        "metrics": {
            "latest_month": month_label(latest),
            "latest_revenue": by_month.get(latest),
            "yoy_change": change(by_month.get(latest), by_month.get(year_ago)),
            "peak_month": month_label(peak),
        },
    }
