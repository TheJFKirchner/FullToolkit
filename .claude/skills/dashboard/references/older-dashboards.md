# Convert an older dashboard

An older dashboard keeps a folder per section, and the tool refuses it. This page converts one to topics. It needs no other page.
Not yet brought up to date: this page ends with one picture file per section (`sections/<id>.visual.js`). Today's tool reads one pictures file per topic, `visuals/<topic>.visual.js`. After the last step here, each picture still has to become a block in its topic's file (`design-library/support/topics.md`, "A pictures file"). Today's tool refuses the one-file-per-section form, so the checks in the steps below run only once that is done.
`<skill>` = `.claude/skills/dashboard`. Commands run in the dashboard folder.

## What moves

| | Older | Now |
| --- | --- | --- |
| A section's picture | `sections/<id>/visual.js` | `sections/<id>.visual.js`, the same text |
| Its calculation | `sections/<id>/data.py`, `def run(db, filters)` | a table: a function in `calculations/<topic>.py`, named in that file's `TABLES` |
| Its `headline`, `note`, `basis` | `sections/<id>/settings.json` | its entry, under its id, in `words/<topic>.json` |
| Which calculation it shows | its own folder | `page-map.json`, `draws`: `"<id>": "<topic>.<table>"` |
| `ignores` in its `settings.json` | the section's | `page-map.json`, `ignores`: `"<topic>.<table>": [...]`, the table's |
| `kind`, `commentary` in its `settings.json` | the section's | `page-map.json`, `kind` and `commentary`: `"<id>": ...` |

- A topic: one subject of the data (paid claims, claim lines). One calculations file and one words file, both named for it.
- Unchanged: `load.py`, `prepare/`, `masthead.py`, the filters, the tabs, the look files, `controls/`, `motion/`, `commentary/`, `reports/`, `data/`.

## The rule

- The reader sees no difference: every section, sentence, figure and picture as before, under every filter and every saved copy.
- Nothing is reworded, restyled or corrected on the way. A fault you notice goes in your reply, not into the files.
- One exception: a comment that names a file that has moved (`settings.json`, `data.py`) is corrected to the new place.
- A step's check fails: fix that step before the next.

## Before a builder starts

For the main conversation.

- The topics: by subject of the data, each with its sections. Propose them; the user agrees. Never by tab. A few sections on one loaded table: one topic.
- Up to about ten sections: one `builder-sonnet` does every step. More: one for steps 1 to 3; then one per topic for steps 4 to 6, each replying with its map lines; then one for steps 7 to 11.
- Its brief: the dashboard folder, the topics with their sections, this page, and a temporary folder outside the project.
- Afterwards: the project map's `dashboard/` row, and the project's `index.md`.

## Steps

1. Record what it shows now, before any change.
   ```
   python run.py status
   python run.py check > <temp>/before-check.txt
   python run.py tables --sections <every section id, comma-separated> --set <slow filter>=<value> --out <temp>/before-<value>.json
   ```
   - `status` lists the section ids and the saved copies of the slow filter.
   - `check`: its warnings now are the ones that may stay (step 10).
   - One `tables` run per saved copy. No slow filter: one run, without `--set`.
   - Data not loaded: the dashboard's `rerun-steps.md` first.
