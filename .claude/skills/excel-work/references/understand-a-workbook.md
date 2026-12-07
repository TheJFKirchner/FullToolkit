# Understand a workbook

For the sub-agent given a workbook to map. You write one file, `excel-map-<workbook name>.md`, beside the workbook (name in lower case, spaces as hyphens, no extension). Another agent must be able to rebuild the process from it without opening the workbook.

## Steps

1. Scan: `python "<this skill>/scripts/excel_scan.py" "<workbook>" --out "<scratch>/scan.md"`. Read the scan.
2. Look closer only where the scan leaves a question: `--peek "<Sheet>!A1:F20"`, one small range at a time. A peek shows at most 200 cells, and at most 5 rows of a data tab's table.
3. Write the map in the form below.
4. Reply: the map's path, the open questions, and each line of the map that is your guess about meaning (what a value is, what a person does). Nothing else.

## Never

- Never open the workbook with your own code, and never load a data tab. The scan gives every data tab's row count and, per column, its type, one example, how many distinct values, and its lowest and highest; that is all anyone needs.
- Never copy formulas cell by cell. One line per pattern.
- Never guess a source. Not in the file: an open question.

## The map

```markdown
# Excel map: trend-report.xlsx

Scanned 2026-12-04. Works out PMPM and trend by product from claims and member months.

## Tabs
| Tab | Kind | Shape | Used for |
| --- | --- | --- | --- |
| Summary | View | A3:F12, one row per product, total row | What people read |
| Claims | Data | 12,004 rows, 8 columns | Feeds Calc |

## Data tabs
Never read these tabs. Columns and row counts are here.
| Tab | One row is | Columns | Source |
| --- | --- | --- | --- |
| Claims | One claim line | `claim_id`, `product`, `paid_month`, `paid_amount` ... | SQL pasted at K2:K14 (table `claims.paid_lines`) |
| Member Months | One product per month | `product`, `month`, `member_months` | Not known: ask |

## Assumptions
| Cell | Value | What it is | Read by |
| --- | --- | --- | --- |
| `Inputs!B2` | 1.03 | Trend factor | Summary column E |
| `Summary!E5` | 0.97, typed into the formula | Not labelled: ask | That cell only |

## Flow
1. `Calc` sums paid amount by product and month from `Claims`.
2. `Calc` divides by member months from `Member Months`: PMPM.
3. `Summary` averages PMPM by year, then trend = this year over last, less 1.

## Key outputs
| Figure | Where | How |
| --- | --- | --- |
| PMPM by product and year | `Summary!B4:C10` | Paid over member months |

## What a person does
- Pastes new rows into `Claims` and `Member Months`.
- Fills in `Inputs!D2:D8` by hand.

## Stray cells
- `Claims!K2:K14`: pasted SQL.

## Open questions
- Where `Member Months` comes from.

## To rebuild as a script
- Reads: the two data tabs' sources. Settings: the assumptions above. Steps: the Flow. Writes: the key outputs.
```

- Every section is there only when it has a line. "To rebuild as a script": only when the brief says the workbook is to be rebuilt.
- Tabs: every tab, in the workbook's order, hidden ones marked. A tab holding two tables gets one row per table, each with its range.
- A column that is mostly typed with a few formulas: say which cells are the formulas (often the total row, sometimes one odd cell worth a line of its own).
- No sections beyond these. An inference goes where it belongs, marked "ask".
- Whether a tab is data is a judgement: its shape (many rows, one header), its name, where it sits, and its use (other tabs read it). A data tab may hold a few formula columns. The scan's guess is a start; the user's word settles it. Say what it rests on.
- A tab found to be data later: mark it in the map at once, and never read it from then on.
- Assumptions: every typed value a formula reads, and every number typed inside a formula.
- Flow: plain words, in the order the figures are worked out. Name the tab and column, give the formula's meaning, not its text. A formula that is unusual (a lookup with a fallback, a hard-coded exception) gets its own line.
- Data tabs: give the period each covers (the lowest and highest month or date), and which of its columns nothing reads.
- A calculation tab with typed keys (months, products): say what the keys are, their first and last, and that someone must extend them.
- Stray cells beside a data tab (pasted SQL, a note): quote what matters from them in full: the tables read, the filters, the date pulled.
- What a person fills in: cells with no formula that sit among formulas, a drop-down, a coloured input cell. An inference is marked "ask".
- The file has no saved results (never opened in Excel since it was written): say so once; figures cannot be checked against it.
- Something learned later (the user names a source, a tab turns out to be data): edit the map in place and change its Scanned date.
- A workbook the scan cannot read (.xls, .xlsb, password): say so and stop.
