# Build plan: a page map, and simpler library pieces

Written 2026-12-01. Nothing here is built. Line numbers come from nine read-only look-ups made the same day; check them again before editing, since the files have uncommitted changes.

## The aim

- To change what is on a page or where it sits, you edit one short file, the page map. You never open a long HTML file to do it.
- Each piece on the page (theme, frame, masthead, control, section, slide) is its own small file in the project.
- The library id is used once, when a piece is copied in. After that the map points at the project's own copy.
- The finished page is built from the map and the pieces, and nobody edits it.

## Step 1: the page map

One file, `page-map.json`, in each report, deck and dashboard folder. Same name and same form in all three.

### Where things are decided today

| | Report | Deck | Dashboard |
| --- | --- | --- | --- |
| Order of sections or slides | A list in `report.py` (lines 32-35 in the sample) | The number at the front of each slide's file name | A list in `Src/Sections/index.js` |
| Which tab a section is on | Not applicable | Not applicable | Inside each section's own file (`tab: 'detail'`) |
| Text boxes | A second list in `report.py`, each saying "after section X" | Not applicable | Listed as sections |
| Controls and where they sit | A third list in `report.py` | Not applicable | Inside each filter's own file (`place = "dashboard"`) |
| Theme | A marked block inside `page.html` (480 lines) | A marked block inside `styles.css` | Line 1 of `Src/theme.css` |
| Frame and masthead | Marked blocks inside `page.html` | Not applicable | Inside `Src/Shell/frame.html` |
| Title | Typed into the masthead inside `page.html` | A command option at build time | Typed into `frame.html` |

What that costs today:

- Report: order is already one list, but the theme, frame, masthead and title can only be found by opening `page.html`. Moving a section can leave a text box pointing at the wrong neighbour.
- Deck: moving slide 5 to second place means renaming 4 slide files and 3 chart files, then fixing the chart file names inside the slides by hand. There is no move command.
- Dashboard: layout is spread over the section list, every section's file, every filter's file and the frame. In the sample, one section is listed among the Overview sections but shows on Detail.

### What the map looks like

Report:

```json
{
  "title": "Paid claims by month and claim type",
  "theme": "theme.css",
  "frame": "frame.html",
  "masthead": "masthead.html",
  "controls": { "view": "masthead" },
  "sections": [
    "s1_paid_by_month",
    "s2_paid_by_type",
    "text: summary"
  ]
}
```

Deck:

```json
{
  "title": "Claims readout",
  "theme": "theme.css",
  "slides": [
    "title",
    "paid-by-month",
    "paid-by-type",
    "hero-total",
    "next-steps"
  ]
}
```

Dashboard:

```json
{
  "title": "Claims dashboard",
  "theme": "Src/theme.css",
  "frame": "Src/Shell/frame.html",
  "filters": { "claim_type": "dashboard", "region": "detail" },
  "tabs": [
    { "name": "Overview", "sections": ["s1_summary", "s2_paid_by_month"] },
    { "name": "Detail", "sections": ["s6_by_region", "s4_paid_by_type", "s5_top_claimants"] }
  ]
}
```

- Text boxes sit in the section list where they appear, so "after section X" goes away.
- The `theme`, `frame` and `masthead` lines are added to each map as those pieces become their own files in steps 2 and 3. Step 1 covers title, order, tabs, controls and filters.
- The tools write the map too (adding a section adds a line). JSON is safe for a tool to rewrite, which removes the code that rewrites Python and JavaScript files in place today.

### Changes, report

