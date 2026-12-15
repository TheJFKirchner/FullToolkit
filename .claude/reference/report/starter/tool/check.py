# Checks the dashboard or report: the map against the files, the commentary, every figure under every filter value, the page
# build, the page drawn, then dev mode drawn (hidden) with no page error. A report: the build writes its one file, which is
# opened from disk in a hidden browser with the network blocked and must draw every section with no error or failed request.
# Run from the folder: python tool/check.py [--only S5,S6] [--no-page] [--no-dev]. Exit 0: no problem; 1: problems, each naming
# the file and fix. --only: the map and commentary as always; figures of the named sections only (no filter, then the first test
# case of each filter it follows); the build; one hidden-browser pass over the tabs holding them (no dev mode).
# Starts its own server and hidden browser on free ports and stops both before it ends, even after a failure. Ends with the time taken.
import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import core  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass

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


M = core.MAP_NAME


def check_map(m: dict, problems: list, notes: list):
    if not str(m.get("title") or "").strip():
        problems.append(f'{M}: no "title": add the {core.KIND}\'s title')
    if m.get("tabs") and m.get("sections"):
        problems.append(f'{M}: both "tabs" and "sections": keep one (tabs, each with its sections; or "sections" alone for one page)')
    tabs = core.tabs(m)
    if not tabs:
        problems.append(f'{M}: no "tabs": add at least one tab with its sections' + (' (or "sections" alone for one page)' if core.IS_REPORT else ""))
    tab_ids = [t.get("id") for t in tabs]
    for t in tabs:
        if not t.get("id") or not re.match(r"^[a-z0-9][a-z0-9-]*$", str(t.get("id"))):
            problems.append(f'{M}: tab {t.get("label") or t}: its "id" is lower-case letters, digits and dashes (it names its folder sections/<id>/)')
    if len(set(tab_ids)) != len(tab_ids):
        problems.append(f"{M}: two tabs share an id: give each its own")
    if core.IS_REPORT:
        if m.get("filters"):
            problems.append(f'{M}: "filters": a report has no filters (its figures are worked out once, with none): a filter needs a dashboard; remove "filters", or make the folder a dashboard (dashboard.json)')
        if m.get("commentary"):
            problems.append(f'{M}: "commentary" names a filter, and a report has none: its words file follows "version" (commentary/<version>.json); remove the line')
        v = m.get("version")
        if v is not None and (not isinstance(v, str) or not v.strip()):
            problems.append(f'{M}: "version" is {json.dumps(v)}: write it as text naming the commentary file ("2026-11" for commentary/2026-11.json), or remove the line')
    elif "version" in m:
        problems.append(f'{M}: "version" is for a report: a dashboard\'s commentary follows the filter its "commentary" line names; remove the line')
    fnames = [f.get("name") for f in core.filters(m)]
    for f in core.filters(m):
        if not f.get("name"):
            problems.append(f'{M}: a filter has no "name"')
        c, n = f["control"], f.get("name")
        if c not in core.CONTROLS:
            problems.append(f'{M}: filter {n}: control "{c}" is not one of {", ".join(core.CONTROLS)}')
        if c == "toggle" and f.get("leaves_out") in (None, "", []):
            problems.append(f'{M}: filter {n} (a toggle) has no "leaves_out": the value of {f["column"]} its rows are left out for when it is off ("leaves_out": "denied")')
        if c == "toggle" and f.get("start") not in (None, "on", "off"):
            problems.append(f'{M}: filter {n} (a toggle): "start" is "on" (nothing left out) or "off"')
        if c == "date-range" and f.get("start") is not None and str(f.get("start")) not in core.QUICK and not core.pair(f.get("start")):
            problems.append(f'{M}: filter {n} (a date-range): "start" is a quick range ({", ".join(core.QUICK)}) or "YYYY-MM-DD..YYYY-MM-DD"')
        if c == "range" and f.get("start") is not None and not core.pair(f.get("start")):
            problems.append(f'{M}: filter {n} (a range): "start" is "low..high" ("0..5000")')
        raw = next((x for x in m.get("filters") or [] if isinstance(x, dict) and x.get("name") == n), {})
        if "columns" in raw and c != "search":
            problems.append(f'{M}: filter {n}: "columns" is for a search (several text columns); this {c} reads one "column"')
        if f.get("start") is not None and c in ("search",) and not isinstance(f.get("start"), str):
            problems.append(f'{M}: filter {n} (a search): "start" is the text to start with')
    if len(set(fnames)) != len(fnames):
        problems.append(f"{M}: two filters share a name: give each its own")
    by = m.get("commentary")
    if by and not core.IS_REPORT and by not in fnames:
        problems.append(f'{M}: "commentary": "{by}" names no filter: name one of {", ".join(fnames) or "none"}, or remove the line')
    seen, listed = {}, set()
    scripts = set(core.script_names())
    check_page_top(m, scripts, problems)
    where = lambda tab: "the page" if core.single_page(m) else f"tab {tab}"  # noqa: E731
    for s in core.sections(m):
        sid = s["id"]
        if not sid or not core.SECTION_ID.match(str(sid)):
            problems.append(f'{M}: {where(s["tab"])}: a section id "{sid}" is not S and a number (S1, S12)')
            continue
        if sid in seen:
            problems.append(f"{M}: {sid} is listed twice ({where(seen[sid])} and {where(s['tab'])}): ids are never reused; give the second a new number")
            continue
        seen[sid] = s["tab"]
        files = core.section_files(s["tab"], sid)
        if not files:
            problems.append(f"{M} lists {sid} on {where(s['tab'])} but sections/{s['tab']}/{sid}-<short-name>.jsx is missing: add the file or take {sid} off the map")
        elif len(files) > 1:
            problems.append(f"sections/{s['tab']}/: {len(files)} files start {sid}- ({', '.join(f.name for f in files)}): keep one")
        for f in files:
            listed.add(f.resolve())
        if not str(s["purpose"]).strip():
            problems.append(f'{M}: {sid} has no "purpose": say in a sentence what the section is for')
        if not s["script"] or not s["function"]:
            problems.append(f'{M}: {sid} "figure" is "{s["figure"]}": write it as "<script>.<function>" (a function in analysis/<script>.py)')
        elif s["script"] not in scripts:
            problems.append(f'{M}: {sid} reads "{s["figure"]}" but analysis/{s["script"]}.py is missing: add it or correct the figure')
        else:
            try:
                if s["function"] not in core.figures_of(core.load_script(m, s["script"])):
                    problems.append(f'{M}: {sid} reads "{s["figure"]}" but analysis/{s["script"]}.py has no figure function {s["function"]}(): add it or correct the figure')
            except core.Problem as e:
                problems.append(str(e))
    for f in sorted(core.SECTIONS.glob("**/*.jsx")) if core.SECTIONS.is_dir() else []:
        rel = f.relative_to(core.ROOT).as_posix()
        if f.resolve() not in listed:
            problems.append(f"{rel} is not in {M}: list it " + ("in the map" if core.single_page(m) else "under its tab") + ", or delete the file")
            continue
        text = f.read_text(encoding="utf-8")
        if not re.search(r"^export default\b", text, re.M):
            problems.append(f"{rel}: no export default: the section is `export default function S<n>({{ data }}) {{ ... }}`")
        if re.search(r"<style\b|import\s+['\"][^'\"]+\.css['\"]", text):
            problems.append(f"{rel}: CSS in a section file: move it to theme/theme.css (or a library item's CSS in tool/items.css)")
        pasted = pasted_lines(text)
        for i, line in enumerate(text.splitlines(), 1):
            if DISPLAY_ONLY.search(line) and not line.lstrip().startswith("//") and i not in pasted:
                notes.append(f"{rel} line {i}: {DISPLAY_ONLY.search(line).group(0)} in a section: if it sorts or narrows the data, do it in the figure function instead")
    return seen


