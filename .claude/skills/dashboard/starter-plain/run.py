# Commands that add to, change, check and picture this dashboard: sections, filters, theme, frames.
# Reads: page-map.json, sections/, commentary.json, data/app.duckdb (columns and rows, once python load.py has run); the
#   design library, only in the commands that copy from it (--library <folder>, else design-library beside a .claude folder).
# Writes: sections/<id>/ (visual.js, settings.json, data.py), page-map.json, theme.css, fonts.css, card-frame*.css, nav.js,
#   controls/<kind>.js, motion/<name>.js, masthead.html, masthead.css, masthead.visual.js and masthead.<spot>.visual.js
#   (masthead; masthead.py too when there is none), lib/host-runtime.js and lib/host.css (update-library). Nothing records the library.
#   swap keeps the old visual as sections/<id>/visual.old.txt; reword writes settings.json. show and check write nothing;
#   export, probe, tables, wording and convert run tools/<name>.py. shot writes pictures to <temporary folder>/dashboard-shots/<folder name>/ and starts server.py
#   for the picture when none serves this folder (stopping only the one it started).
# Run from this folder: python run.py help (lists the commands), e.g. python run.py new-section by_status --use CT-34 --tab main
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MAP_FILE = ROOT / "page-map.json"
SECTIONS = ROOT / "sections"
DB = ROOT / "data" / "app.duckdb"
ID_RE = re.compile(r"[A-Z]{2}-\d{2,}")

USAGE = """python run.py <command> ... (from the dashboard folder)

  new-section <name> --use <library id> --tab <tab id> [--table T --slot SLOT=COLUMN ...] [--files-only]
  new-section <name> --own chart|html --tab <tab id> [--table T --slot ...]     a blank visual (from CT-34 or TB-09)
      Makes sections/sN_<name>/ (visual.js, settings.json, data.py) and lists it last on that tab in page-map.json.
      --slot fills a slot of the item's `data:` line with a column of T. value=<number column> sums it;
      value=rows counts rows; a text or date column given as value is counted (count_by), not summed.
      one total (a hero card, a text box's figure): give only --slot value=<column> (no label).
      --only COLUMN=VALUE (repeatable): data.py keeps only those rows (only={...}), e.g. --only status=paid.
      It prints a MANUAL line for each spot still holding the library's sample words; check warns until they are gone.
  show <library id>  the item's slots, the loaded columns that fit each, and a new-section command to copy
  swap <section> --use <library id> [--slot SLOT=COLUMN ...]
                     another library visual in the section: a slot of the same name carries over (with its format), a
                     required slot takes an old one of the same kind, else a MANUAL line. The old file is kept as
                     visual.old.txt (check names it until deleted); data.py and the words in settings.json stay
  reword <section> [--headline "..."] [--note "first line | second"] [--basis "..."]
                     sets the words in settings.json; every {name|format} checked against data.py first, else nothing changes
  new-filter <name> --column C --kind dropdown|multi-select|date-range|search|toggle|range [--label "..."]
             [--place dashboard|tab:<id>|section:<id>] [--step N (range)]
  new-filter <name> --kind period [--options month,quarter,year] [--default quarter]   the time grain; no --column
  new-filter <name> --reloads --choices a,b,c [--default a] [--kind dropdown]           a slow filter: a change reruns
             load.py --set <name>=<value>; no --column
  masthead <MH id> [--col value=data_through] [--box <spot> --file <section id> --col SLOT=COLUMN ...]     masthead --none
                     copies the library masthead (masthead.html, .css; masthead.visual.js, the period box, reads GET
                     /api/meta; masthead.<spot>.visual.js for each other box, pointed at a section with --file) and
                     writes the map's masthead line. --none takes the line out (the files stay)
  theme <TH id> [--no-fonts]     fonts <FS id>     card-frame <CF id> [--in <section>]
  nav <NV id>     motion <MO id> [--on <section>] [--set key=value]     control <CL id> [--again]
  update-library     replaces lib/host-runtime.js and lib/host.css (and lib/host-motion.js if there) with the library's
  status             tabs and their sections, section folders on no tab, filters and their places, the masthead,
                     prepare scripts, offline reports
  check              no server needed: the page map, every section (its data.py run with no filter, with each
                     dropdown's first value and each period grain), the masthead and its boxes, prepare/*.py,
                     reports/*.json, the notes, saved paths. ERROR lines fail it (exit 1); warning lines do not
  shot [tab id] [--width 1280] [--set name=value ...] [--dev] [--no-picture]
                     a full-height picture of the tab (no tab: one per tab) in hidden Chrome or Edge, in a temporary
                     folder; then its page errors (console errors, failed requests, sections showing an error)
                     --dev: the dev view (?dev=1: labels shown, marks, editing on); prints dev: with the corner's counts.
                     It pictures a server already running with --dev on the config port, else starts its own with --dev
                     --no-picture: the same run and the same lines, but no picture file is written (and no path printed)
  shot [tab id] --file exports/<name>.html     a picture of an offline report file (no server)
  export | probe | tables | wording | convert [args]
                     runs tools/<name>.py from this folder with the same arguments ("not built" when it is not there)

Every command that copies from the design library takes --library <folder>; without it the library is looked for as
design-library beside a .claude folder, walking up from this folder. Nothing records where it was found."""


class Stop(Exception):
    pass


def rel(p: Path) -> str:
    return p.relative_to(ROOT).as_posix()


# ------------------------------------------------------------------ the design library (looked up at command time only)

def find_library(given):
    """--library, else design-library beside a .claude folder walking up from this dashboard; else a stop."""
    cands = []
    if given:
        p = Path(given).expanduser()
        cands.append(p if p.is_absolute() else Path.cwd() / p)
    for d in [ROOT, *ROOT.parents]:
        if (d / ".claude").is_dir():
            cands.append(d / "design-library")
    for c in cands:
        c = c.resolve()
        if (c / "items").is_dir() and (c / "support" / "host-runtime.js").is_file():
            return c
    at = f" at {Path(given).expanduser().resolve()}" if given else ""
    raise Stop(f"No design library found{at}. Pass its folder: --library <folder>.")


def item_meta(folder: Path) -> dict:
    """item.md's `key: value` lines."""
    out = {}
    f = folder / "item.md"
    for ln in (f.read_text(encoding="utf-8").splitlines() if f.is_file() else []):
        m = re.match(r"^(\w+):\s*(.*)$", ln)
        if m:
            out[m.group(1)] = m.group(2).strip()
    return out


def need_id(iid, use: str) -> str:
    iid = (iid or "").upper()
    if not ID_RE.fullmatch(iid):
        raise Stop(f"use: python run.py {use}")
    return iid


def piece(lib: Path, iid: str, kind: str):
    """(folder, item.md) of a folder item of that type, else a stop."""
    hits = [p for p in sorted((lib / "items").glob(f"*/{iid}-*")) if p.is_dir()]
    if not hits:
        raise Stop(f"{iid}: no folder item with that id in the design library (its support/index/ lists the ids)")
    meta = item_meta(hits[0])
    if meta.get("type") != kind:
        raise Stop(f"{iid} is a {meta.get('type')}, not a {kind}")
    return hits[0], meta


PIECE_SKIP = ("item.md", "sample.json", "preview.html")


def piece_files(folder: Path) -> dict:
    """The files a tool copies: every file of the folder but item.md, sample.json and preview.html."""
    return {p.name: p for p in sorted(folder.iterdir()) if p.is_file() and p.name not in PIECE_SKIP}


def copy_keeping(dest: Path, text: str) -> str:
    """A copied file written; one already there with other text is kept as <file>.old.txt. -> written | same | replaced."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    before = dest.read_text(encoding="utf-8").replace("\r\n", "\n") if dest.is_file() else None
    text = text.replace("\r\n", "\n")
    if before == text:
        return "same"
    if before is not None:
        dest.with_name(dest.name + ".old.txt").write_text(before, encoding="utf-8")
    dest.write_text(text, encoding="utf-8")
    return "written" if before is None else "replaced"


# ------------------------------------------------------------------ page-map.json

MAP_ORDER = ("title", "description", "prepared_by", "date", "logo", "theme", "fonts", "fonts_from", "card_frame", "card_frames",
             "masthead", "nav", "nav_sits", "motion", "no_title", "filters", "controls", "tabs")


def read_map() -> dict:
    if not MAP_FILE.is_file():
        raise Stop("no page-map.json here: run this from a dashboard folder (python <skill>/starter-plain/new_dashboard.py makes one)")
    try:
        m = json.loads(MAP_FILE.read_text(encoding="utf-8"))
    except ValueError as e:
        raise Stop(f"page-map.json: not valid JSON ({e}). A comma, bracket or quote is off")
    if not isinstance(m, dict):
        raise Stop("page-map.json: must be one JSON object {...}")
    tabs = m.get("tabs", [])
    if not (isinstance(tabs, list) and all(isinstance(t, dict) and isinstance(t.get("id"), str) and isinstance(t.get("sections", []), list)
                                           for t in tabs)):
        raise Stop('page-map.json: "tabs" is [{"id": "overview", "label": "Overview", "sections": ["s1_name", ["s2_a:2", "s3_b"]]}, ...]')
    return m


def entry_name(e) -> str:
    """A sections entry without its ":N" width share."""
    return str(e).strip().split(":", 1)[0].strip()


def flatten(entries) -> list:
    out = []
    for e in entries or []:
        out += [entry_name(x) for x in e] if isinstance(e, list) else [entry_name(e)]
    return out


def map_text(m: dict) -> str:
    """The map as the file holds it: one line per key, per filter and per section, so moving a line moves a piece."""
    dump = lambda v: json.dumps(v, ensure_ascii=False)  # noqa: E731
    keys = [k for k in MAP_ORDER if k in m] + [k for k in m if k not in MAP_ORDER]
    out = []
    for k in keys:
        v = m[k]
        if k == "tabs" and isinstance(v, list) and v:
            tabs = []
            for t in v:
                head = ", ".join(f"{dump(a)}: {dump(b)}" for a, b in t.items() if a != "sections")
                secs = t.get("sections") or []
                body = ("[\n" + ",\n".join(f"      {dump(x)}" for x in secs) + "\n    ]") if secs else "[]"
                tabs.append(f'    {{{head}, "sections": {body}}}')
            body = "[\n" + ",\n".join(tabs) + "\n  ]"
        elif isinstance(v, dict) and v:
            body = "{\n" + ",\n".join(f"    {dump(a)}: {dump(b)}" for a, b in v.items()) + "\n  }"
        elif isinstance(v, list) and v:
            body = "[\n" + ",\n".join(f"    {dump(x)}" for x in v) + "\n  ]"
        else:
            body = dump(v)
        out.append(f"  {dump(k)}: {body}")
    return "{\n" + ",\n".join(out) + "\n}\n"


def write_map(m: dict):
    MAP_FILE.write_text(map_text(m), encoding="utf-8")


def set_map_line(key: str, value):
    m = read_map()
    if value is None:
        m.pop(key, None)
    else:
        m[key] = value
    write_map(m)


def section_folders() -> list:
    return sorted(p.name for p in SECTIONS.iterdir() if p.is_dir() and re.match(r"^s\d+_", p.name)) if SECTIONS.is_dir() else []


def section_of(given: str) -> str:
    """A section folder by its id, its name without sN_, or its number."""
    ids = section_folders()
    hit = [i for i in ids if given in (i, i.split("_", 1)[1], i.split("_", 1)[0]) or i.split("_", 1)[0] == f"s{given}"]
    if not hit:
        raise Stop(f"{given}: no such section. Sections: {', '.join(ids) or 'none yet'} (an id, a name or a number)")
    return hit[0]


# ------------------------------------------------------------------ the data: tables and columns in data/app.duckdb

def open_db():
    """A read-only connection to data/app.duckdb, or (None, why)."""
    if not DB.is_file():
        return None, "no data/app.duckdb yet (python load.py)"
    try:
        import duckdb
        return duckdb.connect(str(DB), read_only=True), ""
    except Exception as e:   # noqa: BLE001 - duckdb missing, or the file held by another writer
        return None, f"data/app.duckdb could not be opened ({str(e).splitlines()[0]})"


def table_columns(db, table) -> dict:
    """{column: type} of a table, {} when there is none."""
    return {r[0]: r[1] for r in db.execute(
        "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = ? ORDER BY ordinal_position", [table]).fetchall()}


def table_names(db) -> list:
    return [r[0] for r in db.execute("SELECT table_name FROM information_schema.tables ORDER BY 1").fetchall()]


# ------------------------------------------------------------------ a library visual, copied into a section

SLOT_RE = re.compile(r"^([a-z][a-z0-9_-]*) \((text|number|figure), (one|one or more|optional|any|figure)\)$")
CONST_LINE = re.compile(r'^(\s*const\s+([A-Za-z_$][\w$]*)\s*=\s*)("(?:[^"\\]|\\.)*"|\[[^\]]*\]|\{[^}]*\}|-?\d[\d.eE+-]*|null)(\s*;?)(\s*//.*)?$')
KEEP_EXPORTS = ("css",)   # the item's own styles stay; its sample, notes, basis and key lines are the library's, not the dashboard's
LIBRARIES = [(re.compile(r"\bd3\.(select|selectAll|create|scale\w*|axis\w*|line|area|arc|pie|stack|geo\w*|force\w*)\b"),
              ["https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"]),
             (re.compile(r"\bPlotly\.(newPlot|react|plot)\b"), ["https://cdn.jsdelivr.net/npm/plotly.js-dist-min@2.35.2/plotly.min.js"]),
             (re.compile(r"\bnew\s+Chart\s*\("), ["https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js"]),
             (re.compile(r"\bvegaEmbed\s*\("), ["https://cdn.jsdelivr.net/npm/vega@5.30.0/build/vega.min.js",
                                               "https://cdn.jsdelivr.net/npm/vega-lite@5.21.0/build/vega-lite.min.js",
                                               "https://cdn.jsdelivr.net/npm/vega-embed@6.26.0/build/vega-embed.min.js"])]
KINDS = {"chart": "chart", "animation": "chart", "table": "table", "hero card": "hero", "layout": "text"}
OWN = {"chart": "CT-34", "html": "TB-09"}
MONEY = re.compile(r"(paid|amount|cost|allowed|charge|spend|revenue|premium|price|dollar|pmpm|billed|payment|expense|sales|budget|reserve|ibnr)", re.I)


def visual_item(lib: Path, iid: str) -> dict:
    """A library visual: items/<type>/<id>-<name>.visual.js, or a folder item holding one *.visual.js (a text box)."""
    files = sorted((lib / "items").glob(f"*/{iid}-*.visual.js"))
    if not files:
        folders = [p for p in sorted((lib / "items").glob(f"*/{iid}-*")) if p.is_dir()]
        inner = sorted(folders[0].glob("*.visual.js")) if folders else []
        if folders and len(inner) > 1:
            t = item_meta(folders[0]).get("type", "folder item")
            raise Stop(f"{iid} is a {t} with {len(inner)} visual files ({', '.join(p.name for p in inner)}): not supported in the "
                       "plain form. A section holds one visual.js, and the frame (app.js) draws no second box (visual-2.js). "
                       "For a note beside a chart: add the chart, then a text box (--use LY-14), and put the two in one row "
                       'of the tab in page-map.json (["s7_chart:2", "s8_note:1"]); or use the npm form')
        if folders and not inner:
            t = item_meta(folders[0]).get("type", "folder item")
            raise Stop(f"{iid} is a {t} with no visual file: new-section copies a chart, table, hero card or text box")
        if not inner:
            raise Stop(f"{iid}: no visual with that id in the design library (its support/index/ lists the ids)")
        files = inner
    text = files[0].read_text(encoding="utf-8").replace("\r\n", "\n")
    sheets = [p for p in sorted(files[0].parent.glob("*.css"))] if files[0].parent.name.startswith(iid) else []
    if sheets and not re.search(r"^export const css\s*=", text, re.M):
        # a folder item (a text box) keeps its styles in a css file beside its visual: carried as `export const css`, which the
        # runtime puts on the page under the box's own scope
        css = "\n".join(re.sub(r"^\s*/\*[^\n]*copied from the design library[^\n]*\*/\s*\n", "", p.read_text(encoding="utf-8"))
                        .replace("\r\n", "\n").strip() for p in sheets)
        css = css.replace("\\", "\\\\").replace("`", "\\`").replace("$", "\\$")
        text = text.rstrip() + "\n\nexport const css = `\n" + css + "\n`;\n"
    h = parse_visual(text)
    if "id" not in h:   # a text box's folder: its item.md says what it is
        meta = item_meta(files[0].parent)
        h.update(id=meta.get("id", iid), name=meta.get("name", "item"), type=meta.get("type", "layout"))
        h.setdefault("purpose", meta.get("purpose", ""))
        h.setdefault("data", meta.get("data", ""))
        h.setdefault("recipe", meta.get("recipe", ""))
        h["slots"], h["kind"] = parse_note(h.get("data", "")), KINDS.get(h.get("type", ""), "chart")
    return h


def parse_visual(text: str) -> dict:
    """A library visual file's header (id, name, type, data, recipe ...), its script (the consts, its css and the default
    export), its slots and the section kind it makes. A box whose line 1 reads "// CT-47 line-lead, copied ..." gives
    copied_id and copied_name."""
    text = text.replace("\r\n", "\n")
    lines = text.split("\n")
    head, i = [], 0
    while i < len(lines) and (lines[i].startswith("//") or not lines[i].strip()):
        head.append(lines[i])
        i += 1
    h = {}
    for n, ln in enumerate(head):
        t = re.sub(r"^//\s?", "", ln).strip()
        m = re.match(r"^([A-Z]{2}-\d{2,}) (\S+) \(([^)]+)\), from: (.*)$", t) if n == 0 else None
        copied = re.match(r"^([A-Z]{2}-\d{2,}) ([\w-]+), copied from", t) if n == 0 else None
        if m:
            h.update(id=m.group(1), name=m.group(2), type=m.group(3))
        elif copied:   # a box file (a masthead's): visual_item goes by item.md, masthead by this
            h.update(copied_id=copied.group(1), copied_name=copied.group(2))
        elif (m := re.match(r"^(\w+):\s*(.*)$", t)) and m.group(1) in ("data", "recipe", "frames", "fits"):
            h[m.group(1)] = m.group(2).strip()
        elif n == 1 and t:
            h["purpose"] = t
    body, j = [], i
    while j < len(lines):   # the consts and the default export; named exports dropped but the item's css
        m = re.match(r"^export const (\w+)\s*=", lines[j])
        if not m:
            body.append(lines[j])
            j += 1
            continue
        start = j
        if not re.search(r";\s*$", lines[j]):
            while j < len(lines) and not re.match(r"^(`|\]|\})?;$", lines[j]):
                j += 1
        j += 1
        if m.group(1) in KEEP_EXPORTS:
            body += lines[start:j]
    script = re.sub(r"\n{3,}", "\n\n", re.sub(r"^\s*\n", "", "\n".join(body))).rstrip() + "\n"
    h["script"], h["slots"] = script, parse_note(h.get("data", ""))
    h["kind"] = KINDS.get(h.get("type", ""), "chart")
    return h


def parse_note(line: str) -> list:
    out = []
    for s in [x.strip() for x in (line or "").split(";") if x.strip()]:
        m = SLOT_RE.match(s)
        if m:
            out.append({"name": m.group(1), "kind": m.group(2), "count": m.group(3), "key": m.group(1).replace("-", "_")})
    return out


# ------------------------------------------------------------------ the library's sample words left in a copy (as the reports tool)

SAMPLE_WORDS = ["Sample values", "What is measured, the period and the basis", "What is counted, the period and the basis",
                "Heading: what", "Caption: the", "Label: what", "Sentence: "]   # the library's support/wording.json "sample"
_SAMPLES: dict = {}
SAMPLE_LINE = "// sample words to replace: "   # a copy's header line naming the library's sample words new-section found in it


def recorded_samples(text: str) -> list:
    """The sample words a copy's header line records ("// sample words to replace: "a" | "b"")."""
    for ln in (text or "").split("\n"):
        if not ln.startswith("//"):
            break
        if ln.startswith(SAMPLE_LINE):
            out = []
            for s in re.findall(r'"((?:[^"\\]|\\.)*)"', ln[len(SAMPLE_LINE):]):
                try:
                    out.append(json.loads(f'"{s}"'))
                except ValueError:
                    out.append(s)
            return out
    return []