| Where | Change |
| --- | --- |
| `reports/template/` | New `page-map.json`; `report.py` loses `SECTIONS`, `CONTROLS`, `TEXTS` and keeps the brief, sources, settings and the answer box |
| `run.py` 126, 135-138 | Section order and the "unused file" check read the map |
| `run.py` `_insert_section` 2981 | Adds a line to the map |
| `run.py` `_set_dict` 2261-2284 | Removed: nothing rewrites `report.py` any more |
| `run.py` 2258, 2288-2320 | Section look-ups by name or number read the map |
| `run.py` `load_texts` 2430-2465, `add_text` 2635-2717 | A text box's place is its line in the map |
| `run.py` 1641-1661 | The title comes from the map |
| `reports/scripts/new_report.py` | Writes the map |
| `run.py convert` | Writes a map for an older report from its `report.py` |
| Dev mode labels (`run.py` 3901) | Unchanged: a section keeps the number in its file name |
| `sample-project/reports/claims-review/` | Converted |

### Changes, deck

| Where | Change |
| --- | --- |
| Deck folder | New `page-map.json` |
| `deck.js` 29 | Order comes from the map, not the file-name number |
| `deck.js` `renumber` 263-282, 1555-1556 | Removed: files are never renamed. New slides are named without a number |
| `deck.js` `list` 2475-2486, dev labels 2209-2210 | Numbered by place in the map |
| `deck.js` 2784 | Title comes from the map; `build --title` goes |
| `deck.js` `cmdAdd` 1645-1688 | Adds a line to the map (`--after` picks where) |
| `deck.js convert` | Writes a map for an older deck from its file names; names are kept |
| `dev-checked.json` | Unchanged, and better off: its entries are named for slide files, which no longer get renamed |
| `sample-project/decks/claims-readout/` | Converted |

### Changes, dashboard

| Where | Change |
| --- | --- |
| Dashboard folder | New `page-map.json`. `dashboard.config.json` stays for the server and data settings |
| `Src/Sections/index.js` | Reads tabs and order from the map; no longer edited by hand or by a tool |
| Each section's file | `tab:` leaves its settings. Size and frame style stay with the section |
| Each filter's file | `place` leaves its settings. Column, label and type stay with the filter |
| `Tools/new-section.mjs` 548-576 | Adds a line to the map instead of editing `index.js` |
| `Tools/new-filter.mjs` 77-78 | Writes the filter's place to the map |
| `Tools/project.mjs` 226, 421, 483 | Checks read the map |
| `Src/App.jsx` 256, 272, 301 | Tab and filter placement read the map |
| `Tools/convert.mjs` | Writes a map for an older dashboard |
| `sample-project/dashboard/` | Converted |

### Also in step 1

- Skill pages for reports, presentation and dashboard: "to move, add or remove a piece, edit `page-map.json`".
- `.claude/skills/work/scripts/project_index.py`: the project index names each output's map.

## Steps 2 to 6: the library pieces

### The short version

- **The problem is the same for every piece.** Each library item is one HTML file of about 1,300 to 1,600 lines. About 1,100 of those lines are a shared engine copied into every file so the item can show itself in the gallery. The real item is 100 to 200 lines.
- **Because the item is buried in a gallery page, each tool has to dig it out.** The report tool, the deck tool and the dashboard tool each read the HTML, cut the item out with pattern matching, rebuild HTML from strings, and handle odd items by their id. That digging is where the strings and the special cases live.
- **The proposal: store each item as the few small files a project actually uses, with named placeholders in them.** Placing an item becomes "copy these files, fill the placeholders". After that the files belong to the project and are edited by hand.
- **The gallery page is then made by the build**, from those small files plus one shared engine, instead of being the item itself.
- **Scripts keep doing what they are good at:** copying, filling placeholders, numbering, and checking. They stop building HTML.

## Decisions for you

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | The page map is one file with the same name and form in all three tools (`page-map.json`) | Yes. One thing to learn, and safe for a tool to rewrite |
| 2 | Text boxes are listed in line with the sections | Yes. Moving a section can no longer strand a text box |
| 3 | Deck slide files stop being renumbered; existing names are kept | Yes |
| 4 | Store each library item as a small folder of files instead of one gallery HTML file | Yes. Steps 2 to 6 depend on it |
| 5 | Do the data visuals (charts, tables, hero cards) the same way in the same pass | Not yet. They already work as one script per visual. Move them once the non-data pieces have proved the new shape |
| 6 | Layouts with charts inside on dashboards (refused today) | Leave refused. Dashboards lay out sections their own way |
| 7 | Masthead words (title, subtitle, date) | Filled on every build from the map, so a rerun never loses them |

