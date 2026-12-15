# WikiApp

A desktop app that shows your wikis and takes your notes.

- **Shows the wikis**: a file tree, each page, a graph of how pages link, and search. Several wikis open at once (personal, team, others).
- **Takes notes**: quick notes from templates, written like a word processor. A finished note is picked up by the `brain-ingest` skill and filed into your personal wiki.
- **No AI in it.** It needs no sign-in and sends nothing anywhere.
- It writes only what you write: the pages you edit, your notes and your note templates. It adds nothing else to a wiki.

## Start it

| | Windows | Mac |
| --- | --- | --- |
| Start | Double-click `WikiApp.cmd` | Double-click `WikiApp.command` |
| Needs | [Python](https://www.python.org/downloads/) 3.11 or newer | The same, from python.org or Homebrew |

- The first start sets itself up: it makes `App Files/.venv` and installs its packages. That takes a minute or two and needs internet once.
- Windows: when installing Python, tick **Add python.exe to PATH**.
- Windows: once it is open, right-click its taskbar button and choose **Pin to taskbar**.
- Mac, if it will not open: run `chmod +x WikiApp.command` once in this folder, or right-click it and choose **Open**.
- Starting it while it is open brings the open window forward.

## First open

Three short steps, once.

1. **Your name.** Filled in already when your own `CLAUDE.local.md` has one. It goes on every page you edit.
2. **Your wikis.**
   - Your `CLAUDE.local.md` names them (the `cosmo-setup` skill writes those lines): "Found your personal wiki at X and your team wiki at Y. Connect them?"
   - Otherwise: "Where's your wiki?", then "Is this personal, team or other?"
   - Connect another, or finish.
3. **Where notes are saved.** Your personal wiki, unless you pick another.

- Everything here can be changed later in **Settings** (the gear at the bottom of the rail).
- The app keeps its own settings in `.wiki/` in this folder. Git ignores it. Delete it to start again from the first open.
- The app never writes `CLAUDE.local.md`. Without wiki lines there the app works fully; only `brain-ingest` needs them, and `cosmo-setup` adds them.

## Labels

Each connected wiki is **Personal**, **Team** or **Other**.

- One personal and one team at most. Giving a second wiki the same label turns the earlier one to Other, and the app says so.
- A label limits nothing: every page in every wiki can be edited.
- The personal wiki is where notes go by default.
- Change a label in Settings, or with the gear beside the wiki in the sidebar.

## The three views

The rail on the far left switches views. `Ctrl+\` hides or shows the sidebar.

| View | Shortcut | Shows |
| --- | --- | --- |
| Graph | Ctrl+1 | Every page as a node, every `[[link]]` as a line |
| Page | Ctrl+2 | The page you have open, with its properties and the pages that link to it |
| Notes | Ctrl+3 | Your notes, and the page for starting one |

- **Sidebar**: the file tree, one section per wiki, and your notes above it.
- **Graph**: hover a node to light up its neighbours, click to open, drag to move, scroll to zoom. A link to a page that does not exist yet is a faint node.
- **Graph card** (corner of the graph):
  - **Color nodes by** folder, tag or nothing.
  - **Folders** and **Tags**: click one to hide, show or filter; click its dot to change its colour.
  - **Link duplicate names**: a dashed line between pages of the same name in two wikis.
  - **Show notes**: your notes, open, wrapped and ingested.
  - **Show sessions**: the session documents in a wiki's `raw/sessions/`.
  - **Show scripts**: script files that pages link to, such as `[[load_orders.sql]]`.
- **Never in the graph**: anything else under `raw/`, and everything under `brain-work/` and `templates/`. They stay in the file tree and open as usual.
- Files changed outside the app show up by themselves.

## Notes

A note is a plain Markdown file. Where the file sits says what state it is in.

| State | Where the file is, in the personal wiki | What it means |
| --- | --- | --- |
| Open | `raw/notes/open/` | You are still writing it. `brain-ingest` does not see it |
| Wrapped | `raw/notes/` | Finished. Waiting for the next `brain-ingest` |
| Ingested | `raw/processed/` | Filed into your wiki pages. Read-only |

- **Start one**: press **+** in the sidebar's Notes section, or pick a template on the Notes page. The file is named for the day and the template: `2026-12-14 Daily.md`.
- **Write**: type straight into the formatted note. It saves as you type; there is no Save button.
  - At the start of an empty line: `- ` a bullet, `1. ` a numbered item, `# ` to `### ` a heading, `> ` a quote.
  - `[[` opens a list of pages to link to.
  - Type a name in **New section** at the bottom to add a section with the time. Ctrl+Enter jumps there.
- **Wrap note** when it is finished. The app marks it wrapped, adds the date and your name, and moves it to `raw/notes/`.
- **Reopen** moves it back, until `brain-ingest` has taken it.
- **After `brain-ingest`** the note is listed under Ingested and can only be read.
- **A note that is never wrapped is never ingested.** Keep a running note open as long as you like.
- **Notes kept in another wiki**: the same folders are used there, but `brain-ingest` reads only the personal wiki. The app says so beside the choice.
- A note changed outside the app while you type is never overwritten: choose **Keep mine** or **Load latest**.

### Templates

- **Daily** and **Weekly** come with the app.
- **New template…** makes another, for example "Meeting". It is in the menu behind the **+** in the sidebar's Notes section. The app asks for the name in a small pop-up, then opens the template in the editor.
- In that same menu, the pencil beside a template edits it.
- Your templates are saved in `templates/notes/` in the wiki your notes go to. One file per template, named after it.
- A template of yours named Daily or Weekly replaces the built-in one. Delete the file to get the built-in one back.
- Filled in when a note starts: `{{date}}`, `{{time}}`, `{{day}}` (Monday, December 14), `{{week}}`, `{{year}}`.

## Editing pages

- **Double-click** a page's text or its tags to edit them in place. Click away or press Ctrl+Enter to save; Esc cancels.
- **Edit** on a page, or Ctrl+E, opens the full editor. Ctrl+S saves the page and closes the editor. Esc closes without saving, asking first if you changed anything.
- **Every save adds two lines** to the page's properties: `last_edited_by` (your name) and `last_edited` (the date). Nothing else on the page changes.
- A page changed on disk while you were editing is never overwritten: the app says so and keeps your text.

| Editor | Shortcut |
| --- | --- |
| Bold, italic, strikethrough, code | Ctrl+B, Ctrl+I, Ctrl+Shift+X, Ctrl+` |
| Bulleted list, numbered list | Ctrl+Shift+8, Ctrl+Shift+7 |
| Link to a page | Ctrl+K, or type `[[` |
| Indent, outdent | Tab, Shift+Tab |

- The toolbar also has headings, quote, code block, table and divider.
- **Insert** adds today's date, the date and time, properties, and starters for meeting notes, a decision record, a table and a callout.
- **Markdown** in the full editor shows the whole file as plain text.

## Search

Ctrl+F. Searches every connected wiki as you type.

| Type | Finds |
| --- | --- |
| `jupiter moons` | Pages with all the words |
| `"red spot"` | The exact phrase |
| `-saturn` | Leaves out pages with the word |
| `#planet` or `tag:planet` | Pages with the tag |
| `folder:personal` | One wiki |
| `path:Moons` | Pages whose path has the text |
| `owner:maria` | Any property in a page's header |
| `links:Jupiter` | Pages that link to a page |

Combine them: `#planet moon -saturn`.

## Links and properties

- `[[Jupiter]]` opens `Jupiter` in the same wiki if there is one, else the first match in the others.
- `[[team:Jupiter]]` opens it in the wiki whose short name is `team`, and only there.
- Pages of the same name in two wikis are shown with their wiki's name, like "Jupiter (team)".
- The lines between `---` at the top of a page are its properties. Each shows as a row under the title; `tags` show as coloured pills, and `description` shows when you hover the page's node in the graph.

## How it is built

- `WikiApp.cmd`, `WikiApp.command`: the launchers.
- `App Files/setup.py`: makes `.venv` and installs `requirements.txt` (pywebview; pywin32 on Windows).
- `App Files/host/`: the host, in Python. It opens the window, reads and writes files, and watches the folders.
- `App Files/app/`: the page, in plain HTML, CSS and JavaScript. No build step: edit a file and press F5 in the app.
- `App Files/app/templates/Notes/`: the built-in Daily and Weekly.
- `.wiki/`: your settings. Never committed.
- Colours and fonts: the variables at the top of `App Files/app/css/styles.css`.
- Working on the app: [CLAUDE.md](CLAUDE.md).

Third-party parts, all MIT licensed and kept in `App Files/app/lib/`: [force-graph](https://github.com/vasturiano/force-graph) (the graph), [markdown-it](https://github.com/markdown-it/markdown-it) (showing Markdown), [js-yaml](https://github.com/nodeca/js-yaml) (reading properties).
