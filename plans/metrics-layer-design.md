# Local metrics layer: design handoff

Date: 2026-12-16
Purpose: carry a design conversation into Claude Code without losing decisions or reasoning.
Scope: a locally built, markdown-first "ontology" for governed metrics (PMPM, trend, later sales and external series), modelled on how TextQL structures its ontology repository.

All table names, column names, source names (x, z) and thresholds in this file are illustrative. Replace them with real ones.

---

## 1. Summary of the final design

- Knowledge lives in the wiki as markdown only. No code in the metrics folder.
- Three levels of knowledge: metric family → metric → optional database-specific override.
- Source facts (columns, capabilities, defaults) live with each database, in the frontmatter of its overview page.
- Agent procedure lives in a skill. Output guarantees live in one reference file read by both the skill and the data subagent.
- Code lives in toolkits, per reporting basis, and implements a contract that the metric page specifies.
- If no toolkit implements the contract, the agent writes the query from the pages and labels the result "unvalidated".
- Predefine decisions. Leave mechanics to rules.

### Final layout

```
team/
  metrics/
    overview.md              # list of families, nothing else
    claims/
      overview.md            # family rules: grain, fields, basis, reserves, version label
      pmpm.md
      utilization.md         # not written yet
      field-aliases.csv      # starts empty (location is an open decision, see section 9)
    sales/
      overview.md            # not written yet
    external/
      overview.md            # published series: source, release lag, revisions
      cpi.md                 # not written yet
  methods/
    trend.md                 # generic: works on any rate or series from any family
  databases/
    source-x/
      overview.md            # description + profile in frontmatter
    source-z/
      overview.md
      pmpm.md                # exists only because z deviates; states why
  toolkits/                  # code, validated separately; one per reporting basis
    ...
skills/
  metric/
    SKILL.md                 # resolve steps
    guarantees.md            # output guarantees
agents/
  <data agent>.md            # one line: follow skills/metric/guarantees.md
```

### Resolution order for any metric request

1. Find `metrics/<family>/<metric>.md`. None → return to the user.
2. Read that family's `overview.md`.
3. If `databases/<source>/<metric>.md` exists, apply its differences.
4. If a toolkit for that reporting basis implements the metric's contract, run it.
5. Otherwise write the query from the pages and label the result "unvalidated".

---

## 2. Core principles

### 2.1 Predefine decisions, leave mechanics to rules

Predefine (two competent analysts could reasonably get different numbers):
- the additive components of each metric (dollars, member months, admits, claim counts)
- choices, defaults, named versions
- exceptions and judgment calls

Leave to rules (one right answer once the decision is made):
- field classification, from the table the field lives on
- any rate: sum of numerator over sum of denominator
- any trend: the same rate over two matched periods
- inheritance: a derived metric takes its parent's choices

Effect: a new field works with no edit. A new rate metric is one page. A new trend window is a parameter.

When something is covered by neither list, the agent stops and asks. The answer becomes a proposed addition.

### 2.2 Store each fact where it changes, with the person who knows it

- Metric definition changes when the business redefines the metric → metric page.
- Family rules change when the data model for that domain changes → family overview.
- "Source z has no incurred date" changes when z changes → z's database page.
- Agent behaviour changes when the framework changes → skill.

File count grows as metrics + databases + a few overrides, not metrics × databases.

### 2.3 The placement test

For any sentence, ask: would it still be true for a sales metric?
- Yes → universal → skill / guarantees.
- Only where claims and membership exist → claims family overview.
- Only for PMPM → PMPM page.
- Only for one source → that database's page.

### 2.4 Queries return pieces, never ratios

- SQL returns additive components at month level.
- Arithmetic that cannot be summed (ratios, year-to-date, trend, rolling windows) happens after aggregation.
- Year-to-date PMPM = total dollars ÷ total member months. Never the mean of monthly PMPMs.
- Consequence: monthly PMPM and period-total PMPM are the same calculation with a different final grouping.

### 2.5 Missing is never zero

- An absent reserve must come back empty, not as 0.
- An earlier draft used `coalesce(reserve_amount, 0)`, which silently produced an understated number labelled "with reserves". Do not reintroduce it.

### 2.6 Member fields vs claim fields

