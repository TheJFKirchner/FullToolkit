# An example analysis: a made-up measure by month. Replace it with the dashboard's own figures.
# Every public function is a figure; its argument "example" gets data/example.parquet's rows, narrowed by the filters.


def by_month(example):
    """The measure by month, and the largest month (a figure: what one section shows)."""
    by = example.groupby("month", as_index=False)["value"].sum().sort_values("month")
    top = by.sort_values("value", ascending=False).head(1)
    return {"rows": by, "top": top.iloc[0].to_dict() if len(top) else None}
