# Output: dashboard plan

For a new dashboard, or a change to a dashboard's tabs, sections or filters. Saved as `PLAN.md` in the dashboard folder. It is the written form of what the user agreed: nothing in it is new.

```markdown
# Plan: <title>

- For: <who uses it>
- Questions: <what it answers, one line each or a short list>
- Units: <how money, rates and counts are shown: "$ and $K/$M; PMPM in $; trends in % to one decimal">
- Source line: <where the data comes from, in a few words; shown at the bottom of the page: "Claims extract; months are paid months">
- Page top and layout: <the masthead and nav the user picked, by id: "MH-04 compact bar, NV-02 rail"; left blank, the dashboard takes the defaults. The build writes tabs, section order and filter places to the dashboard's `page-map.json`>

## Data
| Table | From (file, query or script, by path) | One row is | Columns |
| --- | --- | --- | --- |
| claims | `inputs/claims.csv` | a claim header version | claim_id, member_id, claim_type, paid_date, paid_amount |

## Tabs and sections
| Tab | Section | Answers | Says (the finding it is expected to state, figure left open) | Shows (library item, or "new visual") | Reads |
| --- | --- | --- | --- | --- | --- |
| Overview | Summary | Where does paid cost stand? | Paid cost and its trend, where the rise is concentrated, what drives it | LY-10 | claims |
| Overview | Paid by month | Is paid cost rising? | Paid cost rose or fell over the year, by how much | CT-35 | claims |

## Filters
| Filter | Column | Kind (control) | Applies to | Level (dashboard, tab, section) |
| --- | --- | --- | --- | --- |
| Division | division | choice (CL-05) | every section | dashboard |

## Rules to keep
- <each threshold, exclusion or fixed value the sections apply, with the plan Choice or wiki page it comes from>
```

## Rules

- **When:** after the storyline and the visuals are agreed (`brief-special-cases.md`, steps 2 to 4). Show it in the conversation; the user confirms it with the brief.
- **Who writes the file:**
  - A new dashboard: the folder does not exist until it is made. Give the plan, word for word, to the row that makes the dashboard; that builder writes `PLAN.md` (`make-a-dashboard.md`).
  - An existing dashboard: you update `PLAN.md` yourself, on the user's yes, before the brief goes out.
- **Says** is never blank for a section with a visual: it is what the builder turns into the section's title and bullets, with live figures. Each tab opens with a summary row (a text item: LY-10, LY-11 or LY-12) unless the user said to leave it out.
- **One row per section,** in the order agreed. A section the user chose as a new visual says "new visual".
- **Data:** columns come from the project's `index.md`. A table a script writes: name the script.
- **Filters:** Kind is one of choice, multi, dates, search, toggle, period, with the control the user picked from the advisor's "Linking" lines (the dashboard skill's `add-data-and-filters.md` lists them).
- **Units** is never blank. Every tile and axis follows it.
- **Source line** is never blank. No file names or paths in it; the builder passes it when it makes the dashboard.
- **Rules to keep** holds only what is already in the plan's Choices or the wiki. A new threshold is a question for the user.
- **Porting old work:** the dashboard skill's `port-existing-work.md` writes this same file with one more column, "Copy from". Use that page instead.
- **A later change** (a section added, a filter dropped): update the row, never delete history elsewhere; then a brief for the change.
- Paths are relative to the project folder, or shared. Never one person's computer.