- Field on the membership table (or a table keyed by member or account) → member field → splits numerator and denominator.
- Field on the claims table (or a table keyed by claim or provider) → claim field → splits the numerator only.
- Member fields always come from the membership table, never from the claim's own copy. Otherwise a member who moved state has dollars in one state and member months in another.
- PMPM by a member field: pieces do not add to the total. PMPM by a claim field: pieces do add to the total.
- Filters follow the same classification: "Texas only" restricts both sides; "inpatient only" restricts dollars only.
- With hundreds of fields, do not pre-classify. Derive the type from the table at request time. Only exceptions are written down.

---

## 3. Wiki files (knowledge)

### 3.1 `team/metrics/overview.md`

````markdown
---
title: Metrics
description: Index of metric families.
tags: [metric, index]
---
- [[claims/overview]]: cost and utilization from claims and membership
- [[sales/overview]]: sales and pipeline
- [[external/overview]]: published outside series (price indices etc.)
````

### 3.2 `team/metrics/claims/overview.md`

````markdown
---
title: Claims metrics
description: Rules shared by metrics built from claims and membership.
tags: [metric, claims, family]
---
## Grain
- membership = one row per member per month
- claims = finer than membership

## Fields
- on membership (or keyed by member/account) → splits both sides
- on claims (or keyed by claim/provider) → splits numerator only
- member fields come from membership, never the claim's copy
- check [[field-aliases.csv]] first; an entry there overrides the rule
- unclear field → stop and ask

## Shared choices
| Choice   | Options        | Meaning                                  |
|----------|----------------|------------------------------------------|
| source   | any database   | which claims data                        |
| basis    | incurred, paid | service date or paid date sets the month |
| reserves | with, without  | add estimate for claims not yet received |

## Rules
- paid basis never takes reserves
- incurred without reserves: flag the last 3 months as understated
- split finer than the level reserves are set → stop and ask
- capabilities and defaults per source come from the database page frontmatter
- comparing sources → one version all of them support, or stop

## Default
incurred, with reserves, unless the source's own default says otherwise.

## Version label
source, basis, reserves, period

## When trending
- prior period reserves: restated (default) or as_booked
````

### 3.3 `team/metrics/claims/pmpm.md`

````markdown
---
title: PMPM
description: Cost per member per month.
tags: [metric, cost, rate]
---
Dollars ÷ member months. Follows [[overview]].

## Own choice
| Choice | Options      | Meaning                                  |
|--------|--------------|------------------------------------------|
| period | month, total | one number per month, or one for a range |

## Default
- request names a span ("YTD", "2026", "Q2") → total
- request says "by month", "over time", or wants a chart → month
- "YTD" = January through the latest complete month

## Named versions
| People say       | basis    | reserves |
|------------------|----------|----------|
| "reported trend" | incurred | with     |
| "cash view"      | paid     | without  |

## Contract
Any toolkit that supports PMPM provides components(start, end, by, basis):
- one row per month × requested fields
- columns: dollars, reserves (empty if none), member_months
- member fields split both sides; claim fields split dollars only
- never returns a ratio
````

Notes:
- Basis and reserves are not PMPM decisions; they apply to every claims metric, so they sit in the family overview.
- The named-versions table is the translation from how people talk to the choices. It grows through use.

### 3.4 `team/methods/trend.md`

````markdown
---
title: Trend
description: Change in any rate metric or series between two matched periods.
tags: [method, trend]
---
(current period value ÷ prior period value) − 1.
Applies to any rate metric or series: PMPM, utilization per thousand, sales, price indices.
Inherits every choice from the metric it is applied to.

## Choices
| Choice    | Options                | Meaning                       |
|-----------|------------------------|-------------------------------|
| window    | ytd, rolling_12, month | which months form each period |
| end_month | any                    | last month included           |

## Rules
- both periods: identical choices and fields
- both periods: same calendar months
- for a rate, each period's value uses period = total (sum, then divide)
- family-specific trend decisions live in the family overview ("When trending")

## Default
window ytd.
````

Notes:
- This started as "ytd-trend" inside the PMPM folder. Once written as markdown only, nothing in it was specific to PMPM, so it became a generic method with year-to-date as one window.
- The one claims-specific trend decision (prior-year reserves restated vs as booked) lives in `claims/overview.md`.

### 3.5 `team/databases/<source>/overview.md` (profile in frontmatter)

````markdown
---
title: Source z
description: Paid claims feed from the legacy platform.
claims_table: z_claims
incurred_date:
paid_date: paid_dt
has_reserves: no
reserve_level:
defaults: {basis: paid, reserves: without}
---
(free-text description of the source, quirks, owner)
````

