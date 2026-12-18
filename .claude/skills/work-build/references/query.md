# A query

New data or a new column from a database: a new query, a new join, a field from another table.

- Nothing else asked ("write a query for ...", "pull X from table Y"): no interview, no brief, no run plan. Inside other work: a step of the run plan.
- Neither a table nor a metric named: ask which.
- One `sql-analyst`. It reads the table's pages itself, writes the query and confirms it. Never a reader, a lookup or `brain-cite` about a table first.
- Its handoff: Project, Job, May change, Data, Wiki. Data names the table and the database, as its wiki page is named, never its real name. A metric and no table: Data names the metric alone; its page names the tables. Never ask for them.
- One launch. Its reply goes to the user. Its `warning:` and `note:` lines go as they are, never back to it for a second round. Never a reader on the query it wrote.
- Its `fact:` and `page <name>:` lines: recorded as a builder's are.

| It replies | Do |
| --- | --- |
| `not onboarded: <table>` | Tell the user. Onboarding (`new-table`) is theirs to start |
| `no metric page: <name>` | Load `new-metric` |

- The data itself: a `builder-sonnet` runs the query in full, as its own step.
- A small change to a query (a date range, one filter value): the builder, no analyst.
- A query the user pasted, to run as it is: a `builder-sonnet` runs it, no analyst. Its table is not onboarded: ask whether to run it as it is, for that query only. Yes: the handoff's Notes says `run anyway: allowed for this query`.
- Never look up how the connection code works: it refuses a PHI column and a table that is not onboarded, and nothing lifts the first.
- A table to be built in the database for others to use is not this: it is a data pipeline, tier 2.