2. Keep the old sections: copy the whole `sections/` folder to `<temp>/old-sections/`.
3. The new tool. Copy from `<skill>/starter-plain/` over the dashboard's, file over file, deleting nothing first:

   | Copy over | Never copy over (the dashboard's own) |
   | --- | --- |
   | `app.js`, `index.html`, `styles.css`, `data.local.js`, `data.hosted.js`, `data.export.js`, `server.py`, `run.py`, `lib/`, `pylib/`, `tools/` | `page-map.json`, `dashboard.config.json`, `load.py`, `masthead.py`, `prepare/`, the theme and look files, `controls/`, `motion/`, `commentary/`, `reports/`, `sections/`, `data/`, `exports/`, `rerun-steps.md`, `dev-checked.json` |

   - From here every command stops with "this dashboard is in the older form" until step 8. That is expected.
4. Each topic's calculations, moved as they are. Make `calculations/<topic>.py`, in this order:
   - Line 1: one comment, what the topic covers.
   - The imports of its sections' `data.py` files, each once.
   - Each section's constants and helpers, then its `run` function, whole and unchanged, under a new name: what one row of it is (`by_month`, `by_type`, `by_status`, `totals`). Two would share a name: add the measure (`detail_totals`). Never the section id.
   - Above each function: the comment lines its `data.py` began with. Its first line inside: a comment, what one row is.
   - Two files use one name for different things: put the table's name in front.
   - Last: `TABLES = {"<table>": <function>, ...}`, one line a table.
5. Each topic's words. Make `words/<topic>.json`: one entry per section under its id, holding its `headline`, `note` and `basis` copied character for character, a `[[C2]]` in a note included. Nothing else goes in.
   ```json
   { "s2_paid_by_month": { "headline": "...", "note": ["..."], "basis": "..." } }
   ```
6. Each section's picture: copy `sections/<id>/visual.js` to `sections/<id>.visual.js`, unchanged.
7. The map, `page-map.json`. Add these blocks; edit the file in place, leaving every line already there and its layout:
   ```json
   "draws":      { "s2_paid_by_month": "paid.by_month" },
   "ignores":    { "paid.by_type": ["claim_type"] },
   "commentary": { "s2_paid_by_month": "C1" },
   "kind":       { "s1_summary": "hero" }
   ```
   - `draws`: one line for every section.
   - `ignores`, `commentary`, `kind`: one line for each `settings.json` that has that key, whatever its value. None has it: leave the block out.
   - A `settings.json` key not named on this page: stop and report it.
8. Remove the old form: delete every `sections/<id>/` folder. Only the `.visual.js` files stay in `sections/`.
9. Loose ends.
   - `dev-checked.json`, when there is one: rename each key `sections/<id>/settings.json` to `words/<topic>.json#<id>`, and `sections/<id>/visual.js` to `sections/<id>.visual.js`. Say in your reply that ticks may need making again.
   - `rerun-steps.md`: correct any line that names a file that moved. Nothing else in it changes.
10. Prove it.
    ```
    python run.py check
    python run.py tables --sections <the same ids> --set <slow filter>=<value> --out <temp>/after-<value>.json
    python run.py shot --no-picture
    ```
    - `check`: no error. Each message names the file and the fix. A warning also in `<temp>/before-check.txt` stays; list them in your reply.
    - Each `after` file is the same as its `before` file, byte for byte. Any difference: find the section in the file, and put its table right.
    - Each entry in a words file equals the `headline`, `note` and `basis` of its `<temp>/old-sections/<id>/settings.json`.
    - `shot`: no page error, every section drew.
11. Write once what is repeated. This step is the point of the conversion: do all of it. One kind of change at a time, then step 10 again; a difference: undo back to the last pass.
    - A condition several tables apply (`only={"status": "paid"}`): one constant above them.
    - Tables that sum or count the same thing by different columns, whatever extra figures each returns: one function gives the rows and the figures they share; each table calls it and adds only its own figures.
      ```python
      def paid_by(db, filters, column, month=False):
          rows = sum_by(db, "claims", by=column, value="paid_amount", month=month, filters=filters, only=PAID)
          return rows, extremes(rows, column, "paid_amount")

      def by_type(db, filters):
          # One row per claim type.
          rows, figures = paid_by(db, filters, "claim_type")
          return {"rows": rows, "figures": figures}
      ```
    - One-row tables with figures in common (two summaries): one function works out the shared figures; each table calls it and adds its own.
    - Any other query or sum written in two tables of the topic: one function both call.
    - Two tables returning the same rows and figures, with the same `ignores`: one table; both sections' `draws` lines name it.
    - Within a topic only. The same lines in two topics stay in both: a topic's file imports no other topic's. Name them in your reply.
    - A shared function sits above the tables that call it, with one comment line saying what it gives. The example is a pattern: a shared function returns whatever its tables have in common.
    - After it, no condition, query or sum appears twice in a topic's file. Something left twice: say what and why in your reply.

## Reply

- Each topic: its tables, and the sections drawing each.
- What step 11 wrote once, and anything left twice and why.
- Step 10's result after the last change: `check` and its warnings, and each before and after file the same or not.
- Any `settings.json` key or fault you met.