````markdown
---
title: Source x
description: Main claims warehouse.
claims_table: x_claims
incurred_date: service_date
paid_date: paid_date
has_reserves: yes
reserve_level: month+state
defaults: {basis: incurred, reserves: with}
---
````

### 3.6 `team/databases/<source>/<metric>.md` (override, only when needed)

````markdown
---
title: PMPM on source z
description: How PMPM differs on source z.
tags: [override, pmpm]
---
## Why this exists
z has no service date and no reserve estimates.

## Differences
- basis: paid only
- reserves: never
- extra exclusion: <source-specific exclusion and reason>
````

Override rules:

| May override | May never override |
|---|---|
| Column and table names | The definition (dollars over member months) |
| Defaults for that source | Divide after summing |
| The components query, when joins differ | What a named version means |
| Extra exclusions specific to that source | The shape of what the query returns |

- Every override states why it exists, so it can be deleted when the source is fixed.
- Most sources need only the profile and never an override page.

### 3.7 `field-aliases.csv`

Starts empty. Rows are added only for what the table-location rule cannot work out:

| Case | Why the rule fails | Example |
|---|---|---|
| Alias | The word people say is not a column name | "market" means the state column |
| Two meanings | One word maps to two valid calculations | "by diagnosis": related claims, or members who have it |
| Misleading location | The field sits on claims but describes the member | A source where group number exists only on claims |

```
field,resolves_to,type,note
market,membership.mbr_state_cd,member,alias
diagnosis_related,claims.primary_dx,claim,dollars with this diagnosis / all members
diagnosis_cohort,member_conditions.condition,member,all dollars of members with it
```

- Do not add rows that just restate the rule (an earlier draft had a "state" row that did).
- Maintenance: agent hits an unmappable word or unexpected field location → stops and asks → the answer becomes a proposed row → reviewed → merged.
- If it never grows past a handful of rows, the rule is doing its job.

---

## 4. Skill and guarantees (procedure)

Reason for the split: a skill loads into whichever context invoked it. A subagent starts fresh and does not inherit it. If the guarantees lived only in the skill, the agent actually running the query would never see them. So the guarantees sit in one reference file that both point at.

### 4.1 `skills/metric/SKILL.md`

````markdown
---
name: metric
description: Resolve and compute a governed metric. Use when a request names a metric.
---
## Resolve
1. find metrics/<family>/<metric>.md; none → return to user
2. read that family's overview.md
3. databases/<source>/<metric>.md exists → apply its differences
4. toolkit implements the contract → run it
5. else write query from the pages; label "unvalidated"

## Hand off
- pass data agent: page paths + resolved choices
- data agent follows guarantees.md
````

### 4.2 `skills/metric/guarantees.md`

````markdown
- ratios: sum the parts, then divide
- missing is never zero
- explicit request the source can't meet → refuse, say what can
- default the source can't meet → use the source's default, say so
- comparing two numbers → same version of both, or stop
- every number carries the version label its family defines
- governed code is executed, not edited; changes go through review
- result not produced by a validated toolkit function → label "unvalidated" or "custom"
- unclear → stop and ask
````

### 4.3 Data agent

One line in the agent file: follow `skills/metric/guarantees.md`.

### 4.4 What stays out of the skill

- Anything needing domain knowledge. The guarantee says "carry the version label"; what the label contains is claims knowledge and stays in `claims/overview.md`.
- Which sources can do what (database profiles).

Effect: a new family never touches the skill. A behaviour change never touches a wiki page.

---

## 5. Code (toolkits)

### 5.1 Where code lives and why

- Not in the metrics folder. A shared components query does not survive eight sources: real sources differ in joins, exclusions and sometimes SQL dialect.
- The components query is a toolkit function for one reporting basis.
- The arithmetic (sum then divide, by month or over a period, trend ratio) is identical everywhere and lives once as a small shared helper beside the toolkits.
- The metric page specifies the contract. Each toolkit implements it. Everything downstream is source-agnostic because every implementation returns the same columns.

### 5.2 When a metric earns a toolkit function

- It feeds a recurring deliverable.
- Two people need to get the same number.
- It is asked often enough that regenerating the query each time wastes context.

PMPM and trend on the main reporting basis meet all three. A rarely asked metric on a minor source may never earn code.

### 5.3 Reference implementation of the contract (illustrative)

Components query for one source:

