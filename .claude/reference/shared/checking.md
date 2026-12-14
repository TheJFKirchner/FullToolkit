# Checking

Every command for a report, a deck and a dashboard is here. Run them in the output's own folder.

## The commands

| Command | Does |
| --- | --- |
| `npm install` | Once per output, when it has no `node_modules` folder yet |
| `python tool/check.py --only S5` | Checks one piece. Several: `--only S5,S6` |
| `python tool/check.py` | The full check |
| `python refresh.py` | A refresh: reads the inputs again and writes `data/`. `--no-check`: without the full check that otherwise follows it. `--set name=value`: a setting for one run |
| `python tool/build.py` | A report or deck: writes its one HTML file. No check |
| `python tool/status.py` | Lists each section or slide (id, file, figure, purpose) and each table |
| `python tool/figure.py <table>.<function>` | Prints what a figure returns. It changes nothing. `--filter name=value` narrows it |
| `python tool/start.py` | Serves the page for a person to look at. It does not return. `--dev`: the author's view |
| `python tool/shot.py` | Takes a picture, into a temporary folder |

## How much to check

Your job says which level. It says nothing: one piece.

| Level | Run | What it does |
| --- | --- | --- |
| None | Nothing. A report or deck: `python tool/build.py`, so its file is current | |
| One piece | `python tool/check.py --only <ids>` | Works out those pieces' figures, builds the page, draws them once |
| Full | `python tool/check.py` | Every figure under every filter value, the page built and drawn, the author's view drawn |

- A full check or a refresh runs only when your job names it. Both are slow on real data, and the user agrees to each one.
- You think one is needed and your job names none: do not run it. Say so in your reply.
- A refresh your job names: run it with `--no-check`, then check the pieces you touched. The full check too only when your job names it.
- A problem a check prints names the file and the fix. Fix it, then run the same check once more. Still there: stop and report it.
- With `--only`, an error from a piece you did not name is printed as a note. It is not yours to fix: pass it on in your reply.

## Pictures

- Only when your job asks for one. Use `python tool/shot.py`. Look at each picture once.
- A picture stays in the temporary folder it was written to.

## Also

- A browser you start runs hidden. Stop every server you start.
- You moved or renamed a file that an output reads: fix the path in that output's map or settings. Then the check your job names.
