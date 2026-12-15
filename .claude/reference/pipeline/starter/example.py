# Makes the example data: a made-up measure by month and group. Replace it with the project's own.
# build(settings) returns the table; pipeline/refresh.py saves it as data/example.parquet.
import pandas as pd


def build(settings):
    """A real script reads its input here, a path from SETTINGS: pd.read_csv(settings["claims_file"]).
    This one makes up 12 months for settings["groups"] groups."""
    months = [f"2026-{m:02d}" for m in range(1, 13)]
    groups = [f"Group {chr(65 + i)}" for i in range(int(settings["groups"]))]
    return pd.DataFrame([{"month": m, "group": g, "value": 100 + 7 * i + 13 * j}
                         for i, m in enumerate(months) for j, g in enumerate(groups)])
