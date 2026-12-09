# Keeps only the claim lines paid up to the end of the "Data as of" month.
# Reads: the claims table just loaded, and the as_of setting (a month such as 2026-09). Writes: removes later lines from claims.
# Run: by python load.py --set as_of=2026-09 (never by hand).


def build(db, settings):
    month = str(settings["as_of"])
    db.execute("DELETE FROM claims WHERE paid_date IS NULL "
               "OR paid_date >= CAST(? || '-01' AS DATE) + INTERVAL 1 MONTH", [month])
