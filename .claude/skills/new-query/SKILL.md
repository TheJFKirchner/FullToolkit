---
name: new-query
description: Save a query to the wiki as a source of truth for its filters and joins - with what it is for, what it is tied to, and its parameters marked. Started only by the user (`/new-query`, `/new-query pipeline/paid_by_month.sql`).
disable-model-invocation: true
---

# New query

A query joins the wiki only with a meaning. A bare SQL file is never added.

1. Ask only what the user did not say:
   - The query: a file's path, or its text.
   - What it is for, in a line.
   - What it is tied to: a table, a group of tables, a metric, or a report's method. At least one. None: it is not added.
2. Launch `sql-analyst`: "Save a query to the wiki", with the query, those answers, the database and both wikis' paths.
3. Give the user each parameter it marked and the value it replaced ("`{{month}}` in place of 2026-07"). One is wrong, or one was missed: launch it again with the correction.
4. Tell the user where the query is, and which pages link it.

- Never open the query's file or a wiki page. Never run SQL.