```sql
-- Additive pieces for PMPM. Contract: metrics/claims/pmpm.md
-- Parameters (filled by the runner, never edited by hand):
--   {{claims_table}}    e.g. x_claims
--   {{date_column}}     service_date | paid_date
--   {{start_month}}, {{end_month}}     e.g. '2025-01', '2026-06'
--   {{member_fields}}   e.g. mbr_state_cd      (may be empty)
--   {{claim_fields}}    e.g. svc_cat           (may be empty)
-- Durable: membership table, month grain, allowed amount
-- Returns: month, fields, dollars, reserves, member_months

with dollars as (
  select date_trunc('month', c.{{date_column}}) as month,
         {{member_fields}}, {{claim_fields}},
         sum(c.allowed_amount) as dollars
  from {{claims_table}} c
  join membership m using (member_id, month)   -- member fields come from here
  where c.{{date_column}} between {{start_month}} and {{end_month}}
  group by all
),
members as (
  select month, {{member_fields}}, sum(member_months) as member_months
  from membership
  where month between {{start_month}} and {{end_month}}
  group by all
)
select d.*, r.reserve_amount as reserves, m.member_months   -- no coalesce: missing stays missing
from dollars d
join members m using (month, {{member_fields}})
left join reserve_estimates r using (month, {{member_fields}})  -- runner blocks invalid levels
```

Shared arithmetic:

```python
def pmpm(start, end, period="month", by=None, reserves="with", **choices):
    by = by or []
    df = components(start=start, end=end, by=by, **choices)
    if reserves == "with":
        if df["reserves"].isna().any():
            raise ValueError("Reserves missing for some rows: " + describe_missing(df))
        df["dollars"] += df["reserves"]
    keys = (["month"] if period == "month" else []) + by
    g = df.groupby(keys)[["dollars", "member_months"]].sum() if keys \
        else df[["dollars", "member_months"]].sum()
    return g.dollars / g.member_months


def ytd_trend(end_month, **choices):
    current = pmpm(january(end_month), end_month, period="total", **choices)
    prior   = pmpm(january(year_before(end_month)), year_before(end_month),
                   period="total", **choices)
    return current / prior - 1
```

Example call the agent makes:

```python
pmpm(start="2026-01", end="2026-11", period="total",
     source="x", basis="incurred", reserves="with", by=["state"])
```

### 5.4 Runner responsibilities

- Read the database profile before anything executes.
- Check the request against it. Unsupported → stop with a useful message, for example:
  ```
  Source z has no incurred date. It supports: paid basis, without reserves.
  Sources that support incurred with reserves: x, w, y.
  ```
- Map choice words to table and column names.
- Classify each requested field as member or claim from the table it lives on (after checking aliases), and sort into the two group-by lists.
- Block splits finer than the level reserves are set.
- Fill placeholders and execute. The agent passes words only and never edits the SQL.

### 5.5 Agent vs files

- Agent: interpret the question, pick choices, apply defaults, call the function, label the answer with its version.
- Files: produce the number.
- Custom code is allowed only when no combination of choices covers the request. The governed files are then a reference for correct joins and the divide-after-summing pattern, and the result is labelled custom.
- A custom request that keeps recurring is the signal to add a choice or filter to the function.

---

## 6. Failure handling

| Situation | Required behaviour |
|---|---|
| Source has only paid dates, incurred explicitly requested | Refuse, name what the source supports and which sources can |
| Source has only paid dates, nothing specified | Use the source's default (paid, without), say so in the label |
| Source has no reserves, "with" explicitly requested | Refuse |
| Reserves exist for some months or states only | Raise on missing rows; never add zero |
| Comparison across sources with different capabilities | Force one version all support, or stop |
| Ambiguous field or word | Stop and ask; propose an alias row |
| No metric page | Return to the user |

Policy:
- Explicit request that cannot be met → refuse and explain. Never substitute a different version.
- Default that cannot be met → use that source's own default and say so.

---

## 7. Upkeep loop and tests

### 7.1 Write-back loop

1. Read what is already written before touching the warehouse.
2. Explore only the gap.
3. Answer.
4. Draft the change: a new alias row, a named version, a corrected rule, an override.
5. A person reviews and approves before it enters the team folder.

Risks to manage:
- Review fatigue: many small proposals get rubber-stamped.
- Ownership: each family and database needs a named reviewer.
- One question becoming a rule: a definition right for one analysis gets promoted when it should not.

Personal variations stay out of the team folder. They are custom calculations, labelled as such, and are promoted to an override only when one becomes the agreed way to read that source.

### 7.2 Test set

- Twenty to thirty questions with known answers; a script reruns them after any change.
- Each named version plus a fixed date range has one known answer.
- Include refusal cases. "Source z, incurred" passes when it raises the right error.
- The refusal tests are what keep the silent failures fixed.