## One shared rule for placeholders

- A placeholder is written `{{name}}` in any item file: `{{title}}`, `{{sections}}`, `{{controls}}`.
- One small filler in each language (Python for reports, JavaScript for decks and dashboards), about ten lines each.
- A placeholder left unfilled stops the build and names itself.
- This replaces the mixed tokens used today (`__SECTIONS__`, `__VIS`, `data-spot="..."`, `/* LIBRARY-CSS */`).

## The new item shape

One folder per item under `design-library/items/<type>/<id>-<name>/`:

| File | Holds | Which pieces have it |
| --- | --- | --- |
| `item.md` | Purpose, when to use, placeholders it expects (the header that sits in an HTML comment today) | All |
| `<piece>.html` | Only the item's own markup, with placeholders | Shells, mastheads, controls, slides, layouts |
| `<piece>.css` | Only the item's own styles | All that have styles |
| `<piece>.js` | Only the item's own behaviour, settings named at the top | Shells, controls |
| `<spot>.visual.js` | A chart, table or text box inside the item | Slides, layouts, text items, one masthead |
| `sample.json` | Sample values for the placeholders, used only by the gallery | All |

- No item file holds the shared engine.
- `build-index.js` writes each item's gallery preview from these files plus `sample.json`.

## Piece by piece

### 1. Themes (7 items)

**Today**
- Each theme file holds the colours twice: once as style settings, once as a chart colour list (`TH-01-light.html` lines 14 and 92).
- Each tool applies a theme its own way: the report pastes settings into `page.html`, the deck rewrites a marked block in `styles.css` that says "do not edit", the dashboard writes `Src/theme.css`.

**Proposed**
- A theme is one file, `theme.css`. Colours are kept once.
- Placing a theme copies that file into the project as `theme.css`. All three tools do the same thing.

| Where | Change |
| --- | --- |
| `design-library/items/themes/TH-01..07` | Each becomes a folder with `theme.css`, `item.md`, `sample.json` |
| Chart colour list | Made from `theme.css` by one shared function, not stored. To check first: whether every charting library in use can take its colours this way |
| `reports/template/run.py` 1787-1814 | Replace the paste into `page.html` with a file copy; the build reads `theme.css` |
| `presentation/scripts/deck.js` 318-344 | Replace the block rewrite with a file copy; drop the "do not edit" block from `styles.css` |
| `dashboard/starter/Tools/library.mjs` 99-105 | Stays; point it at the new file |
| `headers.mjs` 88 | The id pattern check moves to the build |

### 2. Page shells (3 items)

**Today**
- The report tool swaps marked spots for its own tokens, then fills the tokens on each build (`run.py` 1930-1955, 2117-2137, 1652-1661).
- The dashboard tool does its own version (`frame.mjs` 210-262).
- Two separate HTML readers exist only to do this (`run.py` 531-640, `frame.mjs` 31-108).
- Changing a report's shell overwrites the frame with no backup.

**Proposed**
- A shell is `frame.html` with `{{masthead}}`, `{{nav}}`, `{{controls}}`, `{{sections}}`, `{{footer}}` already written in, plus `frame.css` and `frame.js`.
- Placing a shell copies the three files into the project. The build fills the placeholders.

| Where | Change |
| --- | --- |
| `design-library/items/shells/SH-01..03` | Each becomes a folder with `frame.html`, `frame.css`, `frame.js`, `item.md`, `sample.json` |
| `run.py` `shell_block` 1930-1955 | Remove: the placeholders are already in the file |
| `run.py` `set_shell` 2117-2137 | Becomes a copy; keep the old frame as a backup, as the dashboard does |
| `run.py` build fill 1652-1661 | Keep, using the shared filler |
| `run.py` 1824 (`FRAME_RE`) | Remove |
| `reports/scripts/new_report.py` 126-143, 157 | Keep; the default shell id moves to one named setting |
| `frame.mjs` `shellBlock` 210-223, `writeFrame` 236-262 | Become a copy with backup |
| `frame.mjs` 356, 373 | Default shell id moves to one named setting |
| `Src/Components/Shell.jsx` | Unchanged |

