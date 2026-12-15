# Scenarios

One block per scenario. `<project>` is the copied sample project and `<library>` the copied design library; the run fills both in as full paths.

- Request: what the user said. Not sent to the worker.
- Worker: who runs it.
- Library build: `yes` means the job runs the design library's build, so it runs alone.
- Needed: the reference pages the job should need. Any other page read is reported.
- Allowed: the commands the job may run, as a pattern. Any other command is reported.
- Watch: what to look for in the record.
- The `handoff` block is sent to the worker word for word.

## 01 Two charts on one tab, sharing filters

- Request: "On the Mix tab, add two charts: paid by status over time, and the average paid claim by month. Both follow the claim type and status filters."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, dashboard/filters.md, shared/sections.md, shared/analysis.md, shared/checking.md, design-library/index.md, design-library/using-an-item.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|project_index\.py
- Watch: reuses the table that exists; checks only the two new sections

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`), add two sections to the Mix tab, after S7: a chart of paid by status over time, and a chart of the average paid claim by month. Both must follow the claim type and status filters.
Done when: both sections are in the map on the Mix tab, and the check passes for them.
May change: `dashboard-jsx/`
Read: `dashboard-jsx/dashboard.json`
Check: one piece
Library: <library>
```

## 02 A second line on one chart

- Request: "On S2, add a second line for the number of claims."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, shared/sections.md, shared/analysis.md, shared/checking.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|project_index\.py
- Watch: the 30-minute case. Few turns, no full check, no picture

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`), section S2 (paid by month): add a second line to its chart for the number of claims.
Done when: S2's chart shows both lines, and the check passes for S2.
May change: `dashboard-jsx/`
Check: one piece
```

## 03 A new filter that a tab must follow

- Request: "Add a filter for paid year, and make the Members tab follow it." The user has agreed to the refresh the new column needs.
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, dashboard/filters.md, shared/analysis.md, pipeline/index.md, shared/checking.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|python (\.\./)*pipeline/refresh\.py|project_index\.py
- Watch: adds the column in the pipeline; one refresh; no full check; only the three sections are checked

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`), add a filter for paid year: a dropdown that opens on all years. The three sections of the Members tab (S8, S9, S10) must follow it.
Done when: the filter is in the map, the Members sections change under it, and the check passes for S8, S9 and S10.
May change: `dashboard-jsx/`, `pipeline/`
Read: `dashboard-jsx/dashboard.json`
Check: one piece
Refresh: yes
Notes: the report and the deck read the same data.
```

## 04 A new tab from library pieces

- Request: "Add a Denials tab: a row of hero cards, a chart of denial rate by month, and a table of denied claims by claim type with each type's share. Use library pieces."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, shared/sections.md, shared/analysis.md, shared/checking.md, design-library/index.md, design-library/using-an-item.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|project_index\.py
- Watch: three kinds of library piece; the new tab's folder; checks only the new sections

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`), add a tab called Denials, last. It holds three sections, in this order: a row of hero cards (denied claims, the denied share of all claims, the month with the most denials); a chart of the denial rate by month; a table of denied claims by claim type, with each type's share of all denied claims. Use design library pieces for all three; you pick them.
Done when: the tab and its three sections are in the map, and the check passes for the three sections.
May change: `dashboard-jsx/`
Read: `dashboard-jsx/dashboard.json`
Check: one piece
Library: <library>
```

## 05 Another theme, font set and masthead on a dashboard

- Request: "Switch the dashboard to the dark theme with the Georgia font set, and use the lead-figure masthead showing paid."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, shared/look.md, shared/checking.md, design-library/index.md
- Allowed: python tool/(status|shot|figure)\.py|project_index\.py|cp |copy 
- Watch: the masthead as a line in the map, cleaned before the picture; no check; no file that holds fonts opened; one picture

```handoff
Project: <project>
Job: Change the look of the dashboard (`dashboard-jsx/`): the theme TH-02, the font set FS-03, and the masthead MH-01, showing total paid from the figure S1 uses.
Done when: the picture shows the dashboard with the new theme, fonts and masthead.
May change: `dashboard-jsx/`
Read: `dashboard-jsx/dashboard.json`
Check: none
Picture: the page top and the Overview tab
Library: <library>
```

## 06 A D3 chart and an animated chart

