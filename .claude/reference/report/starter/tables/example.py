# An example table: a made-up measure by month and group. Replace it with the report's own tables.
# build() writes data/example.parquet; every other public function is a figure, run once at build on every row.
import pandas as pd


def build(settings):
    """The table, as a DataFrame. A real one reads its input here, a path from report.json "settings":
    pd.read_csv(settings["claims_file"]). This one makes up 12 months for settings["groups"] groups."""
    months = [f"2026-{m:02d}" for m in range(1, 13)]
    groups = [f"Group {chr(65 + i)}" for i in range(int(settings["groups"]))]
    return pd.DataFrame([{"month": m, "group": g, "value": 100 + 7 * i + 13 * j}
                         for i, m in enumerate(months) for j, g in enumerate(groups)])


def summary(rows):
    """The total, the months it covers and the largest month (the answer at the top)."""
    by = rows.groupby("month")["value"].sum()
    return {"total": rows["value"].sum(), "months": len(by), "top_month": by.idxmax() if len(by) else None,
            "top_value": by.max() if len(by) else None}


def by_month(rows):
    """The measure by month, and the largest month (a figure: what one section shows)."""
    by = rows.groupby("month", as_index=False)["value"].sum().sort_values("month")
    top = by.sort_values("value", ascending=False).head(1)
    return {"rows": by, "top": top.iloc[0].to_dict() if len(top) else None}
