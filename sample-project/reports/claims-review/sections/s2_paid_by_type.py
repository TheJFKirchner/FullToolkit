"""Section s2_paid_by_type: one block of the report. Everything for it is in this file."""

DESCRIPTION = "Paid amount by claim type, CT-02 bars-ranked"
# The visual: s2_paid_by_type.visual.js (re-added from the library (CT-02)). Its header names the table and columns it reads.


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
    m = dict.fromkeys(['total', 'largest', 'largest_label', 'smallest', 'smallest_label', 'groups', 'share', 'line_share'])   # empty input: every metric stays None
    if len(t):
        m["total"] = vals.sum()
        m["share"] = vals.max() / vals.sum()
        m["line_share"] = (df["claim_type"] == labels[0]).mean()   # the leader's share of paid claim lines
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
    "Professional claims make up about {line_share:.0%} of claim lines.",
]
LAYOUT = "side"   # side, flip (visual left), above or below the text

BASIS = "Comes from sample claims data, October 2024 to September 2026; paid claims only"   # the line under the chart