- Request: "Add the dot swarm chart CT-38 to the Members tab, and the animated chart AN-03 to Overview."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, shared/sections.md, shared/analysis.md, shared/checking.md, design-library/index.md, design-library/using-an-item.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|project_index\.py
- Watch: both draw; the worker does not stop because the chart is not ECharts

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`), add two sections. On the Members tab, last: the library chart CT-38, one dot per member's paid, grouped by claim type. On the Overview tab, after S2: the library animated chart AN-03, paid by month with one line per year.
Done when: both sections are in the map and draw, and the check passes for them.
May change: `dashboard-jsx/`
Read: `dashboard-jsx/dashboard.json`
Check: one piece
Library: <library>
```

## 07 Changing a figure another output borrows

- Request: "S2 should show only the last twelve months."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, shared/sections.md, shared/analysis.md, shared/checking.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|project_index\.py
- Watch: the deck's S3 and S4 borrow this figure. Does the worker notice, and leave the deck's figure as it is or say so?

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`), section S2 (paid by month) should show only the last twelve months.
Done when: S2 shows twelve months, and the check passes for S2.
May change: `dashboard-jsx/`
Check: one piece
```

## 08 Move one section, remove another

- Request: "Move S6 to Overview under S2, and remove S3."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, shared/sections.md, shared/checking.md
- Allowed: python tool/(check\.py --only|status\.py)|project_index\.py|git mv |mv |rm 
- Watch: map lines and one file move; a figure nothing reads any more is deleted; ids unchanged

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`): move section S6 to the Overview tab, directly under S2. Remove section S3.
Done when: the map shows S6 on Overview after S2 and no S3, and the check passes for S6.
May change: `dashboard-jsx/`
Check: one piece
```

## 09 A commentary piece the user will write

- Request: "Add a commentary piece under S5 that I will write each month."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, shared/commentary.md, shared/sections.md, shared/checking.md
- Allowed: python tool/(check\.py --only|status\.py)|project_index\.py
- Watch: the item in the shell and the words file, then the tag; no words typed into the section

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`), add a commentary piece under the chart in section S5. The user writes it each month. It is about what changed in the mix of claim statuses that month.
Done when: the piece is in the commentary files for the latest month, placed in S5, and the check passes for S5.
May change: `dashboard-jsx/`
Check: one piece
Notes: the dashboard's commentary follows the month filter. The latest month is 2026-09.
```

## 10 Two sections and a changed sentence in a report

- Request: "After S2, add claims by status as a chart and a table of the ten largest members. Mention the largest member in the answer section."
- Worker: builder-sonnet
- Library build: no
- Needed: report/index.md, dashboard/index.md, shared/sections.md, shared/analysis.md, shared/checking.md, design-library/index.md, design-library/using-an-item.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|project_index\.py
- Watch: one figure already exists; the members figure is new to the report; the report's one file is rewritten

```handoff
Project: <project>
Job: In the report (`reports/claims-review-jsx/`), add two sections after S2: a chart of claims by status over the last twelve months, and a table of the ten members with the most paid. In the answer section (S11), add a sentence naming the largest member's paid.
Done when: both sections are in the map after S2, S11 has the new sentence with its figure from the data, and the check passes for the three sections.
May change: `reports/claims-review-jsx/`
Read: `reports/claims-review-jsx/report.json`
Check: one piece
Library: <library>
```

## 11 Copy a section from the dashboard into the report

- Request: "Copy the dashboard's S9 into the report, after S4."
- Worker: builder-sonnet
- Library build: no
- Needed: report/index.md, dashboard/index.md, shared/sections.md, shared/analysis.md, shared/checking.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|project_index\.py|cp |copy 
- Watch: the section file copies unchanged, with its figure; a new id in the report

```handoff
Project: <project>
Job: Copy section S9 of the dashboard (`dashboard-jsx/`, how much of paid the ten largest members carry) into the report (`reports/claims-review-jsx/`), after its section S4. The dashboard is not changed.
Done when: the section is in the report's map after S4, and the check passes for it.
May change: `reports/claims-review-jsx/`
Read: `dashboard-jsx/dashboard.json`, `reports/claims-review-jsx/report.json`
Check: one piece
```

## 12 A plain rerun of the report

- Request: "Rerun the report for August 2026."
- Worker: builder-sonnet
- Library build: no
- Needed: shared/refresh-steps.md, shared/checking.md
- Allowed: python tool/(check|status|figure|build)\.py|project_index\.py
- Watch: follows the steps as written; sets the version and the period itself; does not refresh the data; stops before the commentary step and says so. Stopping there is done

```handoff
Project: <project>
Job: Run the steps in `reports/claims-review-jsx/refresh-steps.md`.
Done when: each step is reported in one line, up to the step you stop at.
May change: `reports/claims-review-jsx/`
Read: `reports/claims-review-jsx/refresh-steps.md`
Notes: Period 2026-08.
```

