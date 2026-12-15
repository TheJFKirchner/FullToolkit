# WikiApp: working notes

Read before changing the app. What it does for a user: [README.md](README.md).

## What it is, and is not

- A viewer for the toolkit's wikis, and a place to write notes. Nothing else.
- No AI, no agents, no model calls, no sign-in. Never add one here.
- No tasks, no signatures, no promotion to the team wiki. Removed on purpose.
- It changes no skill, sub-agent or brain script, and none of them depends on it. It fits their folders; they do not know it exists.
- Plain HTML, CSS and ES modules in `App Files/app/`. No build step, no framework, no new package without asking.

## What it may write

- A page the user edits, in a connected wiki.
- A note, and a note template, in the wiki notes are saved in.
- Its own settings, in `.wiki/` in this folder.
- Nothing else. No folder, index or rules file is ever added to a wiki. A folder appears only with its first file.
- It only reads `CLAUDE.local.md` (the user's name and wiki lines, for the first open). It never reads the workspace `CLAUDE.md` for wikis: that names the sample wiki.

## Fixed places

The brain scripts decide these. The app follows; change them only together with the scripts.

| Thing | Place, in the wiki notes are saved in |
| --- | --- |
| A note being written | `raw/notes/open/` (the filing script ignores subfolders of `raw/notes/`) |
| A wrapped note | `raw/notes/` (every file here is filed at the next ingest) |
| An ingested note | `raw/processed/`, moved there by the filing script, possibly renamed with `-2` |
| Session documents | `raw/sessions/*.md`, never moved |
| Note templates | `templates/notes/` (lower case: the wiki index skips a folder named `templates`) |
| Page templates | Files directly in `templates/`. Never listed as note templates |

- A note's state comes from where its file sits. Nothing is written to record it.
- A file in `raw/processed/` is a note only with the app's own header (`status: wrapped` and `ended`).
- Never put anything else directly in `raw/` or `raw/notes/`: the filing script would file it.

## Rules that must hold

- **Never lose or overwrite the user's text.** Every write goes through the host and is refused if the lines on disk changed since the page read them.
- A line whose Markdown does not survive render and back is shown raw. Never relax that check.
- The host writes only `.md` files inside a connected folder, plus its own settings. A move stays inside the folder and never overwrites.
- A save from an editor stamps `last_edited_by` and `last_edited`. A note is stamped once, on wrap. A template is never stamped.
- Labels (personal, team, other) restrict nothing.

## Layout

| Path | What it is |
| --- | --- |
| `App Files/host/wikiapp.py` | The host: the window, the local page server, every command the page can call |
| `App Files/host/notefiles.py` | Folder scans, every note write, the move, the folder watcher |
| `App Files/host/pathlist.py` | Every path the app uses, and the wiki labels |
| `App Files/host/appfolder.py` | The settings folder |
| `App Files/host/localfile.py` | Reads the name and wiki lines from `CLAUDE.local.md`, the way the filing script does |
| `App Files/host/tests/` | The tests |
| `App Files/app/js/main.js` | Wiring: scans, views, the rail, saving |
| `App Files/app/js/vault.js` | The data model: pages, links, tags, graph data |
| `App Files/app/js/notes.js`, `notesview.js`, `notespanel.js` | Notes: places, templates, the Notes view, the sidebar lists |
| `App Files/app/js/livetext.js`, `richtext.js` | Markdown edited as it looks |
| `App Files/app/js/firstopen.js`, `roles.js` | The first open; the labels |
| `App Files/app/js/*.js` | One module per feature; each starts with a comment saying what it does |

- Page and host talk in JSON messages: `app/js/bridge.js` and `Host.dispatch` in `wikiapp.py`.
- Settings live in the page's storage, mirrored to `.wiki/settings.json` by `persist.js`.
- `WikiApp.cmd` keeps CRLF line endings and `WikiApp.command` LF (`.gitattributes`). Keep both launchers tiny.

## Testing

- Tests, from `App Files`: `.venv/Scripts/python.exe -m unittest discover -s host/tests`. Run them before reporting work done.
- In the real app, only on copies. Never on the user's wikis or settings:
  - `WIKIAPP_DATA_DIR`: a scratch settings folder.
  - `WIKIAPP_WORKSPACE_ROOT`: a scratch folder to look for `CLAUDE.local.md` in.
  - `WIKIAPP_HIDDEN=1`: the window never shows.
  - `WIKIAPP_DEBUG_PORT`: drive the page through `http://127.0.0.1:<port>/json`.
- Only one copy runs per settings folder: a second start brings the first forward.
- Windows: the venv's `python.exe` is a launcher. The real process is a child whose command line holds `wikiapp.py`. Close it when done.
- Mac code paths are untested until someone runs them on a Mac.
- Edit files with the editor tools, never shell heredocs or PowerShell `Get-Content`/`Set-Content`: they have damaged backslashes and characters such as `·`.