LIBRARY_MASTHEADS = {n.split("-", 2)[2]: n for n in ("MH-01-lead-figure-trend", "MH-02-title-band", "MH-03-report-cover",
                                                    "MH-04-compact-bar", "MH-05-document-strip", "MH-06-executive-cover")}
LIBRARY_MASTHEADS.update({n.split("-", 2)[0].lower() + "-" + n.split("-", 2)[1]: n for n in LIBRARY_MASTHEADS.values()})


def check_page_top(m: dict, scripts: set, problems: list):
    """"masthead": a library masthead copied into theme/masthead/<its folder>/, and the figure each of its boxes names; "nav": tabs or rail."""
    nav = m.get("nav")
    if nav is not None and nav not in core.NAVS:
        problems.append(f'{M}: "nav" is {json.dumps(nav)}: write "tabs" (a row of tabs, the default) or "rail" (a rail down the left), or remove the line')
    raw = m.get("masthead")
    mh = core.masthead(m)
    if mh is None:
        return
    item = mh.get("item")
    if not isinstance(raw, (str, dict)) or not isinstance(item, str) or not item.strip():
        problems.append(f'{M}: "masthead" is {json.dumps(raw)}: name a masthead ("masthead": "report-cover"), or with figures '
                        '({"item": "lead-figure-trend", "figure": "<script>.<function>"}), or remove the line for the built-in page top')
        return
    d = core.masthead_folder(item)
    if d is None:
        folder = LIBRARY_MASTHEADS.get(item.strip().lower(), f"MH-..-{item}")
        problems.append(f'{M}: "masthead" names {item} but theme/masthead/ has no folder for it: copy the library\'s '
                        f'design-library/items/mastheads/{folder}/ folder, as it is, into theme/masthead/, or remove the line')
        return
    rel = d.relative_to(core.ROOT).as_posix()
    if not (d / "masthead.html").is_file():
        problems.append(f"{rel}/masthead.html is missing: copy the masthead's whole folder from the design library again")
        return
    places = set(re.findall(r"\{\{([A-Za-z][\w-]*)\}\}", (d / "masthead.html").read_text(encoding="utf-8")))
    for k, v in mh.items():
        if k == "item":
            continue
        if k not in places:
            problems.append(f'{M}: "masthead" sets "{k}", which {rel}/masthead.html has no place for: its places are {", ".join(sorted(places))}')
        elif not isinstance(v, str):
            problems.append(f'{M}: "masthead" "{k}" is {json.dumps(v)}: write it as text')
    for place, fig in core.masthead_figures(m).items():
        script, _, fn = fig.partition(".")
        if not script or not fn:
            problems.append(f'{M}: the masthead\'s {place} is "{fig}": a box takes a figure, "<script>.<function>" (a function in analysis/<script>.py)')
        elif script not in scripts:
            problems.append(f'{M}: the masthead\'s {place} reads "{fig}" but analysis/{script}.py is missing: add it or correct the figure')
        else:
            try:
                if fn not in core.figures_of(core.load_script(m, script)):
                    problems.append(f'{M}: the masthead\'s {place} reads "{fig}" but analysis/{script}.py has no figure function {fn}(): add it or correct the figure')
            except core.Problem as e:
                problems.append(str(e))


