# Checks the deck: the map against the slide files, the look and motion lines, the commentary, every slide's figure (its own and
# each borrowed one), the build; then opens the built file from disk in a hidden browser with the network blocked and draws every
# slide: no page error, no request leaving the file, nothing running off a slide, every chart drawn, white space measured; then
# dev mode drawn (hidden) with every slide labelled and no page error.
# Run from the deck folder: python tool/check.py [--only S5,S6] [--no-page] [--no-dev]. Exit 0: no problem; 1: problems, each
# naming the file and fix. --only: the map and commentary as always; the named slides' figures; the build; the built file opened
# once with only the named slides measured (a second load only when they list builds or motion); no dev mode.
# White space is a warning, never a problem. Starts its own hidden browser and dev servers on free ports and stops them before it
# ends. Ends with the time taken.
import argparse
import json
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import core  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass

M = core.MAP_NAME
DISPLAY_ONLY = re.compile(r"\.(sort|filter|reduce)\(")
BLOCK_HEAD = re.compile(r"^const\s+[A-Za-z_$][\w$]*\s*=\s*\(\(\)\s*=>\s*\{")
BLOCK_END = re.compile(r"^\}\)\(\);?[ \t]*$")


def pasted_lines(text: str) -> set:
    """The line numbers inside a pasted library chart: a block from `const <name> = (() => {` at the start of a line to the first
    `})();` at the start of a line outside a template literal (as tool/visual-blocks.js reads it). Its own .filter( calls draw."""
    out, lines, i = set(), text.splitlines(), 0
    while i < len(lines):
        if BLOCK_HEAD.match(lines[i]):
            ticks = len(re.findall(r"(^|[^\\])`", lines[i]))
            for j in range(i + 1, len(lines)):
                if BLOCK_END.match(lines[j]) and ticks % 2 == 0:
                    out.update(range(i + 1, j + 2))
                    i = j
                    break
                ticks += len(re.findall(r"(^|[^\\])`", lines[j]))
        i += 1
    return out


TITLE_MAX = 30
# White space, tuned in December 2026 on the sample deck and the 47 library slides drawn with their sample content (none of
# them warns: text-only layouts such as a quote, an agenda or three figures fill 9 to 35% as drawn, by design). What warns is
# a slide or part of it left empty: content under "fill"% of the area; a half under "half"% while the opposite half holds at
# least "other"%; a column of the main grid (a quarter of the width or more) or a card under "part"%.
SPACE = {"fill": 5, "half": 4, "other": 20, "part": 6}
SPACE_CURE = ("pick a layout made for less content (fewer cards or columns, a statement or figure slide), or give the slide more of "
              "what it shows (a chart, a table, another figure); never words added to fill")
OFFLINE = ("file:", "data:", "blob:", "about:")


def where(s):
    return f"slides/{s['section']}/{s['id']}-<short-name>.jsx"


