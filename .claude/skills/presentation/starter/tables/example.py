# An example table: a made-up measure by month and group. Replace it with the deck's own tables, or delete tables/ when every figure is borrowed.
# build() writes data/example.parquet; every other public function is a figure run on the rows the filters leave.
import pandas as pd


def build(settings):
    """The table, as a DataFrame. A real one reads its input here, a path from deck.json "settings":
    pd.read_csv(settings["claims_file"]). This one makes up 12 months for settings["groups"] groups."""
    months = [f"2026-{m:02d}" for m in range(1, 13)]
    groups = [f"Group {chr(65 + i)}" for i in range(int(settings["groups"]))]
    return pd.DataFrame([{"month": m, "group": g, "value": 100 + 7 * i + 13 * j}
                         for i, m in enumerate(months) for j, g in enumerate(groups)])


def by_month(rows):
    """The measure by month, and the largest month (a figure: what one section shows)."""
    by = rows.groupby("month", as_index=False)["value"].sum().sort_values("month")
    top = by.sort_values("value", ascending=False).head(1)
    return {"rows": by, "top": top.iloc[0].to_dict() if len(top) else None}