### 3. Mastheads (4 items, one with a chart)

**Today**
- Same digging as shells: about 100 lines in the report tool (`run.py` 2070-2104 and helpers), about 70 in the dashboard tool (`frame.mjs` 313-321 and helpers).
- Spot names must match between files (`run.py` 1825).

**Proposed**
- A masthead is `masthead.html` with `{{title}}`, `{{subtitle}}`, `{{date}}`, `{{controls}}`, plus `masthead.css`.
- The one masthead with a chart (MH-01) carries it as `chart.visual.js`, placed like any other chart.
- Built in the same pass as shells, because the same code places both.

| Where | Change |
| --- | --- |
| `design-library/items/mastheads/MH-01..04` | Each becomes a folder with `masthead.html`, `masthead.css`, `item.md`, `sample.json`; MH-01 also `chart.visual.js` |
| `run.py` `set_masthead` 2070-2104 | Becomes a copy |
| `run.py` 1825, 2096 | Remove the spot matching and the "keep typed words" step; words come from the report's settings on each build |
| `frame.mjs` `makeFrame` 313-321 | Becomes a copy |

### 4. Controls (9 items)

**Today, dashboards**
- Already close to the target: each filter is its own file with its settings at the top.
- Small repeats: the "set a setting" step is written twice (`new-filter.mjs` 71, `convert.mjs` 180), and so is an import rewrite (`frame.mjs` 340, `convert.mjs` 170).
- Two special cases by id (`new-filter.mjs` 76 for CL-02, `FilterControl.jsx` 37-39 for CL-05).

**Today, reports**
- The heaviest placing code of any piece: about 106 lines (`run.py` 2299-2404).
- It strips lines out of the item's code by pattern, per control id (`run.py` 2143-2163, 2361).
- It rewrites the report's own settings file to register each control (`run.py` 2261-2284).

**Proposed**
- A control is `control.html` with `{{name}}`, `{{label}}`, `{{options}}`; `control.css`; and `control.js` with its settings (name, which sections it shows) at the top.
- The library stores the report-ready version, so nothing is stripped at placing time.
- A report finds its controls by looking in its `controls/` folder, as the dashboard already does with filters. No registration step.

| Where | Change |
| --- | --- |
| `design-library/items/controls/CL-01..09` | Each becomes a folder with `control.html`, `control.css`, `control.js`, `item.md`, `sample.json`; the dashboard version stays as `control.jsx` |
| `run.py` `add_control` 2299-2404 | Becomes copy plus set the settings at the top (about 25 lines) |
| `run.py` 2143-2163, 2352-2361 | Remove the strip patterns and the per-id lists |
| `run.py` `_set_dict` 2261-2284 | Remove; controls are found in the folder |
| `run.py` `load_controls`, `control_checks` 2179-2229 | Keep: the check that a control points at real sections is worth having |
| `run.py` `put_shows` 2232-2246, `SHOWS_JS` 2745 | Fold into `control.js` settings |
| `new-filter.mjs` 71 and `convert.mjs` 180 | One shared "set a setting" function |
| `frame.mjs` 340 and `convert.mjs` 170 | One shared import rewrite |
| `new-filter.mjs` 76, `FilterControl.jsx` 37-39 | Move both special cases into the table in `Src/Filters/kinds.js` |

### 5. Slides (47 items, 30 with a chart or table)

**Today**
- About 180 lines place a slide (`deck.js` from 1645: add 44, finish 93, place 29, prepare visual 16).
- The tool builds the slide's HTML from strings, matches tokens between files, and handles some slides by id (`deck.js` 44-45, 1450-1461, 1696).
- What lands in the deck is already right: one HTML file per slide, edited freely, with one script per chart beside it.

