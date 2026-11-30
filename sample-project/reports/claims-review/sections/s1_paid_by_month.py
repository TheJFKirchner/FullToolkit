"""Section s1_paid_by_month: one block of the report. Everything for it is in this file."""

DESCRIPTION = "Paid amount by month of paid date, CT-35 plain-line"
USE = "CT-35 plain-line"   # the library item this was copied from

# Wiring: the visual's slots, filled from table DATA at every build (data changes need no edits).
# CT-35 takes: label (text, one); value (number, one or more)
DATA = "by_paid_date"
SLOTS = {"label": "paid_date", "value": "paid_amount"}
NAMES = {"paid_date": "Month of paid date", "paid_amount": "Paid amount"}   # words the reader sees for a column: legend, table headings
FORMAT = {"paid_amount": "$short"}   # number format per column: "$short", ".0%", ",", "$,.0f"


def paid_by_month(src, params):
    """Added by add-section: claims | CT-35 | label=paid_date | value=paid_amount | sum. Edit freely."""
    import pandas as pd
    df = src("claims")
    df = df[df["status"] == "paid"]   # paid claims only
    df["paid_date"] = pd.to_datetime(df["paid_date"], errors="coerce").dt.to_period("M")   # by month
    df = df.dropna(subset=["paid_date"])
    t = df.groupby(['paid_date'], as_index=False)[['paid_amount']].sum()
    t = t.sort_values("paid_date")
    t["paid_date"] = t["paid_date"].dt.strftime("%b %Y")
    t = t.reset_index(drop=True)
    vals = t["paid_amount"]
    labels = t["paid_date"].astype(str)
    m = dict.fromkeys(['total', 'largest', 'largest_label', 'smallest', 'smallest_label', 'groups', 'latest', 'latest_label'])   # empty input: every metric stays None
    if len(t):
        m["total"] = vals.sum()
        m.update(largest=vals.max(), largest_label=labels[vals.idxmax()], smallest=vals.min(),
                 smallest_label=labels[vals.idxmin()], groups=len(t))
        m.update(latest=vals.iloc[-1], latest_label=labels.iloc[-1])
    # another figure: add a key to m, e.g. m["share"] = ..., then use it in the text as {share}
    return {
        "question": "How does total paid amount vary by paid date?",
        "tables": {"by_paid_date": t},
        "metrics": m,
        "notes": "Months come from paid date.",
    }


TITLE = "Monthly paid peaked at {largest:$short} in {largest_label}"
LABEL = "Paid by month"   # its name in a side menu or a tab (a few words)
BULLETS = [   # reword each: what the figure means; keep the {placeholders}
    "**Latest month.** {latest_label} paid {latest:$short}.",
    "**Lowest month.** {smallest_label} paid {smallest:$short}.",
    "Months follow the date each claim was paid.",
]
LAYOUT = "above"   # side, flip (visual left), above or below the text
WHEN = "view=month|all"   # shown for these values of the control `view`

# CT-35 plain-line, copied from the design library. Edit freely; data lists refill at every build.
CHART = {
    "grid": {"left": 8, "right": 130, "top": 20, "bottom": 8, "containLabel": True},
    "xAxis": {"slot": "label", "type": "category", "boundaryGap": False, "data": []},
    "yAxis": {"type": "value"},
    "series": [
        {"slot": "value", "type": "line", "showSymbol": False, "data": []},
    ],
}
BASIS = "Comes from sample claims data, October 2024 to September 2026; paid claims only"   # the line under the chart
