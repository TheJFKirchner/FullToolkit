# An example analysis: a made-up measure by month. Replace it with the deck's own figures, or delete analysis/ when every
# figure is borrowed. Every public function is a figure; its argument "example" gets every row of data/example.parquet.


def by_month(example):
    """The measure by month, and the largest month (a figure: what one slide shows)."""
    by = example.groupby("month", as_index=False)["value"].sum().sort_values("month")
    top = by.sort_values("value", ascending=False).head(1)
    return {"rows": by, "top": top.iloc[0].to_dict() if len(top) else None}
