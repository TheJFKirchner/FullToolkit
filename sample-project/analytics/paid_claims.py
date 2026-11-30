# Writes the paid-by-month table the deck's month slide is filled from.
# Reads inputs/claims.csv; writes data/paid_by_month.csv (one row per month, sorted by date).
# Run from the project folder: python analytics/paid_claims.py

import pandas as pd

# Choices
STATUS = "paid"   # paid claims only; every claim row of that status counts, whichever version

# Calculation
claims = pd.read_csv("inputs/claims.csv", parse_dates=["paid_date"])
paid = claims[claims["status"] == STATUS]
by_month = (paid.assign(month=paid["paid_date"].dt.strftime("%Y-%m"))
            .groupby("month", as_index=False)["paid_amount"].sum()
            .sort_values("month").reset_index(drop=True))
by_month["paid_amount"] = by_month["paid_amount"].round(2)

# Outputs
if __name__ == "__main__":
    by_month.to_csv("data/paid_by_month.csv", index=False)

    # Results block
    top = by_month.loc[by_month["paid_amount"].idxmax()]
    print(f"== results: paid_claims, claims paid to {by_month['month'].iloc[-1]} ==")
    print(f"paid_claim_rows = {len(paid)}")
    print(f"months = {len(by_month)}")
    print(f"paid_total = {by_month['paid_amount'].sum():,.0f}")
    print(f"peak_month = {top['month']}")
    print(f"peak_month_paid = {top['paid_amount']:,.0f}")
    print(f"latest_month_paid = {by_month['paid_amount'].iloc[-1]:,.0f}")