---

## 8. Decision log (what changed during the conversation and why)

| # | Earlier idea | Final decision | Reason |
|---|---|---|---|
| 1 | One `pmpm.sql` that computes the ratio | Query returns pieces; division happens after aggregation | Year-to-date and trend cannot be built from monthly ratios |
| 2 | `include_reserves` as a switch inside the SQL | Reserves returned as a column | Trend needs to treat current and prior years differently |
| 3 | Pre-classify every field in a table | Derive type from the table the field lives on | Hundreds of fields; classification is mechanical |
| 4 | `field-exceptions.csv` seeded with rows such as state | `field-aliases.csv`, starts empty, only aliases / two meanings / misleading location | Seeded rows only restated the rule |
| 5 | Separate monthly and year-to-date PMPM | One PMPM with a `period` choice (month, total) | Same calculation, different final grouping |
| 6 | `coalesce(reserve, 0)` | Missing stays missing; code raises | Silent understated numbers |
| 7 | Central `sources.csv` of capabilities | Profile in each database's overview frontmatter | Central table has no owner and grows as sources × metrics |
| 8 | Split metrics by database | General metric page + database override only where needed | Eight copies of the logic drift |
| 9 | One global default version | Defaults per source | Some sources cannot support the global default |
| 10 | Code (`components.sql`, `pmpm.py`) inside each metric folder | Metrics folder is markdown only; code in toolkits against a contract | Queries are source-specific; wiki stays one kind of content; code needs validation, not page review |
| 11 | Folder per metric | One page per metric | No code left to sit beside the page |
| 12 | `ytd-trend` as a PMPM-specific metric | Generic `methods/trend.md` | Nothing in it was PMPM-specific |
| 13 | One `metrics/rules.md` for all metrics | Family layer (`claims/overview.md`, `sales/overview.md`, ...) | Field, reserve and label rules are claims-specific and would not survive sales or price-index metrics |
| 14 | Universal rules as a wiki page | Resolve steps in a skill; guarantees in a reference file read by skill and data agent | They are agent procedure, not business knowledge |

---

## 9. Open decisions

- Location of `field-aliases.csv`: inside the claims family (aliases are domain-specific) is the suggestion; not settled.
- Reserves requested below the level they are set: allocate or refuse. Actuarial call; the page records it.
- Prior-year reserves in trend: default assumed "restated". Confirm.
- "Flag the last 3 months" for incurred without reserves: 3 is a placeholder.
- Where the shared arithmetic helper sits within the toolkits structure.
- The contract assumes month grain. Whether grain is a parameter or separate functions is not decided.
- Field classification by table lookup needs to work on every data platform in use, not only Databricks.
- Where the test set lives and who owns it.
- Named reviewers per family and per database.
- Mechanism for the write-back proposal (branch and review, or another route).
- `utilization.md`, `sales/overview.md`, `external/overview.md`, `cpi.md` are not written.

---

## 10. Background: TextQL and ontology (reference)

### 10.1 Definitions

- Ontology (data sense): a formal map of the things a business cares about, how they relate, and what its terms and metrics mean, written so software can read it.
- Semantic layer (AtScale style): governed metric definitions that the layer itself computes. Same number every time, only for what was modelled in advance.
- Ontology (TextQL style): definitions plus plain-language notes, methodology, example queries and documents that the agent reads before writing its own query. More flexible, less deterministic. TextQL also has a strict mode.
- The real dividing line: does the layer compute the answer or only inform the agent.

### 10.2 What TextQL is

- A hosted AI data analyst product; the agent is called Ana.
- Connects to warehouses and source systems (including Databricks through a SQL warehouse); answers plain-language questions by writing SQL and running Python.
- Outputs: charts, reports, files, small interactive apps, scheduled reports, alerts.
- Roughly "Claude Code for analytics" aimed at people who will not use a terminal.

### 10.3 Shape of a TextQL ontology repository (from their documentation)

```
ontology/
  ANA.md                    # root entry file, loaded in every chat:
                            #   org-wide rules + "topic → file" routing table
  ana-config.yaml           # controls when each folder's entry file loads
  Finance/
    README.md               # what this folder holds and when to use it
    ANA.md                  # folder rules, loaded on first read inside the folder
    revenue-definitions.md  # one topic per file
    metrics/daily_active_users.md
    relations/transactions.tql
    dimensions/standard.tql
    filters/compare.tql
    queries/revenue_by_customer.tql
  skills/
    monthly-close/SKILL.md
```

