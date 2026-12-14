# Commentary

Written words that change from version to version and are not filled from the data. The main conversation agrees each piece with the user. You place it.

## The files

In the output's `commentary/` folder:

- `shell.json`: one item per piece, saying what it is for. Its `commentary` stays empty.
- `<version>.json`: the words for one version (`2026-11.json`).
- `commentary.json`: the words of an output with no versions.

An item:

```json
{ "id": "C2", "writer": "user", "about": "Why March spiked.", "commentary": "", "source": "", "note": "" }
```

- `id`: `C1`, `C2` ... Never reused.
- `writer`: `agent` or `user`. `about`: what the piece is for.
- An agent piece also has `reads`: the commands whose output it is written from.
- A dashboard piece that follows other filters also has `section` and `per`.

## Placing a piece

- In the section's or slide's file, by id: `<Commentary id="C2" />`. Its words are never typed into the file.
- Add things in this order: the item in `shell.json`, the same item in the version's words file, then the tag. The check stops on a tag with no item.
- A piece the user writes starts as `[user to write]` in the words file.

## Which words file is shown

- A report or deck: `"version": "2026-11"` in its map. No line: `commentary.json`.
- A dashboard: `"commentary": "<filter name>"` in its map. Each value of that filter is a version. No file for the value chosen: no commentary shows.
- A later version never changes an earlier one's file.

## Not yours

You place and file pieces. You do not write the words. Your job gives them, or they are left for the writer.