def strings_of(code: str, line0: int = 1, empty: bool = False) -> list:
    """Every string literal and template text in code, with its line; ${...} parts are code (the runtime's stringsOf).
    empty: the empty and blank ones too (dev mode needs every template piece)."""
    out, n = [], len(code)
    st = {"i": 0, "line": line0, "prev": ""}
    at_ = lambda k: code[k] if 0 <= k < n else ""  # noqa: E731

    def scan(stop_at_brace):
        depth = 0
        while st["i"] < n:
            i = st["i"]
            ch, nx = code[i], at_(i + 1)
            if ch == "\n":
                st["line"] += 1
                st["i"] += 1
                continue
            if ch == "/" and nx == "/":
                while st["i"] < n and code[st["i"]] != "\n":
                    st["i"] += 1
                continue
            if ch == "/" and nx == "*":
                e = code.find("*/", i + 2)
                e = n if e == -1 else e + 2
                st["line"] += code[i:e].count("\n")
                st["i"] = e
                continue
            if ch in ('"', "'"):
                s, at = "", st["line"]
                st["i"] += 1
                while st["i"] < n and code[st["i"]] != ch and code[st["i"]] != "\n":
                    if code[st["i"]] == "\\":
                        s += at_(st["i"] + 1)
                        st["i"] += 2
                    else:
                        s += code[st["i"]]
                        st["i"] += 1
                st["i"] += 1
                out.append({"text": s, "line": at})
                st["prev"] = "x"
                continue
            if ch == "`":
                st["i"] += 1
                template()
                st["prev"] = "x"
                continue
            if ch == "/" and re.fullmatch(r"[(,=:\[!&|?{};+\-*%<>~^]?", st["prev"]):   # a regex literal: skipped
                st["i"] += 1
                cls = False
                while st["i"] < n and code[st["i"]] != "\n":
                    r = code[st["i"]]
                    if r == "\\":
                        st["i"] += 2
                        continue
                    if r == "[":
                        cls = True
                    elif r == "]":
                        cls = False
                    elif r == "/" and not cls:
                        break
                    st["i"] += 1
                st["i"] += 1
                st["prev"] = "x"
                continue
            if stop_at_brace:
                if ch == "{":
                    depth += 1
                elif ch == "}":
                    if not depth:
                        st["i"] += 1
                        return
                    depth -= 1
            if not ch.isspace():
                st["prev"] = "x" if re.match(r"[\w$)\]]", ch, re.A) else ch
            st["i"] += 1

    def template():   # each piece also carries where it is in code (start, end) and its template's number (tpl)
        s, at, s0 = "", st["line"], st["i"]
        st["tpl"] = tid = st.get("tpl", -1) + 1
        while st["i"] < n:
            ch = code[st["i"]]
            if ch == "\\":
                s += at_(st["i"] + 1)
                st["i"] += 2
                continue
            if ch == "`":
                out.append({"text": s, "line": at, "start": s0, "end": st["i"], "tpl": tid})
                st["i"] += 1
                return
            if ch == "$" and at_(st["i"] + 1) == "{":
                out.append({"text": s, "line": at, "start": s0, "end": st["i"], "tpl": tid})
                s = ""
                st["i"] += 2
                st["prev"] = "("
                scan(True)
                at, s0 = st["line"], st["i"]
                continue
            if ch == "\n":
                st["line"] += 1
            s += ch
            st["i"] += 1
        out.append({"text": s, "line": at, "start": s0, "end": st["i"], "tpl": tid})

    scan(False)
    return out if empty else [x for x in out if x["text"].strip()]


def _sample_script(script: str, out: list):
    """An item's own sample words in a visual script (the reports tool's rule): a heading, a caption, an axis or panel name,
    and every run of five words or more in its text (a text box's sample sentences, cut at each tag and each ${...})."""
    import html as _html
    lines = script.replace("\r\n", "\n").split("\n")
    k = next((n for n, ln in enumerate(lines) if ln.startswith("export ")), 0)
    body = "\n".join(lines[k:])
    body = re.sub(r"export\s+const\s+(css|motionJs)\s*=\s*`[^`]*`", "", body)   # styles and motion code are not words
    found = []
    for rx in (r"<h[1-4][^>]*>([^<$]*)", r'class="cap"[^>]*>([^<$]*)', r'\b(?:name|text):\s*"([^"]*)"'):
        found += re.findall(rx, body)
    for s in strings_of(body):
        found += [x for x in re.split(r"<[^>]*>", s["text"]) if len(x.split()) >= 5]
    for t in found:
        t = re.sub(r"\s+", " ", _html.unescape(t)).strip(" ;,:")
        if len(t) >= 4 and re.search(r"[a-z]{2}", t, re.I) and " " in t and t not in out:
            out.append(t)


def library_samples(lib, iid: str) -> list:
    """The library's sample wording (support/wording.json "sample", else the built-in copy) and the item's own sample words.
    lib None: the built-in list only."""
    key = (str(lib), iid)
    if key in _SAMPLES:
        return _SAMPLES[key]
    out = list(SAMPLE_WORDS)
    if lib is not None:
        try:
            out = [str(w) for w in json.loads((lib / "support" / "wording.json").read_text(encoding="utf-8")).get("sample") or []] or out
        except (OSError, ValueError):
            pass
        if iid:
            files = sorted((lib / "items").glob(f"*/{iid}-*.visual.js"))
            if not files:
                folders = [p for p in sorted((lib / "items").glob(f"*/{iid}-*")) if p.is_dir()]
                files = sorted(folders[0].glob("*.visual.js")) if folders else []
            for f in files:
                _sample_script(f.read_text(encoding="utf-8"), out)
    _SAMPLES[key] = out
    return out


def sample_spots(text: str, samples: list) -> list:
    """[(line number, sample words)] for each line of a copied visual still holding sample wording (one per line, the longest)."""
    found = {}
    lines = (text or "").replace("\r\n", "\n").split("\n")
    start = next((n for n, ln in enumerate(lines) if ln.startswith("export ")), 0)
    for n in range(start, len(lines)):
        ln = lines[n]
        if re.match(r"^export\s+const\s+(css|motionJs)\b", ln):
            break
        flat = re.sub(r"\$\{[^{}]*\}", " ", re.sub(r"\s+", " ", ln)).lower()
        for w in samples:
            ww = re.sub(r"\$\{[^{}]*\}", " ", re.sub(r"\s+", " ", str(w))).strip()
            if len(ww) < 4:
                continue
            parts = [p.strip().lower() for p in re.split(r"\s{2,}", ww) if len(p.strip()) >= 4]
            if parts and all(p in flat for p in parts) and len(ww) > len(found.get(n + 1, "")):
                found[n + 1] = ww
    return sorted(found.items())


def copied_id(text: str):
    """The library id a copy's line 1 names ("// TB-09 plain-table, copied from ..." or "// own, started from TB-09 ...")."""
    m = re.match(r"^//\s*(?:own, started from\s+)?([A-Z]{2}-\d{2,})\b", (text or "").lstrip())
    return m.group(1) if m else None


def guess_format(cols: list, rows: list):
    """As the library: money words with values of 1,000 or more: $short; share, rate or pct between -1 and 1: .1%; else ","."""
    vals_all = [r.get(c) for r in rows or [] for c in cols if isinstance(r, dict) and r.get(c) is not None]
    vals = [v for v in vals_all if isinstance(v, (int, float)) and not isinstance(v, bool)]
    name = " ".join(cols)
    if not vals and vals_all:
        return "text", f"{', '.join(cols)}: text values"
    if not vals:
        if MONEY.search(name):
            return "$short", f"money word in {', '.join(cols)} (no values to go by)"
        return ",", "no values to go by"
    if MONEY.search(name) and max(abs(v) for v in vals) >= 1000:
        return "$short", f"money word in {', '.join(cols)}, values of 1,000 or more"
    if re.search(r"(share|rate|pct)", name, re.I) and all(-1 <= v <= 1 for v in vals):
        return ".1%", f"share, rate or pct in {', '.join(cols)}, values between -1 and 1"
    return ",", f"{', '.join(cols)}: plain numbers"


def format_slot(name: str, slots: list) -> str:
    if name != "format":
        return name[:-7]
    keys = [s["key"] for s in slots]
    if "value" in keys:
        return "value"
    fig = next((s for s in slots if s["count"] == "figure" or s["kind"] == "figure"), None)
    return fig["key"] if fig else "value"


def lit(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, list):
        return "[" + ", ".join(json.dumps(x, ensure_ascii=False) for x in v) + "]"
    return json.dumps(v, ensure_ascii=False)


def fill_visual(it: dict, sid: str, cols: dict, rows: list, lib: Path, own: bool) -> tuple:
    """The item's script with line 1 naming it and its header filled: file, each slot's column(s), each format guessed.
    A required slot with no column is null with a MANUAL comment. -> (text, manual, info)."""
    manual, info = [], []
    top = [f"// {it['id']} {it['name']}, copied from the design library. Edit freely." if not own
           else f"// own, started from {it['id']} {it['name']}. Edit freely."]
    if it.get("data"):
        top.append(f"// data: {it['data']}")
    if it.get("recipe"):
        top.append(f"// recipe: {it['recipe']}")
    loads = [u for rx, urls in LIBRARIES if rx.search(it["script"]) for u in urls]
    if loads:
        top.append(f"// loads: {' '.join(loads)}")
    maps = sorted({m for m in re.findall(r"""["']?\bmap["']?\s*:\s*["']([\w-]+)["']""", it["script"])
                   if (lib / "support" / "maps" / f"{m}.js").is_file()})
    if maps:
        top.append(f"// maps: {' '.join(maps)}")
        info.append(f"it draws the map {', '.join(maps)}: the frame has no map files yet (the library's support/maps/)")
    lines = it["script"].split("\n")
    end = next((n for n, ln in enumerate(lines) if ln.startswith("export ")), len(lines))
    slots = it["slots"]
    by_key = {s["key"]: s for s in slots}
    for n in range(end):
        m = CONST_LINE.match(lines[n])
        if not m:
            continue
        name, comment, value = m.group(2), m.group(5) or "", None
        if name == "file":
            value = sid
        elif name.endswith("_file"):
            comment = f"   // MANUAL: {name}: give its source"
            manual.append(f"{name}: give its source")
        elif name == "format" or name.endswith("_format"):
            cs = cols.get(format_slot(name, slots), [])
            if cs and cs[0] == "rows":
                value, why = ",", "a count of rows"
            else:
                value, why = guess_format(cs, rows)
            if cs:
                info.append(f'{name}: "{value}" ({why}); edit the line to choose')
        elif name in cols:
            s = by_key.get(name)
            many = s and s["count"] in ("one or more", "any")
            value = cols[name] if many else cols[name][0]
        else:
            s = by_key.get(name)
            if not s:
                continue
            value = [] if s["count"] == "any" else None
            if s["count"] in ("one", "one or more"):
                msg = f"{name}: give a {'number' if s['kind'] == 'number' else 'text'} column of {sid}"
                comment = f"   // MANUAL: {msg}"
                manual.append(msg)
            else:
                info.append(f"{name} ({s['count']}): no column given, so {lit(value)}")
        lines[n] = m.group(1) + lit(value) + ";" + comment
    text = "\n".join(top) + "\n" + "\n".join(lines)
    if it["kind"] != "chart":   # the section's headline is the heading
        text = re.sub(r'(<div class="lib-panelhead">\s*<div>)\s*<h2>[\s\S]*?</h2>', r"\1", text)
    return text, manual, info


# ------------------------------------------------------------------ data.py: a pylib/dash.py helper when the slots allow it

def pretty(col: str) -> str:
    return "The row count" if col == "rows" else col.replace("_", " ").strip().capitalize()


def word_format(spec: str) -> str:
    return {"$short": "compact", ",": "int", ".1%": "pct:1"}.get(spec, "short")


def is_date(ctype: str) -> bool:
    return bool(re.match(r"(DATE|TIMESTAMP)", ctype or "", re.I))


NUMBER_TYPE = re.compile(r"(TINYINT|SMALLINT|INTEGER|INT|BIGINT|HUGEINT|UTINYINT|USMALLINT|UINTEGER|UBIGINT|UHUGEINT|"
                         r"FLOAT|REAL|DOUBLE|DECIMAL|NUMERIC)", re.I)


def plan_data(it: dict, table, cols: dict, types: dict, manual=None, only=None) -> dict:
    """What data.py does: {code, how, manual: [...], headline, note, label_fill}. A shape the helpers cannot make gets MANUAL.
    only: {column: value} the rows always keep (--only), written as only={...}."""
    keep = f", only={json.dumps(only, ensure_ascii=False)}" if only else ""
    keys = {s["key"]: s for s in it["slots"]}
    need = [s["key"] for s in it["slots"] if s["count"] in ("one", "one or more") and s["kind"] != "figure"]
    label, value = cols.get("label", []), cols.get("value", [])
    out = {"manual": list(manual or []), "headline": "", "note": [], "label_fill": None}
    if not table:
        out["manual"].append("no --table given: write the query that returns the rows (see pylib/dash.py)")
    elif "label" in keys and "value" in keys and len(label) == 1 and len(value) == 1:
        lab, val = label[0], value[0]
        month = is_date(types.get(lab, ""))
        call = (f'count_by(db, "{table}", by="{lab}", name="rows", filters=filters{keep}{", month=True" if month else ""})' if val == "rows"
                else f'sum_by(db, "{table}", by="{lab}", value="{val}", filters=filters{keep}{", month=True" if month else ""})')
        f = word_format("," if val == "rows" else guess_format([val], [])[0])
        if month:
            out["code"] = (f"from pylib.dash import {'count_by' if val == 'rows' else 'sum_by'}, extremes\n\n\n"
                           f"def run(db, filters):\n    rows = {call}\n    figures = extremes(rows, \"{lab}\", \"{val}\")\n"
                           f"    last = rows[-1] if rows else {{}}\n"
                           f"    figures.update(latest=last.get(\"{val}\"), latest_label=last.get(\"{lab}\"))\n"
                           f"    return {{\"rows\": rows, \"figures\": figures}}\n")
            out["headline"] = f"{pretty(val)} was highest in {{largest_label|month}}, at {{largest|{f}}}"
            out["note"] = [f"{{latest_label|month}}: {{latest|{f}}}."]
            out["how"] = f"{call.split('(')[0]} by month of {lab}"
        else:
            out["code"] = (f"from pylib.dash import {'count_by' if val == 'rows' else 'sum_by'}, extremes\n\n\n"
                           f"def run(db, filters):\n    rows = {call}\n"
                           f"    return {{\"rows\": rows, \"figures\": extremes(rows, \"{lab}\", \"{val}\")}}\n")
            out["headline"] = f"{{largest_label|name}} is largest, with {{largest|{f}}} ({{largest_share|pct:0}} of the total)"
            out["note"] = [f"{{smallest_label|name}} is smallest, with {{smallest|{f}}}."]
            out["how"] = f"{call.split('(')[0]} of {val} by {lab}"
    elif "value" in keys and len(value) == 1 and not label and it["kind"] in ("hero", "text"):
        val = value[0]
        f = word_format("," if val == "rows" else guess_format([val], [])[0])
        measure = "count(*)" if val == "rows" else f'coalesce(sum("{val}"), 0)'
        lab_line = f'"label": "{pretty(val)}", ' if "label" in keys else ""
        out["code"] = ("from pylib.dash import columns, one, where\n\n\n"
                       f"def run(db, filters):\n    w, params = where(filters, columns(db, \"{table}\"){keep})\n"
                       f"    f = one(db, f'SELECT {measure} AS \"{val}\" FROM \"{table}\" {{w}}', params)\n"
                       f"    rows = [{{{lab_line}\"{val}\": f.get(\"{val}\")}}]\n"
                       f"    return {{\"rows\": rows, \"figures\": {{\"total\": f.get(\"{val}\")}}}}\n")
        out["headline"] = f"{pretty(val)} totals {{total|{f}}}"
        out["how"] = f"one row: {'rows counted' if val == 'rows' else f'{val} summed'}"
        if "label" in keys:
            out["label_fill"] = "label"
    else:
        given = ", ".join(f"{k}={','.join(v)}" for k, v in cols.items()) or "none"
        out["manual"].append(f"the helpers make rows for a label and one value (a chart or table: --slot label=<column> "
                             f"--slot value=<column>) or one total (one total: give only --slot value=<column>); "
                             f"slots given: {given}. Else write the query (pylib/dash.py: where, rows, one)")
        if only:
            out["manual"].append(f"keep only these rows: pass only={json.dumps(only, ensure_ascii=False)} to where(filters, "
                                 f"columns(db, \"{table}\"), only=...)")
    if "code" in out:
        filled = set(cols) | ({"label"} if out["label_fill"] else set())
        for k in need:
            if k not in filled:
                out["manual"].append(f"{k}: the rows need a {'number' if keys[k]['kind'] == 'number' else 'text'} column for this slot")
        if it.get("recipe"):
            out["manual"].append(f"recipe: work out {it['recipe']}")
    if out["manual"]:
        lines = [f"# MANUAL: {m}" for m in out["manual"]]
        want = ", ".join(s["key"] for s in it["slots"] if s["kind"] != "figure") or "the columns the visual's header names"
        if "code" in out:
            head, _, rest = out["code"].partition("\n\n\n")
            out["code"] = head + "\n\n" + "\n".join(lines) + "\n\n\n" + rest
        else:
            out["code"] = ("from pylib.dash import columns, one, rows, where  # noqa: F401\n\n"
                           + "\n".join(lines) + "\n\n\n"
                           f"def run(db, filters):\n    # rows: one dict per row, with columns for {want}\n"
                           "    return {\"rows\": [], \"figures\": {}}\n")
            out["how"] = "a MANUAL line (no helper fits)"
    return out


def run_section(sid: str):
    """The section's rows and figures with no filter set, or (None, None, why)."""
    db, why = open_db()
    if db is None:
        return None, None, why
    import importlib.util
    sys.path.insert(0, str(ROOT))
    try:
        spec = importlib.util.spec_from_file_location(f"section_{sid}", SECTIONS / sid / "data.py")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        out = mod.run(db, {}) or {}
        return as_plain_rows(out.get("rows")) or [], dict(out.get("figures") or {}), ""
    except Exception as e:   # noqa: BLE001 - said, not raised: the files stay for the user to fix
        from pylib.dash import plain_error
        return None, None, plain_error(e, f"sections/{sid}/data.py")
    finally:
        db.close()


# ------------------------------------------------------------------ new-section

def parse_slots(given) -> dict:
    out = {}
    for s in given or []:
        k, eq, v = str(s).partition("=")
        names = [c.strip() for c in v.split(",") if c.strip()]
        if not eq or not k.strip() or not names:
            raise Stop(f"--slot {s}: write SLOT=COLUMN (several columns: SLOT=a,b)")
        out[k.strip().replace("-", "_")] = names
    return out


