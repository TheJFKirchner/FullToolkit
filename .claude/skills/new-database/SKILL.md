---
name: new-database
description: Add a database so its tables can be onboarded and queried - gives it a connection file and its page in the personal wiki. Started only by the user (`/new-database`). The user fills in the sign-in settings by hand.
disable-model-invocation: true
---

# New database

A database gets its connection file and its wiki page. Its tables are then onboarded one by one with `new-table`.

1. Ask only what the user did not say:
   - The name to call it: plain words for what it covers, with hyphens (`claims-warehouse`).
   - Its real name, and where it lives.
   - The SQL it speaks (Databricks, SQL Server, ...).
2. Launch `sql-analyst`: "Onboard a database", with those answers and both wikis' paths.
3. Tell the user:
   - The connection file to finish, by path.
   - Each setting to add to `connection-code/.env`, by hand.
   - The page's path.

- Never open or write `connection-code/.env`: it holds the sign-in.
- Never run SQL.
