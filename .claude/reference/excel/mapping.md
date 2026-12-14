# Mapping an Excel workbook

A workbook someone handed over. You write one file, `excel-map-<workbook name>.md`, beside the workbook. Another agent must be able to rebuild the process from it without opening the workbook.

Excel files are large, so the workbook is never read whole. A scan script gives its shape:

`.claude/reference/excel/scripts/excel_scan.py` (from the workspace root; called `<scan>` below).

## Steps

1. Scan: `python <scan> "<workbook>" --out "<a temporary file>"`. Read the scan.
2. Look closer only where the scan leaves a question: `--peek "<Sheet>!A1:F20"`, one small range at a time.
3. Write the map.
4. Reply: the map's path, the open questions, and each line of the map that is your guess.

## Kinds of tab

| Kind | What it is |
| --- | --- |
| Data | Many rows under one header, pasted from a query or a file |
| Assumptions | Typed values that formulas read: a factor, a threshold, a date |
| Calculation | Formulas that turn data and assumptions into figures |
| View | What people open the file to read |
| Input | Cells a person fills in each time |

A data tab is never loaded. The scan gives its row count and, per column, its type, an example and its range.

## The map

```markdown
# Excel map: trend-report.xlsx

Scanned 2026-12-04. Works out PMPM and trend by product from claims and member months.

## Tabs
| Tab | Kind | Shape | Used for |
| Summary | View | A3:F12, one row per product, total row | What people read |
| Claims | Data | 12,004 rows, 8 columns | Feeds Calc |

## Data tabs
| Tab | One row is | Columns | Source |
| Claims | One claim line | `claim_id`, `product`, `paid_month`, `paid_amount` | SQL pasted at K2:K14 |

## Assumptions
| Cell | Value | What it is | Read by |
| `Inputs!B2` | 1.03 | Trend factor | Summary column E |

## Flow
1. `Calc` sums paid amount by product and month from `Claims`.
2. `Summary` averages PMPM by year, then trend = this year over last, less 1.

## Key outputs
| Figure | Where | How |

## What a person does
- Pastes new rows into `Claims`.

## Open questions
- Where `Member Months` comes from.
```

- A section is there only when it has a line. Add `## To rebuild as a script` only when your job says the workbook will be rebuilt.
- Tabs: every tab, in order, hidden ones marked. Data tabs: the period each covers.
- Assumptions: every typed value a formula reads, and every number typed inside a formula.
- Flow: plain words, in the order the figures are worked out. One line per pattern, not per cell. An unusual formula gets its own line.
- A source that is not in the file is an open question. Never guess one. A guess about meaning is marked "ask".
- Stray cells beside a data tab (pasted SQL, a note): quote what matters from them.
- Something learned later: edit the map in place and change its Scanned date.
- A workbook the scan cannot read (.xls, .xlsb, a password): say so and stop.
