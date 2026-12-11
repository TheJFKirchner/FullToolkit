---
name: offline-html
description: Check whether an HTML file (a report, a deck, any page) opens as one file with no internet, and if not, pack everything it needs into a single-file copy and test it with the network cut off. Use for "make this one file", "can this be emailed", "will this open offline", or before sending a report or deck to someone on a locked-down network.
---

# Offline HTML

Takes one HTML file. Says what it still needs from outside (the internet, or files beside it). Packs those into a one-file copy. Opens the copy in a browser with the network cut off to prove it works.

All of it is one script; you run it and read what it prints.

`<skill>` = this skill's folder, `.claude/skills/offline-html`.

| To do this | Run |
| --- | --- |
| See what a file needs | `python <skill>/scripts/offline.py check <file.html>` |
| Make the one-file copy, then check and test it | `python <skill>/scripts/offline.py pack <file.html>` |
| Test any file with the network cut off | `python <skill>/scripts/offline.py test <file.html>` |

## What it does

- `check` lists each thing the page loads: `internet` (a web address), `beside it` (a local file), `while running` (an address the page's own code calls). Exit 0 only when there is nothing.
- `pack` writes `<name>-offline.html` beside the source. Scripts, stylesheets, images, icons and fonts go inside it. The source is never changed. `--out <path>` names the copy.
- `pack` then runs `check` and `test` on the copy and prints both. Exit 0 only when the copy needs nothing and opened clean.
- `test` opens the file in headless Edge or Chrome that cannot reach any network. It fails on anything still loaded from the internet and on any script error. It prints how many charts drew.

## Rules

- Send the `-offline.html` copy. Keep working on the source; pack again after each rebuild.
- A report or deck built by the toolkit is already one file that needs no internet: nothing to pack. This skill is for any other HTML page.
- A `NOT PACKED` line or a failed test: say so to the user with the line. Never call the copy ready.
- `while running` and `frame` lines cannot be packed (live data, an embedded page). Tell the user what will be missing offline.
- A picture of the offline page: `test <file> --picture <path>`, with the path in the temporary folder, never in the project. Once at most.

## Needs

- Python 3.8 or later; nothing to install.
- Internet once, while packing, to fetch what the page loads from the web.
- Edge or Chrome for the test. Without one, it packs and checks and prints `NOT TESTED`.
- The copy is larger: a report or deck with charts goes from about 50 KB to a little over 1 MB.