- Folders by business domain, not file type. One topic per file. A README per folder.
- Markdown for business rules, metric definitions, instructions, routing tables.
- `.tql`: their format for the strict layer; typed parameters plus a SQL body; files import shared joins, dimensions, filters; executed directly without a model writing the query.
- Retrieval is by routing tables, not a search engine: a file loads when the question matches a trigger in the root or folder table.
- Folder entry files load on first read inside the folder (same behaviour as nested CLAUDE.md files).
- Skills (procedures) are kept separate from ontology files (what the data means).
- Public starter kits exist, including a healthcare payer/provider kit covering members, claims, PMPM and utilization, risk adjustment and quality measures: github.com/TextQLLabs/ontology-starter-kits (not opened directly during this conversation).

### 10.4 Mapping to the local build

| TextQL piece | Local equivalent |
|---|---|
| Domain folders, one topic per file, README per folder | Family folders with an overview page |
| Root routing table | Master index, phrased as question triggers |
| Folder entry files that load on first read | Nested CLAUDE.md files / family overview |
| `.tql` governed metrics | Toolkit functions implementing the metric's contract |
| Skills folder | `skills/metric/` |
| Agent writes back via pull request | Session capture + reviewed promotion |
| Accuracy tests on golden datasets | Test set of known answers and refusals |

### 10.5 How TextQL and Claude Code can interact

- Ana as a tool inside Claude Code through TextQL's connector (endpoint `https://app.textql.com/mcp`); returns an answer plus a link to the thread.
- Shared ontology repository: files in Git, editable outside TextQL, synced both ways; Claude Code can read the same repository directly.
- Programming interface with Python and TypeScript libraries (equivalent to running an agent headless); per-call switches for SQL, Python and ontology lookup.
- Two usage patterns: TextQL as the answer source (one-off governed numbers), or TextQL as the query drafter (take the SQL into your own job for recurring work).

### 10.6 Pricing snapshot (checked 2026-12-15; verify before relying on it)

- Usage-based, no per-seat fee.
- Team plan: $250/month plus compute, $250 in monthly credits at $0.003 per Agent Compute Unit, unlimited seats. One fetched copy of the pricing page showed only Enterprise, so the Team listing may have changed.
- Enterprise: custom, negotiated; includes single sign-on, private deployment, HIPAA agreement.
- Rate card (units per million tokens, input / output): Sonnet 5.5 1,100 / 5,500; Opus 5.5 2,200 / 11,000.
- At $0.003 per unit that is $3.30 / $16.50 and $6.60 / $33, about 1.65× the list token rates reported by a third-party tracker ($2 / $10 and $4 / $20).
- Sandbox compute: 500 units per instance-hour ($1.50 at the Team rate); chat sandboxes stay warm an hour after last activity; whether idle time is billed is not stated.
- Web search: 50 units each. Customer-managed model endpoints in a private deployment: 0.25× token rates.
- No first-hand customer reports of actual bills were found. The enterprise unit price, and therefore the real multiple, is unknown.
- Only reliable comparison: run the same ten questions through both and compare the bills.

---

## 11. Sources

- TextQL docs, Build Your Ontology: https://docs.textql.com/core/ontology/build-your-ontology
- TextQL docs, .tql Manual: https://docs.textql.com/core/ontology/tql-reference
- TextQL docs, Skills: https://docs.textql.com/core/ontology/skills
- TextQL docs, Ontology operations workshop: https://docs.textql.com/workshops/ontology-operations/overview
- TextQL docs, Build your ontology workshop: https://docs.textql.com/workshops/build-your-ontology/module-0
- TextQL docs, Ana overview: https://docs.textql.com/core/how-it-works/ana/overview
- TextQL docs, Ana as MCP server: https://docs.textql.com/core/how-it-works/mcp/ana-as-mcp-server
- TextQL docs, client SDKs: https://docs.textql.com/api-reference/client-sdks
- TextQL docs, pricing and consumption: https://docs.textql.com/core/admin/pricing
- TextQL pricing page: https://textql.com/pricing
- TextQL, Ontology 3.0 announcement: https://textql.com/blog/ontology-v3
- TextQL, Ontology product page: https://textql.com/products/ontology
- TextQL starter kits: https://github.com/TextQLLabs/ontology-starter-kits
- AtScale: https://www.atscale.com/
- Claude pricing tracker used for list token rates: https://benchlm.ai/claude/pricing-plans
