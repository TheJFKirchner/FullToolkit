# Adding an item

Run the commands from the library's folder.

1. Find the item most like yours, in the kind's list. Get the next free id: `node support/build-index.js --next-id <kind>` (`chart`, `hero-card`, `table`, `slide`, `theme`, ...).
2. Copy that item to `<new id>-<your name>`, in the same folder. Change the id and name on its line 1, and every `data-lib="<old id>"` inside. Leave the rest of line 1 as it is.
3. Put your code in. Keep the top lines: what it is for (`Use for ...`) and the columns it needs (`data:`). Give it a few made-up sample rows of your own: a sample copied from another item still holds that item's words.
4. Check it alone: `node support/build-index.js --only <new id>`. It ends `OK: <id> can be built`, or lists what to fix.
5. Run the build: `node support/build-index.js`. It writes the lists and the gallery. An item is not in the library until the build has run.

## What the build asks of an item

- Its file name starts with its id, and the id's letters fit its folder: the table in `index.md`.
- One file per id. A masthead or a shell is a folder.
- It draws from its own sample rows.
- Its colours and fonts are theme names (`var(--blue)`), so any theme applies.
- It has no library pasted inside, and loads nothing from the internet apart from the drawing library a chart names on its `// loads:` line.
- It holds no real names and no words from a project.

## From a project ("save that")

- The project's visual is the code you put in at step 3. A chart: `writing-a-chart.md`.
- Swap its data for a few made-up rows, and its column names for plain ones (`group`, `measure_a`).
- The project is not changed.

## A folder kind

- Copy the whole folder. Change `id:` and `name:` in its `item.md`, and the id on line 1 of each `.visual.js` inside it.
- A theme: copy a one-file theme and change its values. Never open one that carries a font.

## Rename, retire

- Rename: rename the file and change the name on line 1. The id stays.
- Retire: delete the file. The next build retires its id, for good.
- Then run the build.

## When the build reports a problem

- It names the item, the file and the fix. That item is left out of the lists and the gallery. Everything else is still built.
- Fix the item, or delete it, and run the build again.

## Your reply

Each item's id, name and kind, and the build's last line.
