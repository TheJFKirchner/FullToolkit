---
name: new-table
description: Onboard a table so it can be queried - makes its data dictionary from the table's column names and types, never its values, and has the user confirm which columns are PHI. Started only by the user (`/new-table`, `/new-table claims-warehouse member_contact`). A table that is not onboarded cannot be queried.
disable-model-invocation: true
---

# New table

A table can be queried only once it has a data dictionary with its PHI columns confirmed. This makes one. You carry the questions; `sql-analyst` reads and writes.

1. Ask only what the user did not say:
   - The database. It has no connection file: `new-database` first.
   - The table's real name, exactly as the system writes it.
   - A table of its own, or one version of a group of tables: then the group's name, new or already in the wiki.
2. Launch `sql-analyst`: "Onboard a table: the draft", with the database, the table, the group if there is one, and both wikis' paths.
3. Give the user its reply as it is: the column count, the columns it flagged, the dictionary's path. Then ask which columns are PHI.
   - A PHI column directly identifies a person. It is never used in any query and never returned.
   - They may add to the flagged list or take from it. They open the dictionary to see every column.
   - A version of a group: also what it holds and when to use it, a line each.
4. Launch `sql-analyst` again: "Onboard a table: the review", with the PHI columns word for word.
5. Tell the user: onboarded or not, what the two proof runs did, the paths.

- Never open the dictionary or the table's page. Never run SQL.