**Proposed**
- A slide is `slide.html`: just the slide's own markup, with `{{title}}` and sample bullets, and named spots for visuals.
- Each spot's visual is a file beside it, named for the spot: `chart.visual.js`.
- Placing copies `slide.html` to `slides/NN-<name>.html` and each visual to `slides/NN-<name>.<spot>.visual.js`, then sets the data file and columns at the top of each script.
- The spot name is the file name, so nothing has to be matched.

| Where | Change |
| --- | --- |
| `design-library/items/slides/*` (47) | Each becomes a folder with `slide.html`, optional `slide.css`, one `<spot>.visual.js` per visual, `item.md`, `sample.json` |
| `deck.js` `finishAdd` 1692-1761 | Becomes copy, number, set data names (about 30 lines) |
| `deck.js` `cmdAdd` 1645-1688, `place` | Keep the numbering and placing; drop the HTML building |
| `deck.js` `prepareVisual` 1464-1479, `spotScript` 1428-1434 | Keep; read the file instead of cutting it from HTML |
| `deck.js` `appendCopy` 1481-1495 | Becomes: copy `slide.css` beside the slide |
| `deck.js` `plainTextSlide` 1517-1527 | Becomes an ordinary library slide |
| `deck.js` 44-45, 1450-1461 | Review each special case: move it into the item's `item.md` settings or remove it. Not yet looked at one by one |

- This is the largest job because of the 47 items. The conversion itself can be done by one script, then checked by picture.

### 6. Layouts (4 items: LY-02 plain, LY-03 to LY-05 with charts inside)

**Today**
- Handled three different ways: the report copies the markup into its section file as a text block and refills the boxes each build (`run.py` 4061-4099, 1373-1397); the deck does not take them; the dashboard refuses them (`new-section.mjs` 109).

**Proposed**
- A layout works exactly like a slide: `layout.html` with `{{title}}` and named spots, `layout.css`, and one visual file per spot.
- The charts inside are ordinary library charts. The layout's `item.md` names the default for each spot (CT-44, TB-16).

| Where | Change |
| --- | --- |
| `design-library/items/layout/LY-02..05` | Each becomes a folder with `layout.html`, `layout.css`, `<spot>.visual.js`, `item.md`, `sample.json` |
| `run.py` `layout_section` 4061-4099 | Writes `sections/sN_<name>.html` beside the section's script instead of a text block inside it |
| `run.py` `frame_html` 1373-1397 | Becomes the shared filler |
| `run.py` 1384, 4069 | Remove the checks on ids starting "LY-" |
| `deck.js` | Layouts can be added to a deck the same way as a slide. Optional |
| `new-section.mjs` 107-111 | Unchanged (decision 3) |

### 7. Text items (6 items: LY-10 to LY-15)

**Today**
- Already the target shape in reports: a script and a style file per text box, edited freely (`run.py` `add_text` 2635-2717).
- Leftovers: the report registers each text box in its settings file; two lists of ids decide where a text box sits (`run.py` 2421-2422); the wrapper is built from strings (`run.py` 2468-2486, `deck.js` 1517-1527, `new-section.mjs` 508-518).

**Proposed**
- Keep the shape. Remove the leftovers.

| Where | Change |
| --- | --- |
| `design-library/items/layout/LY-10..15` | Each becomes a folder with `text.visual.js`, `text.css`, `item.md`, `sample.json`; LY-15's sample chart becomes `chart.visual.js` |
| `run.py` 2421-2422 | Replace the two id lists with one line in the script's header: where it sits (top, or beside a section) |
| `run.py` `add_text` 2635-2717 | Drop the registration step; text boxes are found in `texts/` |
| `run.py` `load_texts` 2430-2465 | Reads the folder |
| `run.py` 2468-2486, `new-section.mjs` 508-518 | The wrapper becomes a three-line file with placeholders |
| `Src/Components/Item.jsx` 7 | Fix the out-of-date comment |

