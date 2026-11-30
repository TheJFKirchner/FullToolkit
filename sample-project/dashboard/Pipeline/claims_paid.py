"""Paid claim lines only: the table the paid-amount sections read (one row per paid claim line)."""
from pathlib import Path
import pandas as pd
from _dataset_io import write_dataset

df = pd.read_csv(Path(__file__).parent.parent.parent / "inputs" / "claims.csv", parse_dates=["paid_date"])
paid = df[df["status"] == "paid"].reset_index(drop=True)
write_dataset("claims_paid", paid, grain="paid claim line", as_of=str(paid["paid_date"].max().date()),
              source="inputs/claims.csv, status paid")