def check_map(m: dict, problems: list, notes: list) -> int:
    title = str(m.get("title") or "")
    if not title.strip():
        problems.append(f'{M}: no "title": add the deck\'s title (it shows in the bottom bar)')
    elif len(title) > TITLE_MAX:
        notes.append(f'{M}: the title is {len(title)} characters; the bottom bar shows about {TITLE_MAX}')
    v = m.get("version")
    if v is not None and (not isinstance(v, str) or not v.strip()):
        problems.append(f'{M}: "version" is {json.dumps(v)}: write it as text naming the commentary file ("2026-09" for commentary/2026-09.json), or remove the line')
    if m.get("filters"):
        problems.append(f'{M}: "filters": a deck has none of its own; a borrowed figure names its choices on its slide line ("filters": {{"claim_type": "facility"}})')
    effects = {p.stem for p in core.MOTION.glob("*.css")} if core.MOTION.is_dir() else set()
    motions = {p.stem for p in core.MOTION.glob("*.js")} if core.MOTION.is_dir() else set()

    def effect(name, what):
        if not isinstance(name, str) or not name:
            problems.append(f'{M}: {what} is a name: one of {", ".join(core.BUILT_IN_TRANSITIONS)}, or a slide effect in theme/motion/')
        elif name not in core.BUILT_IN_TRANSITIONS:
            f = core.MOTION / f"{name}.css"
            if not f.is_file():
                problems.append(f'{M}: {what} "{name}" is neither built in ({", ".join(core.BUILT_IN_TRANSITIONS)}) nor a file theme/motion/{name}.css: '
                                f"copy it from design-library/items/effects/FX-..-{name}.css, or correct the name")
            elif not re.search(rf'\[data-transition="?{re.escape(name)}"?\]', f.read_text(encoding="utf-8")):
                problems.append(f'{M}: {what} "{name}": theme/motion/{name}.css has no rule on [data-transition="{name}"]: it is not an effect between slides')
    if "transition" in m:
        effect(m["transition"], '"transition"')
    if "build" in m and m["build"] not in effects:
        problems.append(f'{M}: "build" "{m["build"]}" is no file theme/motion/{m["build"]}.css: copy it from design-library/items/effects/FX-..-{m["build"]}.css, or remove the line (builds then fade in, reveal.js\'s own)')
    labels = m.get("sections")
    if labels is not None and not isinstance(labels, dict):
        problems.append(f'{M}: "sections" is {{"<section folder>": "<its name in the bottom bar>"}}')
    sl = core.slides(m)
    if not sl:
        problems.append(f'{M}: no "slides": add at least one slide line {{"id": "S1", "section": "opening", "purpose": "..."}}')
    seen, listed = {}, set()
    scripts = set(core.script_names())
    for s in sl:
        sid, line = s["id"], s["line"]
        if not sid or not core.SECTION_ID.match(str(sid)):
            problems.append(f'{M}: slide {s["number"]}: its id "{sid}" is not S and a number (S1, S12)')
            continue
        if sid in seen:
            problems.append(f"{M}: {sid} is listed twice: ids are never reused; give the second a new number")
            continue
        seen[sid] = s
        if not s["section"] or not core.FOLDER_ID.match(str(s["section"])):
            problems.append(f'{M}: {sid}: "section" is lower-case letters, digits and dashes (it names the folder slides/<section>/)')
            continue
        files = core.slide_files(s["section"], sid)
        if not files:
            problems.append(f"{M} lists {sid} in section {s['section']} but {where(s)} is missing: add the file or take {sid} off the map")
        elif len(files) > 1:
            problems.append(f"slides/{s['section']}/: {len(files)} files start {sid}- ({', '.join(f.name for f in files)}): keep one")
        listed.update(f.resolve() for f in files)
        if not str(s["purpose"]).strip():
            problems.append(f'{M}: {sid} has no "purpose": say in a sentence what the slide is for')
        if s["figure"] and (not s["script"] or not s["function"]):
            problems.append(f'{M}: {sid} "figure" is "{s["figure"]}": write it as "<script>.<function>" (a function in analysis/<script>.py)')
        elif s["figure"] and not s["from"]:
            if s["script"] not in scripts:
                problems.append(f'{M}: {sid} reads "{s["figure"]}" but analysis/{s["script"]}.py is missing: add it, correct the figure, or add "from" to borrow it from a report or dashboard')
            else:
                try:
                    if s["function"] not in core.figures_of(core.load_script(m, s["script"])):
                        problems.append(f'{M}: {sid} reads "{s["figure"]}" but analysis/{s["script"]}.py has no figure function {s["function"]}(): add it or correct the figure')
                except core.Problem as e:
                    problems.append(str(e))
            if line.get("filters"):
                problems.append(f'{M}: {sid} has "filters" but no "from": filter choices are for a figure borrowed from a dashboard')
        elif s["from"] and not s["figure"]:
            problems.append(f'{M}: {sid} has "from" but no "figure": name the figure it borrows')
        elif s["from"]:
            root = core.borrowed_root(s)
            if not root.is_dir() or not (root / "tool" / "core.py").is_file():
                problems.append(f'{M}: {sid} "from": "{s["from"]}" is no report or dashboard folder (from the deck folder): correct the path')
        if "transition" in line:
            effect(line["transition"], f'{sid} "transition"')
        b = line.get("builds")
        if b is not None and (not isinstance(b, list) or not all(isinstance(x, str) for x in b)):
            problems.append(f'{M}: {sid} "builds" is a list of the slide\'s parts in the order they appear (["chart", "bullets"])')
        mo = line.get("motion")
        if mo is not None:
            if not isinstance(mo, dict):
                problems.append(f'{M}: {sid} "motion" is {{"<part>": "<motion name>"}} ({{"chart": "draw-in"}})')
            else:
                for part, spec in mo.items():
                    kind = spec if isinstance(spec, str) else (spec or {}).get("kind") if isinstance(spec, dict) else None
                    if kind not in motions:
                        problems.append(f'{M}: {sid} "motion" asks for "{kind}" on its {part}, which is no file theme/motion/{kind}.js: '
                                        f"copy it from design-library/items/motion/MO-..-{kind}.js, or correct the name")
    for f in sorted(core.SLIDES.glob("**/*.jsx")) if core.SLIDES.is_dir() else []:
        rel = f.relative_to(core.ROOT).as_posix()
        if f.resolve() not in listed:
            problems.append(f"{rel} is not in {M}: list it in \"slides\", or delete the file")
            continue
        text = f.read_text(encoding="utf-8")
        if not re.search(r"^export default\b", text, re.M):
            problems.append(f"{rel}: no export default: the slide is `export default function S<n>({{ data }}) {{ return <Slide> ... </Slide>; }}`")
        if re.search(r"<style\b|import\s+['\"][^'\"]+\.css['\"]", text):
            problems.append(f"{rel}: CSS in a slide file: move it to theme/theme.css")
        pasted = pasted_lines(text)
        for i, ln in enumerate(text.splitlines(), 1):
            if DISPLAY_ONLY.search(ln) and not ln.lstrip().startswith("//") and i not in pasted:
                notes.append(f"{rel} line {i}: {DISPLAY_ONLY.search(ln).group(0)} in a slide: if it sorts or narrows the data, do it in the figure function instead")
    return len(seen)