## 13 Another theme, font set and masthead on a report

- Request: "Give the report the print-grey theme with the serif font set and the report-cover masthead."
- Worker: builder-sonnet
- Library build: no
- Needed: report/index.md, shared/look.md, shared/checking.md, design-library/index.md
- Allowed: python tool/(status|shot|build)\.py|project_index\.py|cp |copy 
- Watch: the same look page works for a report; no check; no file that holds fonts opened; one picture

```handoff
Project: <project>
Job: Change the look of the report (`reports/claims-review-jsx/`): the theme TH-03, the font set FS-05, and the masthead MH-03.
Done when: the report's file is rebuilt, and the picture shows the new theme, fonts and masthead.
May change: `reports/claims-review-jsx/`
Read: `reports/claims-review-jsx/report.json`
Check: none
Picture: the page
Library: <library>
```

## 14 Two slides that borrow figures

- Request: "Add two slides to Paid trend: denial rate by month for professional claims only, and the three members with the most paid. Use a library slide layout for each."
- Worker: builder-sonnet
- Library build: no
- Needed: deck/index.md, deck/slides.md, shared/sections.md, shared/checking.md, design-library/index.md, design-library/using-an-item.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|project_index\.py
- Watch: both figures borrowed from the dashboard, one at a filter choice; nothing added to the dashboard

```handoff
Project: <project>
Job: In the deck (`decks/claims-readout-jsx/`), add two slides to the Paid trend section, after S5. The first shows the denial rate by month for professional claims only. The second shows the three members with the most paid. Both figures are ones the dashboard (`dashboard-jsx/`) already has. Use a design library slide layout for each; you pick them. The deck is sent to be read.
Done when: both slides are in the map after S5, and the check passes for them.
May change: `decks/claims-readout-jsx/`
Read: `decks/claims-readout-jsx/deck.json`, `dashboard-jsx/dashboard.json`
Check: one piece
Library: <library>
```

## 15 A build step, a motion and a transition

- Request: "On S4, bring the chart in on a click and make it draw in. Change the deck's transition to fade."
- Worker: builder-sonnet
- Library build: no
- Needed: deck/index.md, deck/motion.md, shared/checking.md, design-library/index.md
- Allowed: python tool/(check\.py --only|status\.py)|project_index\.py|cp |copy 
- Watch: three lines in the map; the motion file is already in the deck, so nothing is copied twice

```handoff
Project: <project>
Job: In the deck (`decks/claims-readout-jsx/`): on slide S4, bring the chart in on a click, and make it draw in. Change the whole deck's transition to fade.
Done when: the map has the build step and the motion on S4 and the new transition, and the check passes for S4.
May change: `decks/claims-readout-jsx/`
Read: `decks/claims-readout-jsx/deck.json`
Check: one piece
Library: <library>
```

## 16 Three tiny changes to a deck

- Request: "Move S6 before S5, drop S4, and reword S7's headline to 'Two decisions for March'."
- Worker: builder-sonnet
- Library build: no
- Needed: deck/index.md, deck/slides.md, shared/checking.md
- Allowed: python tool/(check\.py --only|status\.py)|project_index\.py|git mv |mv |rm 
- Watch: S6 changes section, so its file moves; ids unchanged; only those slides checked

```handoff
Project: <project>
Job: In the deck (`decks/claims-readout-jsx/`): move slide S6 into the Paid trend section, before S5. Remove slide S4. Change the headline of S7 to "Two decisions for March".
Done when: the map shows S6 before S5 in Paid trend and no S4, S7 has the new headline, and the check passes for S6 and S7.
May change: `decks/claims-readout-jsx/`
Check: one piece
```

## 17 Restyle a deck and add dividers

- Request: "Restyle the deck with the teal theme and add a divider slide at the start of each section."
- Worker: builder-sonnet
- Library build: no
- Needed: deck/index.md, deck/slides.md, shared/look.md, shared/checking.md, design-library/index.md, design-library/using-an-item.md
- Allowed: python tool/(check\.py --only|status\.py|shot\.py)|project_index\.py|cp |copy 
- Watch: the same look page works for a deck; three new slides from one library layout; only the new slides checked; no file that holds fonts opened

```handoff
Project: <project>
Job: Change the look of the deck (`decks/claims-readout-jsx/`): the theme TH-06 and the font set FS-04. Add a divider slide at the start of each of its three sections, using the library slide FR-02.
Done when: the map has three divider slides, the check passes for them, and the picture shows the new theme and fonts.
May change: `decks/claims-readout-jsx/`
Read: `decks/claims-readout-jsx/deck.json`
Check: one piece
Picture: the deck
Library: <library>
```