def placed_pieces(m: dict) -> dict:
    """Each commentary piece a section file places (<Commentary id="C1" />): {id: (section id, file)}."""
    out = {}
    for s in core.sections(m):
        for f in core.section_files(s["tab"], s["id"]):
            for pid in re.findall(r"<Commentary\s+id=[\"'](C\d+)[\"']", f.read_text(encoding="utf-8")):
                out[pid] = (s["id"], f.relative_to(core.ROOT).as_posix(), s)
    return out


def words_ids(m: dict) -> set:
    """The piece ids the words file in use holds (a report; a dashboard with no "commentary" filter)."""
    name = core.words_name(m)
    try:
        doc = core.read_words(core.COMMENTARY / name) if name and (core.COMMENTARY / name).is_file() else {"items": []}
    except ValueError:
        return set()
    return {i.get("id") for i in doc["items"] if isinstance(i, dict) and i.get("commentary") not in (None, "", [])}


def check_commentary(m: dict, problems: list, notes: list):
    """commentary/shell.json (the pieces) and the words files, against the pieces the sections place."""
    sh_path = core.COMMENTARY / "shell.json"
    placed = placed_pieces(m)
    shell_ids = []
    if sh_path.is_file():
        try:
            sh = json.loads(sh_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            problems.append(f"commentary/shell.json is not valid JSON (line {e.lineno}): fix it")
            sh = []
        if not isinstance(sh, list):
            problems.append('commentary/shell.json is not a list of pieces: it is [{"id": "C1", "writer": "agent", "about": "...", "commentary": "", "source": "", "note": ""}]')
            sh = []
        for x in sh:
            pid = x.get("id") if isinstance(x, dict) else None
            if not isinstance(pid, str) or not core.PIECE_ID.match(pid):
                problems.append(f'commentary/shell.json: a piece\'s id "{pid}" is not C and a number (C1, C2)')
                continue
            if pid in shell_ids:
                problems.append(f"commentary/shell.json lists {pid} twice: keep one")
            shell_ids.append(pid)
            if x.get("commentary") not in (None, "", []):
                notes.append(f'commentary/shell.json: {pid} has words in "commentary": the shell is never shown; its "commentary" stays empty (the words go in the words file)')
    elif core.COMMENTARY.is_dir() or placed:
        problems.append('commentary/shell.json is missing: copy it from the starter and list each piece ([{"id": "C1", "writer": "agent", "about": "..."}])')
    for pid, (sid, rel, _) in placed.items():
        if pid not in shell_ids:
            problems.append(f"{rel} places commentary {pid}, which commentary/shell.json does not list: add it there")
    fnames = {f["name"] for f in core.filters(m)}
    d = core.Data()
    follows = {}
    for pid, (sid, rel, s) in placed.items():
        try:
            follows[pid] = set(d.reach(m, s["figure"])["follows"])
        except core.Problem:
            follows[pid] = set()
    in_use = core.words_name(m) if core.IS_REPORT or not m.get("commentary") else None
    files = sorted(p for p in core.COMMENTARY.glob("*.json") if p.name != "shell.json") if core.COMMENTARY.is_dir() else []
    # the version shown now must hold every placed piece: the file in use, or (words by filter value) the newest file, by name
    # in the filter's own sorted order. An earlier version's file is never changed, so lacking a piece added since is normal.
    current = in_use or (files[-1].name if files else None)
    if in_use and placed and not (core.COMMENTARY / in_use).is_file():
        why = (f'{M} "version" is {m.get("version")}' if m.get("version") else f'{M} names no "version"') if core.IS_REPORT \
            else f'{M} names no "commentary" filter'
        problems.append(f"commentary/{in_use} is missing ({why}) and the page places {', '.join(sorted(placed))}: "
                        f"add it (written by the commentary skill), or " + ("correct the version" if core.IS_REPORT else "name the filter the commentary follows"))
    for f in files:
        name = f"commentary/{f.name}"
        try:
            doc = core.read_words(f)
        except ValueError as e:
            problems.append(f"{name} {e}: fix it; until then the page shows no commentary from it")
            continue
        version = str((doc.get("written_for") or {}).get("version") or "") if isinstance(doc.get("written_for"), dict) else ""
        if (f.stem != "commentary" or version) and version != f.stem:
            notes.append(f'{name}: "written_for" "version" is "{version}" but the file is {f.name}: '
                          f"the words may be for another version; rename the file or correct the version")
        checked = in_use is None or f.name == in_use   # a report: only the file in use; a dashboard by filter value: every file
        # (an earlier version's file is only read for its shape: it may hold pieces since retired)
        seen = {}
        for k, it in enumerate(doc["items"]):
            if not isinstance(it, dict) or not isinstance(it.get("id"), str):
                problems.append(f'{name}: item {k + 1} has no "id": each item is {{"id": "C1", "commentary": "..."}}')
                continue
            pid, words = it["id"], it.get("commentary")
            if pid not in shell_ids and checked:
                problems.append(f"{name}: item {pid} is not in commentary/shell.json: add it there or remove it here")
            if not (isinstance(words, str) or (isinstance(words, list) and all(isinstance(x, str) for x in words))):
                problems.append(f'{name}: item {pid}: "commentary" is a sentence or a list of sentences (one per bullet)')
                continue
            flt = it.get("filters") or {}
            if flt and core.IS_REPORT and checked:
                problems.append(f'{name}: item {pid} has "filters", and a report has none: remove them (one item per piece)')
            elif core.IS_REPORT:
                flt = flt if isinstance(flt, dict) else {}
            elif not isinstance(flt, dict):
                problems.append(f'{name}: item {pid}: "filters" is {{"<filter>": "value"}}')
                flt = {}
            else:
                for fk in flt:
                    if fk not in fnames:
                        problems.append(f'{name}: item {pid}: "filters" names "{fk}", which is no filter in {M}: name one of {", ".join(sorted(fnames)) or "none"}')
                    elif fk == m.get("commentary"):
                        notes.append(f'{name}: item {pid}: "filters" names {fk}, which already picks the words file: the item never shows; take {fk} out of its filters')
                    elif pid in follows and fk not in follows[pid]:
                        notes.append(f'{name}: item {pid}: "filters" names {fk}, which its section {placed[pid][0]} does not follow: the item never shows')
            key = (pid, json.dumps({k: sorted(map(str, v)) if isinstance(v, list) else [str(v)] for k, v in flt.items()}, sort_keys=True))
            if key in seen:
                problems.append(f"{name}: two items {pid} for the same filters ({', '.join(f'{k}={v}' for k, v in flt.items()) or 'none'}): keep one")
            seen[key] = True
            if not checked:
                continue
            if pid not in placed:
                notes.append(f"{name}: item {pid} is placed in no section: nothing shows it; place <Commentary id=\"{pid}\" /> in its section, or remove the item")
            lines = [words] if isinstance(words, str) else words
            if any(core.USER_TO_WRITE in x for x in lines):
                notes.append(f"{name}: item {pid} still reads {core.USER_TO_WRITE}: the page shows those words until someone writes them")
        if f.name == current:
            have = {it.get("id") for it in doc["items"] if isinstance(it, dict)}
            for pid, (sid, rel, _) in placed.items():
                if pid not in have:
                    problems.append(f"{rel} places commentary {pid} but {name} has no item {pid}: add it there (written by the commentary skill), or take the piece off the section")


def check_figures(m: dict, problems: list, notes: list, only: list = None) -> int:
    """Each figure with no filter, then under each case of each filter it follows. only: those sections, one case per filter.
    A note for each filter that reaches only some of a figure's data files."""
    d, runs = core.Data(), 0
    d.fresh(m)
    fs = core.filters(m)
    for s in core.sections(m):
        if only and s["id"] not in only:
            continue
        if not s["script"] or not s["function"] or s["script"] not in core.script_names():
            continue
        try:
            if s["function"] not in core.figures_of(core.load_script(m, s["script"])):
                continue   # named once already by the map check
            r = d.reach(m, s["figure"])
        except core.Problem as e:
            problems.append(f"{s['id']}: {e}")
            continue
        for name, hit, miss in r["only_some"]:
            notes.append(f"{s['id']} ({s['figure']}): filter {name} reaches only some of its data files: it narrows "
                         f"{', '.join(hit)}, not {', '.join(miss)}")
        choices = [{}]
        for f in fs:
            if f["name"] in r["follows"]:
                vals = d.cases(m, f)
                if not vals and f["control"] in ("range", "date-range"):
                    problems.append(f'{M}: filter {f["name"]} (a {f["control"]}): column {f["column"]} holds no '
                                    + ("numbers" if f["control"] == "range" else "dates") + f" in the data files {s['figure']} reads: name a "
                                    + ("number" if f["control"] == "range" else "date") + " column")
                    continue
                choices += [{f["name"]: v} for v in (vals[:1] if only else vals)]
        for ch in choices:
            runs += 1
            try:
                json.dumps(d.run(m, s["figure"], ch)["data"])
            except core.Problem as e:
                problems.append(f"{s['id']}: {e}")
                break
            except Exception as e:  # noqa: BLE001 - reported with the figure and the filter choice
                where = ", ".join(f"{k}={v}" for k, v in ch.items()) or "no filter"
                problems.append(f"analysis/{s['script']}.py {s['function']}() failed with {where} ({s['id']}): {type(e).__name__}: {e}")
                break
    return runs


def npm() -> str:
    return shutil.which("npm") or shutil.which("npm.cmd") or "npm"


def check_build(problems: list) -> bool:
    if not (core.ROOT / "node_modules").is_dir():
        problems.append(f"node_modules is missing: run npm install in the {core.KIND} folder (once), then the check again")
        return False
    r = subprocess.run([npm(), "run", "build", "--silent"], cwd=core.ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        text = re.sub(r"\x1b\[[0-9;]*m", "", r.stdout + "\n" + r.stderr)
        lines = [x.rstrip() for x in text.splitlines() if x.strip() and not re.match(r"\s*(at |errors: |\}|error during build|Build failed)", x.strip())
                 and "Build failed" not in x]
        problems.append("the page does not build (npm run build); fix the file and line it names:\n      " + "\n      ".join(lines[:14]))
        return False
    return True


PAGE_STATE = """(() => {
  const err = document.querySelector('.page-error');
  if (err) return { state: 'error', text: err.textContent };
  const tab = document.querySelector('[data-tab-panel]');
  if (!tab) return { state: 'busy' };
  const secs = [...tab.querySelectorAll('section[data-section]')];
  if (secs.some((s) => s.dataset.state === 'loading')) return { state: 'busy' };
  const charts = [...tab.querySelectorAll('[data-kind="chart"]')];
  if (charts.some((c) => !c.hasAttribute('data-drawn') && !c.hasAttribute('data-failed'))) return { state: 'busy' };
  return { state: 'done', tab: tab.dataset.tabPanel,
    sections: secs.map((s) => ({ id: s.id, state: s.dataset.state, error: (s.querySelector('.section-error') || {}).textContent || null,
      tags: [...s.querySelectorAll('.scope-tag')].map((t) => t.textContent) })),
    failed: charts.filter((c) => c.hasAttribute('data-failed')).map((c) => (c.closest('section') || {}).id + ': ' + c.getAttribute('data-failed')),
    pieces: [...tab.querySelectorAll('[data-piece]')].map((p) => p.dataset.piece) };
})()"""


OFFLINE = ("file:", "data:", "blob:", "about:")


def only_tabs(m: dict, only: list) -> list:
    """The ids of the tabs that hold the named sections, in map order."""
    return [t.get("id") for t in core.tabs(m) if any(s.get("id") in only for s in t.get("sections") or [])]


def check_page(m: dict, problems: list, file: Path = None, only: list = None, notes: list = None) -> list:
    """Each tab drawn in a hidden browser. file: a report's built file, opened from disk with the network blocked.
    only: just the tabs holding those sections, and only those sections must draw."""
    from tool import browser as br
    exes = br.browsers()
    if not exes:
        problems.append("no Chrome or Edge found for the page check: install one")
        return []
    if file is not None:
        return draw_tabs(m, problems, br.Browser(exes[0], 1280, 900), file.as_uri(), offline=True, only=only, notes=notes)
    port, log = br.free_port(), tempfile.TemporaryFile()
    proc = subprocess.Popen([sys.executable, str(core.ROOT / "tool" / "serve.py"), "--port", str(port)], cwd=core.ROOT,
                            stdout=log, stderr=log, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    b, said = None, []
    try:
        for _ in range(80):
            if proc.poll() is not None or br.http_get(f"http://127.0.0.1:{port}/api/health", 1)[0] == 200:
                break
            time.sleep(0.25)
        if proc.poll() is not None:
            log.seek(0)
            problems.append("tool/serve.py did not start: " + " | ".join(log.read().decode("utf-8", "replace").splitlines()[-3:]))
            return []
        b = br.Browser(exes[0], 1280, 900)
        return draw_tabs(m, problems, b, f"http://127.0.0.1:{port}/", only=only, notes=notes)
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(5)
            except subprocess.TimeoutExpired:
                proc.kill()
        log.close()


def draw_tabs(m: dict, problems: list, b, url: str, offline: bool = False, only: list = None, notes: list = None) -> list:
    """Opens url at each tab in browser b, waits for every section to draw, names what failed; closes b.
    only: the tabs holding those sections; a problem in another section is not named (unless the page itself fails)."""
    said = []
    mine = (lambda sid: sid in only) if only else (lambda sid: True)  # noqa: E731
    try:
        if offline:
            b.send("Network.emulateNetworkConditions", {"offline": True, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
            b.send("Network.setBlockedURLs", {"urls": ["http://*", "https://*", "ws://*", "wss://*"]})
        for t in core.tabs(m):
            if only and t.get("id") not in only_tabs(m, only):
                continue
            b.send("Page.navigate", {"url": f"{url}#tab={t['id']}"})
            got = None
            for _ in range(240):
                time.sleep(0.25)
                try:
                    got = b.evaluate(PAGE_STATE)
                except OSError:
                    continue
                if got and (got.get("state") == "error" or (got.get("state") == "done" and got.get("tab") == t["id"])):
                    break
            if not got or got.get("state") == "busy":
                problems.append(f"tab {t['id']}: the page did not finish drawing within a minute")
                continue
            if got["state"] == "error":
                problems.append(f"tab {t['id']}: the page shows an error: {got.get('text')}")
                continue
            ids = [s["id"] for s in got["sections"]]
            for s in t.get("sections") or []:
                if s.get("id") not in ids and mine(s.get("id")):
                    problems.append(f"tab {t['id']}: {s.get('id')} is not on the page: check its file's export default")
            for s in got["sections"]:
                if not mine(s["id"]):
                    continue
                if s["state"] != "ready":
                    problems.append(f"tab {t['id']}: {s['id']} shows an error: {s['error']}")
                said.append(f"  {t['id']}: {s['id']} drawn" + (f" (tags: {', '.join(s['tags'])})" if s["tags"] else ""))
            for f in got["failed"]:
                if mine(f.split(":")[0]):
                    problems.append(f"tab {t['id']}: a chart failed to draw in {f}")
            if offline:   # a report: every piece its words file holds is on the page
                have = words_ids(m)
                for pid, (sid, rel, sec) in placed_pieces(m).items():
                    if sec["tab"] == t["id"] and mine(sid) and pid in have and pid not in (got.get("pieces") or []):
                        problems.append(f"{sid}: commentary {pid} is in commentary/{core.words_name(m)} but not on the page")
        for e in dict.fromkeys(b.errors):
            if only and notes is not None:   # may come from a section not asked for: named, not counted
                notes.append(f"page error (from this section or another on its tab): {e.splitlines()[0]}")
            else:
                problems.append(f"page error: {e.splitlines()[0]}")
        if offline:
            asked = sorted({u for u in b.urls.values() if u and not u.startswith(OFFLINE)})
            for u in asked[:5]:
                problems.append(f"the file asked the network for {u[:120]}: everything it needs must be inside it")
    finally:
        b.close()
    return said


DEV_STATE = """(() => {
  const tab = document.querySelector('[data-tab-panel]');
  if (!tab || !window.__devState) return { state: 'busy' };
  const secs = [...tab.querySelectorAll('section[data-section]')];
  if (!secs.length || secs.some((s) => s.dataset.state === 'loading')) return { state: 'busy' };
  const labels = [...document.querySelectorAll('#dev-root [data-dev-label]')].map((l) => l.dataset.devLabel);
  return { state: secs.every((s) => labels.includes(s.id)) ? 'done' : 'busy', sections: secs.map((s) => s.id), labels };
})()"""


def check_dev(m: dict, problems: list) -> bool:
    """Dev mode, hidden: each tab drawn with its dev layer (every section labelled) and no page error."""
    from tool import browser as br
    from tool.devrun import DevRun
    exes = br.browsers()
    if not exes:
        return False
    run, b = None, None
    try:
        run = DevRun()
        b = br.Browser(exes[0], 1280, 900)
        for t in core.tabs(m):
            b.send("Page.navigate", {"url": f"{run.url}#tab={t['id']}"})
            got = None
            for _ in range(240):
                time.sleep(0.25)
                try:
                    got = b.evaluate(DEV_STATE)
                except OSError:
                    continue
                if got and got.get("state") == "done":
                    break
            if not got or got.get("state") != "done":
                problems.append(f"dev mode, tab {t['id']}: the page or its dev labels did not finish within a minute")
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
    """The section ids --only names, in map order; or (None, the message) when one is not in the map."""
    asked = list(dict.fromkeys(x.strip().upper() for x in str(text).split(",") if x.strip()))
    valid = [s["id"] for s in core.sections(m) if s.get("id")]
    wrong = [x for x in asked if x not in valid]
    if wrong or not asked:
        return None, (f"--only names {', '.join(wrong) or 'no id'}, which is not a section in {M}: "
                      f"name one or more of {', '.join(map(str, valid)) or 'none (the map lists no sections)'}, comma-separated (--only S2,S5)")
    return [x for x in valid if x in asked], None


def main(argv=None) -> int:
    t0 = time.time()
    try:
        return run(argv)
    finally:
        print(f"Check took {time.time() - t0:.0f} s")


def run(argv=None) -> int:
    a = argparse.ArgumentParser(description=f"Check the {core.KIND}.")
    a.add_argument("--only", metavar="IDS", help="check only these sections (comma-separated: S5,S6): their figures (one case per "
                                                  "filter), the build, and one browser pass over their tabs; no dev mode")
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
    seen = check_map(m, problems, notes)
    check_commentary(m, problems, notes)
    runs = check_figures(m, problems, notes, only)
    if only:
        where = "no page" if args.no_page else "the page" if core.single_page(m) else \
            ("tab: " if len(only_tabs(m, only)) == 1 else "tabs: ") + ", ".join(only_tabs(m, only))
        print(f"Checked only: {', '.join(only)} ({runs} figure run{'s' if runs != 1 else ''}; {where})")
    shape = "one page" if core.single_page(m) else f"{len(core.tabs(m))} tabs"
    print(f"Map ({core.MAP_NAME}): {len(seen)} sections on {shape}, {len(core.script_names())} analysis scripts")
    if only:
        print(f"Figures: {runs} runs (" + ("each named section's figure once)" if core.IS_REPORT else
                                          "each named section's figure with no filter, then under the first test case of each filter it follows)"))
    else:
        print(f"Figures: {runs} runs (each figure with no filter, under each value of each listed filter it follows, and under the test cases of a range, date-range, toggle or search: halves, on and off, part of a value)")
    if not args.no_page and not problems:
        built = None
        if core.IS_REPORT:
            from tool import build
            built = build.build(problems, quiet=True)
            if built:
                print(f"Build: wrote {built.name}, {build.size(built.stat().st_size)}, one file")
        elif check_build(problems):
            print("Build: the page builds")
        if not problems:
            said = check_page(m, problems, built, only, notes)
            if said and not problems:
                print(("Page: " + ", ".join(only) + " drawn with no error" if only else "Page: every section drawn with no page error")
                      + (", opened from the file with the network blocked: no request left it" if built else ""))
                print("\n".join(said))
                if not only and not args.no_dev and check_dev(m, problems) and not problems:
                    print("Dev mode: every tab drawn with its labels, no page error")
    elif not args.no_page:
        print("Build and page: skipped until the problems above are fixed")
    for n in dict.fromkeys(notes):
        print(f"note: {n}")
    problems[:] = list(dict.fromkeys(problems))
    for p in problems:
        print(f"PROBLEM: {p}")
    print("OK" if not problems else f"{len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
