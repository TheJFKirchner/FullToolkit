---
description: Our rules for building tables and jobs in Databricks - where tables go, names, limits, jobs.
template: concept
tags: []
---

# databricks-rules

## Overview

How we build tables and jobs in Databricks. There is one such page, so its headings are its own. A part still in `<>` is not settled yet.

## Where tables go

- Final tables: `<catalog.schema>`
- Working tables: `<catalog.schema, or each person's own schema>`
- Backups: `<catalog.schema; the working schema when nothing else is said>`

## Names

- Final tables: `<the pattern, such as subject_what-one-row-is>`
- Working tables: `<the pattern, such as wrk_asset_layer_name>`
- Never in a name: `<such as dates, initials, "final", "v2">`

## Who can write where

- `<schema>`: `<who can create and change tables in it, and how to ask>`

## Size

- Most rows a table may have without asking: `<such as 80 million>`
- Backups kept of each final table: `<such as 3>`

## Jobs

- How a job is uploaded: `<the tool or steps>`
- What it runs on: `<the cluster, or serverless>`
- When jobs may run: `<such as after the nightly load>`
- Who is told when one fails: `<a person or a shared mailbox>`

## Changing a table people use

- `<how long the old table stays, and how its users are told>`

## How it fits

`<links to the pages of the databases that live in Databricks>`

## Conflicts