def placed_pieces(m: dict) -> dict:
    out = {}
    for s in core.slides(m):
        for f in core.slide_files(s["section"], s["id"]):
            for pid in re.findall(r"<Commentary\s+id=[\"'](C\d+)[\"']", f.read_text(encoding="utf-8")):
                out[pid] = (s["id"], f.relative_to(core.ROOT).as_posix())
    return out


def check_commentary(m: dict, problems: list, notes: list) -> set:
    """commentary/shell.json and the words file in use (commentary/<version>.json), against the pieces the slides place."""
    placed, shell_ids = placed_pieces(m), []
    sh = core.COMMENTARY / "shell.json"
    if sh.is_file():
        try:
            doc = json.loads(sh.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            problems.append(f"commentary/shell.json is not valid JSON (line {e.lineno}): fix it")
            doc = []
        for x in doc if isinstance(doc, list) else []:
            pid = x.get("id") if isinstance(x, dict) else None
            if not isinstance(pid, str) or not core.PIECE_ID.match(pid):
                problems.append(f'commentary/shell.json: a piece\'s id "{pid}" is not C and a number (C1, C2)')
            else:
                shell_ids.append(pid)
    elif placed:
        problems.append('commentary/shell.json is missing: copy it from the starter and list each piece ([{"id": "C1", "writer": "agent", "about": "..."}])')
    for pid, (sid, rel) in placed.items():
        if pid not in shell_ids:
            problems.append(f"{rel} places commentary {pid}, which commentary/shell.json does not list: add it there")
    name = core.words_name(m)
    f = core.COMMENTARY / name
    if not f.is_file():
        if placed:
            problems.append(f"commentary/{name} is missing ({M} " + (f'"version" is {m.get("version")}' if m.get("version") else 'names no "version"')
                            + f") and the slides place {', '.join(sorted(placed))}: add it (written by the commentary skill), or correct the version")
        return set()
    try:
        doc = core.read_words(f)
    except ValueError as e:
        problems.append(f"commentary/{name} {e}: fix it; until then the deck shows no commentary from it")
        return set()
    have = set()
    for k, it in enumerate(doc["items"]):
        if not isinstance(it, dict) or not isinstance(it.get("id"), str):
            problems.append(f'commentary/{name}: item {k + 1} has no "id": each item is {{"id": "C1", "commentary": "..."}}')
            continue
        pid, words = it["id"], it.get("commentary")
        if pid not in shell_ids:
            problems.append(f"commentary/{name}: item {pid} is not in commentary/shell.json: add it there or remove it here")
        if it.get("filters"):
            problems.append(f'commentary/{name}: item {pid} has "filters", and a deck has none: remove them (one item per piece)')
        if not (isinstance(words, str) or (isinstance(words, list) and all(isinstance(x, str) for x in words))):
            problems.append(f'commentary/{name}: item {pid}: "commentary" is a sentence or a list of sentences (one per bullet)')
            continue
        if pid in have:
            problems.append(f"commentary/{name}: two items {pid}: keep one")
        if words not in ("", []):
            have.add(pid)
        if pid not in placed:
            notes.append(f'commentary/{name}: item {pid} is placed on no slide: place <Commentary id="{pid}" /> on its slide, or remove the item')
        if any(core.USER_TO_WRITE in x for x in ([words] if isinstance(words, str) else words)):
            notes.append(f"commentary/{name}: item {pid} still reads {core.USER_TO_WRITE}: the deck shows those words until someone writes them")
    for pid, (sid, rel) in placed.items():
        if pid not in {i.get("id") for i in doc["items"] if isinstance(i, dict)}:
            problems.append(f"{rel} places commentary {pid} but commentary/{name} has no item {pid}: add it there, or take the piece off the slide")
    return have


def check_figures(m: dict, problems: list, only: list = None) -> tuple:
    got = core.run_all(m, only)
    own = borrowed = 0
    for s in core.slides(m):
        if only and s["id"] not in only:
            continue
        g = got.get(s["id"]) or {}
        if "error" in g:
            problems.append(f"{s['id']}: {g['error']}")
        elif s["figure"]:
            borrowed += bool(s["from"])
            own += not s["from"]
    return own, borrowed


READY = """(() => {
  if (document.querySelector('.page-error')) return { state: 'error', text: document.querySelector('.page-error').textContent };
  if (!window.__deckReady || !window.Reveal) return { state: 'busy' };
  return { state: 'done', ids: [...document.querySelectorAll('.reveal .slides > section[data-section]')].map((s) => s.id),
    problems: window.__deckProblems || [] };
})()"""

SLIDE = """((i) => {
  const s = window.Reveal.getSlides()[i];
  if (window.Reveal.getIndices().h !== i) return { state: 'busy' };
  const charts = [...s.querySelectorAll('[data-kind="chart"]')];
  if (charts.some((c) => !c.hasAttribute('data-drawn') && !c.hasAttribute('data-failed'))) return { state: 'busy' };
  return { state: 'done', id: s.id, error: (s.querySelector('.slide-error') || {}).textContent || null,
    pieces: [...s.querySelectorAll('[data-piece]')].map((p) => p.dataset.piece), divider: s.classList.contains('section-divider'),
    measured: window.__deckMeasure(s) };
})(%d)"""


def poll(b, js: str, ok, seconds: float = 60):
    got = None
    for _ in range(int(seconds * 4)):
        time.sleep(0.25)
        try:
            got = b.evaluate(js)
        except OSError:
            continue
        if got and ok(got):
            return got
    return got


def space_warnings(measured: list) -> list:
    out = []
    for x in measured:
        s, said = x["space"], []
        if s["fill"] < SPACE["fill"]:
            said.append(f"content fills {s['fill']}% of the slide")
        else:
            for half, other in (("upper", "lower"), ("lower", "upper"), ("left", "right"), ("right", "left")):
                if half in s and s[half] < SPACE["half"] and s[other] >= SPACE["other"]:
                    said.append(f"the {half} half is empty ({s[half]}% filled, the {other} half {s[other]}%)")
            said += [f"the {c['pos']} card is empty ({c['fill']}% filled)" for c in s.get("cards") or [] if c["h"] >= 150 and c["fill"] < SPACE["part"]]
            said += [f"the {c['pos']} column is empty ({c['fill']}% filled)" for c in s.get("columns") or []
                     if (not s["aw"] or c["w"] >= s["aw"] / 4) and c["fill"] < SPACE["part"]]
        if said:
            out.append(f"{x['slide']}: {'; '.join(dict.fromkeys(said))}: {SPACE_CURE}")
    return out


def check_page(m: dict, problems: list, notes: list, file: Path, have: set, only: list = None) -> list:
    """The built file opened from disk, network blocked: every slide drawn and measured; then once more as presented (builds).
    only: just those slides measured; the second load only when they list builds or motion, counted on those slides."""
    from tool import browser as br
    exes = br.browsers()
    if not exes:
        problems.append("no Chrome or Edge found for the page check: install one")
        return []
    measure = (core.ROOT / "tool" / "measure.js").read_text(encoding="utf-8")
    sl = core.slides(m)
    b, said, white = br.Browser(exes[0], 1280, 720), [], []
    try:
        b.send("Network.emulateNetworkConditions", {"offline": True, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
        b.send("Network.setBlockedURLs", {"urls": ["http://*", "https://*", "ws://*", "wss://*"]})
        b.send("Page.navigate", {"url": file.as_uri() + "?export"})
        got = poll(b, READY, lambda g: g.get("state") != "busy")
        if not got or got.get("state") == "busy":
            problems.append("the deck did not finish drawing within a minute")
            return []
        if got["state"] == "error":
            problems.append(f"the deck shows an error: {got.get('text')}")
            return []
        b.evaluate(measure)
        mine = (lambda sid: sid in only) if only else (lambda sid: True)  # noqa: E731
        for p in got.get("problems") or []:   # each names its slide first ("S4: ..."); one naming no slide is always kept
            ref = re.match(r"(S\d+):", str(p))
            if not ref or mine(ref.group(1)):
                problems.append(p)
        for s in sl:
            if s["id"] not in got["ids"] and mine(s["id"]):
                problems.append(f"{s['id']} is not in the deck: check its file's export default")
        placed = placed_pieces(m)
        for i, s in enumerate(sl):
            if not mine(s["id"]):
                continue
            b.evaluate(f"window.Reveal.slide({i})")
            r = poll(b, SLIDE % i, lambda g: g.get("state") == "done", 30)
            if not r or r.get("state") != "done":
                problems.append(f"{s['id']}: the slide did not finish drawing within 30 seconds")
                continue
            if r["error"]:
                problems.append(f"{s['id']}: the slide shows an error: {r['error']}")
                continue
            for x in r["measured"]:
                if "space" in x:
                    if not r["divider"]:
                        white.append(x)
                else:
                    problems.append(f"{s['id']} ({where(s).replace('<short-name>', '*')}): {x['msg']}")
            for pid, (sid, rel) in placed.items():
                if sid == s["id"] and pid in have and pid not in r["pieces"]:
                    problems.append(f"{sid}: commentary {pid} is in commentary/{core.words_name(m)} but not on the slide")
            said.append(f"  {i + 1}. {s['id']} drawn")
        builds = sum(len(s["line"].get("builds") or []) for s in sl if mine(s["id"]))
        motions = sum(len(s["line"].get("motion") or {}) for s in sl if mine(s["id"]))
        if not only or builds or motions:
            if only:   # counted on the named slides only
                scope = json.dumps(", ".join(f".reveal .slides > section#{x}" for x in only))
                count = (f"window.__deckReady ? {{ n: [...document.querySelectorAll({scope})].reduce((a, s) => a + s.querySelectorAll('.fragment').length, 0), "
                         f"mo: [...document.querySelectorAll({scope})].reduce((a, s) => a + s.querySelectorAll('[data-motion]').length, 0) }} : null")
            else:
                count = ("window.__deckReady ? { n: document.querySelectorAll('.reveal .fragment').length, "
                         "mo: document.querySelectorAll('[data-motion]').length } : null")
            b.send("Page.navigate", {"url": file.as_uri()})
            live = poll(b, count, lambda g: bool(g), 30) or {}
            what = f"{', '.join(only)} in the presented deck" if only else "the presented deck"
            if live.get("n", 0) != builds:
                problems.append(f"builds: deck.json lists {builds} parts that appear one click each, {what} has {live.get('n', 0)}")
            if live.get("mo", 0) != motions:
                problems.append(f"motion: deck.json puts {motions} motions on parts, {what} has {live.get('mo', 0)}")
        for e in dict.fromkeys(b.errors):
            if only:   # may come from a slide not asked for: named, not counted
                notes.append(f"page error (from these slides or another): {e.splitlines()[0]}")
            else:
                problems.append(f"page error: {e.splitlines()[0]}")
        asked = sorted({u for u in b.urls.values() if u and not u.startswith(OFFLINE)})
        for u in asked[:5]:
            problems.append(f"the file asked the network for {u[:120]}: everything it needs must be inside it")
    finally:
        b.close()
    ws = space_warnings(white)
    said.append(f"White space: {len(ws)} of {len(white)} measured slides need a look (a warning, not a problem)" if ws
                else f"White space: all {len(white)} measured slides are filled (title and divider slides are not measured)")
    said += [f"  white space: {w}" for w in ws]
    return said


DEV = """((i) => {
  if (!window.__deckReady || !window.__devState || !window.Reveal) return { state: 'busy' };
  if (window.Reveal.getIndices().h !== i) { window.Reveal.slide(i); return { state: 'busy' }; }
  const s = window.Reveal.getSlides()[i];
  const labels = [...document.querySelectorAll('#dev-root [data-dev-label]')].map((l) => l.dataset.devLabel);
  return { state: labels.includes(s.id) ? 'done' : 'busy', id: s.id, labels };
})(%d)"""


def check_dev(m: dict, problems: list) -> bool:
    from tool import browser as br
    from tool.devrun import DevRun
    exes = br.browsers()
    if not exes:
        return False
    run, b = None, None
    try:
        run = DevRun()
        b = br.Browser(exes[0], 1280, 720)
        b.send("Page.navigate", {"url": run.url + "?export"})
        for i, s in enumerate(core.slides(m)):
            got = poll(b, DEV % i, lambda g: g.get("state") == "done", 60 if not i else 20)
            if not got or got.get("state") != "done":
                problems.append(f"dev mode, {s['id']}: the slide or its dev label did not finish within the time")
        for e in dict.fromkeys(b.errors):
            problems.append(f"dev mode page error: {e.splitlines()[0]}")
        return True
    except core.Problem as e:
        problems.append(str(e))
        return False
    finally:
        if b:
            b.close()
        if run:
            run.stop()


def read_only(text: str, m: dict):
    """The slide ids --only names, in map order; or (None, the message) when one is not in the map."""
    asked = list(dict.fromkeys(x.strip().upper() for x in str(text).split(",") if x.strip()))
    valid = [s["id"] for s in core.slides(m) if s.get("id")]
    wrong = [x for x in asked if x not in valid]
    if wrong or not asked:
        return None, (f"--only names {', '.join(wrong) or 'no id'}, which is not a slide in {M}: "
                      f"name one or more of {', '.join(map(str, valid)) or 'none (the map lists no slides)'}, comma-separated (--only S2,S5)")
    return [x for x in valid if x in asked], None


def main(argv=None) -> int:
    t0 = time.time()
    try:
        return run(argv)
    finally:
        print(f"Check took {time.time() - t0:.0f} s")


def run(argv=None) -> int:
    a = argparse.ArgumentParser(description="Check the deck.")
    a.add_argument("--only", metavar="IDS", help="check only these slides (comma-separated: S5,S6): their figures, the build, "
                                                  "one browser pass measuring them; no dev mode")
    a.add_argument("--no-page", action="store_true", help="skip the build and the hidden-browser checks")
    a.add_argument("--no-dev", action="store_true", help="skip the dev-mode pass")
    args = a.parse_args(argv)
    problems, notes = [], []
    try:
        m = core.read_map()
    except core.Problem as e:
        print(f"PROBLEM: {e}")
        return 1
    only = None
    if args.only is not None:
        only, why = read_only(args.only, m)
        if why:
            print(f"PROBLEM: {why}")
            return 1
    n = check_map(m, problems, notes)
    have = check_commentary(m, problems, notes)
    own, borrowed = check_figures(m, problems, only)
    if only:
        runs = own + borrowed
        print(f"Checked only: {', '.join(only)} ({runs} figure run{'s' if runs != 1 else ''}; {'no page' if args.no_page else 'the built deck'})")
    print(f"Map (deck.json): {n} slides in {len(dict.fromkeys(s['section'] for s in core.slides(m)))} sections, {len(core.script_names())} analysis scripts")
    print(f"Figures: {own} of the deck's own, {borrowed} borrowed, each worked out once" + (" (the named slides only)" if only else ""))
    if not args.no_page and not problems:
        from tool import build
        built = build.build(problems, quiet=True)
        if built:
            print(f"Build: wrote {built.name}, {build.size(built.stat().st_size)}, one file")
            said = check_page(m, problems, notes, built, have, only)
            if said and not problems:
                print((f"Page: {', '.join(only)} drawn and measured with no error" if only else "Page: every slide drawn with no page error")
                      + ", opened from the file with the network blocked: no request left it")
            print("\n".join(said))
            if not only and not problems and not args.no_dev and check_dev(m, problems) and not problems:
                print("Dev mode: every slide drawn with its label, no page error")
    elif not args.no_page:
        print("Build and page: skipped until the problems above are fixed")
    for x in dict.fromkeys(notes):
        print(f"note: {x}")
    problems[:] = list(dict.fromkeys(problems))
    for p in problems:
        print(f"PROBLEM: {p}")
    print("OK" if not problems else f"{len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
