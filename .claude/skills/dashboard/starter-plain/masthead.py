# Masthead figure: the last day the data covers, shown as "Data through ...".
# Reads: one table of the copy of the data on screen (the server passes that copy's connection). Writes nothing.
# Run: called by server.py for GET /api/meta, and by python run.py check; run(db) -> {"data_through": a date}.
# MANUAL: set TABLE and DATE_COLUMN to the table and date column whose last day is "Data through" (e.g. "claims", "paid_date")
TABLE = ""
DATE_COLUMN = ""


def run(db):
    if not TABLE or not DATE_COLUMN:
        return {"data_through": None}
    return {"data_through": db.execute(f'SELECT max("{DATE_COLUMN}") FROM "{TABLE}"').fetchone()[0]}