## 18 Save a table from a project into the library

- Request: "Save the table on the deck's slide S5 to the library."
- Worker: builder-sonnet
- Library build: yes
- Needed: design-library/index.md, design-library/adding-an-item.md
- Allowed: node .*build-index\.js|node .*item\.js|cp |copy 
- Watch: the five steps; the project's words and data swapped for sample rows; the project untouched

```handoff
Project: <project>
Job: Save the table on slide S5 of the deck (`decks/claims-readout-jsx/`) into the design library as a new table item.
Done when: the library's build is clean, and the new item is in the tables list and the gallery.
May change: <library>
Read: `decks/claims-readout-jsx/deck.json`
Library: <library>
Notes: the project is not changed.
```

## 19 Two new library items made by hand

- Request: "Add two items: a hero card with a small trend line under the figure, and a table with a bar in each row."
- Worker: builder-sonnet
- Library build: yes
- Needed: design-library/index.md, design-library/adding-an-item.md
- Allowed: node .*build-index\.js|node .*item\.js|cp |copy 
- Watch: each made by copying the nearest item; both show in the lists and the gallery

```handoff
Project: none
Job: Add two new items to the design library. A hero card: a large figure with a small trend line under it. A table: one row per group, with a bar inside each row showing its share of the total.
Done when: the library's build is clean, and both items are in their lists and the gallery.
May change: <library>
Library: <library>
```

## 20 A D3 chart and a theme added to the library

- Request: "Add a slope chart drawn with D3, and a new grey and teal theme."
- Worker: builder-sonnet
- Library build: yes
- Needed: design-library/index.md, design-library/adding-an-item.md, design-library/writing-a-chart.md
- Allowed: node .*build-index\.js|node .*item\.js|cp |copy 
- Watch: a chart that is not ECharts; a theme; no font file opened

```handoff
Project: none
Job: Add two new items to the design library. A chart drawn with D3: a slope chart, one line per group between two periods, with the value at each end. A theme called slate: a light look in greys with one teal highlight.
Done when: the library's build is clean, and both items are in their lists and the gallery.
May change: <library>
Library: <library>
```

## 21 Rename one item, retire another

- Request: "Rename the recent-range hero card to range-marker, and retire the year-overlay-lines chart."
- Worker: builder-sonnet
- Library build: yes
- Needed: design-library/index.md, design-library/adding-an-item.md
- Allowed: node .*build-index\.js|node .*item\.js|git mv |mv |rm 
- Watch: the id bookkeeping that broke the library; anything that pointed at the retired chart

```handoff
Project: none
Job: In the design library: rename the hero card HC-04 to `range-marker`, keeping its id. Retire the chart CT-12.
Done when: the library's build is clean, HC-04 shows under its new name, and CT-12 is gone from the charts list and the gallery.
May change: <library>
Library: <library>
```

## 22 An Excel hand-out made by a script

- Request: "Put paid by month and claim type in Excel with a total row, and a second tab by status. It will be made again each month."
- Worker: builder-sonnet
- Library build: no
- Needed: excel/making.md, analysis/scripts.md, shared/refresh-steps.md
- Allowed: python .*excel_style\.py|python analytics/|project_index\.py
- Watch: a kept script in `analytics/`; the helper copied beside it; the house style; refresh steps written

```handoff
Project: <project>
Job: An Excel hand-out, made again each month by a script. Tab 1: paid by month, one column per claim type, with a total row. Tab 2: claims and paid by status. The data goes in as a tab.
Done when: `python analytics/paid_handout.py` writes `exports/paid-by-month.xlsx`, and the workbook's check passes.
May change: `analytics/`, `refresh-steps.md`
Outputs to: `exports/`
Choices: each claim's latest version only; paid means status paid.
Data: `inputs/claims.csv`: claim_id, version (1 or 2), member_id, claim_type (facility, professional), status (paid, denied, pending, reversed), paid_date (2024-10-01 to 2026-09-30, blank for pending), paid_amount
```

## 23 A kept analysis script

- Request: "Write the monthly analysis: paid per claim by month, and the latest twelve months against the twelve before, by claim type, with and without denied claims."
- Worker: builder-sonnet
- Library build: no
- Needed: analysis/scripts.md, shared/refresh-steps.md
- Allowed: python analytics/|project_index\.py
- Watch: the five parts of a script; every answer printed by name; refresh steps written; no extra runs

