"""Section s1_paid_by_month: one block of the report. Everything for it is in this file."""

DESCRIPTION = "Paid amount by month of paid date, CT-35 plain-line"
# The visual: s1_paid_by_month.visual.js (re-added from the library (CT-35)). Its header names the table and columns it reads.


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

BASIS = "Comes from sample claims data, October 2024 to September 2026; paid claims only"   # the line under the chart
