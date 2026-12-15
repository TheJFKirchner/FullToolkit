# An example analysis: a made-up measure by month. Replace it with the report's own figures.
# Every public function is a figure, run once at build; its argument "example" gets every row of data/example.parquet.


def summary(example):
    """The total, the months it covers and the largest month (the answer at the top)."""
    by = example.groupby("month")["value"].sum()
    return {"total": example["value"].sum(), "months": len(by), "top_month": by.idxmax() if len(by) else None,
            "top_value": by.max() if len(by) else None}


def by_month(example):
    """The measure by month, and the largest month (a figure: what one section shows)."""
    by = example.groupby("month", as_index=False)["value"].sum().sort_values("month")
    top = by.sort_values("value", ascending=False).head(1)
    return {"rows": by, "top": top.iloc[0].to_dict() if len(top) else None}