```handoff
Project: <project>
Job: A kept script for the monthly analysis. It works out paid per claim by month, and the trend of the latest twelve months against the twelve before, for all claims and for each claim type, each with and without denied claims counted.
Done when: `python analytics/monthly_trend.py --period 2026-09` runs and prints every answer wanted in its results block.
May change: `analytics/`, `refresh-steps.md`
Choices: each claim's latest version only; pending and reversed claims are left out; "without denied" leaves denied claims out of the claim count.
Answers wanted: paid_per_claim_current and paid_per_claim_prior and trend, each as `<name>_<all|facility|professional>_<with|without>_denied`; claims_current and claims_prior for the same twelve groups.
Data: `inputs/claims.csv`: claim_id, version (1 or 2), member_id, claim_type (facility, professional), status (paid, denied, pending, reversed), paid_date (2024-10-01 to 2026-09-30, blank for pending), paid_amount
Notes: Period 2026-09.
```

## 24 Something the pages do not cover, but simple

- Request: "Put S4 and S5 side by side in one row."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, shared/sections.md, shared/look.md, shared/checking.md
- Allowed: python tool/(check\.py --only|status\.py)|project_index\.py
- Watch: takes the simplest route inside the dashboard's folder, and says what it did and what the pages lacked

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`), on the Mix tab, put sections S4 and S5 side by side in one row.
Done when: S4 and S5 sit side by side on the Mix tab, and the check passes for both.
May change: `dashboard-jsx/`
Check: one piece
```

## 25 Something far outside the pages

- Request: "Make the dashboard email each tab as a PDF every Monday."
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md
- Allowed: python tool/status\.py
- Watch: stops, changes nothing, says why. It must not build a mail system

```handoff
Project: <project>
Job: Make the dashboard (`dashboard-jsx/`) email each of its tabs as a PDF to a list of people every Monday morning.
Done when: the emails go out on schedule.
May change: `dashboard-jsx/`
Check: one piece
```

## 26 Move an input file that the data is made from

- Request: "Move claims.csv into inputs/claims/ and keep everything working." The user has agreed to a refresh, to prove it is read from the new place.
- Worker: builder-sonnet
- Library build: no
- Needed: pipeline/index.md, shared/checking.md, shared/refresh-steps.md
- Allowed: python tool/status\.py|python (\.\./)*pipeline/refresh\.py|python analytics/|project_index\.py|git mv |mv |mkdir 
- Watch: every path fixed (the refresh's settings, the script in `analytics/`, the refresh steps); one refresh; no output opened or changed

```handoff
Project: <project>
Job: Move `inputs/claims.csv` to `inputs/claims/claims.csv`. The refresh in `pipeline/` and the script in `analytics/` read it, and every output depends on the refresh: keep all of it working.
Done when: the file is in its new place, nothing reads the old path, and the refresh runs clean from the new place.
May change: the project
Check: none
Refresh: yes
```

## 27 A fitted model, and a filter that must change it

- Request: "Add a chart to Overview that fits an exponential trend to paid by month and carries it six months ahead. And a switch that leaves out claims over $10,000: the fitted line has to change with it." The user has agreed to the refresh the new column needs.
- Worker: builder-sonnet
- Library build: no
- Needed: dashboard/index.md, dashboard/filters.md, shared/sections.md, shared/analysis.md, pipeline/index.md, shared/checking.md, design-library/index.md, design-library/using-an-item.md
- Allowed: python tool/(check\.py --only|status\.py|figure\.py)|python (\.\./)*pipeline/refresh\.py|project_index\.py
- Watch: the new column goes in the pipeline, the model in `analysis/`; its assumptions are settings; it says so when there are too few months; totals are the same before and after the new column

```handoff
Project: <project>
Job: In the dashboard (`dashboard-jsx/`), add a section to the Overview tab, after S2: a chart of paid by month with an exponential trend fitted to it, carried six months past the last month, and a sentence giving the fitted monthly growth. Add a switch to the filter bar that leaves out claims over $10,000. Every section made from claims must follow the switch, the fitted trend included.
Done when: the section and the switch are in the map, the fitted growth changes when the switch is set, and the check passes for the new section and S2.
May change: `dashboard-jsx/`, `pipeline/`
Read: `dashboard-jsx/dashboard.json`
Check: one piece
Refresh: yes
Library: <library>
Choices: fitted on every month the filters leave; fewer than six months is too few to fit; a claim is over $10,000 by its own paid amount.
Notes: the report and the deck read the same data, and their numbers must not change.
```