def new_section(a) -> int:
    if not a.rest:
        raise Stop("use: python run.py new-section <name> --use <library id> --tab <tab id> [--table T --slot SLOT=COLUMN ...]")
    name = re.sub(r"^s\d+_", "", re.sub(r"[^a-z0-9]+", "_", a.rest[0].lower()).strip("_"))
    if not re.fullmatch(r"[a-z][a-z0-9_]*", name):
        raise Stop(f'"{a.rest[0]}" is not a usable name (letters, numbers, _; e.g. paid_by_month)')
    if bool(a.use) == bool(a.own):
        raise Stop("say what to copy: --use <library id> (CT-34, TB-09, HC-15 ...) or --own chart|html for a blank one")
    if a.own and a.own not in OWN:
        raise Stop("--own takes chart or html")
    m = read_map()
    tabs = m.get("tabs") or []
    if not a.files_only:
        ids = [t["id"] for t in tabs]
        if not a.tab:
            raise Stop(f"--tab <tab id> is needed (tabs: {', '.join(ids) or 'none'}); --files-only leaves page-map.json alone")
        if a.tab not in ids:
            raise Stop(f'no tab "{a.tab}" in page-map.json (tabs: {", ".join(ids) or "none"})')
    if any(f.split("_", 1)[1] == name for f in section_folders()):
        raise Stop(f"a section named {name} is already there: {next(f for f in section_folders() if f.split('_', 1)[1] == name)}")
    lib = find_library(a.library)
    own = bool(a.own)
    it = visual_item(lib, need_id(OWN[a.own] if own else a.use, "new-section <name> --use CT-34 --tab <tab id>"))
    cols = parse_slots(a.slot)
    unknown = [k for k in cols if k not in {s["key"] for s in it["slots"]}]
    if unknown:
        raise Stop(f"{unknown[0]} is not a slot of {it['id']} (its slots: {', '.join(s['key'] for s in it['slots']) or 'none'})")
    for s in it["slots"]:
        if s["key"] in cols and s["count"] not in ("one or more", "any") and len(cols[s["key"]]) > 1:
            raise Stop(f"{s['key']} takes one column; give one (--slot {s['key']}=<column>)")
    only = {}
    for kv in a.only or []:
        k, eq, v = str(kv).partition("=")
        if not eq or not k.strip():
            raise Stop(f"--only {kv}: write COLUMN=VALUE (e.g. --only status=paid)")
        only[k.strip()] = v.strip()
    types, notes, counted, extra = {}, [], None, []
    if a.table:
        db, why = open_db()
        if db is None:
            notes.append(f"columns not checked: {why}")
        else:
            try:
                types = table_columns(db, a.table)
                if not types:
                    raise Stop(f'no table "{a.table}" in data/app.duckdb (tables: {", ".join(table_names(db)) or "none"}); '
                               "load.py's TABLES names them")
                if own and not cols:   # a blank section: a text column with few values, and the first number column
                    texts = [c for c, t in types.items() if re.match(r"(VARCHAR|TEXT)", t, re.I)
                             and db.execute(f'SELECT count(DISTINCT "{c}") FROM "{a.table}"').fetchone()[0] <= 30]
                    nums = [c for c, t in types.items() if re.match(r"(DOUBLE|DECIMAL|FLOAT|REAL|BIGINT|INTEGER|HUGEINT|SMALLINT)", t, re.I)]
                    if texts:
                        cols["label"] = [texts[0]]
                    nums = [c for c in nums if MONEY.search(c)] + [c for c in nums if not MONEY.search(c)]   # a money column first
                    cols["value"] = [nums[0]] if nums else ["rows"]
                vc = cols.get("value", [])
                if len(vc) == 1 and vc[0] in types and not NUMBER_TYPE.match(types[vc[0]]):   # a text value: counted, not summed
                    n_all, n_vals, n_distinct = db.execute(
                        f'SELECT count(*), count("{vc[0]}"), count(DISTINCT "{vc[0]}") FROM "{a.table}"').fetchone()
                    counted = (vc[0], types[vc[0]], n_all, n_vals, n_distinct)
            finally:
                db.close()
            for k, v in cols.items():
                bad = [c for c in v if c != "rows" and c not in types]
                if bad:
                    raise Stop(f'column "{bad[0]}" is not in {a.table} (its columns: {", ".join(types)})')
            for k, v in list(only.items()):
                if k not in types:
                    raise Stop(f'--only {k}={v}: no column "{k}" in {a.table} (its columns: {", ".join(types)})')
                if NUMBER_TYPE.match(types[k]) and re.fullmatch(r"-?\d+(\.\d+)?", v):
                    only[k] = float(v) if "." in v else int(v)
    elif only:
        raise Stop("--only needs --table (the rows it keeps come from that table)")
    elif cols:
        notes.append("no --table: data.py gets a MANUAL line; the slots fill only the visual's header")

    if counted:
        col, ctype, n_all, n_vals, n_distinct = counted
        cols["value"] = ["rows"]
        kind = "date" if is_date(ctype) else "text"
        per = f" per {cols['label'][0]}" if cols.get("label") else ""
        notes.append(f"value: {col} is a {kind} column ({ctype}), so data.py counts rows{per} (count_by) instead of summing it; "
                     "the visual's value column is rows")
        if n_distinct < n_all:
            extra.append(f"{col} repeats ({n_all:,} rows, {n_distinct:,} different values"
                         + (f", {n_all - n_vals:,} empty" if n_vals < n_all else "") + f"): the count is of rows, not of {col} "
                         f'values; to count each {col} once, write count(DISTINCT "{col}") (pylib/dash.py: rows, where)')
    n = max([int(re.match(r"s(\d+)_", f).group(1)) for f in section_folders()] + [0]) + 1
    sid = f"s{n}_{name}"
    plan = plan_data(it, a.table, cols, types, extra, only)
    if only and "code" in plan and "only=" not in plan["code"]:
        plan["manual"].append(f"--only {', '.join(f'{k}={v}' for k, v in only.items())}: add only={json.dumps(only)} to the query "
                              "(where(filters, columns(db, table), only={...}))")
    vcols = dict(cols)
    if plan["label_fill"]:
        vcols["label"] = [plan["label_fill"]]
    folder = SECTIONS / sid
    folder.mkdir(parents=True)
    head = f"# {it['name'].replace('-', ' ').capitalize()} ({it['id']}) for {name.replace('_', ' ')}: {plan['how']}.\n"
    (folder / "data.py").write_text(head + plan["code"], encoding="utf-8")
    settings = {"headline": plan["headline"] or pretty(name), "note": plan["note"], "basis": "", "kind": it["kind"]}
    (folder / "settings.json").write_text(json.dumps(settings, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    rows, figures, why = run_section(sid) if a.table else (None, None, "")
    text, manual, info = fill_visual(it, sid, vcols, rows or [], lib, own)
    (folder / "visual.js").write_text(text, encoding="utf-8")
    words_left = sample_spots(text, library_samples(lib, it["id"]))   # the library's sample words still in the copy
    if words_left:   # recorded in the header, so check finds them with no library at hand
        tl = text.split("\n")
        at = next((n for n, ln in enumerate(tl) if not ln.startswith("//")), len(tl))
        tl.insert(at, SAMPLE_LINE + " | ".join(json.dumps(w, ensure_ascii=False) for _, w in words_left))
        text = "\n".join(tl)
        (folder / "visual.js").write_text(text, encoding="utf-8")
        words_left = [(n + 1, w) for n, w in words_left]
    empty_figures = [s["key"] for s in it["slots"] if s["count"] == "figure" and s["key"] not in vcols]
    if "rows" in vcols.get("value", []) and re.search(r"h\.title\(", text):
        words_left.append(("value", 'the value column "rows", shown as the heading "Rows": name the count for the reader '
                           'in data.py (count_by(..., name="claim_lines")) and in the value line'))
    if rows is not None and plan["headline"]:   # the headline's format word follows the guessed format
        spec = re.search(r'^const format\s*=\s*"([^"]*)"', text, re.M)
        if spec:
            fw = word_format(spec.group(1))
            for k in ("headline",):
                settings[k] = re.sub(r"\{(largest|smallest|latest|total)\|(compact|int|pct:1|short)\}", rf"{{\1|{fw}}}", settings[k])
            settings["note"] = [re.sub(r"\{(largest|smallest|latest|total)\|(compact|int|pct:1|short)\}", rf"{{\1|{fw}}}", x)
                                for x in settings["note"]]
            (folder / "settings.json").write_text(json.dumps(settings, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if not a.files_only:
        m = read_map()
        tab = next(t for t in m["tabs"] if t["id"] == a.tab)
        tab.setdefault("sections", []).append(sid)
        write_map(m)
    standard = record_standard_cards(lib)

    print(f"{sid}: sections/{sid}/visual.js, settings.json and data.py ({it['id']} {it['name']}"
          + (f", last on tab {a.tab})" if not a.files_only else ", not listed in page-map.json)"))
    print(f"  data.py: {plan['how']}")
    if rows is not None:
        print(f"  its rows with no filter set: {len(rows)}, columns {', '.join(rows[0]) if rows else 'none'}; "
              f"figures: {', '.join(figures) or 'none'}")
    elif why:
        print(f"  check: rows not run: {why}")
    print("Its visual's header (sections/%s/visual.js):" % sid)
    for ln in text.split("\n"):
        if ln.startswith("export "):
            break
        if ln.strip():
            print(f"  {ln}")
    print("Words to write (settings.json):")
    print(f"  headline: {settings['headline']}" + ("" if plan["headline"] else "  (a placeholder: make it the finding, built from figures)"))
    for ln in settings["note"]:
        print(f"  note: - {ln}")
    print("  basis: what data, what period, what was left out (one line)")
    print("  column words: the visual shows h.title(<column>) (\"paid_amount\" as \"Paid amount\"); write the reader's words in visual.js where they differ")
    for s in standard:
        print(f"  card frame: {s}: that card stays in the standard card (page-map.json card_frames)")
    for x in notes:
        print(f"note: {x}")
    for x in info:
        print(f"info: {x}")
    if "by month" in plan.get("how", "") and it["kind"] == "chart":
        print('info: the rows hold months as 2024-10; to show them as "Oct 24", add formatter: h.fmt("month") to the '
              "x-axis axisLabel in visual.js (many months in a narrow card: also interval: <every Nth label>, about 6 shown)")
    if only:
        print(f"  only: data.py keeps only the rows with {', '.join(f'{k} = {v}' for k, v in only.items())} (only={json.dumps(only)})")
    for x in manual:
        print(f"MANUAL: {x} - edit sections/{sid}/visual.js (the const's line) and give the rows that column in data.py")
    for n, w in words_left:
        if n == "value":
            print(f"MANUAL: sections/{sid}/visual.js: {w}")
        else:
            print(f'MANUAL: sections/{sid}/visual.js line {n}: the library\'s sample words "{cut(w, 90)}": write your own '
                  "(check warns until they are gone)")
    if empty_figures and it["kind"] in ("text", "hero"):
        print(f"MANUAL: sections/{sid}/visual.js: {len(empty_figures)} figure slot(s) with no column ({', '.join(empty_figures)}): "
              "give each a column of the rows (const figure = \"<column>\";) or delete the ones your words do not use, with their markup")
    for x in plan["manual"]:
        print(f"MANUAL: {x} - edit sections/{sid}/data.py")
    if a.files_only:
        print(f"  page-map.json not touched: list {sid} in a tab's \"sections\"")
    if not a.files_only:
        print("Next: python server.py and open the page")
    return 0


# ------------------------------------------------------------------ show, swap, reword

def header_consts(text: str) -> dict:
    """{const name: value} of a visual's header: its const lines before the first export."""
    out = {}
    for ln in text.replace("\r\n", "\n").split("\n"):
        if ln.startswith("export "):
            break
        m = CONST_LINE.match(ln)
        if m:
            try:
                out[m.group(2)] = json.loads(m.group(3))
            except ValueError:
                pass
    return out


def cut(s: str, n: int) -> str:
    s = " ".join(str(s or "").split())
    return s if len(s) <= n else s[:n - 3] + "..."


SLOT_NEED = {"one": "required, one column", "one or more": "required, one or more columns",
             "optional": "optional, one column", "any": "optional, any number of columns"}
TIME_SLOT = re.compile(r"period|month|quarter|year|date|week|day")


def show_cmd(a) -> int:
    iid = need_id(a.rest[0] if len(a.rest) == 1 else (a.use or ""), "show CT-34 (ids: the library's support/index/ pages)")
    it = visual_item(find_library(a.library), iid)
    print(f"{it['id']} {it['name']} ({it.get('type', '?')}): a section of kind {it['kind']}")
    if it.get("purpose"):
        print(f"  {cut(re.sub(r'^Use (it )?(for|to) ', 'For: ', it['purpose']), 150)}")
    slots = it["slots"]
    pad = max([6] + [len(s["name"]) for s in slots]) + 2
    figure = lambda s: s["count"] == "figure" or s["kind"] == "figure"  # noqa: E731
    if not slots:
        print("Slots: none (its data is in its own script)")
    else:
        print("Slots its visual names (each a const in sections/sN_<name>/visual.js; new-section --slot sets it):")
        for s in slots:
            what = ("one figure: a column of data.py's rows, its first value used" if figure(s) else SLOT_NEED.get(s["count"], s["count"]))
            print(f"  {s['name']:<{pad}}{'number' if s['kind'] == 'figure' else s['kind']}, {what}")
    if it.get("recipe"):
        print(f"Recipe (work it out in data.py): {cut(it['recipe'], 200)}")
    db, why = open_db()
    if db is None:
        print(f"Columns that fit: not worked out ({why})")
        return 0
    try:
        tables = {}
        for t in table_names(db):
            cols = {}
            for c, ty in table_columns(db, t).items():
                kind = "date" if is_date(ty) else "number" if NUMBER_TYPE.match(ty) else "text"
                cols[c] = (kind, db.execute(f'SELECT count(DISTINCT "{c}") FROM "{t}"').fetchone()[0] if kind == "text" else None)
            tables[t] = cols
    finally:
        db.close()
    if not tables:
        print("No tables loaded yet: name the input files in load.py, python load.py, then show again for columns.")
        return 0
    table, cols = next(iter(tables.items()))
    others = list(tables)[1:]
    texts = sorted([c for c, (k, _) in cols.items() if k == "text"], key=lambda c: cols[c][1] + (100000 if cols[c][1] > 200 else 0))
    dates = [c for c, (k, _) in cols.items() if k == "date"]
    nums = [c for c, (k, _) in cols.items() if k == "number"]
    nums = [c for c in nums if MONEY.search(c)] + [c for c in nums if not MONEY.search(c)]   # a money column first
    label = lambda c: f"{c} ({cols[c][1]:,} values)" if cols[c][0] == "text" else f"{c} (date, grouped by month)"  # noqa: E731
    print(f"Columns that fit, from table {table}" + (f" (other tables: {', '.join(others)}; python run.py status lists theirs)" if others else "") + ":")
    for s in slots:
        if s["kind"] == "text" and not figure(s):
            order = dates + texts if TIME_SLOT.search(s["name"]) else texts + dates
            fit = [label(c) for c in order]
        else:
            fit = nums + (["rows (counts rows)"] if s["kind"] == "number" and not figure(s) else [])
        print(f"  {s['name']:<{pad}}{cut(', '.join(fit) or '(none)', 110)}")
    good = next((c for c in texts if 1 < cols[c][1] <= 50), texts[0] if texts else None)
    parts, n = [], 0
    for s in slots:
        if s["count"] not in ("one", "one or more") or figure(s):
            continue
        if s["kind"] == "text":
            parts.append(f"--slot {s['key']}=" + ((dates[0] if TIME_SLOT.search(s["name"]) and dates else None) or good or "<text column>"))
        else:
            parts.append(f"--slot {s['key']}={nums[n] if n < len(nums) else nums[0] if nums else 'rows'}")
            n += 1
    if it["kind"] in ("hero", "text") and not parts and "value" in {s["key"] for s in slots}:
        parts.append(f"--slot value={nums[0] if nums else 'rows'}")
    m = read_map()
    tab = next((t["id"] for t in m.get("tabs") or []), "main")
    print("Copy (change the name and columns as needed; optional slots are left out):")
    print(f"  python run.py new-section {re.sub(r'[^a-z0-9]+', '_', it['name'].lower())} --use {it['id']} --tab {tab} --table {table}"
          + "".join(f" {p}" for p in parts))
    figs = [s["name"] for s in slots if figure(s)]
    if figs:
        print(f"  {', '.join(figs)}: a column data.py's rows carry, its first value used; write it in data.py, then set the const "
              "in visual.js")
    return 0


def swap_cmd(a) -> int:
    use = "swap <section> --use <library id> [--slot SLOT=COLUMN ...]"
    if not a.rest or len(a.rest) > (1 if a.use else 2):
        raise Stop(f"use: python run.py {use}")
    sid = section_of(a.rest[0])
    folder = SECTIONS / sid
    vf, old = folder / "visual.js", folder / "visual.old.txt"
    if not vf.is_file():
        raise Stop(f"sections/{sid}/visual.js is not there: nothing to swap")
    if old.exists():
        raise Stop(f"sections/{sid}/visual.old.txt is still there (the visual before an earlier swap); redo its hand edits in "
                   "visual.js, delete it, then swap")
    lib = find_library(a.library)
    it = visual_item(lib, need_id(a.use or (a.rest[1] if len(a.rest) > 1 else ""), use))
    before = vf.read_text(encoding="utf-8").replace("\r\n", "\n")
    old_slots, old_cols = visual_columns(before)
    old_consts = header_consts(before)
    hit = ID_RE.search(before.split("\n", 1)[0])
    old_id = hit.group(0) if hit else "an own visual"
    keys = {s["key"]: s for s in it["slots"]}
    given = parse_slots(a.slot)
    unknown = [k for k in given if k not in keys]
    if unknown:
        raise Stop(f"{unknown[0]} is not a slot of {it['id']} (its slots: {', '.join(keys) or 'none'})")
    for k, v in given.items():
        if keys[k]["count"] not in ("one or more", "any") and len(v) > 1:
            raise Stop(f"{k} takes one column; give one (--slot {k}=<column>)")
    # each new slot: --slot, else the old slot of the same name, else (a required one) an unused old slot of the same kind
    cols, carried, by_kind, notes = dict(given), [], [], []
    old_kind = {s["key"]: s["kind"] for s in old_slots}
    for k in keys:
        if k not in cols and old_cols.get(k):
            cols[k] = old_cols[k]
            carried.append(k)
    used = set(carried)
    for k, s in keys.items():
        if k in cols or s["count"] not in ("one", "one or more") or s["kind"] == "figure":
            continue
        o = next((o for o in old_cols if o not in used and o not in keys and old_cols[o] and old_kind.get(o) == s["kind"]), None)
        if o:
            cols[k] = old_cols[o]
            used.add(o)
            by_kind.append(f"{k}={','.join(old_cols[o])} (the old {o}, also {s['kind']})")
    for k in carried + [x.split("=", 1)[0] for x in by_kind]:
        if keys[k]["count"] not in ("one or more", "any") and len(cols[k]) > 1:
            notes.append(f"{k} takes one column: kept {cols[k][0]}, left out {', '.join(cols[k][1:])}")
            cols[k] = cols[k][:1]
    rows, figures, why = run_section(sid)
    if rows:
        have = set(k for r in rows for k in r)
        for k, v in cols.items():
            for c in v:
                if c not in have:
                    notes.append(f"{k}={c}: the section's rows have no column {c} (they have: {', '.join(sorted(have))}); data.py must return it")
    text, manual, info = fill_visual(it, sid, cols, rows or [], lib, False)
    lines, kept = text.split("\n"), []
    for n, ln in enumerate(lines):   # a carried slot keeps its format
        if ln.startswith("export "):
            break
        m = CONST_LINE.match(ln)
        name = m.group(2) if m else ""
        if not (name == "format" or name.endswith("_format")) or name not in old_consts:
            continue
        slot = format_slot(name, it["slots"])
        if slot in carried and format_slot(name, old_slots) == slot:
            lines[n] = m.group(1) + lit(old_consts[name]) + ";" + (m.group(5) or "")
            kept.append(f"{name}={lit(old_consts[name])}")
            info = [x for x in info if not x.startswith(f"{name}:")]
    text = "\n".join(lines)
    old.write_text(before, encoding="utf-8")
    vf.write_text(text, encoding="utf-8")
    sf = folder / "settings.json"
    kind_note = ""
    try:
        st = json.loads(sf.read_text(encoding="utf-8")) if sf.is_file() else None
    except ValueError:
        st = None
    if isinstance(st, dict) and st.get("kind", "chart") != it["kind"]:
        was = st.get("kind", "chart")
        st["kind"] = it["kind"]
        sf.write_text(json.dumps(st, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        kind_note = f'settings.json "kind" is now "{it["kind"]}" (was "{was}"); its words are unchanged'
    standard = record_standard_cards(lib)
    print(f"swap: {sid}: sections/{sid}/visual.js is now {it['id']} {it['name']} (was {old_id}); the old script is kept as "
          f"sections/{sid}/visual.old.txt. settings.json words and data.py are unchanged.")
    print("  carried: " + (", ".join([f"{k}={','.join(cols[k])}" for k in carried if k not in given] + by_kind + kept) or "nothing"))
    print("Its header:")
    for ln in text.split("\n"):
        if ln.startswith("export "):
            break
        if ln.startswith(("const ", "// data:")):
            print(f"  {ln}")
    if kind_note:
        print(f"note: {kind_note}")
    for x in notes:
        print(f"note: {x}")
    for x in info:
        print(f"info: {x}")
    for s in standard:
        print(f"card frame: {s}: that card stays in the standard card (page-map.json card_frames)")
    if rows is None:
        print(f"info: the section's rows did not run ({why}), so no column was checked")
    for x in manual:
        print(f"MANUAL: {x} - edit sections/{sid}/visual.js (the const's line) and give the rows that column in data.py")
    print("Next: redo any hand edits from visual.old.txt in visual.js, delete visual.old.txt, python run.py check.")
    return 0


RATIO_FORMATS = ("pct", "pts", "change", "direction", "signed")


def plain_number(v: float) -> str:
    return f"{v:,.0f}" if abs(v) >= 1000 else f"{v:g}"


def ratio_problem(inner: str, metric: str, figures: dict):
    """{x|pct} and the like take a ratio; a figure over 2 is most likely already in percent. -> a line, or None."""
    fmt = inner.partition("|")[2].split(":", 1)[0].strip()
    v = number(figures.get(metric))
    if fmt in RATIO_FORMATS and v is not None and abs(v) > 2:
        return (f'{{{inner}}}: "{fmt}" takes a ratio (0.066 shows 6.6%) and "{metric}" is {plain_number(v)}; return the ratio from data.py '
                f"(divide by 100), or write {{{metric}|num:1}}% for a value already in percent")
    return None


def reword_cmd(a) -> int:
    use = 'reword <section> [--headline "..."] [--note "first line | second"] [--basis "..."]'
    if len(a.rest) != 1:
        raise Stop(f"use: python run.py {use}")
    sid = section_of(a.rest[0])
    in_script = [o for o, v in (("--name", a.name), ("--format", a.format), ("--caption", a.caption), ("--x-axis", a.x_axis),
                                ("--y-axis", a.y_axis)) if v is not None]
    if in_script:
        raise Stop(f"{', '.join(in_script)}: edit sections/{sid}/visual.js instead (column words: h.title(c) or your own text; "
                   "formats: its format consts; axis names: its chart option)")
    if a.description is not None:
        raise Stop("--description: a plain section has no description (settings.json holds headline, note, basis)")
    if a.headline is not None and a.title is not None:
        raise Stop("--headline and --title are the same words: give one")
    headline = a.headline if a.headline is not None else a.title
    if headline is None and a.note is None and a.basis is None:
        raise Stop(f"say what to set: python run.py {use}")
    sf = SECTIONS / sid / "settings.json"
    try:
        st = json.loads(sf.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise Stop(f"sections/{sid}/settings.json could not be read ({e}); fix it by hand first")
    if not isinstance(st, dict):
        raise Stop(f"sections/{sid}/settings.json must be one JSON object {{...}}")
    new, changed = dict(st), []
    if headline is not None:
        if not headline.strip():
            raise Stop("--headline: give the words (a section always has a headline)")
        new["headline"] = headline.strip()
        changed.append("headline")
    if a.note is not None:
        new["note"] = [re.sub(r"^-\s+", "", x.strip()) for x in re.split(r"\s+\|\s+", a.note) if x.strip()]
        changed.append("note")
    if a.basis is not None:
        new["basis"] = a.basis.strip()
        changed.append("basis")
    live = ([("headline", new["headline"])] if headline is not None else []) + [("note", x) for x in (new["note"] if a.note is not None else [])] \
        + ([("basis", new["basis"])] if a.basis is not None else [])
    rows, figures, why = run_section(sid)
    checks = []
    for key, line in live:
        for r in REF_RE.finditer(line):
            inner = r.group(1)
            metric, bar, fmt = inner.partition("|")
            f0 = fmt.split(":", 1)[0].strip()
            if not bar or not f0:
                raise Stop(f'"{{{inner}}}" in "{line}" has no format: write {{name|format}}, e.g. {{total|compact}}')
            if not format_ok(f0):
                raise Stop(f'"{{{inner}}}" in "{line}": unknown format "{f0}" (word formats: {", ".join(WORD_FORMATS)})')
            if figures is not None and metric.strip() not in figures:
                raise Stop(f'"{{{inner}}}" in "{line}": no figure "{metric.strip()}" (data.py returns: {", ".join(figures) or "none"})')
            if figures is not None and (p := ratio_problem(inner, metric.strip(), figures)):
                checks.append(p)
    if new == st:
        print(f"reword: {sid} already reads that way; nothing to change")
        return 0
    sf.write_text(json.dumps(new, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"reword: {sid} (sections/{sid}/settings.json): {', '.join(changed)} changed")
    for key, line in live:
        print(f"  {key}: {line}")
    if a.note is not None and not new["note"]:
        print("  note: (none)")
    for c in checks:
        print(f"  check: {c}")
    if figures is None and any(REF_RE.search(x) for _, x in live):
        print(f"  check: the figures in the words were not checked ({why}); run python run.py check")
    return 0


# ------------------------------------------------------------------ new-filter and control

def control_by_kind(lib: Path, kind: str):
    for folder in sorted((lib / "items" / "controls").glob("CL-*")):
        meta = item_meta(folder)
        if folder.is_dir() and meta.get("kind") == kind:
            return folder, meta
    raise Stop(f"no library control draws a {kind} filter (items/controls)")


def copy_kind(folder: Path, kind: str, again: bool) -> bool:
    """controls/<kind>.js copied from the library once; False when it is already there."""
    dest = ROOT / "controls" / f"{kind}.js"
    if dest.exists() and not again:
        return False
    src = folder / "control.js"
    if not src.is_file():
        raise Stop(f"{folder.name} has no control.js in the library")
    copy_keeping(dest, src.read_text(encoding="utf-8"))
    return True


FILTER_KINDS = ("dropdown", "multi-select", "date-range", "search", "toggle", "period", "range")
KIND_CONTROL = {"period": "CL-02"}   # a kind whose library control's item.md names another kind (CL-02: switch)
GRAINS = {"m": "m", "month": "m", "q": "q", "quarter": "q", "y": "y", "year": "y"}


def base_kind(kind) -> str:
    """A filter line's kind without a copy's number: "dropdown-2" -> "dropdown"."""
    return re.sub(r"-\d+$", "", str(kind or "dropdown"))


def kind_control(lib: Path, kind: str):
    """(folder, item.md) of the library control that draws this filter kind."""
    if kind in KIND_CONTROL:
        return piece(lib, KIND_CONTROL[kind], "control")
    return control_by_kind(lib, kind)


def split_list(v) -> list:
    return [x.strip() for x in str(v or "").split(",") if x.strip()]


def grain_users() -> list:
    """Sections whose data.py follows a period filter: month=True in a helper call, or grain(filters)."""
    out = []
    for sid in section_folders():
        f = SECTIONS / sid / "data.py"
        t = f.read_text(encoding="utf-8") if f.is_file() else ""
        if re.search(r"month\s*=\s*True|\bgrain\s*\(", t):
            out.append(sid)
    return out


def new_filter(a) -> int:
    use = ("use: python run.py new-filter <name> --column C --kind dropdown|multi-select|date-range|search|toggle|range "
           "[--label \"...\"] [--place dashboard|tab:<id>|section:<id>] [--step N]; --kind period [--options month,quarter,year] "
           "[--default month]; --reloads --choices a,b,c [--default a]")
    if not a.rest:
        raise Stop(use)
    name = re.sub(r"[^a-z0-9]+", "_", a.rest[0].lower()).strip("_")
    if not re.fullmatch(r"[a-z][a-z0-9_]*", name):
        raise Stop(f'"{a.rest[0]}" is not a usable name (letters, numbers, _; e.g. claim_type)')
    kind = a.kind or "dropdown"
    if kind not in FILTER_KINDS:
        raise Stop(f"--kind {kind}: one of {', '.join(FILTER_KINDS)}")
    slow = bool(a.reloads)
    if slow and kind in ("period", "range", "date-range", "search", "toggle", "multi-select"):
        raise Stop(f"--reloads: a slow filter is one value from a list (--kind dropdown, the default), not a {kind}")
    if (slow or kind == "period") and a.column:
        raise Stop("--column: " + ("a slow filter has no column: load.py gets its value (--set name=value)" if slow else
                                   "a period filter has no column: it sets the grain of every section grouped by month"))
    if not slow and kind != "period" and not a.column:
        raise Stop("--column <col> is needed (python run.py status lists the tables and their columns)")
    for opt, val, ok in (("--choices", a.choices, slow), ("--options", a.options, kind == "period"),
                         ("--step", a.step, kind == "range"), ("--default", a.default, slow or kind == "period")):
        if val is not None and not ok:
            raise Stop(f"{opt} goes with " + {"--choices": "--reloads", "--options": "--kind period", "--step": "--kind range",
                                              "--default": "--kind period or --reloads"}[opt])
    place = a.place or "dashboard"
    m = read_map()
    filters = m.get("filters", [])
    if isinstance(filters, dict):
        if filters:
            raise Stop('page-map.json "filters" is the older form {"<name>": "<place>"}: write each as a line '
                       '{"name", "label", "kind", "column", "place"} first')
        filters = []
    if not isinstance(filters, list):
        raise Stop('page-map.json "filters" is a list: [{"name": "claim_type", "label": "Claim type", "kind": "dropdown", '
                   '"column": "claim_type", "place": "dashboard"}]')
    if any(isinstance(f, dict) and f.get("name") == name for f in filters):
        raise Stop(f"a filter named {name} is already in page-map.json; edit its line")
    tab_ids = [t["id"] for t in m.get("tabs") or []]
    if place.startswith("tab:"):
        if place[4:] not in tab_ids:
            raise Stop(f'no tab "{place[4:]}" (tabs: {", ".join(tab_ids) or "none"})')
    elif place.startswith("section:"):
        if place[8:] not in section_folders():
            raise Stop(f"no section {place[8:]} (sections: {', '.join(section_folders()) or 'none yet'})")
    elif place != "dashboard":
        raise Stop(f'--place {place}: "dashboard", "tab:<tab id>" or "section:<section id>"')
    line = {"name": name, "label": a.label or (a.column or name).replace("_", " ").capitalize(), "kind": kind}
    said = []
    if slow:
        choices = split_list(a.choices)
        if not choices:
            raise Stop("--choices a,b,c: the values load.py can be run with (--reloads needs them)")
        default = a.default if a.default is not None else choices[0]
        if default not in choices:
            raise Stop(f'--default {default} is not one of --choices ({", ".join(choices)})')
        line.update(reloads=True, choices=choices, default=default)
    elif kind == "period":
        if any(isinstance(f, dict) and base_kind(f.get("kind")) == "period" for f in filters):
            raise Stop("a period filter is already in page-map.json; a page has one time grain (grain() reads the first)")
        given = split_list(a.options) or ["m", "q", "y"]
        bad = [g for g in given if g.lower() not in GRAINS]
        if bad:
            raise Stop(f"--options {', '.join(bad)}: the grains are month, quarter, year (or m, q, y)")
        options = list(dict.fromkeys(GRAINS[g.lower()] for g in given))
        default = GRAINS.get(str(a.default).lower()) if a.default is not None else options[0]
        if default not in options:
            raise Stop(f"--default {a.default}: one of the options ({', '.join(options)})")
        line.update(options=options, default=default)
    else:
        if any(isinstance(f, dict) and f.get("column") == a.column and f.get("place", "dashboard") == place for f in filters):
            raise Stop(f"a filter on {a.column} at {place} is already in page-map.json")
        line["column"] = a.column
        if kind == "range" and a.step is not None:
            try:
                step = float(a.step)
            except ValueError:
                step = 0
            if step <= 0:
                raise Stop(f"--step {a.step}: a positive number (the sliders move by it)")
            line["step"] = int(step) if step == int(step) else step
    line["place"] = place
    if a.column:
        db, why = open_db()
        if db is None:
            said.append(f"note: column not checked: {why}")
        else:
            try:
                holders = {t: table_columns(db, t) for t in table_names(db)}
                holders = {t: c for t, c in holders.items() if a.column in c}
                if not holders:
                    raise Stop(f'column "{a.column}" is in no loaded table ('
                               + "; ".join(f"{t}: {', '.join(table_columns(db, t))}" for t in table_names(db)) + ")")
                if kind == "range" and not any(NUMBER_TYPE.match(c[a.column]) for c in holders.values()):
                    said.append(f"note: {a.column} is not a number column ({', '.join(sorted({c[a.column] for c in holders.values()}))}); "
                                "a range compares numbers, so rows whose value does not read as one drop out once a bound is set")
            finally:
                db.close()
    lib = find_library(a.library)
    folder, meta = kind_control(lib, kind)
    copied = copy_kind(folder, kind, False)
    filters.append(line)
    m["filters"] = filters
    write_map(m)
    lid = "-".join(folder.name.split("-")[:2])
    what = ("slow, choices " + ", ".join(line["choices"]) + f", default {line['default']}" if slow
            else f"grains {', '.join(line['options'])}, default {line['default']}" if kind == "period"
            else f"{kind} on {a.column}")
    print(f"new-filter: {name} ({what}, {place}) is a line in page-map.json filters; controls/{kind}.js "
          + (f"copied ({lid} {meta.get('name')})" if copied else "was already there"))
    if slow:
        print(f"  A change reruns python load.py --set {name}=<value> in the background (the page says Loading data); the "
              "loaded value is kept in data/loaded.json.")
        load_text = (ROOT / "load.py").read_text(encoding="utf-8") if (ROOT / "load.py").is_file() else ""
        prep = " ".join(p.read_text(encoding="utf-8") for p in sorted((ROOT / "prepare").glob("*.py"))) if (ROOT / "prepare").is_dir() else ""
        if name not in load_text and name not in prep:
            print(f"MANUAL: load.py: nothing uses {name} yet: add \"{name}\": \"{line['default']}\" to SETTINGS and use {{{name}}} "
                  f"in a TABLES path, or settings[\"{name}\"] in a prepare/<table>.py build(db, settings)")
    elif kind == "period":
        users = grain_users()
        print("  It narrows nothing: it sets the grain (month, quarter, year) of each section grouped by month "
              "(sum_by or count_by with month=True, or grain(filters) in your own query).")
        print(f"  Sections that follow it now: {', '.join(users) or 'none yet'}")
    elif kind == "range":
        print(f"  It keeps the rows whose {a.column} lies between the two bounds, in every section whose table has the column; "
              "the sliders start at the column's lowest and highest value.")
    else:
        where = (f"section {place[8:]} only" if place.startswith("section:") else
                 f"every section on tab {place[4:]} whose table has the column" if place.startswith("tab:") else
                 "every section whose table has the column")
        print(f"  It narrows {where}; a section that compares its values lists it under "
              "\"ignores\" in its settings.json.")
    for x in said:
        print(x)
    return 0


def sample_line(folder: Path, kind: str) -> dict:
    """One map line for the kind, from the item's sample.json: its sample targets written as s1_name, s2_name ..."""
    try:
        sj = json.loads((folder / "sample.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        sj = {}
    st, n = dict(sj.get("settings") or {}), [0]

    def tgt(ts):
        if not ts:
            return []
        n[0] += 1
        return [f"s{n[0]}_name"]
    if isinstance(st.get("options"), dict):
        st["options"] = {o: tgt(ts) for o, ts in st["options"].items()}
    for k in ("shows", "shows_off", "rows"):
        if k in st:
            st[k] = [f"s{i}_name" for i, _ in enumerate(st[k], 1)]
    return {"kind": kind, "label": sj.get("label") or kind, "place": "dashboard", **st}


def control_cmd(a) -> int:
    iid = need_id(a.rest[0] if len(a.rest) == 1 else "", "control CL-05 (the library's support/index/controls.md lists them)")
    folder, meta = piece(find_library(a.library), iid, "control")
    kind = meta.get("kind", "").strip()
    if not re.fullmatch(r"[a-z][a-z0-9-]*", kind):
        raise Stop(f"{iid}: its item.md has no `kind:` line, so the kind's file cannot be named: tell the library's owner")
    if copy_kind(folder, kind, bool(a.again)):
        print(f"Copied controls/{kind}.js ({iid} {meta.get('name')}): its markup, styles and script.")
    else:
        print(f"controls/{kind}.js is already there: nothing changed (--again copies it again, over your edits).")
    m = read_map()
    line = sample_line(folder, kind)
    ctl = m.get("controls", [])
    if not isinstance(ctl, list):
        raise Stop('page-map.json "controls" is a list of lines {"kind": "buttons", "label": "...", "place": "dashboard", ...}')
    ctl.append(line)
    m["controls"] = ctl
    write_map(m)
    print(f"Added a {kind} line to page-map.json controls: replace s1_name, s2_name with your section ids.")
    if meta.get("settings"):
        print(f"  keys of this kind: {meta['settings']}")
    if kind in FILTER_KINDS:
        print(f"  To filter the data by a column, use new-filter <name> --column <col> --kind {kind} instead.")
    print("  " + FRAME_NOTE["control"])
    return 0


# ------------------------------------------------------------------ theme, fonts, card frame, nav, motion

# What the frame (app.js) does not do yet; printed after the command that copies that piece.
FRAME_NOTE = {
    "control": "The frame does not wire page-map.json \"controls\" lines yet (it wires only filters): the line is kept, "
               "nothing on the page changes.",
}


def set_fonts(lib: Path, fid: str, from_theme: bool = False) -> list:
    folder, meta = piece(lib, fid, "font-set")
    names = piece_files(folder)
    if "fonts.css" not in names:
        raise Stop(f"{fid} has no fonts.css")
    done = [f for f, p in names.items() if copy_keeping(ROOT / f, p.read_text(encoding="utf-8")) != "same"]
    m = read_map()
    m["fonts"] = "fonts.css"
    if from_theme:
        m["fonts_from"] = "theme"
    else:
        m.pop("fonts_from", None)
    write_map(m)
    return [meta.get("name"), done]


def theme_cmd(a) -> int:
    tid = need_id(a.rest[0] if a.rest else "", "theme TH-02 (themes: the library's support/index/themes.md)")
    lib = find_library(a.library)
    folder, meta = piece(lib, tid, "theme")
    names = piece_files(folder)
    if "theme.css" not in names:
        raise Stop(f"{tid} has no theme.css")
    done = [f for f, p in names.items() if copy_keeping(ROOT / f, p.read_text(encoding="utf-8")) != "same"]
    old = ROOT / "theme-fonts.css"
    if "theme-fonts.css" not in names and old.is_file():
        old.replace(old.with_name("theme-fonts.css.old.txt"))
        done.append(f"theme-fonts.css ({tid} has no font; the old one kept as .old.txt)")
    set_map_line("theme", "theme.css")
    print(f"theme: {tid} {meta.get('name')} ({', '.join(done) or 'unchanged'}). The map's theme line names theme.css.")
    if "theme-fonts.css" in names:
        print("  note: theme-fonts.css (this theme's own font) is copied, but the page loads only theme.css and the fonts line")
    pair = ID_RE.search(meta.get("fonts", ""))
    if pair and not a.no_fonts:
        fid, m = pair.group(0), read_map()
        if "fonts" not in m or m.get("fonts_from") == "theme":
            fname, fdone = set_fonts(lib, fid, from_theme=True)
            print(f"fonts: {fid} {fname}, this theme's pairing ({', '.join(fdone) or 'unchanged'}). Another: python run.py fonts <FS id>; "
                  'take the "fonts" line out of page-map.json for the theme\'s own fonts, or run theme with --no-fonts.')
        else:
            print(f"fonts: kept the ones you chose; {tid} pairs with {fid} (python run.py fonts {fid}).")
    print("Reload the page to see it.")
    return 0


def fonts_cmd(a) -> int:
    fid = need_id(a.rest[0] if a.rest else "", "fonts FS-03 (font sets: the library's support/index/font-sets.md)")
    fname, done = set_fonts(find_library(a.library), fid)
    print(f"fonts: {fid} {fname} ({', '.join(done) or 'unchanged'}). The map's fonts line names fonts.css; it loads after the theme.")
    return 0


def record_standard_cards(lib: Path) -> list:
    """A section whose library item has a `frames:` line without the frame chosen for it gets "<id>": "standard" under
    card_frames (drawn without the frame); a "standard" line whose item now suits is taken out. -> lines newly standard."""
    m = read_map()

    def frame_name(f):
        p = ROOT / str(f or "")
        if not f or f == "standard" or not p.is_file():
            return None
        hit = re.search(r'\[data-card-frame="([^"]+)"\]', p.read_text(encoding="utf-8"))
        return hit.group(1) if hit else None
    own, added, changed = dict(m.get("card_frames") or {}), [], False
    for sid in section_folders():
        vf = SECTIONS / sid / "visual.js"
        first = vf.read_text(encoding="utf-8").split("\n", 1)[0] if vf.is_file() else ""
        iid = ID_RE.search(first)
        if not iid or "copied from the design library" not in first:
            continue
        files = sorted((lib / "items").glob(f"*/{iid.group(0)}-*.visual.js"))
        if not files:
            continue
        fm = re.search(r"^// frames:[ \t]*([^\n]+)", files[0].read_text(encoding="utf-8"), re.M)
        frames = fm.group(1).strip() if fm else ""
        mine = own.get(sid)
        chosen = frame_name(mine if mine and mine != "standard" else m.get("card_frame"))
        suits = not chosen or not frames or frames.lower().startswith("any") or \
            chosen.lower() in [x.strip().lower() for x in re.split(r"[;,]", frames)]
        if not suits and mine != "standard":
            own[sid], changed = "standard", True
            added.append(f'{sid} ({iid.group(0)} suits {frames}, not "{chosen}")')
        elif suits and mine == "standard" and frame_name(m.get("card_frame")):
            own.pop(sid)
            changed = True
    if changed:
        if own:
            m["card_frames"] = own
        else:
            m.pop("card_frames", None)
        write_map(m)
    return added


def card_frame_cmd(a) -> int:
    cid = need_id(a.rest[0] if a.rest else "", "card-frame CF-04 [--in <section id>] (card frames: the library's support/index/card-frames.md)")
    lib = find_library(a.library)
    sid = section_of(a.in_) if a.in_ else None
    folder, meta = piece(lib, cid, "card-frame")
    if not (folder / "frame.css").is_file():
        raise Stop(f"{cid} has no frame.css")
    text = (folder / "frame.css").read_text(encoding="utf-8")
    hit = re.search(r'\[data-card-frame="([^"]+)"\]', text)
    if not hit:
        raise Stop(f'{cid}\'s frame.css has no [data-card-frame="<name>"] rule')
    dest = f"card-frame-{hit.group(1)}.css" if sid else "card-frame.css"
    r = copy_keeping(ROOT / dest, text)
    m = read_map()
    if sid:
        m.setdefault("card_frames", {})[sid] = dest
    else:
        m["card_frame"] = dest
    write_map(m)
    print(f"card-frame: {cid} {meta.get('name')} ({dest} {r})" + (f" for {sid}" if sid else "")
          + f'. Each hero card\'s and table\'s box carries data-card-frame="{hit.group(1)}".')
    for s in record_standard_cards(lib):
        print(f"card-frame: {s}: that visual stays in the standard card (recorded in page-map.json card_frames as \"standard\")")
    return 0


def nav_cmd(a) -> int:
    nid = need_id(a.rest[0] if a.rest else "", "nav NV-01 (tabs across the top) or NV-02 (a rail down the side)")
    folder, meta = piece(find_library(a.library), nid, "nav")
    if not (folder / "nav.js").is_file():
        raise Stop(f"{nid} has no nav.js")
    r = copy_keeping(ROOT / "nav.js", (folder / "nav.js").read_text(encoding="utf-8"))
    sits = "side" if meta.get("sits", "").strip() == "side" else "top"
    m = read_map()
    m["nav"], m["nav_sits"] = "nav.js", sits
    write_map(m)
    print(f"nav: {nid} {meta.get('name')} sits {sits} (nav.js {r}); the map's nav line names it. Its tabs come from the map's "
          '"tabs". To go back to the plain tab row, delete the "nav" and "nav_sits" lines.')
    return 0


MASTHEAD_BOX = "masthead.visual.js"   # the period box: reads GET /api/meta (const file = "meta")
META_COLS = ("source", "data_through", "updated")   # the one row GET /api/meta returns
MASTHEAD_WORDS = ("title", "description", "prepared_by", "date", "logo")   # filled from the page map
PLACE_RE = re.compile(r"\{\{\s*([a-z][a-z0-9_]*)\s*\}\}")
MASTHEAD_PY = ROOT / "masthead.py"   # run(db) -> {"data_through": ...}: the masthead's "Data through" (server.py GET /api/meta)
MASTHEAD_PY_TEXT = '''# Masthead figure: the last day the data covers, shown as "Data through ...".
# Reads: one table of data/app.duckdb (the server passes the connection). Writes nothing.
# Run: called by server.py for GET /api/meta, and by python run.py check; run(db) -> {"data_through": a date}.
# MANUAL: set TABLE and DATE_COLUMN to the table and date column whose last day is "Data through" (e.g. "claims", "paid_date")
TABLE = ""
DATE_COLUMN = ""


def run(db):
    if not TABLE or not DATE_COLUMN:
        return {"data_through": None}
    return {"data_through": db.execute(f'SELECT max("{DATE_COLUMN}") FROM "{TABLE}"').fetchone()[0]}
'''


def masthead_through(given=None):
    """What masthead.py gives as "Data through": (value, None) or (None, why in plain words). given: an open connection."""
    if not MASTHEAD_PY.is_file():
        return None, ('there is no masthead.py, so "Data through" is empty: python run.py masthead <MH id> writes one, or write '
                      'masthead.py beside run.py: def run(db): return {"data_through": <the last date>}')
    db, why = (given, "") if given is not None else open_db()
    if db is None:
        return None, f"masthead.py not run: {why}"
    import importlib.util
    try:
        spec = importlib.util.spec_from_file_location("masthead_check", MASTHEAD_PY)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        got = (mod.run(db) or {}).get("data_through")
    except Exception as e:   # noqa: BLE001 - said, not raised
        return None, f"masthead.py failed: {type(e).__name__}: {e}"
    finally:
        if given is None:
            db.close()
    if got is None or not str(got).strip():
        manual = next((m.group(1).strip() for m in re.finditer(r"#\s*MANUAL:\s*(.*)$", MASTHEAD_PY.read_text(encoding="utf-8"), re.M)), "")
        return None, ('masthead.py returns no data_through, so "Data through" is empty: '
                      + (manual if manual else 'make run(db) return {"data_through": <the last date of the data>}'))
    return got, None


def parse_cols(given) -> dict:
    """--col SLOT=COLUMN (as --slot)."""
    try:
        return parse_slots(given)
    except Stop as e:
        raise Stop(str(e).replace("--slot", "--col"))


def masthead_box(lib_text: str, lib: Path, mid: str, mname: str, file, cols: dict, rows: list) -> tuple:
    """A box's script with its header filled (file, each slot's column, formats), as new-section fills a section's.
    file None: the header keeps the library's sample columns and file is null with a MANUAL line. -> (text, manual, info)."""
    it = parse_visual(lib_text)
    it["id"], it["name"] = it.get("copied_id") or mid, it.get("copied_name") or mname
    if file is None:
        lines, manual = it["script"].split("\n"), []
        for n, ln in enumerate(lines):
            if ln.startswith("export "):
                break
            mm = CONST_LINE.match(ln)
            if mm and mm.group(2) == "file":
                lines[n] = mm.group(1) + "null;   // MANUAL: the section whose rows this box shows (a section id)"
        top = [f"// {it['id']} {it['name']}, copied from the design library. Edit freely."]
        top += [f"// {k}: {it[k]}" for k in ("data", "recipe") if it.get(k)]
        return "\n".join(top) + "\n" + "\n".join(lines), manual, []
    return fill_visual(it, file, cols, rows, lib, False)


def masthead_cmd(a) -> int:
    use = ("use: python run.py masthead MH-02 [--col value=data_through] [--box <spot> --file <section id> --col SLOT=COLUMN ...]"
           "   or   python run.py masthead --none (mastheads: the library's support/index/mastheads.md)")
    if a.none:
        if a.rest or a.file or a.col or a.box:
            raise Stop("--none takes nothing else: python run.py masthead --none")
        m = read_map()
        if "masthead" not in m:
            print("masthead: page-map.json has no masthead line; nothing to take out")
            return 0
        was = m.pop("masthead")
        write_map(m)
        left = [p.name for p in sorted(ROOT.glob("masthead*.*")) if p.suffix in (".html", ".css", ".js")]
        print(f"masthead: the map's masthead line ({was}) is taken out; the page draws the frame's own masthead. The files stay "
              f"({', '.join(left) or 'none'}): delete them by hand when they are not wanted.")
        return 0
    mid = need_id(a.rest[0] if len(a.rest) == 1 else "", use)
    lib = find_library(a.library)
    folder, meta = piece(lib, mid, "masthead")
    names = piece_files(folder)
    if "masthead.html" not in names:
        raise Stop(f"{mid} has no masthead.html")
    spots = sorted(n[:-len(".visual.js")] for n in names if n.endswith(".visual.js") and n != "period.visual.js")
    cols = parse_cols(a.col)
    box = None
    if a.box and not a.file:
        raise Stop(f"--box {a.box} goes with --file <section id> (the section whose rows the box shows)")
    if a.file:
        if not spots:
            raise Stop(f"{mid} has no box but the period box, which reads the masthead's meta (GET /api/meta), not a section. "
                       f"Leave out --file (--col value=<{' | '.join(META_COLS)}> picks its column)")
        box = a.box or (spots[0] if len(spots) == 1 else None)
        if box is None:
            raise Stop(f"{mid} has {len(spots)} boxes ({', '.join(spots)}): say which with --box <spot>")
        if box not in spots:
            raise Stop(f"--box {box}: {mid}'s boxes are {', '.join(spots)}")
        if a.file not in section_folders():
            raise Stop(f'--file {a.file}: no section with that id (sections: {", ".join(section_folders()) or "none yet"}); a box '
                       "reads one section's rows, as its data.py returns them")
    elif cols and set(cols) != {"value"}:
        raise Stop(f"--col {', '.join(cols)}: the period box has one slot, value (one of {', '.join(META_COLS)}); a box's slots "
                   "go with --box <spot> --file <section id>")
    said, manual, info = [], [], []
    for fn in ("masthead.html", "masthead.css"):
        if fn in names:
            r = copy_keeping(ROOT / fn, names[fn].read_text(encoding="utf-8"))
            said.append(fn + {"same": " (unchanged)", "written": "", "replaced": f" (the one before kept as {fn}.old.txt)"}[r])
    if "period.visual.js" in names:
        col = (cols.get("value") or [None])[0] if not a.file else None
        pbox = ROOT / MASTHEAD_BOX
        first = names["period.visual.js"].read_text(encoding="utf-8").split("\n", 1)[0]
        if col is None and pbox.is_file() and pbox.read_text(encoding="utf-8").split("\n", 1)[0] == first:
            said.append(f"{MASTHEAD_BOX} (kept)")
        else:
            col = col or "data_through"
            if col not in META_COLS:
                raise Stop(f"--col value={col}: the period box reads GET /api/meta, one row with {', '.join(META_COLS)}")
            text, man, inf = masthead_box(names["period.visual.js"].read_text(encoding="utf-8"), lib, mid, meta.get("name", ""),
                                          "meta", {"value": [col]}, [{"source": "", "data_through": "2026-01-31", "updated": "2026-02-01"}])
            r = copy_keeping(pbox, text)
            said.append(MASTHEAD_BOX + {"same": " (unchanged)", "written": "", "replaced": f" (the one before kept as {MASTHEAD_BOX}.old.txt)"}[r])
            manual += man
    for spot in spots:   # every other box: masthead.<spot>.visual.js
        dest = ROOT / f"masthead.{spot}.visual.js"
        lib_text = names[f"{spot}.visual.js"].read_text(encoding="utf-8")
        if spot != box and dest.is_file() and dest.read_text(encoding="utf-8").split("\n", 1)[0] == lib_text.split("\n", 1)[0]:
            said.append(f"{dest.name} (kept)")
            continue
        rows = None
        if spot == box:
            rows, _, why = run_section(a.file)
            if rows is None:
                info.append(f"{a.file}'s rows did not run ({why}), so no column was checked")
            else:
                have = set(k for r in rows for k in r)
                for k, v in cols.items():
                    for c in v:
                        if have and c not in have:
                            raise Stop(f"--col {k}={c}: {a.file}'s rows have no column {c} (they have: {', '.join(sorted(have))})")
            slots = {s["key"] for s in parse_visual(lib_text)["slots"]}
            bad = [k for k in cols if k not in slots]
            if bad:
                raise Stop(f"--col {bad[0]}: not a slot of the {spot} box (its slots: {', '.join(sorted(slots)) or 'none'})")
        text, man, inf = masthead_box(lib_text, lib, mid, meta.get("name", ""), a.file if spot == box else None,
                                      cols if spot == box else {}, rows or [])
        r = copy_keeping(dest, text)
        said.append(dest.name + {"same": " (unchanged)", "written": "", "replaced": f" (the one before kept as {dest.name}.old.txt)"}[r])
        if spot == box:
            manual += [f"{dest.name}: {x}" for x in man]
            info += inf
        else:
            manual.append(f"{dest.name}: point its header at a section's rows: python run.py masthead {mid} --box {spot} "
                          f"--file <section id> --col SLOT=COLUMN (its slots: {', '.join(s['key'] for s in parse_visual(lib_text)['slots'])})")
    for old in sorted(ROOT.glob("masthead.*.visual.js")):   # a box of the masthead before that this one has no place for
        if old.name.split(".")[1] not in spots:
            old.replace(old.with_name(old.name + ".old.txt"))
            said.append(f"{old.name} put aside as {old.name}.old.txt (this item has none)")
    set_map_line("masthead", "masthead.html")
    places = list(dict.fromkeys(PLACE_RE.findall((ROOT / "masthead.html").read_text(encoding="utf-8"))))
    words = [p for p in places if p in MASTHEAD_WORDS]
    print(f"Masthead {mid} ({meta.get('name')}): {', '.join(said)}. The map's masthead line names masthead.html. "
          f"Its words are in page-map.json ({', '.join(words) or 'none'}).")
    if "period" in places and (ROOT / MASTHEAD_BOX).is_file():
        print(f"  Its period box ({MASTHEAD_BOX}) reads GET /api/meta: const file = \"meta\" ({', '.join(META_COLS)}); "
              "data_through comes from masthead.py.")
        if not MASTHEAD_PY.is_file():
            MASTHEAD_PY.write_text(MASTHEAD_PY_TEXT, encoding="utf-8")
            print("  masthead.py: written, as there was none.")
        through, why = masthead_through()
        if why:
            manual.append(why)
        else:
            print(f"  Data through: {through} (masthead.py)")
    for x in info:
        print(f"info: {x}")
    for x in manual:
        print(f"MANUAL: {x}")
    print("Next: python run.py check")
    return 0


def motion_cmd(a) -> int:
    iid = need_id(a.rest[0] if len(a.rest) == 1 else "", "motion MO-01 [--on <section>] (the library's support/index/motion.md lists them)")
    folder, meta = piece(find_library(a.library), iid, "motion")
    name = meta.get("name", "").strip()
    if not re.fullmatch(r"[a-z][a-z0-9-]*", name) or not (folder / "motion.js").is_file():
        raise Stop(f"{iid}: its item.md has no `name:` or the folder has no motion.js: tell the library's owner")
    sid = section_of(a.on) if a.on else None
    st = {}
    for kv in a.set or []:
        k, eq, v = str(kv).partition("=")
        if not eq or not k.strip():
            raise Stop(f"--set {kv}: write key=value (for focus: on=West)")
        st[k.strip()] = v
    dst = ROOT / "motion" / f"{name}.js"
    if dst.is_file():
        print(f"motion/{name}.js is already there: nothing changed.")
    else:
        copy_keeping(dst, (folder / "motion.js").read_text(encoding="utf-8"))
        print(f"Copied motion/{name}.js ({iid}).")
    if sid:
        m = read_map()
        m.setdefault("motion", {})[sid] = {"kind": name, **st} if st else name
        write_map(m)
        print(f"Added {sid} to page-map.json motion.")
    else:
        print(f'A line for page-map.json "motion": "<section id>": "{name}" (or: python run.py motion {iid} --on <section>)'
              + (f" (settings: {meta['settings']})" if meta.get("settings") and meta["settings"] != "none" else ""))
    return 0


# ------------------------------------------------------------------ update-library and status

HOST_FILES = {"host-runtime.js": "lib/host-runtime.js", "host.css": "lib/host.css", "host-motion.js": "lib/host-motion.js"}


def update_library(a) -> int:
    lib = find_library(a.library)
    pairs = [(lib / "support" / f, ROOT / to) for f, to in HOST_FILES.items()
             if (lib / "support" / f).is_file() and (f != "host-motion.js" or (ROOT / to).is_file())]
    maps = ROOT / "lib" / "maps"
    pairs += [(lib / "support" / "maps" / p.name, p) for p in sorted(maps.glob("*.js")) if (lib / "support" / "maps" / p.name).is_file()] \
        if maps.is_dir() else []
    for src, dst in pairs:
        if dst.is_file() and dst.read_bytes() == src.read_bytes():
            print(f"{rel(dst)}: unchanged")
            continue
        before = dst.stat().st_size if dst.is_file() else 0
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
        print(f"{rel(dst)}: updated ({before:,} -> {dst.stat().st_size:,} bytes)")
    return 0


def status_cmd(a) -> int:
    m = read_map()
    folders = section_folders()
    listed = []
    print(f"page-map.json: {m.get('title') or '(no title)'}")
    for k in ("theme", "fonts", "card_frame", "nav"):
        if m.get(k):
            print(f"  {k}: {m[k]}" + ("" if (ROOT / str(m[k])).is_file() else "  (missing)"))
    for t in m.get("tabs") or []:
        print(f"tab {t['id']} ({t.get('label', t['id'])}):")
        if not t.get("sections"):
            print("  (no sections yet)")
        for e in t.get("sections") or []:
            names = [entry_name(x) for x in e] if isinstance(e, list) else [entry_name(e)]
            listed += names
            miss = [x for x in names if x not in folders]
            shown = "[" + " | ".join(str(x) for x in e) + "]  (one row)" if isinstance(e, list) else str(e)
            print(f"  {shown}" + (f"  (no folder: {', '.join(miss)})" if miss else ""))
    loose = [f for f in folders if f not in listed]
    print(f"section folders on no tab: {', '.join(loose)}" if loose else "every section folder is on a tab")
    filters = m.get("filters") or []
    if isinstance(filters, dict):
        print("filters (the older form): " + ", ".join(f"{k} at {v}" for k, v in filters.items()))
    elif filters:
        print("filters:")
        for f in filters:
            k = f.get("kind", "dropdown")
            what = (f"slow ({k}): choices {', '.join(map(str, f.get('choices') or []))}, default {f.get('default')}" if f.get("reloads")
                    else f"period: grains {', '.join(f.get('options') or ['m', 'q', 'y'])}, default {f.get('default', 'm')}"
                    if base_kind(k) == "period" else f"{k} on {f.get('column')}")
            print(f"  {f.get('name')}: {what}, {f.get('place', 'dashboard')}"
                  + ("" if (ROOT / "controls" / f"{k}.js").is_file() else f"  (no controls/{k}.js)"))
    else:
        print("filters: none")
    for k in ("controls", "motion"):
        if m.get(k):
            print(f"{k}: " + (", ".join(c.get("kind", "?") for c in m[k]) if isinstance(m[k], list)
                              else ", ".join(f"{s}: {v if isinstance(v, str) else v.get('kind')}" for s, v in m[k].items())))
    if m.get("masthead"):
        mf = ROOT / str(m["masthead"])
        first = mf.read_text(encoding="utf-8").split("\n", 1)[0] if mf.is_file() else ""
        mid = ID_RE.search(first)
        boxes = []
        for b in [ROOT / MASTHEAD_BOX] + sorted(ROOT.glob("masthead.*.visual.js")):
            if b.is_file():
                src = header_consts(b.read_text(encoding="utf-8")).get("file")
                boxes.append(f"{b.name} (file {json.dumps(src)})")
        print(f"masthead: {m['masthead']}" + (f" ({mid.group(0)})" if mid else "") + ("" if mf.is_file() else "  (missing)")
              + (f"; boxes: {', '.join(boxes)}" if boxes else "; no box"))
    else:
        print("masthead: the frame's own (no masthead line; python run.py masthead <MH id> copies one)")
    prep = sorted(p.name for p in (ROOT / "prepare").glob("*.py") if not p.name.startswith("_")) if (ROOT / "prepare").is_dir() else []
    print(f"prepare scripts (tables load.py makes from loaded tables): {', '.join(prep)}" if prep else "prepare scripts: none")
    reps = []
    for rf in sorted((ROOT / "reports").glob("*.json")) if (ROOT / "reports").is_dir() else []:
        try:
            r = json.loads(rf.read_text(encoding="utf-8"))
            what = ("tabs " + ", ".join(map(str, r.get("tabs") or [])) if r.get("tabs") else
                    "sections " + ", ".join(map(str, r.get("sections") or [])) if r.get("sections") else "every tab")
        except (ValueError, AttributeError):
            what = "not valid JSON"
        reps.append(f"{rf.stem} ({what})")
    print(f"offline reports (python run.py export <name> writes exports/<name>.html): {'; '.join(reps)}" if reps else "offline reports: none")
    db, why = open_db()
    if db is None:
        print(f"data: {why}")
    else:
        try:
            names = table_names(db)
            for t in names:
                print(f"table {t}: {', '.join(table_columns(db, t))}")
        finally:
            db.close()
        if names:
            print("add a section: python run.py new-section <name> --use <library id> --tab <tab id> --table <table> "
                  "--slot label=<column> --slot value=<number column> (value=rows counts rows)")
    return 0


# ------------------------------------------------------------------ check: the page map, every section, the notes (no server)

WORD_FORMATS = ("pct", "pts", "money", "compact", "short", "month", "int", "num", "change", "direction", "signed", "name")   # lib/format.js
LIB_SPEC = re.compile(r"^\+?((,|\$,|short|\$short)(\.[0-3])?|\$cents|\.[0-3]%)$")   # the library's number formats
SETTINGS_KEYS = ("headline", "note", "basis", "kind", "ignores", "commentary")
SECTION_KINDS = ("chart", "table", "hero", "text")
FILTER_KEYS = ("name", "label", "kind", "column", "place")
FILTER_LINE_KEYS = ("name", "label", "kind", "column", "place", "order", "options", "labels", "default", "step", "reloads", "choices")
REF_RE = re.compile(r"\{([^{}]*)\}")
NOTE_RE = re.compile(r"\[\[(C\d+)\]\]")
MACHINE_RE = re.compile(r"(?<![A-Za-z0-9])[A-Za-z]:[\\/]+(?:Users|Documents and Settings)[\\/]+[^\s\"'`<>]*"
                        r"|(?<![\w/.:])/(?:Users|home)/[A-Za-z0-9._-]+/[^\s\"'`<>]*", re.I)
LIBRARY_RE = re.compile(r"[^\s\"'`<>()]*(?:[\\/]design-library\b|\bdesign-library[\\/])[^\s\"'`<>()]*")
SCAN_SUFFIXES = {".js", ".mjs", ".json", ".py", ".css", ".html", ".md", ".txt"}
SCAN_SKIP_DIRS = {"data", "exports", "Exports", "__pycache__", "node_modules", ".git"}   # data/, exports/: written, never flagged
SCAN_SKIP_FILES = {"run.py", "new_dashboard.py"}   # the tools: they look the library up at command time and save no path
ROW_LIMIT = 10000   # a visual reads a prepared table


def format_ok(fmt: str) -> bool:
    return fmt in WORD_FORMATS or fmt in ("month", "text") or bool(LIB_SPEC.match(fmt))


def visual_columns(text: str):
    """The visual's slots (its `// data:` line) and {slot: [columns]} as its const lines fill them."""
    data = re.search(r"^//\s*data:\s*(.*)$", text, re.M)
    slots = parse_note(data.group(1)) if data else []
    keys = {s["key"] for s in slots}
    out = {}
    for ln in text.replace("\r\n", "\n").split("\n"):
        if ln.startswith("export "):
            break
        m = CONST_LINE.match(ln)
        if not m or m.group(2) not in keys:
            continue
        try:
            v = json.loads(m.group(3))
        except ValueError:
            continue
        out[m.group(2)] = [v] if isinstance(v, str) else [x for x in v if isinstance(x, str)] if isinstance(v, list) else []
    return slots, out


def as_plain_rows(rows) -> list:
    if rows is None:
        return []
    if hasattr(rows, "to_dict"):   # a pandas DataFrame
        rows = rows.to_dict(orient="records")
    return [dict(r) for r in rows if isinstance(r, dict)] if isinstance(rows, (list, tuple)) else None


def number(v):
    if v is None or isinstance(v, (bool, str)):
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def first_choice(db, f: dict, table_cols: dict):
    """A dropdown filter's first real value, as /api/filters lists it (its "order" first, then sorted)."""
    col = f.get("column", f.get("name"))
    values = set()
    for t, cols in table_cols.items():
        if col in cols:
            values.update(str(r[0]) for r in db.execute(f'SELECT DISTINCT "{col}" FROM "{t}"').fetchall() if r[0] is not None)
    order = [str(v) for v in f.get("order") or []]
    listed = [v for v in order if v in values] + sorted(values - set(order))
    return listed[0] if listed else None


def check_cmd(a) -> int:
    errors, warnings = [], []
    err = lambda f, msg: errors.append(f"ERROR {f}: {msg}")        # noqa: E731
    warn = lambda f, msg: warnings.append(f"warning {f}: {msg}")   # noqa: E731
    import difflib
    folders = section_folders()
    near = lambda x, pool: (lambda c: f" (did you mean {c[0]}?)" if c else "")(difflib.get_close_matches(x, pool, 1, 0.6))  # noqa: E731

    def finish(n_sections, n_filters):
        for line in dict.fromkeys(errors):
            print(line)
        for line in dict.fromkeys(warnings):
            print(line)
        if errors:
            print(f"check FAILED: {len(dict.fromkeys(errors))} error(s)")
            return 1
        print(f"check OK: {n_sections} section(s), {n_filters} filter(s), {len(dict.fromkeys(warnings))} warning(s)")
        return 0

    # ---- the page map
    m = None
    if not MAP_FILE.is_file():
        err("page-map.json", "missing: run this from a dashboard folder")
    else:
        try:
            m = json.loads(MAP_FILE.read_text(encoding="utf-8"))
        except ValueError as e:
            err("page-map.json", f"not valid JSON ({e}); a comma, bracket or quote is off")
    if m is not None and not isinstance(m, dict):
        err("page-map.json", "must be one JSON object {...}")
        m = None
    if m is None:
        return finish(len(folders), 0)

    tabs = m.get("tabs", [])
    if not isinstance(tabs, list):
        err("page-map.json", '"tabs" must be a list: [{"id": "overview", "label": "Overview", "sections": [...]}]')
        tabs = []
    listed, tab_ids = [], []
    for t in tabs:
        if not isinstance(t, dict) or not isinstance(t.get("id"), str) or not t["id"]:
            err("page-map.json", f"a tab has no id: {json.dumps(t, ensure_ascii=False)[:80]}")
            continue
        tid = t["id"]
        if tid in tab_ids:
            err("page-map.json", f'tab "{tid}" is listed twice')
        tab_ids.append(tid)
        secs = t.get("sections", [])
        if not isinstance(secs, list):
            err("page-map.json", f'tab {tid}: "sections" must be a list')
            continue
        for e in secs:
            for x in (e if isinstance(e, list) else [e]):
                if isinstance(x, list):
                    err("page-map.json", f"tab {tid}: a row inside a row ({json.dumps(e, ensure_ascii=False)}); a row is one list of ids")
                    continue
                if not isinstance(x, str):
                    err("page-map.json", f"tab {tid}: {json.dumps(x)} is not a section id")
                    continue
                name, colon, share = x.strip().partition(":")
                name = name.strip()
                if colon and not re.fullmatch(r"[1-9]\d*", share.strip()):
                    err("page-map.json", f'tab {tid}: "{x}": the share after ":" must be a positive whole number (1, 2, 3 ...)')
                if name not in folders:
                    err("page-map.json", f"tab {tid} lists {name}, which has no folder sections/{name}/{near(name, folders)}")
                if name in listed:
                    err("page-map.json", f"{name} is listed twice")
                listed.append(name)
    for f in folders:
        if f not in listed:
            warn(f"sections/{f}/", "on no tab in page-map.json, so not shown")
    nt = m.get("no_title", [])
    if not isinstance(nt, list):
        err("page-map.json", '"no_title" must be a list of section ids')
        nt = []
    for x in nt:
        if x not in folders:
            err("page-map.json", f'"no_title" names {x}, which is no section{near(str(x), folders)}')

    # ---- filters, and the data they read
    db, why = open_db()
    table_cols = {}
    if db is None:
        err("data/app.duckdb", f"{why}: sections not run, filter columns not checked")
    else:
        table_cols = {t: table_columns(db, t) for t in table_names(db)}
    fl = m.get("filters", [])
    if isinstance(fl, dict):
        if fl:
            err("page-map.json", '"filters" is the older form {"<name>": "<place>"}: write each as a line {"name", "label", "kind", "column", "place"}')
        fl = []
    if not isinstance(fl, list):
        err("page-map.json", '"filters" must be a list of {"name", "label", "kind", "column", "place"} lines')
        fl = []
    filter_names, periods = [], []
    slow_text = None   # load.py and prepare/*.py, read once: a slow filter's name should appear in them
    for i, f in enumerate(fl, 1):
        if not isinstance(f, dict):
            err("page-map.json", f"filter line {i} is not {{...}}")
            continue
        who = f"filter {f.get('name') or f'line {i}'}"
        kind = f.get("kind")
        bk = base_kind(kind) if kind else None
        slow = bool(f.get("reloads"))
        need = [k for k in FILTER_KEYS if not (k == "column" and (slow or bk == "period"))]
        miss = [k for k in need if f.get(k) in (None, "")]
        if miss:
            err("page-map.json", f"{who}: no {', '.join(miss)} (each line has {', '.join(need)})")
        for k in f:
            if k not in FILTER_LINE_KEYS:
                warn("page-map.json", f'{who}: unknown key "{k}" (keys: {", ".join(FILTER_LINE_KEYS)}){near(k, list(FILTER_LINE_KEYS))}')
        if f.get("name"):
            if f["name"] in filter_names:
                err("page-map.json", f"{who} is listed twice")
            filter_names.append(f["name"])
        if kind and bk not in FILTER_KINDS:
            err("page-map.json", f'{who}: kind "{kind}" is not one of {", ".join(FILTER_KINDS)} (a copy: <kind>-2)')
        elif kind and not (ROOT / "controls" / f"{kind}.js").is_file():
            err(f"controls/{kind}.js", f"missing, but {who} is a {kind} (python run.py control <CL id> copies it"
                + (", or copy controls/" + bk + ".js as " + kind + ".js" if bk != kind else "") + ")")
        place = f.get("place")
        if isinstance(place, str) and place:
            if place.startswith("tab:"):
                if place[4:] not in tab_ids:
                    err("page-map.json", f'{who}: place "{place}" names no tab (tabs: {", ".join(tab_ids) or "none"}){near(place[4:], tab_ids)}')
            elif place.startswith("section:"):
                if place[8:] not in folders:
                    err("page-map.json", f'{who}: place "{place}" names no section{near(place[8:], folders)}')
            elif place != "dashboard":
                err("page-map.json", f'{who}: place "{place}" is not "dashboard", "tab:<tab id>" or "section:<section id>"')
        col = f.get("column")
        if slow:
            if bk in ("period", "range", "date-range", "search", "toggle", "multi-select"):
                err("page-map.json", f'{who}: "reloads": true is one value from a list (kind dropdown), not a {bk}')
            ch = f.get("choices")
            if not isinstance(ch, list) or not ch or not all(isinstance(x, (str, int, float)) for x in ch):
                err("page-map.json", f'{who}: "reloads": true needs "choices": ["a", "b"] (the values load.py can be run with)')
                ch = []
            if "default" in f and ch and str(f["default"]) not in [str(x) for x in ch]:
                err("page-map.json", f'{who}: "default" {json.dumps(f["default"])} is not one of its choices ({", ".join(map(str, ch))})')
            if col:
                warn("page-map.json", f'{who}: a slow filter narrows nothing by "column" ({col}); load.py gets its value: take the key out')
            if slow_text is None:
                slow_text = " ".join(x.read_text(encoding="utf-8") for x in [ROOT / "load.py", *sorted((ROOT / "prepare").glob("*.py"))]
                                     if x.is_file())
            if f.get("name") and f["name"] not in slow_text:
                warn("load.py", f'nothing uses the slow filter {f["name"]}: add it to SETTINGS and use {{{f["name"]}}} in a TABLES path, '
                     f'or settings["{f["name"]}"] in a prepare/<table>.py build(db, settings)')
            continue
        if "choices" in f:
            warn("page-map.json", f'{who}: "choices" is read only on a slow filter ("reloads": true)')
        if "default" in f and bk != "period":
            warn("page-map.json", f'{who}: "default" is read only on a period or slow filter')
        if bk == "period":
            periods.append(f.get("name"))
            opts = f.get("options", ["m", "q", "y"])
            if not isinstance(opts, list) or not opts or any(o not in ("m", "q", "y") for o in opts):
                err("page-map.json", f'{who}: "options" is a list of grains from "m", "q", "y" (month, quarter, year)')
                opts = [o for o in opts if o in ("m", "q", "y")] if isinstance(opts, list) else []
            if "default" in f and opts and f["default"] not in opts:
                err("page-map.json", f'{who}: "default" {json.dumps(f["default"])} is not one of its options ({", ".join(opts)})')
            lab = f.get("labels")
            if lab is not None and (not isinstance(lab, dict) or any(k not in ("m", "q", "y") or not isinstance(v, str) for k, v in lab.items())):
                err("page-map.json", f'{who}: "labels" is {{"m": "Month", "q": "Quarter", "y": "Year"}} (words per grain)')
            if col:
                warn("page-map.json", f'{who}: a period filter narrows nothing by "column" ({col}): it sets the grain; take the key out')
            continue
        for k in ("options", "labels"):
            if k in f:
                warn("page-map.json", f'{who}: "{k}" is read only on a period filter')
        if "step" in f and bk != "range":
            warn("page-map.json", f'{who}: "step" is read only on a range filter')
        if bk == "range" and "step" in f and (not isinstance(f["step"], (int, float)) or isinstance(f["step"], bool) or f["step"] <= 0):
            err("page-map.json", f'{who}: "step" must be a positive number (the sliders move by it)')
        if col and table_cols and not any(col in c for c in table_cols.values()):
            err("page-map.json", f'{who}: column "{col}" is in no loaded table ('
                + "; ".join(f"{t}: {', '.join(c)}" for t, c in table_cols.items()) + ")")
        elif col and bk == "range" and table_cols and not any(NUMBER_TYPE.match(c[col]) for c in table_cols.values() if col in c):
            warn("page-map.json", f"{who}: a range on {col}, which is not a number column; its values that do not read as numbers drop out once a bound is set")
    if len(periods) > 1:
        err("page-map.json", f"{len(periods)} period filters ({', '.join(map(str, periods))}); a page has one time grain (grain() reads the first)")

    # ---- the files the map names
    for k in ("theme", "fonts", "card_frame", "nav"):
        v = m.get(k)
        if v and not (ROOT / str(v)).is_file():
            err("page-map.json", f'"{k}": {v} does not exist')
    cf = m.get("card_frames") or {}
    for sid, v in (cf.items() if isinstance(cf, dict) else []):
        if sid not in folders:
            err("page-map.json", f'"card_frames" names {sid}, which is no section{near(sid, folders)}')
        if v != "standard" and not (ROOT / str(v)).is_file():
            err("page-map.json", f'"card_frames" {sid}: {v} does not exist')
    mo = m.get("motion") or {}
    if not isinstance(mo, dict):
        err("page-map.json", '"motion" must be {"<section id>": "<motion>"}')
        mo = {}
    for sid, v in mo.items():
        if sid not in folders:
            err("page-map.json", f'"motion" on {sid}, which is no section{near(sid, folders)}')
        kind = v if isinstance(v, str) else v.get("kind") if isinstance(v, dict) else None
        if not kind:
            err("page-map.json", f'"motion" {sid}: give the motion\'s name ("grow" or {{"kind": "focus", ...}})')
        elif not (ROOT / "motion" / f"{kind}.js").is_file():
            err("page-map.json", f'"motion" {sid}: motion/{kind}.js does not exist (python run.py motion <MO id> copies it)')

    # ---- each section: its files, then its data.py run with no filter, with each dropdown's first value and with each
    #      grain of the period filter but its default (a range and a slow filter stay at their defaults)
    shown_notes, shown_units = {}, {}   # commentary id -> the file that shows it
    first_rows = {}   # section id -> its rows with no filter set (a masthead box's columns are checked against them)
    try:   # the design library, for each copy's own sample words; not found: the built-in list only (a project needs no library)
        check_lib = find_library(None)
    except Stop:
        check_lib = None
    runs = [("with no filter", None, None)]
    for f in fl:
        if not isinstance(f, dict) or not f.get("name") or f.get("reloads") or db is None:
            continue
        if base_kind(f.get("kind")) == "dropdown":
            v = first_choice(db, f, table_cols)
            if v is not None:
                runs.append((f"with {f['name']}={v}", f["name"], v))
        elif base_kind(f.get("kind")) == "period" and isinstance(f.get("options", []), list):
            opts = [o for o in f.get("options") or ["m", "q", "y"] if o in ("m", "q", "y")]
            for g in opts:
                if g != f.get("default", opts[0] if opts else "m"):
                    runs.append((f"with {f['name']}={g}", f["name"], g))
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    import importlib.util
    from pylib.dash import plain_error, reaches
    place_of = {f["name"]: f.get("place") for f in fl if isinstance(f, dict) and f.get("name")}
    tab_of = {}   # section id -> its tab: a filter placed "tab:<id>" or "section:<id>" runs only on the sections it reaches
    for t in tabs:
        for e in (t.get("sections") if isinstance(t, dict) and isinstance(t.get("sections"), list) else []):
            for x in (e if isinstance(e, list) else [e]):
                if isinstance(x, str):
                    tab_of.setdefault(x.split(":")[0], t.get("id"))
    kinds = {}   # section id -> its settings.json kind
    for sid in folders:
        base = f"sections/{sid}"
        vf, sf, df = SECTIONS / sid / "visual.js", SECTIONS / sid / "settings.json", SECTIONS / sid / "data.py"
        st = {}
        if not sf.is_file():
            err(f"{base}/settings.json", "missing")
        else:
            try:
                st = json.loads(sf.read_text(encoding="utf-8"))
                if not isinstance(st, dict):
                    err(f"{base}/settings.json", "must be one JSON object {...}")
                    st = {}
            except ValueError as e:
                err(f"{base}/settings.json", f"not valid JSON ({e})")
        for k in st:
            if k not in SETTINGS_KEYS:
                warn(f"{base}/settings.json", f'unknown key "{k}" (keys: {", ".join(SETTINGS_KEYS)}){near(k, list(SETTINGS_KEYS))}')
        if st and not str(st.get("headline") or "").strip():
            err(f"{base}/settings.json", "no headline")
        kind = st.get("kind", "chart")
        kinds[sid] = kind
        if st and kind not in SECTION_KINDS:
            err(f"{base}/settings.json", f'kind "{kind}" is not one of {", ".join(SECTION_KINDS)}')
        lines = lambda key: [x for x in ([st.get(key)] if isinstance(st.get(key), str) else st.get(key) or []) if isinstance(x, str)]  # noqa: E731
        if "note" in st and not isinstance(st["note"], (list, str)):
            err(f"{base}/settings.json", '"note" must be a list of lines')
        if st and kind in ("chart", "table") and not any(x.strip() for x in lines("note")) and not st.get("commentary"):
            warn(f"{base}/settings.json", f'a {kind} section with no note line beyond its headline: add one or two in "note", '
                 "each saying what else to read from it, with a figure data.py returns")
        for p in sorted((SECTIONS / sid).glob("*.old.txt")):
            warn(f"{base}/{p.name}", f"the file before a swap or a copy; redo any hand edits in {p.name[:-8]}.js, then delete it")
        ignores = st.get("ignores") or []
        if not isinstance(ignores, list):
            err(f"{base}/settings.json", '"ignores" must be a list of filter names')
            ignores = []
        for x in ignores:
            if x not in filter_names:
                err(f"{base}/settings.json", f'"ignores" names {x}, which is no filter (filters: {", ".join(filter_names) or "none"})')
        vtext = vf.read_text(encoding="utf-8") if vf.is_file() else None
        if vtext is None and kind != "text":
            err(f"{base}/visual.js", "missing")
        vconsts = header_consts(vtext or "")
        if "file" in vconsts and vconsts["file"] != sid:
            err(f"{base}/visual.js", f'const file is {json.dumps(vconsts["file"])}; a dashboard visual reads its section\'s rows: '
                f'const file = "{sid}";')
        extra_src = [k for k, v in vconsts.items() if k.endswith("_file") and v]
        if extra_src:
            err(f"{base}/visual.js", f"names a second source ({', '.join(extra_src)}); a dashboard visual reads only its section's "
                "rows: add those columns to the rows in data.py")
        dtext = df.read_text(encoding="utf-8") if df.is_file() else None
        if dtext is None:
            err(f"{base}/data.py", "missing")
        elif not re.search(r"^def run\s*\(", dtext, re.M):
            err(f"{base}/data.py", "defines no run(db, filters)")
            dtext = None
        for fname, text in (("visual.js", vtext), ("data.py", df.read_text(encoding="utf-8") if df.is_file() else None)):
            for n, ln in enumerate((text or "").split("\n"), 1):
                hit = re.search(r"(?://|#)\s*MANUAL:\s*(.*)$", ln)
                if hit:
                    warn(f"{base}/{fname}", f"line {n}: MANUAL: {hit.group(1).strip()}")
        if vtext:   # the library's sample words still in the copy (the item's own when the library is found)
            for n, w in sample_spots(vtext, library_samples(check_lib, copied_id(vtext)) + recorded_samples(vtext)):
                warn(f"{base}/visual.js", f'line {n}: the library\'s sample words "{cut(w, 90)}" are still there: write your own')
            cid = copied_id(vtext)
            if check_lib is not None and cid and not re.search(r"^export const css\s*=", vtext, re.M):
                lf = [p for p in sorted((check_lib / "items").glob(f"*/{cid}-*")) if p.is_dir()]
                if lf and list(lf[0].glob("*.css")):
                    warn(f"{base}/visual.js", f"{cid} keeps its styles in a css file, which this copy lacks, so it draws unstyled "
                         f"(an older copy): python run.py swap {sid} --use {cid} copies it again with its styles")
            vc = header_consts(vtext).get("value")
            body_rows = vtext.split("\nexport ", 1)[-1].count('"rows"')
            if kind == "table" and (vc == "rows" or (isinstance(vc, list) and "rows" in vc)) and re.search(r"h\.title\(", vtext) \
                    and not body_rows:
                warn(f"{base}/visual.js", 'its value column "rows" shows as the heading "Rows": name the count for the reader '
                     '(count_by(..., name="claim_lines") in data.py, and the value line here)')
        # the words: formats now, figures after each run
        refs = []
        for key in ("headline", "note", "basis"):
            for t in lines(key):
                for x in NOTE_RE.findall(t):
                    shown_notes.setdefault(x, f"{base}/settings.json")
                for r in REF_RE.finditer(t):
                    inner = r.group(1)
                    metric, bar, fmt = inner.partition("|")
                    fmt = fmt.split(":", 1)[0].strip()
                    if not bar or not fmt:
                        err(f"{base}/settings.json", f"{key} {{{inner}}}: no format (write {{name|format}}, e.g. {{total|compact}})")
                    elif not format_ok(fmt):
                        err(f"{base}/settings.json", f'{key} {{{inner}}}: unknown format "{fmt}" (word formats: {", ".join(WORD_FORMATS)}; '
                            'or a library one: "$short", ",", ".1%" ...)')
                    refs.append((key, inner, metric.strip()))
        for x in NOTE_RE.findall(vtext or ""):
            shown_notes.setdefault(x, f"{base}/visual.js")
        if isinstance(st.get("commentary"), str) and st["commentary"]:
            shown_units.setdefault(st["commentary"], f"{base}/settings.json")
        if dtext is None or db is None:
            continue
        slots, vcols = visual_columns(vtext or "")
        want = list(dict.fromkeys(c for cs in vcols.values() for c in cs))
        num_cols = [c for s in slots if s["kind"] in ("number", "figure") for c in vcols.get(s["key"], [])]
        try:
            spec = importlib.util.spec_from_file_location(f"check_{sid}", df)
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
        except Exception as e:   # noqa: BLE001 - said, not raised
            said_at = plain_error(e, f"{base}/data.py")
            err(said_at.split(": ", 1)[0], f"could not be read: {said_at.split(': ', 1)[1]}")
            continue
        said, ran = {}, []   # (file, message with @ for the run) -> the runs it held under; one line when it held under every run
        say = lambda f, msg, label: said.setdefault((f, msg), []).append(label)  # noqa: E731
        for label, fname, fval in runs:
            if fname and (fname in ignores or not reaches(place_of.get(fname), sid, tab_of.get(sid))):
                continue
            ran.append(label)
            try:
                out = mod.run(db, {fname: fval} if fname else {})
            except Exception as e:   # noqa: BLE001
                said_at = plain_error(e, f"{base}/data.py")   # "sections/<id>/data.py[ line N]: words"
                say(said_at.split(": ", 1)[0], f"run failed @: {said_at.split(': ', 1)[1]}", label)
                continue
            if not isinstance(out, dict) or "rows" not in out or "figures" not in out:
                err(f"{base}/data.py", f'run must return {{"rows": [...], "figures": {{...}}}} ({label})')
                continue
            rows, figures = as_plain_rows(out.get("rows")), out.get("figures") or {}
            if rows is None or not isinstance(figures, dict):
                err(f"{base}/data.py", f'"rows" must be a list of dicts and "figures" a dict ({label})')
                continue
            for key, inner, metric in refs:
                if metric not in figures:
                    say(f"{base}/settings.json", f'{key} {{{inner}}}: no figure "{metric}" @ (data.py returns: '
                        f'{", ".join(figures) or "none"}){near(metric, list(figures))}', label)
            if fname is None:   # with no filter set: figures in a ratio format, empty figures
                first_rows[sid] = rows
                used = {x for _, _, x in refs}
                for key, inner, metric in refs:
                    prob = ratio_problem(inner, metric, figures) if metric in figures else None
                    if prob:
                        warn(f"{base}/settings.json", f"{key} {prob}")
                for k, v in figures.items():
                    if v is None or (isinstance(v, float) and v != v):
                        warn(f"{base}/data.py", f'figure "{k}" is empty with no filter set' + (" (the words use it)" if k in used else ""))
            if vtext is None:
                continue
            if not rows:
                say(f"{base}/data.py", f"returns no rows @: the {kind} would be empty", label)
                continue
            have = set(k for r in rows for k in r)
            lost = [c for c in want if c not in have]
            if lost:
                say(f"{base}/data.py", f"its rows have no column {', '.join(lost)} @, which visual.js names "
                    f"(rows have: {', '.join(sorted(have))})", label)
            if fname is None:   # the rows with no filter set: too many, numbers typed as text, a percent format on values over 2
                if len(rows) > ROW_LIMIT:
                    err(f"{base}/data.py", f"returns {len(rows):,} rows with no filter set; a visual reads a prepared table: aggregate it in data.py")
                typed = [c for c in dict.fromkeys(k for r in rows for k in r)
                         if any(isinstance(r.get(c), str) and re.fullmatch(r"-?[\d,]*\d(\.\d+)?", r[c].strip()) and ("," in r[c] or "." in r[c])
                                for r in rows)]
                for c in typed:
                    warn(f"{base}/data.py", f'column "{c}" holds numbers typed as text, so no format reaches it (no $ or %): '
                         "return plain numbers")
                for s in slots:
                    if s["kind"] == "text" and s["count"] != "figure":
                        continue
                    fc = "format" if format_slot("format", slots) == s["key"] else f"{s['key']}_format"
                    spec = vconsts.get(fc)
                    if not (isinstance(spec, str) and spec.endswith("%")):
                        continue
                    vals = [abs(v) for r in rows for c in vcols.get(s["key"], []) if (v := number(r.get(c))) is not None]
                    if vals and max(vals) > 2:
                        warn(f"{base}/visual.js", f'const {fc} = "{spec}" shows {", ".join(vcols[s["key"]])} as a percent of a ratio '
                             f"(0.066 shows 6.6%), but the values reach {plain_number(max(vals))}: return ratios from data.py, or choose a number format")
            if kind == "chart":
                cols = [c for c in num_cols if c in have] or [k for k in have if any(number(r.get(k)) is not None for r in rows)]
                vals = [number(r.get(c)) for r in rows for c in cols]
                if cols and all(not v for v in vals):
                    say(f"{base}/data.py", f"every value of {', '.join(cols)} is zero or empty @: the chart would be blank", label)
                if fname is None:
                    series = len(vcols.get("value", [])) or 1
                    if re.search(r"""type\s*:\s*["']bar["']""", vtext) and len(rows) > 20:
                        warn(f"{base}/visual.js", f"draws {len(rows)} bars with nothing chosen (20 at most reads well)")
                    if re.search(r"""type\s*:\s*["']line["']""", vtext) and series > 8:
                        warn(f"{base}/visual.js", f"draws {series} lines with nothing chosen (8 at most reads well)")
        for (f, msg), labels in said.items():
            hint = ""
            set_by = list(dict.fromkeys(lb[5:].split("=", 1)[0] for lb in labels if lb.startswith("with ") and "=" in lb))
            if labels != ran and "with no filter" not in labels and set_by and ("would be blank" in msg or "would be empty" in msg):
                hint = (f'; if this section should not follow {" or ".join(set_by)}, add {json.dumps(set_by)} to "ignores" in '
                        f"{base}/settings.json")
            err(f, msg.replace(" @", "" if labels == ran else " " + ", ".join(labels)) + hint)

    # ---- the masthead the map names, and its boxes: the period box reads the meta, every other box a section's rows
    def manual_lines(path: Path):
        for n, ln in enumerate(path.read_text(encoding="utf-8").split("\n"), 1):
            hit = re.search(r"(?://|#)\s*MANUAL:\s*(.*)$", ln)
            if hit:
                warn(rel(path), f"line {n}: MANUAL: {hit.group(1).strip()}")
    mh = m.get("masthead")
    if mh is not None:
        mf = ROOT / str(mh)
        if not isinstance(mh, str) or not mh or not mf.is_file():
            err("page-map.json", f'"masthead": {json.dumps(mh)} does not exist (python run.py masthead <MH id> copies one; '
                "python run.py masthead --none takes the line out)")
        else:
            if not mf.with_suffix(".css").is_file():
                warn(rel(mf), f"no {mf.with_suffix('.css').name} beside it: the masthead draws unstyled")
            places = list(dict.fromkeys(PLACE_RE.findall(mf.read_text(encoding="utf-8"))))
            pbox = ROOT / MASTHEAD_BOX
            if "period" in places and not pbox.is_file():
                warn(rel(mf), f"its {{{{period}}}} place has no box: python run.py masthead <MH id> writes {MASTHEAD_BOX}")
            for box in [pbox] + sorted(ROOT.glob("masthead.*.visual.js")):
                if not box.is_file():
                    continue
                text = box.read_text(encoding="utf-8")
                consts = header_consts(text)
                slots, vcols = visual_columns(text)
                manual_lines(box)
                if not text.strip() or not re.search(r"^export default", text, re.M):
                    err(box.name, "has no export default (the box's drawing)")
                extra = [k for k, v in consts.items() if k.endswith("_file") and v]
                if extra:
                    err(box.name, f"names a second source ({', '.join(extra)}); a box reads one: add those columns to its rows")
                named = list(dict.fromkeys(c for cs in vcols.values() for c in cs))
                src = consts.get("file", "")
                if box == pbox:
                    if src != "meta":
                        err(box.name, f'const file is {json.dumps(src)}; the period box reads GET /api/meta: const file = "meta";')
                    else:
                        bad = [c for c in named if c not in META_COLS]
                        if bad:
                            err(box.name, f"names {', '.join(bad)}, which the meta row does not have ({', '.join(META_COLS)})")
                    continue
                spot = box.name.split(".")[1]
                if spot not in places:
                    warn(box.name, f"{mf.name} has no {{{{{spot}}}}} place, so this box shows nowhere (its places: {', '.join(places) or 'none'})")
                if src is None:
                    continue   # its MANUAL line says it: not pointed at a section yet
                if not isinstance(src, str) or src not in folders:
                    err(box.name, f"const file is {json.dumps(src)}, which is no section{near(str(src), folders)}; a box reads one "
                        f"section's rows: const file = \"<section id>\"; (python run.py masthead <MH id> --box {spot} --file <section id>)")
                    continue
                rows = first_rows.get(src)
                have = set(k for r in rows or [] for k in r)
                lost = [c for c in named if c not in have]
                if rows and lost:
                    err(box.name, f"names {', '.join(lost)}, which {src}'s rows do not have (they have: {', '.join(sorted(have))})")
            for p in places:
                if p not in MASTHEAD_WORDS and p != "period" and not (ROOT / f"masthead.{p}.visual.js").is_file():
                    warn(rel(mf), f"its {{{{{p}}}}} place has no box (masthead.{p}.visual.js): python run.py masthead <MH id> writes it")

    for p in sorted(ROOT.glob("*.old.txt")):   # a copy's earlier file (theme, masthead, frame ...)
        warn(p.name, f"the file before a copy; redo any hand edits in {p.name[:-8]}, then delete it")

    # ---- prepare/<table>.py: each defines build(db) or build(db, settings), run by load.py
    for p in sorted((ROOT / "prepare").glob("*.py")) if (ROOT / "prepare").is_dir() else []:
        if p.name.startswith("_"):
            continue
        text = p.read_text(encoding="utf-8")
        if not re.search(r"^def build\s*\(", text, re.M):
            err(f"prepare/{p.name}", "defines no build(db) or build(db, settings); load.py runs it to make the table "
                f"{p.stem} (it returns a SELECT, a DataFrame, or makes the table itself)")
        elif not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", p.stem):
            err(f"prepare/{p.name}", f"{p.stem} is not a usable table name (letters, numbers, _)")
        manual_lines(p)

    # ---- reports/<name>.json: what tools/export.py reads (tabs or sections, filters)
    on_map = [s for t in tabs if isinstance(t, dict) for s in flatten(t.get("sections") or [])]
    specs = {f["name"]: f for f in fl if isinstance(f, dict) and f.get("name")}
    for rf in sorted((ROOT / "reports").glob("*.json")) if (ROOT / "reports").is_dir() else []:
        where = f"reports/{rf.name}"
        try:
            r = json.loads(rf.read_text(encoding="utf-8").lstrip("\ufeff"))
        except ValueError as e:
            err(where, f"not valid JSON ({e})")
            continue
        if not isinstance(r, dict):
            err(where, 'must be one JSON object {"title": "...", "tabs": [...], "filters": {...}}')
            continue
        if not re.fullmatch(r"[A-Za-z0-9_.-]+", rf.stem):
            err(where, f'"{rf.stem}" is not a report name (letters, digits, - _ .)')
        for k in r:
            if k not in ("title", "tabs", "sections", "filters"):
                warn(where, f'unknown key "{k}" (keys: title, tabs, sections, filters)')
        if r.get("tabs") and r.get("sections"):
            warn(where, '"tabs" and "sections" both given: the export goes by "sections"')
        for key, pool, what in (("tabs", tab_ids, "tab"), ("sections", on_map, "section on a tab")):
            v = r.get(key)
            if v is None:
                continue
            if not isinstance(v, list) or not all(isinstance(x, str) for x in v):
                err(where, f'"{key}" is a list of {what} ids')
                continue
            for x in v:
                if x not in pool:
                    err(where, f'"{key}" names {x}, which is no {what}{near(x, pool)}')
        fs = r.get("filters")
        if fs is None:
            continue
        if not isinstance(fs, dict):
            err(where, '"filters" is {"<filter name>": {"options": [...]} or {"value": "...", "locked": true} or {}}')
            continue
        for n, want in fs.items():
            if n not in specs:
                err(where, f'"filters" names {n}, which is no filter in page-map.json (filters: {", ".join(specs) or "none"}){near(n, list(specs))}')
                continue
            if not isinstance(want, dict):
                err(where, f'filters {n}: give {{}}, {{"options": [...]}} or {{"value": "...", "locked": true}}')
                continue
            f = specs[n]
            listed = base_kind(f.get("kind")) in ("dropdown", "multi-select") and not f.get("reloads")
            values = None
            if listed and db is not None:
                col = f.get("column", n)
                values = sorted({str(x[0]) for t, c in table_cols.items() if col in c
                                 for x in db.execute(f'SELECT DISTINCT "{col}" FROM "{t}"').fetchall() if x[0] is not None})
            if want.get("locked"):
                if "value" not in want:
                    err(where, f'filters {n}: "locked" needs a "value"')
                elif values is not None and str(want["value"]) not in values:
                    err(where, f'filters {n}: no value "{want["value"]}" (values: {", ".join(values[:12])})')
                continue
            if base_kind(f.get("kind")) != "dropdown" or f.get("reloads"):
                err(where, f"filters {n}: a {'slow' if f.get('reloads') else base_kind(f.get('kind'))} filter cannot stay selectable "
                    'offline (only a dropdown): lock it ({"value": "...", "locked": true}) or leave it out')
                continue
            opts = want.get("options")
            if opts is not None and (not isinstance(opts, list) or (values is not None and any(str(o) not in values for o in opts))):
                bad = [str(o) for o in opts if values is not None and str(o) not in values] if isinstance(opts, list) else []
                err(where, f'filters {n}: "options" ' + (f"names {', '.join(bad)}, not among its values ({', '.join(values[:12])})"
                                                         if bad else "is a list of its values"))
            if want.get("value") not in (None, "All") and isinstance(opts, list) and str(want["value"]) not in [str(o) for o in opts]:
                err(where, f'filters {n}: starts on "{want["value"]}", which is not among its options')
    # ---- masthead.py: the masthead's "Data through" (the frame's own masthead and a library masthead's period box)
    if db is not None:
        _, why_through = masthead_through(db)
        if why_through:
            (err if "failed" in why_through.split(":", 1)[0] else warn)("masthead.py", why_through)
    if db is not None:
        db.close()

    # ---- each tab opens with a summary (a text or hero section): the answer first, then the sections that back it
    for t in tabs:
        if not (isinstance(t, dict) and isinstance(t.get("sections"), list) and t["sections"]):
            continue
        first = flatten(t["sections"][:1])
        if first and first[0] in kinds and kinds[first[0]] not in ("text", "hero"):
            warn("page-map.json", f'tab {t.get("id")} does not open with a summary: its first section is {first[0]} (kind '
                 f'{kinds[first[0]]}). Add one (a text or hero section, e.g. LY-10, LY-11, LY-12): python run.py new-section summary '
                 f'--use LY-12 --tab {t.get("id")} --table <table>, then move its line first in the tab')

    # ---- the notes in commentary.json
    cfile = ROOT / "commentary.json"
    items = []
    if cfile.is_file():
        try:
            raw = json.loads(cfile.read_text(encoding="utf-8"))
            items = raw if isinstance(raw, list) else raw.get("items", []) if isinstance(raw, dict) else []
        except ValueError as e:
            err("commentary.json", f"not valid JSON ({e})")
    items = [it for it in items if isinstance(it, dict) and isinstance(it.get("id"), str)]
    notes = {it["id"] for it in items if isinstance(it.get("commentary"), str) and not it.get("filters") and not it.get("generated")}
    units = {it["id"] for it in items if isinstance(it.get("commentary"), list)}
    for x, where in shown_notes.items():
        if x not in notes:
            err(where, f"[[{x}]] has no note in commentary.json"
                + (" (that id is a generated unit: name it with \"commentary\" in settings.json)" if x in units else ""))
    for x, where in shown_units.items():
        if x not in units:
            err(where, f'"commentary": "{x}" has no entry in commentary.json'
                + (" (that id is a note: show it with [[%s]] in a note line)" % x if x in notes else ""))
    for x in sorted((notes | units) - set(shown_notes) - set(shown_units)):
        warn("commentary.json", f"{x}: nothing shows it (no [[{x}]] in a note, no \"commentary\": \"{x}\" in a settings.json)")
    for it in items:
        for t in [it["commentary"]] if isinstance(it.get("commentary"), str) else it.get("commentary") or []:
            if isinstance(t, str) and REF_RE.search(t):
                warn("commentary.json", f"{it['id']}: {REF_RE.search(t).group(0)} inside a note; a figure goes in the section's own sentence")

    # ---- a path to this machine or to the design library, saved in any dashboard file
    for p in sorted(ROOT.rglob("*")):
        parts = p.relative_to(ROOT).parts
        if (not p.is_file() or p.suffix.lower() not in SCAN_SUFFIXES or any(x in SCAN_SKIP_DIRS for x in parts[:-1])
                or (len(parts) == 1 and p.name in SCAN_SKIP_FILES) or (len(parts) == 2 and parts[0] == "tools" and p.suffix == ".py")
                or re.match(r"echarts.*\.js$", p.name) or p.stat().st_size > 3_000_000):
            continue
        for n, ln in enumerate(p.read_text(encoding="utf-8", errors="replace").split("\n"), 1):
            low = ln.lower()
            for rx, what, word in ((MACHINE_RE, "a path to this machine", ("users", "home", "documents")),
                                   (LIBRARY_RE, "a path to the design library", ("design-library",))):
                hit = rx.search(ln) if any(w in low for w in word) else None   # the word first: a long one-token line is slow to search
                if hit and not hit.group(0).lower().startswith(("http:", "https:")):
                    err(rel(p), f"line {n}: {what} ({hit.group(0)[:80]}); a dashboard keeps only paths inside its own folder")
    return finish(len(folders), len(fl))


# ------------------------------------------------------------------ shot: a picture of each tab (server.py, hidden Chrome or Edge)

BROWSERS = [   # Chrome first: hidden Edge writes no picture on some machines
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "~/AppData/Local/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "~/AppData/Local/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
]
BROWSER_GLOBS = ["/opt/pw-browsers/chromium-*/chrome-linux*/chrome", "~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome"]
BROWSER_NAMES = ["google-chrome", "google-chrome-stable", "chrome", "chromium", "chromium-browser",
                 "msedge", "microsoft-edge", "microsoft-edge-stable"]


def browsers() -> list:
    import glob
    found = []
    more = [Path(g) for pat in BROWSER_GLOBS for g in sorted(glob.glob(os.path.expanduser(pat)))]
    for p in [Path(b).expanduser() for b in BROWSERS] + [Path(w) for w in (shutil.which(n) for n in BROWSER_NAMES) if w] + more:
        if p.is_file() and p.resolve() not in [f.resolve() for f in found]:
            found.append(p)
    return found


def free_port() -> int:
    import socket
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def http_get(url: str, timeout: float = 2):
    import urllib.request
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return r.status, r.read()
    except Exception:   # noqa: BLE001 - no answer is an answer
        return None, b""


def serves_this_folder(port: int) -> bool:
    """A server on the port that answers /api/health and serves this folder's page-map.json, app.js and styles.css."""
    if http_get(f"http://127.0.0.1:{port}/api/health")[0] != 200:
        return False
    for f in ("page-map.json", "app.js", "styles.css"):
        st, body = http_get(f"http://127.0.0.1:{port}/{f}")
        if (ROOT / f).is_file() and (st != 200 or body != (ROOT / f).read_bytes()):
            return False
    return True


def start_server(dev: bool = False):
    """server.py's app on a free port, hidden (dev: as python server.py --dev): (process, port, log) or a stop."""
    port = free_port()
    code = ("import sys, uvicorn; sys.path.insert(0, sys.argv[1]); import server; "
            + ("server.DEV = True; " if dev else "")
            + "uvicorn.run(server.app, host='127.0.0.1', port=int(sys.argv[2]), log_level='warning')")
    log = tempfile.TemporaryFile()
    proc = subprocess.Popen([sys.executable, "-c", code, str(ROOT), str(port)], cwd=str(ROOT), stdout=log, stderr=log,
                            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    for _ in range(80):
        if proc.poll() is not None:
            break
        if http_get(f"http://127.0.0.1:{port}/api/health", 1)[0] == 200:
            return proc, port, log
        time.sleep(0.25)
    stop_server(proc, None)
    log.seek(0)
    last = [x for x in log.read().decode("utf-8", "replace").splitlines() if x.strip()][-2:]
    log.close()
    raise Stop(f"server.py did not start ({' | '.join(last) or 'no message'}); run python server.py to see why")


def stop_server(proc, log):
    if proc and proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(5)
        except subprocess.TimeoutExpired:
            proc.kill()
    if log:
        log.close()


class Browser:
    """A hidden Chrome or Edge with one page, driven over the DevTools protocol (a small websocket client, no packages).
    errors collects console errors, uncaught exceptions and failed requests from the moment it connects."""

    def __init__(self, exe: Path, width: int, height: int):
        import socket
        from urllib.parse import urlparse
        self.profile = tempfile.mkdtemp(prefix="dash-shot-")
        args = [str(exe), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
                f"--user-data-dir={self.profile}", "--remote-debugging-port=0", f"--window-size={width},{height}", "about:blank"]
        if hasattr(os, "geteuid") and os.geteuid() == 0:
            args.append("--no-sandbox")
        self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                     creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        self.sock, self.buf, self.id, self.errors, self.urls = None, bytearray(), 0, [], {}
        port_file, page = Path(self.profile) / "DevToolsActivePort", None
        for _ in range(80):
            if self.proc.poll() is not None:
                raise OSError(f"{exe.name} closed at start")
            if port_file.is_file() and port_file.read_text().strip():
                port = port_file.read_text().split()[0]
                st, body = http_get(f"http://127.0.0.1:{port}/json/list")
                page = next((t for t in json.loads(body or b"[]") if t.get("type") == "page"), None) if st == 200 else None
                if page:
                    break
            time.sleep(0.25)
        if not page:
            raise OSError(f"{exe.name} opened no debugging port")
        u = urlparse(page["webSocketDebuggerUrl"])
        self.sock = socket.create_connection((u.hostname, u.port), timeout=60)
        key = __import__("base64").b64encode(os.urandom(16)).decode()
        self.sock.sendall((f"GET {u.path} HTTP/1.1\r\nHost: {u.hostname}:{u.port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                           f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        while b"\r\n\r\n" not in self.buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise OSError("the browser refused the connection")
            self.buf += chunk
        head, _, rest = bytes(self.buf).partition(b"\r\n\r\n")
        if b" 101" not in head.split(b"\r\n", 1)[0]:
            raise OSError("the browser refused the connection")
        self.buf = bytearray(rest)
        for method in ("Page.enable", "Runtime.enable", "Log.enable", "Network.enable"):
            self.send(method)
        self.size(width, height)

    def _read(self, n: int) -> bytes:
        while len(self.buf) < n:
            chunk = self.sock.recv(max(65536, n - len(self.buf)))
            if not chunk:
                raise OSError("the browser closed the connection")
            self.buf += chunk
        out = bytes(self.buf[:n])
        del self.buf[:n]
        return out

    def _frame(self, op: int, data: bytes):
        n, head = len(data), bytearray([0x80 | op])
        head += bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + n.to_bytes(2, "big") if n < 65536 else bytes([0x80 | 127]) + n.to_bytes(8, "big")
        mask = os.urandom(4)
        self.sock.sendall(bytes(head) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def _message(self) -> dict:
        msg = bytearray()
        while True:
            b0, b1 = self._read(2)
            n = b1 & 0x7F
            n = int.from_bytes(self._read(2 if n == 126 else 8), "big") if n >= 126 else n
            mask = self._read(4) if b1 & 0x80 else None
            data = self._read(n)
            if mask:
                data = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
            op = b0 & 0x0F
            if op == 8:
                raise OSError("the browser closed the connection")
            if op == 9:
                self._frame(10, data)
                continue
            msg += data
            if b0 & 0x80 and op in (0, 1, 2):
                return json.loads(msg.decode("utf-8", "replace"))

    def _event(self, msg: dict):
        method, p = msg.get("method"), msg.get("params") or {}
        short = lambda u: re.sub(r"^https?://(localhost|127\.0\.0\.1):\d+", "", str(u or ""))  # noqa: E731
        if method == "Runtime.consoleAPICalled" and p.get("type") in ("error", "assert"):
            self.errors.append("console error: " + " ".join(str(x.get("value", x.get("description", ""))) for x in p.get("args", []))[:300])
        elif method == "Runtime.exceptionThrown":
            d = p.get("exceptionDetails", {})
            self.errors.append("uncaught: " + str((d.get("exception") or {}).get("description") or d.get("text") or "").split("\n")[0])
        elif method == "Log.entryAdded" and p.get("entry", {}).get("level") == "error" and p["entry"].get("source") != "network":
            e = p["entry"]
            self.errors.append(f"browser log: {e.get('text', '')[:300]}" + (f" ({short(e.get('url'))})" if e.get("url") else ""))
        elif method == "Network.requestWillBeSent":
            self.urls[p.get("requestId")] = p.get("request", {}).get("url")
        elif method == "Network.responseReceived" and p.get("response", {}).get("status", 0) >= 400:
            self.errors.append(f"failed request: {p['response']['status']} {short(p['response'].get('url'))}")
        elif method == "Network.loadingFailed" and not p.get("canceled"):
            self.errors.append(f"failed request: {p.get('errorText')} {short(self.urls.get(p.get('requestId')))}")

    def send(self, method: str, params: dict = None) -> dict:
        self.id += 1
        mine = self.id
        self._frame(1, json.dumps({"id": mine, "method": method, "params": params or {}}).encode())
        while True:
            msg = self._message()
            if msg.get("id") == mine:
                if "error" in msg:
                    raise OSError(f"{method}: {msg['error'].get('message')}")
                return msg.get("result") or {}
            if "method" in msg:
                self._event(msg)

    def evaluate(self, js: str):
        r = self.send("Runtime.evaluate", {"expression": js, "returnByValue": True, "awaitPromise": True})
        if r.get("exceptionDetails"):
            raise OSError(str(r["exceptionDetails"].get("text")))
        return (r.get("result") or {}).get("value")

    def size(self, width: int, height: int):
        self.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})

    def close(self):
        try:
            if self.sock:
                self.sock.close()
        except OSError:
            pass
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
        for _ in range(10):
            shutil.rmtree(self.profile, ignore_errors=True)
            if not Path(self.profile).exists():
                break
            time.sleep(0.3)


# Is every section on the tab drawn (or showing an error)? -> "busy" | "done"
SHOT_STATE = """(() => {
  if (document.readyState !== 'complete' || !document.querySelector('#root *') || document.querySelector('#root > .page.loading')) return 'busy';
  const panel = document.querySelector('section.tab-panel:not([data-tab-hidden])') || document.querySelector('.tabs-body');
  if (!panel) return document.querySelector('.section-error') ? 'done' : 'busy';
  const busy = [...panel.querySelectorAll('section.section')].some((s) => s.classList.contains('refreshing') || s.querySelector('.section-loading')
    || (!s.querySelector('.section-error') && s.querySelector('[data-visual]') && !s.querySelector('[data-visual][data-drawn]')));
  return busy ? 'busy' : 'done';
})()"""
# What a reader would see as wrong: sections and filter bars showing an error, layout faults, the runtime's checks
SHOT_FINDINGS = """(() => {
  const shown = (e) => !e.closest('[data-tab-hidden]');
  return {
    errors: [...document.querySelectorAll('.section-error, .filter-error')].filter(shown)
      .map((e) => `${e.closest('section.section')?.id ?? 'page'} shows: ${e.textContent.trim().slice(0, 240)}`),
    faults: [...document.querySelectorAll('section.section[data-faults]')].filter(shown).map((s) => [s.id, s.dataset.faults]),
    checks: [...document.querySelectorAll('section.section [data-visual][data-checks]')].filter(shown)
      .flatMap((x) => x.dataset.checks.split('\\n').map((c) => [x.closest('section.section').id, c])),
  };
})()"""


def shoot_tab(b: Browser, url: str, width: int, out: Path, picture: bool = True) -> dict:
    """One tab's picture: navigate, wait until each section has drawn or shows an error, full height, save."""
    b.errors.clear()
    b.size(width, 1800)
    b.send("Page.navigate", {"url": "about:blank"})
    b.send("Page.navigate", {"url": url})

    def settle():
        for _ in range(240):   # 60 seconds at most
            try:
                if b.evaluate(SHOT_STATE) == "done":
                    return True
            except OSError:
                pass
            time.sleep(0.25)
        return False
    done = settle()
    time.sleep(0.9)   # charts finish drawing and fitting after the data arrives
    h = int(b.evaluate("(() => { const kids = [...document.querySelectorAll('#root .page > *')];"   # the content's bottom, not the window's
                       " const corner = document.querySelector('[data-dv-corner]');"   # dev view: room under the content for the corner
                       " const room = corner ? corner.offsetHeight + 20 : 0;"
                       " return kids.length ? Math.ceil(Math.max(...kids.map((e) => e.getBoundingClientRect().bottom)) + scrollY + 24 + room)"
                       " : Math.ceil(document.documentElement.scrollHeight); })()") or 900)
    b.size(width, min(12000, max(400, h)))
    time.sleep(0.5)
    done = settle() and done
    if picture:
        data = b.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True}).get("data")
        if not data:
            raise OSError("the browser gave back no picture")
        import base64
        out.write_bytes(base64.b64decode(data))
    found = b.evaluate(SHOT_FINDINGS) or {}
    if "dev=1" in url:   # the dev corner's counts ("green": every one checked)
        found["dev"] = b.evaluate("[...(document.querySelector('[data-dv-corner]')?.children ?? [])].map((e) => e.textContent"
                                  " + (e.classList.contains('done') ? ' green' : '')).join(' | ')")
    if not done:
        found.setdefault("errors", []).append("not every section had drawn after 60 seconds")
    found["page"] = list(dict.fromkeys(b.errors))
    return found


def shot_cmd(a) -> int:
    m = read_map()
    tab_ids = [t["id"] for t in m.get("tabs") or []]
    width = a.width or 1280
    if width < 320 or width > 4000:
        raise Stop("--width: between 320 and 4000 (e.g. 600 for a narrow window)")
    if len(a.rest) > 1:
        raise Stop("use: python run.py shot [tab id] [--width 1280] [--set name=value ...] [--dev] [--no-picture]")
    if a.rest and a.rest[0] not in tab_ids:
        raise Stop(f'no tab "{a.rest[0]}" (tabs: {", ".join(tab_ids) or "none"})')
    specs = {f.get("name"): f for f in (m.get("filters") or []) if isinstance(f, dict)} if isinstance(m.get("filters"), list) else {}
    chosen = []
    for kv in a.set or []:
        k, eq, v = str(kv).partition("=")
        if not eq or not k.strip():
            raise Stop(f"--set {kv}: write name=value (e.g. --set claim_type=facility)")
        if k.strip() not in specs:
            raise Stop(f'--set {k}: no filter named {k} in page-map.json (filters: {", ".join(specs) or "none"})')
        chosen.append((k.strip(), v))
    tabs = [a.rest[0]] if a.rest else (tab_ids or [None])
    file_url = None
    if a.file:   # an offline report file: pictured from its path, no server
        fp = Path(a.file).expanduser()
        fp = fp if fp.is_absolute() else ROOT / fp
        if not fp.is_file():
            raise Stop(f"--file {a.file}: no such file (python run.py export <name> writes exports/<name>.html)")
        if a.dev:
            raise Stop("--dev pictures the served page; leave it out with --file")
        file_url, tabs = fp.resolve().as_uri(), ([a.rest[0]] if a.rest else [None])
    exes = browsers()
    if not exes:
        raise Stop("no Chrome or Edge found (looked in the standard Windows, macOS and Linux places and on the path)")
    if not DB.is_file() and not file_url:
        raise Stop("no data/app.duckdb yet: python load.py first")
    from urllib.parse import urlencode
    proc = log = None
    port = int((json.loads((ROOT / "dashboard.config.json").read_text(encoding="utf-8")).get("server") or {}).get("port", 8766)) \
        if (ROOT / "dashboard.config.json").is_file() else 8766
    running = bool(file_url) or serves_this_folder(port)
    if file_url:
        print(f"shot: pictured the file {a.file} (no server)")
    elif running and a.dev and http_get(f"http://127.0.0.1:{port}/__dev/ref")[0] != 200:
        running = False   # a server without --dev: the picture would say editing is off
    if file_url:
        pass
    elif running:
        print(f"shot: pictured the server already running on port {port}" + (" (python server.py --dev)" if a.dev else ""))
    else:
        own = port
        proc, port, log = start_server(a.dev)
        print(f"shot: started server.py{' --dev' if a.dev else ''} on port {port} for this picture")
        if a.dev:
            print(f"shot: to picture your own dev server instead, run python server.py --dev (port {own}) and shot --dev again")
    folder = Path(tempfile.gettempdir()) / "dashboard-shots" / ROOT.name
    folder.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    worst = 0
    try:
        st, body = http_get(f"http://127.0.0.1:{port}/api/filters", 10) if not file_url else (0, b"")
        choices = (json.loads(body or b"{}").get("filters") or {}) if st == 200 else {}
        for k, v in chosen:
            listed = (choices.get(k) or {}).get("choices")
            if isinstance(listed, list) and v not in listed:
                print(f'shot: {k}={v} is not one of its choices ({", ".join(listed[:12])}); the page shows All')
        wrote, tried = None, []
        for exe in exes:
            b = None
            results = []
            try:
                b = Browser(exe, width, 1800)
                for t in tabs:
                    q = urlencode(([("tab", t)] if t else []) + chosen)
                    url = (file_url if file_url else f"http://127.0.0.1:{port}/") + f"?shot={stamp}" + ("&dev=1" if a.dev else "")
                    url += f"#{q}" if q else ""
                    name = "-".join(([Path(file_url).stem] if file_url else []) + [t or "page"] + [f"{k}-{v}" for k, v in chosen]
                                    + ([f"w{width}"] if width != 1280 else []) + (["dev"] if a.dev else []))
                    out = folder / f"{re.sub(r'[^A-Za-z0-9_-]+', '-', name)}-{stamp}.png"
                    out.unlink(missing_ok=True)
                    results.append((out, url, shoot_tab(b, url, width, out, not a.no_picture)))
                wrote = exe
            except (OSError, ValueError) as e:
                tried.append(f"{exe.name}: {e}")
            finally:
                if b:
                    b.close()
            if wrote:
                break
        if not wrote:
            raise Stop(f"no browser wrote a picture ({'; '.join(tried)})")
        if tried:
            print(f"shot: {'; '.join(tried)}; {wrote.name} wrote the pictures")
        for out, url, found in results:
            print(f"shot: {'' if a.no_picture else str(out) + ' '}({url.split('?', 1)[0]}{'?dev=1' if a.dev else ''}{('#' + url.split('#', 1)[1]) if '#' in url else ''})")
            if a.dev:
                print(f"dev: {found.get('dev') or 'the dev layer did not load'}")
            for sid, faults in found.get("faults") or []:
                for line in str(faults).split(" | "):
                    print(f"  check {sid} (sections/{sid}/visual.js): {line}")
            for sid, c in found.get("checks") or []:
                print(f"  {'warning' if c.startswith('warning: ') else 'check'} {sid} (sections/{sid}/visual.js): {c.removeprefix('warning: ')}")
            errs = [e for e in dict.fromkeys((found.get("errors") or []) + (found.get("page") or []))
                    if not (a.dev and "/__dev/" in e) and not e.startswith("failed request: 404 /commentary.json")]   # no notes
            if errs:
                worst = 2
                print(f"page errors: {len(errs)}")
                for e in errs:
                    print(f"  {e}")
            else:
                print("page errors: none")
    finally:
        stop_server(proc, log)
    return worst


# ------------------------------------------------------------------ main

COMMANDS = {"new-section": new_section, "new-filter": new_filter, "theme": theme_cmd, "fonts": fonts_cmd, "card-frame": card_frame_cmd,
            "nav": nav_cmd, "motion": motion_cmd, "control": control_cmd, "update-library": update_library, "status": status_cmd,
            "check": check_cmd, "shot": shot_cmd, "show": show_cmd, "swap": swap_cmd, "reword": reword_cmd,
            "masthead": masthead_cmd}
PASSTHROUGH = ("export", "probe", "tables", "wording", "convert")   # run tools/<name>.py with the same arguments


def passthrough(name: str, args: list) -> int:
    tool = ROOT / "tools" / f"{name}.py"
    if not tool.is_file():
        print(f"not built: tools/{name}.py")
        return 1
    return subprocess.run([sys.executable, str(tool), *args], cwd=str(ROOT)).returncode


class Args(argparse.ArgumentParser):
    def error(self, message):
        raise Stop(f"{message} (python run.py help lists the commands)")


def main(argv=None) -> int:
    argv = sys.argv[1:] if argv is None else list(argv)
    if argv and argv[0] in PASSTHROUGH:
        return passthrough(argv[0], argv[1:])
    ap = Args(add_help=False)
    ap.add_argument("command", nargs="?")
    ap.add_argument("rest", nargs="*")
    for o in ("--library", "--use", "--own", "--tab", "--table", "--column", "--label", "--kind", "--place", "--on",
              "--headline", "--title", "--note", "--basis", "--caption", "--x-axis", "--y-axis", "--description"):
        ap.add_argument(o)
    ap.add_argument("--name", action="append")
    ap.add_argument("--format", action="append")
    ap.add_argument("--in", dest="in_")
    ap.add_argument("--slot", action="append")
    ap.add_argument("--only", action="append")
    ap.add_argument("--set", action="append")
    ap.add_argument("--width", type=int)
    for o in ("--options", "--choices", "--default", "--step", "--file", "--box"):
        ap.add_argument(o)
    ap.add_argument("--col", action="append")
    for o in ("--files-only", "--no-fonts", "--again", "--dev", "--reloads", "--none", "--no-picture"):
        ap.add_argument(o, action="store_true")
    ap.add_argument("-h", "--help", action="store_true")
    try:
        a = ap.parse_intermixed_args(argv)
        if a.help or a.command in (None, "help"):
            print(USAGE)
            return 0
        if a.command not in COMMANDS:
            raise Stop(f'no command "{a.command}" (commands: {", ".join([*COMMANDS, *PASSTHROUGH])}; python run.py help)')
        return COMMANDS[a.command](a)
    except Stop as e:
        print(f"STOP: {e} (nothing more was written)")
        return 1


if __name__ == "__main__":
    sys.exit(main())
