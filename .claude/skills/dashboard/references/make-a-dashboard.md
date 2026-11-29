# Make a new dashboard

What this does
1. Makes a new folder and copies the starter dashboard into it. Do not make the folder first.
2. Takes the theme you name from the design library and writes it to `Themes/<TH id>/`, and copies in the masthead (default MH-04, a compact bar), the shell (default SH-03, tabs) and the filter controls.
3. Writes `dashboard.config.json` (title, theme, a free server port, the Python to use, the library's folder).
4. Installs the page's packages (`npm install`, a minute or two) and runs the first check.

Step 1: agree the plan (one message, one yes)
  Who uses it, the questions it answers, the tabs, each section (the claim it makes, the library item that shows
  it), the filters. Told "just do it": go ahead and list what you assumed.

Step 2: pick the folder
  Default: a `dashboard` folder inside the project's folder.
  The project is in OneDrive or another synced folder: never build there. Use the workspace's dashboards folder,
  `<dashboards folder>/<project name>/` (ask where it is if not known).
  The project's `CLAUDE.md` map (its `## Map` section) has a `dashboard/` row naming a folder: use that one.

Step 3: make it
  python "<this skill>/tools/setup.py" "C:/work/claims/dashboard" --title "Claims watch" --source "Claims extract; months are paid months" --theme TH-01 --description "Paid cost by month and line" --prepared-by "Finance Analytics" --library "<design library>"
  -> ends with a "check: check OK: 0 section(s) ..." line and three next steps; a "TO DO:" line names anything missing
  Keep the quotes: a path with a space in it breaks without them.

  | Part | Where it comes from |
  | --- | --- |
  | `<this skill>` | the folder holding this skill's `SKILL.md`; this page sits in `<this skill>/references/`, so the
    script is one folder up: `<this skill>/tools/setup.py` (a full path, e.g. C:/.../skills/dashboard/tools/setup.py) |
  | `C:/work/claims/dashboard` | step 2, as a full path. It must not exist yet: setup makes it. A folder holding files is refused |
  | `--title` | what readers call it, from the plan |
  | `--source` | where the data comes from, in a few words, from the plan's "Source line". It shows as "Source: ..." at the bottom of the page. Left out: `npm run check` warns until `dataSource` in `dashboard.config.json` is set |
  | `--theme TH-01` | a theme id from the library's `support/index/themes.md`; TH-01 when unsure |
  | `--description`, `--prepared-by` | optional: the line under the title and who made it; later in `dashboard.config.json` |
  | `--masthead MH-02` | optional: the page top, from the library's `support/index/mastheads.md`; leave it out for MH-04 |
  | `--shell SH-01` | optional: SH-03 tabs (a page per tab, the default), SH-01 readout (every section in one scrolling column), SH-02 side menu |
  | `--library "<design library>"` | the design library's folder, as a full path: the project map's `Design library:` line; else
    the `design-library` folder beside `.claude`. Always give it: without it setup only finds a library that sits
    above the new folder or above this skill, and a dashboard made without one cannot add sections |

If something is missing
  - No Node, or no Python 3.10+ with fastapi, uvicorn, duckdb, pyarrow, pandas: setup says which; tell the user.
  - "TO DO: no design library found": the `--library` folder is wrong (it holds `gallery.html` and `support/`). In the new dashboard folder run
    npm run theme -- TH-01 --library "<design library>"
  - "isn't empty": the folder already holds files; setup changes nothing. Pick a folder that does not exist yet.
  - The folder is inside OneDrive, Dropbox or another synced folder: setup refuses; use the dashboards folder (step 2).

Step 4: write the plan down
  Given a plan in your instructions: write it to `PLAN.md` in the dashboard folder, word for word, and skip step 1.
  Not given one: create `PLAN.md` in the dashboard folder in this shape (the work skill's `dashboard-plan.md` has the full form):
  ```
  # Plan: Claims watch
  For: finance leads. Questions: is paid cost rising, where, which providers drive it.
  | Tab | Section | Claim | Item | Table |
  | Overview | Paid by month | Paid rose in spring | CT-35 | claims |
  | Filters: Line of business (whole dashboard, column line_of_business) |
  ```

Step 5: add a row to the project's map
  In the project's `CLAUDE.md` `## Map`: `| dashboard/ | Claims watch for finance. Data: inputs/claims.csv. Refresh: replace it, npm run pipeline, npm run check. |`

Step 6: check and look
  In the new dashboard folder:
  npm run check   -> "check OK" (warnings about no sections and no data yet are expected)
  No picture yet: the page is empty. The picture comes once the sections are in (`add-a-section.md`).
Next: load the data (`add-data-and-filters.md`), then add sections (`add-a-section.md`).
