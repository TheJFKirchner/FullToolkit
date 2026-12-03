# Masthead figure: the last paid date in the data, shown as "Data through ...".
# Reads: the claims table in data/app.duckdb (the server passes the connection). Writes nothing.
# Run: called by server.py for GET /api/meta; run(db) -> {"data_through": a date}.


def run(db):
    return {"data_through": db.execute("SELECT max(paid_date) FROM claims").fetchone()[0]}
