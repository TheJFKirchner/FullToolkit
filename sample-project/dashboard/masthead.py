# Masthead figure: the last day the data covers, shown as "Data through ...".
# Reads: one table of the copy of the data on screen (the server passes that copy's connection). Writes nothing.
# Run: called by server.py for GET /api/meta, and by python run.py check; run(db) -> {"data_through": a date}.
TABLE = "claims"
DATE_COLUMN = "paid_date"


def run(db):
    if not TABLE or not DATE_COLUMN:
        return {"data_through": None}
    return {"data_through": db.execute(f'SELECT max("{DATE_COLUMN}") FROM "{TABLE}"').fetchone()[0]}
