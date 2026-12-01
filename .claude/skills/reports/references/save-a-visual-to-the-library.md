# Save a visual to the design library

- The `design-librarian` agent saves a section's `.visual.js` as a new library item: header set to `file = "sample"` with role-named columns, made-up sample rows, a data note. Never the project's numbers, names or calculation.

Step 1: decide
- When the person likes a visual or says to save it. One section at a time.

Step 2: launch the agent with
| Part | Is |
| --- | --- |
| the visual | `sections/sN_<name>.visual.js` (`python run.py list` names it) |
| the report page | `<report folder>/<folder name>.html` |
| the library folder | the map's `Design library:` line; else `design-library` beside `.claude` |

- Never copy files into the library by hand. No library found: ask where it is.

Step 3: check
- The agent reports the new id. `python run.py show <new id>` shows its parts; it adds like any item (`add-a-chart.md`).