## Changes shared by every piece

| Where | Change |
| --- | --- |
| `design-library-maintenance/references/item-shape.md` | Rewrite for the folder shape |
| `design-library-maintenance/scripts/build-index.js` | Builds each gallery preview from the item's files, `sample.json` and one shared engine |
| `design-library-maintenance/scripts/save-item.js`, `item.js` | Write and check folders; `item.js --json` is no longer needed by the tools |
| `design-library/support/` | One shared engine file for the gallery; text indexes unchanged |
| `run.py` 531-640 and `frame.mjs` 31-108 | Remove both HTML readers once nothing reads item HTML |
| `.claude/agents/design-librarian.md` | Saves a visual as a folder |
| Skill pages: reports, dashboard, presentation, design-library-maintenance | Update the pages that describe adding a shell, masthead, control, theme, slide or layout |
| `swap` and `convert` in each tool | Read the new shape. `convert` keeps reading old projects |
| One conversion script | Splits each existing item file into its folder. Run once, then deleted |

## What does not change

- Projects already built: placed files belong to the project and are untouched.
- Item ids, the gallery, and the text indexes that agents read.
- How charts, tables and hero cards are added.
- Dev mode.

## Suggested order

| Step | What | Size |
| --- | --- | --- |
| 1 | The page map in reports, decks and dashboards; sample project converted | Medium. Three builders at once, one per tool: they share no file |
| 2 | New item shape, the placeholder filler, the gallery build, and themes | Small. Proves the shape on 7 simple items |
| 3 | Shells and mastheads together | Medium. Removes both HTML readers; the report's `page.html` shrinks from 480 lines to a frame of about 30, with its styles in their own files |
| 4 | Controls in reports, and the dashboard tidy-ups | Medium |
| 5 | Text items and layouts | Small |
| 6 | Slides | Large by count (47), mechanical |

- The table above is the work by topic. The order it is done in is below.

## Order of work (agreed form, 2026-12-01)

| Stage | What gets done | Who | At the same time? |
| --- | --- | --- | --- |
| A | Skill pages rewritten first: the page map, the item folder shape, the placeholder rule, how each tool adds each piece. They are the instructions the builders build to | The main conversation, with one reader per skill listing every page that mentions an affected thing | Readers together, then the writing |
| A2 | Dry run of the rewritten skills: given only the skill pages and a set of scenarios (move a section, add a slide, switch a theme, add a filter to a tab, and so on), it lists in bullets what it would do, and does nothing. The main conversation compares each answer with what was intended and fixes the pages where they differ | 1 Opus sub-agent, read-only | After the writing, before B |
| B | Library: all 80 non-data items split into folders, gallery build, save and check scripts. Page map in the report tool, the deck tool and the dashboard tool | 4 builders: library, reports, decks, dashboards | All four together; they share no file |
| C | Placing from the new item folders: themes, frames, mastheads, controls, text boxes, layouts in the report tool; themes and slides in the deck tool; themes, frames, mastheads and filters in the dashboard tool | The same 3 tool builders | All three together, once the library builder has finished |
| D | Convert the sample project (report, deck, dashboard); the library's add-test; before-and-after pictures. A second project if wanted | 1 builder per output | Together |

- Each tool has one builder from start to finish, so no two builders ever edit the same file.
- James looks after A (the skill pages, before any code), and after D.
- Check for each step: the library's add-test, a rebuild of the sample project's report, deck and dashboard, and a before-and-after picture of each.

## Not yet known

- Whether every charting library in use can take its colours from `theme.css` (step 2 checks this first).
- What each slide special case in `deck.js` does (step 6 lists them before removing any).
- Whether anything outside the three tools reads the dashboard's `PLAN.md` for layout (not found; step 1 confirms).
- How many lines come out in total. A rough guess is 500 to 700 across the three tools, plus about 1,100 engine lines from each of the 80 item files.
