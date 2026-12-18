# Registering an item

An item registered can be run again from the control panel. Its entry is one file you write once:

```
<register folder>/<project>/<item id>/item.json
```

Your handoff's Notes give the register folder and the checker, as full paths. Never look for either.

- An item is one thing produced: a dashboard, a report, a deck, a hand-out, a pipeline's tables. A project is a folder, never an item.
- Its `name` says what it produces and what kind of thing it is: "Claims review report", "Paid by month table".

## Do this

About seven actions.

1. In one message: read the item's `refresh-steps.md` and its map (`dashboard.json`, `report.json`, `deck.json`, `pipeline-map.md`), and list the item's folder, its `tool/` and its `reports/`. A hand-out a kept script writes: the project's top-level `refresh-steps.md`, and a listing of the project's `analytics/` and `exports/`.
2. List with `ls`, never the search tools: they miss files here. That is all the looking. Never search for a file by name, never open a script, another item's files, an entry already there, or the checker.
3. Settle where it stands (below). Nothing gives it: add the short script.
4. Write `item.json`, whole, once. Writing it makes its folders.
5. Fingerprint each recipe: `git hash-object --no-filters "<file>"`.
6. Check it: `python "<checker>" "<item.json>"`. A line it prints: fix that and run it again.

## The entry

```json
{
  "id": "claims-review-dashboard",
  "name": "Claims dashboard",
  "type": "dashboard",
  "project": "claims-review",
  "folder": "C:/work/claims-review/dashboard",
  "results": "C:/work/claims-review/exports",
  "registered": "2026-12-18",
  "recipes": [ { "file": "C:/work/claims-review/dashboard/refresh-steps.md", "fingerprint": "3b18e5..." } ],
  "links": [ { "label": "Open the report", "open": "C:/work/claims-review/exports/by-region.html" } ],
  "hands_out": [ "C:/work/claims-review/exports/by-region.html" ],
  "versions": "C:/work/claims-review/versions",
  "state": { "does": "Data through", "run": "python analytics/data-through.py", "from": "C:/work/claims-review" },
  "buttons": [
    { "label": "Start the dashboard", "kind": "no-ai", "does": "Serves the page to look at.",
      "steps": [ { "does": "Serve the page", "run": "python tool/start.py", "from": "C:/work/claims-review/dashboard", "keeps_running": true } ] },
    { "label": "Generate: by-region", "kind": "no-ai", "group": "Reports", "does": "Writes the by-region report again.",
      "steps": [ { "does": "Write the report", "run": "python reports/by-region.py", "from": "C:/work/claims-review/dashboard" } ] },
    { "label": "Refresh the dashboard", "kind": "ai", "refresh": true, "does": "Makes the data again, then the commentary.",
      "form": [ { "name": "period", "label": "Period", "example": "2026-11" } ],
      "ask": "Rerun the claims dashboard: run the steps in C:/work/claims-review/dashboard/refresh-steps.md. Period: {period}." }
  ]
}
```

- `id`: the project's name, a hyphen, the item's folder name (`claims-review-dashboard`). A hand-out: the project's name, a hyphen, the file's name without its ending.
- `project`: the project folder's name.
- Every path is full, with forward slashes.
- `results`: the folder its output lands in.
- `links`: a file worth opening: the built page, the workbook. None: left out.
- `hands_out`: each file the item hands to people, as full paths: the built page, the workbook, a dashboard's generated reports. What "Keep as final" copies.
- `versions`: the project's `versions/` folder, as a full path. It need not exist yet.
- `recipes`: each `refresh-steps.md` a button was written from.
- Anything else the item needs is yours to add: the entry is not a fixed form.

## A button

One thing a person asks to have run. `label` in their words; `does` in one line.

| `kind` | When | Holds |
| --- | --- | --- |
| `no-ai` | Every step is a command | `steps`, in order: what each does, the command exactly as the recipe gives it, the folder it runs from |
| `ai` | Any step is not a command: commentary, a value to set in a file, a judgement | `ask`: the request, as the user would type it in chat, naming the recipe by path |

- `form`: each value the person supplies. `{name}` in a `run` or an `ask` is filled from it.
- `first`: lines shown before it runs, for what only a person can do ("Put the new claims file at `inputs/claims.csv`").
- `confirm`: one line saying what it changes. Only for a button that writes outside the project: a database, a shared folder.
- `keeps_running`: a step that serves a page and does not return.
- `group` (optional): a heading its card puts it under ("Reports").
- Only commands the recipe or the table below gives.

## The two rules

**One refresh button.** Marked `"refresh": true`.

- It covers every step of the item's recipe, in order. Never a part alone: no data-only button beside a commentary one.
- Any step not a command: the whole button is `ai`.
- Not a refresh, kept as their own buttons: serving the page, a check, a report written from a dashboard.

**Where it stands.** `state`: what the card shows so a person knows which period or version they are looking at.

| Form | Holds |
| --- | --- |
| A value the item's own map keeps, and its refresh sets | `"state": { "does": "Period", "file": "<the map>", "key": "version" }` |
| A command that prints one line | `"state": { "does": "Data through", "run": "python analytics/data-through.py", "from": "<project folder>" }` |

- The map has no such value: the command. One script for the whole project, `analytics/data-through.py`: it prints the newest period in the project's data, one line. There already: use it. Not there: write it.
- Never another item's file, nor a file named for a period.

## What each type usually gets

A guideline. The item's own recipe decides; an item with something else gets the button that fits it; a type not listed is registered the same way.

| Type | Item | `results` | Buttons |
| --- | --- | --- | --- |
| `dashboard` | Its folder | The project's `exports/` | Start (`python tool/start.py`, keeps running). Dev mode (the same with `--dev`). Refresh the dashboard. Check. Generate: `<name>`, one per script in `reports/`, `group` "Reports", with a link to `exports/<name>.html` |
| `report`, `deck` | Its folder | Its folder | Build the page (`python tool/build.py`). Dev mode, when it has `tool/start.py`. Check. Rerun for a new period (the refresh; the period is a `form` field). A link to the built page |
| `data-pipeline` | Its folder in `data-pipeline/` | Where its log is written | Show what a load would do. Run the load (the refresh; `confirm` names the database and tables). Load a period again (`confirm`). The load ID is a `form` field. Never one that turns its scheduled job on or off |
| `hand-out` (a workbook or table a kept script writes) | The project folder | `exports/` | Write it again (the refresh: the data's steps, then the script's). A link to the file |

## Reply

```
registered: <name> (<type>), id <id>
buttons: <label> (no-ai | ai), <label> (ai, refresh)
state: <what the card shows>
check: passed
built: <the script, if you wrote one>
```
