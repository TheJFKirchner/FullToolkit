"""Section s2_paid_by_type: one block of the report. Everything for it is in this file."""

DESCRIPTION = "Paid amount by claim type, CT-02 bars-ranked"
USE = "CT-02 bars-ranked"   # the library item this was copied from

# Wiring: the visual's slots, filled from table DATA at every build (data changes need no edits).
# CT-02 takes: label (text, one); value (number, one); reference (figure, optional)
# recipe: Sort rows largest first; reference: the overall figure the bars are read against
DATA = "by_claim_type"
SLOTS = {"label": "claim_type", "value": "paid_amount"}
NAMES = {"claim_type": "Claim type", "paid_amount": "Paid amount"}   # words the reader sees for a column: legend, table headings
FORMAT = {"paid_amount": "$short"}   # number format per column: "$short", ".0%", ",", "$,.0f"


def paid_by_type(src, params):
    """Added by add-section: claims | CT-02 | label=claim_type | value=paid_amount | sum. Edit freely."""
    import pandas as pd
    df = src("claims")
    df = df[df["status"] == "paid"]   # paid claims only
    t = df.groupby(['claim_type'], as_index=False)[['paid_amount']].sum()
    t = t.sort_values("paid_amount", ascending=False)
    t = t.reset_index(drop=True)
    vals = t["paid_amount"]
    labels = t["claim_type"].astype(str)
    m = dict.fromkeys(['total', 'largest', 'largest_label', 'smallest', 'smallest_label', 'groups', 'share'])   # empty input: every metric stays None
    if len(t):
        m["total"] = vals.sum()
        m["share"] = vals.max() / vals.sum()
        m.update(largest=vals.max(), largest_label=labels[vals.idxmax()], smallest=vals.min(),
                 smallest_label=labels[vals.idxmin()], groups=len(t))
    # another figure: add a key to m, e.g. m["share"] = ..., then use it in the text as {share}
    return {
        "question": "How does total paid amount vary by claim type?",
        "tables": {"by_claim_type": t},
        "metrics": m,
        "notes": "",
    }


TITLE = "{largest_label} claims paid {largest:$short}, {share:.0%} of the total"
LABEL = "Paid by type"   # its name in a side menu or a tab (a few words)
BULLETS = [   # reword each: what the figure means; keep the {placeholders}
    "**Leader.** {largest_label} claims paid {largest:$short} of the {total:$short} paid.",
    "**Smaller type.** {smallest_label} claims paid {smallest:$short}.",
    "Professional claims make up about 80% of claim lines.",
]
LAYOUT = "side"   # side, flip (visual left), above or below the text
WHEN = "view=type|all"   # shown for these values of the control `view`

# CT-02 bars-ranked, copied from the design library. Edit freely; data lists refill at every build.
CHART = {
    "grid": {"left": 8, "right": 70, "top": 30, "bottom": 34, "containLabel": True},
    "xAxis": {
        "type": "value",
        "axisLabel": {"show": False},
        "name": "Paid amount",
        "nameLocation": "middle",
        "nameGap": 34,
        "nameTextStyle": {"color": "var(--muted)", "fontSize": 13},
    },
    "yAxis": {"slot": "label", "type": "category", "inverse": True, "data": []},
    "series": [
        {"slot": "value", "type": "bar", "barWidth": "56%", "itemStyle": {"color": "var(--chart-muted)"}, "label": {"show": True, "position": "right", "fontSize": 15}, "data": [
            {"value": None, "itemStyle": {"color": "var(--blue)"}},
            {"value": None},
        ]},
    ],
}
BASIS = "Comes from sample claims data, October 2024 to September 2026; paid claims only"   # the line under the chart
