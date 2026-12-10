# Commands that check, list and picture this dashboard; everything in it is put there by hand.
# Reads: page-map.json, calculations/, words/, visuals/ (each section's table, words and picture, the block
#   // ==== <section id> ==== in visuals/<topic>.visual.js: pylib/layout.py and pylib/blocks.py say where),
#   commentary/ (shell.json and the files the page reads), load.py (its TABLES, never run),
#   masthead.py, the data (columns and rows, once python load.py has run: data/app.duckdb, or with slow filters the saved
#   copy the page starts on, data/copies/: pylib/copies.py); check: the design library's sample words when it is found
#   (--library <folder>, else design-library beside a .claude folder above). Nothing records the library.
# Writes: status and check write nothing; shot writes pictures to <temporary folder>/dashboard-shots/<folder name>/ and
#   starts server.py for the picture when none serves this folder (stopping only the one it started); export, probe,
#   tables, wording and data run tools/<name>.py (data writes nothing).
# Built by hand: copy library files in with an ordinary file copy and edit them (the dashboard skill's references/); check
#   names every step a hand can miss, status lists what each section is, why it is there, the filters that change it and
#   its totals against its table. A command that used to copy or fill a piece stops with the page that has its steps.
# Run from this folder: python run.py help (lists the commands), e.g. python run.py check, python run.py status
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
DB = ROOT / "data" / "app.duckdb"
sys.path.insert(0, str(ROOT))
from pylib import layout  # noqa: E402
ID_RE = re.compile(r"[A-Z]{2}-\d{2,}")

USAGE = """python run.py <command> ... (from the dashboard folder)

  status             tabs and their sections, sections on no tab; per section: its library id and kind, the table it
                     draws, its purpose (page-map.json "purpose"), its picture (visuals/<topic>.visual.js#<id>, with the
                     blocks that share it), the filters that change it, and with no filter set its row
                     count and each number column's total beside the same total taken straight from the data; each topic
                     (calculations/<topic>.py), its tables and the sections that draw each; filters, the masthead,
                     prepare scripts, offline reports, the saved copies of the data (which is newest, the version
                     filter, each version's commentary file), one line per file in commentary/ (the shell, each
                     version's words), tables and columns
  check [--library <folder>]
                     no server needed: the page map, every section (its table run with no filter, with each
                     dropdown's first value and each period grain; its picture drawn with no filter, then once per
                     value of each dropdown filter that reaches it, one filter at a time, 50 values at most, with a
                     line saying how many were drawn), the masthead and its boxes, prepare/*.py,
                     reports/*.json, the notes, saved paths. ERROR lines fail it (exit 1); warning lines do not.
                     Each step a hand can miss is named: a file not copied or not named in page-map.json, a section with
                     no "draws" line or one naming a missing table, words missing or in the wrong words file, a
                     placeholder naming a figure the table does not return, a library-only block left in a copied
                     visual, a const naming a column the table does not return, a filter that reaches a section but
                     cannot narrow it, a section with no purpose or no note. --library: where the
                     library's sample words are read from when it is not beside a .claude folder above
  shot [tab id] [--width 1280] [--set name=value ...] [--dev] [--no-picture]
                     a full-height picture of the tab (no tab: one per tab) in hidden Chrome or Edge, in a temporary
                     folder; then its page errors (console errors, failed requests, sections showing an error)
                     --dev: the dev view (?dev=1: labels shown, marks, editing on); prints dev: with the corner's counts.
                     It pictures a server already running with --dev on the config port, else starts its own with --dev
                     --no-picture: the same run and the same lines, but no picture file is written (and no path printed)
  shot [tab id] --file exports/<name>.html     a picture of an offline report file (no server); first a warning line
                     when a file it is made from changed after it was exported (export it again)
  tables [--sections <id,id>] [--by <filter,filter>] [--set <slow filter>=<value>]
                     scenario tables for commentary on one saved copy (--set picks it; default the newest)
  export <name>      exports/<name>.html from reports/<name>.json (its "filters" may name the slow filters' values)
  data <topic>.<table> [figures] [--filter <name>=<value> ...] [--set <slow filter>=<value>] [--json]
                     one table worked out as the server would for those filter choices (no --filter: none set; no --set:
                     the newest saved copy): its rows, or with figures the figures it returns, as JSON. Writes nothing,
                     starts no server. A deck's "draws" line dashboard::<topic>.<table> reads a table through it
  export | probe | tables | wording | data [args]
                     runs tools/<name>.py from this folder with the same arguments ("not built" when it is not there)

Sections, filters, the theme and the page top are put in by hand: the dashboard skill's references/add-a-section.md,
change-a-section.md and change-the-look.md."""


class Stop(Exception):
    pass


def rel(p: Path) -> str:
    return p.relative_to(ROOT).as_posix()


# ------------------------------------------------------------------ the design library (check reads its sample words, if found)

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


# ------------------------------------------------------------------ page-map.json

def read_map() -> dict:
    if not MAP_FILE.is_file():
        raise Stop("no page-map.json here: run this from a dashboard folder (a new dashboard is a copy of the dashboard skill's "
                   "starter-plain folder: references/add-a-section.md)")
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


def section_folders() -> list:
    """Every section: those the tabs list in page order, then any other with a "draws" line (pylib/layout.py)."""
    return layout.section_ids(layout.page_map())


def refuse_old():
    """Stop when the dashboard is in the older form, a folder per section (nothing is run until it is converted)."""
    old = layout.old_form()
    if old:
        raise Stop(old)


# ------------------------------------------------------------------ the data: tables and columns in data/app.duckdb

def slow_state():
    """(page map's slow filter lines, their usable saved copies newest first) from pylib/copies.py."""
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from pylib import copies
    specs = copies.slow_specs(copies.page_map(ROOT))
    return specs, copies.usable(copies.saved(ROOT), specs) if specs else []


def open_db():
    """A read-only connection to the data the page starts on (data/app.duckdb, or with slow filters the default saved
    copy), or (None, why)."""
    specs, found = slow_state()
    if specs:
        from pylib import copies
        if not found:
            return None, ("no saved copy of the data yet: run python load.py "
                          + " ".join(f"--set {f['name']}=<value>" for f in specs) + " (once per value the page should offer)")
        first = copies.default_copy(specs, found)
        try:
            import duckdb
            return duckdb.connect(str(first["db"]), read_only=True), ""
        except Exception as e:   # noqa: BLE001
            return None, f"data/copies/{first['folder'].name} could not be opened ({str(e).splitlines()[0]})"
    if not DB.is_file():
        if not load_tables() and not [p for p in (ROOT / "prepare").glob("*.py") if not p.name.startswith("_")]:
            return None, ("no data/app.duckdb yet, and load.py lists no input file: in load.py, add one line per file to TABLES, "
                          '"<table>": "<path to the file>" (its example line is commented out), then run python load.py')
        return None, "no data/app.duckdb yet (python load.py)"
    try:
        import duckdb
        return duckdb.connect(str(DB), read_only=True), ""
    except Exception as e:   # noqa: BLE001 - duckdb missing, or the file held by another writer
        return None, f"data/app.duckdb could not be opened ({str(e).splitlines()[0]})"


def load_tables() -> dict:
    """load.py's TABLES as written (read, never run): {table: path}; {} when it lists none or cannot be read."""
    import ast
    try:
        tree = ast.parse((ROOT / "load.py").read_text(encoding="utf-8"))
    except (OSError, SyntaxError, ValueError):
        return {}
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "TABLES" for t in node.targets):
            try:
                v = ast.literal_eval(node.value)
            except ValueError:
                return {"?": "?"}   # not plain values: taken as listing files
            return v if isinstance(v, dict) else {}
    return {}


def table_columns(db, table) -> dict:
    """{column: type} of a table, {} when there is none."""
    return {r[0]: r[1] for r in db.execute(
        "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = ? ORDER BY ordinal_position", [table]).fetchall()}


def table_names(db) -> list:
    return [r[0] for r in db.execute("SELECT table_name FROM information_schema.tables ORDER BY 1").fetchall()]


# ------------------------------------------------------------------ a visual's header: its slots (its // data: line) and const lines

SLOT_RE = re.compile(r"^([a-z][a-z0-9_-]*) \((text|number|figure), (one|one or more|optional|any|figure)\)$")
CONST_LINE = re.compile(r'^(\s*const\s+([A-Za-z_$][\w$]*)\s*=\s*)("(?:[^"\\]|\\.)*"|\[[^\]]*\]|\{[^}]*\}|-?\d[\d.eE+-]*|null)(\s*;?)(\s*//.*)?$')
LIBRARIES = [(re.compile(r"\bd3\.(select|selectAll|create|scale\w*|axis\w*|line|area|arc|pie|stack|geo\w*|force\w*)\b"),
              ["https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"]),
             (re.compile(r"\bPlotly\.(newPlot|react|plot)\b"), ["https://cdn.jsdelivr.net/npm/plotly.js-dist-min@2.35.2/plotly.min.js"]),
             (re.compile(r"\bnew\s+Chart\s*\("), ["https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js"]),
             (re.compile(r"\bvegaEmbed\s*\("), ["https://cdn.jsdelivr.net/npm/vega@5.30.0/build/vega.min.js",
                                               "https://cdn.jsdelivr.net/npm/vega-lite@5.21.0/build/vega-lite.min.js",
                                               "https://cdn.jsdelivr.net/npm/vega-embed@6.26.0/build/vega-embed.min.js"])]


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
SAMPLE_LINE = "// sample words to replace: "   # an older copy's header line naming the library's sample words found in it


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
    and every run of five words or more in its text (a text box's sample sentences, cut at each tag and each ${...}); and the
    words of its header's *_text consts (a series or axis name moved up out of the body), on the same terms."""
    import html as _html
    lines = script.replace("\r\n", "\n").split("\n")
    k = next((n for n, ln in enumerate(lines) if ln.startswith("export ")), 0)
    body = "\n".join(lines[k:])
    body = re.sub(r"export\s+const\s+(css|motionJs)\s*=\s*`[^`]*`", "", body)   # styles and motion code are not words
    found = [v for n, v in header_consts(script).items() if n.endswith("_text") and isinstance(v, str)]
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
    """[(line number, sample words)] for each line of a copied visual still holding sample wording (one per line, the longest):
    its body's lines, and the words of each *_text const in its header (words the picture shows)."""
    found = {}
    text = (text or "").replace("\r\n", "\n")
    text = blank_lines(text, [b for b in export_blocks(text) if b["name"] in ("css", "motionJs")])   # styles and motion code: not words
    lines = text.split("\n")
    start = next((n for n, ln in enumerate(lines) if ln.startswith("export ")), 0)
    look = []
    for n in range(start):   # a header const's words, never its comment
        m = CONST_LINE.match(lines[n])
        if m and m.group(2).endswith("_text"):
            try:
                v = json.loads(m.group(3))
            except ValueError:
                v = None
            if isinstance(v, str):
                look.append((n, v))
    look += [(n, lines[n]) for n in range(start, len(lines))]
    for n, ln in look:
        flat = re.sub(r"\$\{[^{}]*\}", " ", re.sub(r"\s+", " ", ln)).lower()
        for w in samples:
            ww = re.sub(r"\$\{[^{}]*\}", " ", re.sub(r"\s+", " ", str(w))).strip()
            if len(ww) < 4:
                continue
            parts = [p.strip().lower() for p in re.split(r"\s{2,}", ww) if len(p.strip()) >= 4]
            if parts and all(p in flat for p in parts) and len(ww) > len(found.get(n + 1, "")):
                found[n + 1] = ww
    return sorted(found.items())


def blocks_mod():
    """pylib/blocks.py: cuts a pictures file into its marked blocks (shared, byte for byte, with the report starter)."""
    from pylib import blocks
    return blocks


NODE_PARSE = r"""
const vm = require('vm'); let s = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => { s += d; }).on('end', () => {
  const out = JSON.parse(s).map((t) => {
    const js = t.replace(/^([ \t]*)export\s+default\s+/m, '$1const __default = ').replace(/^([ \t]*)export\s+const\s+/gm, '$1const ');
    try { new vm.Script(js, { filename: 'block' }); return null; } catch (e) {
      const m = /block:(\d+)/.exec(String(e.stack)); return { line: m ? Number(m[1]) : null, message: e.message };
    }
  });
  process.stdout.write(JSON.stringify(out));
});
"""


def js_syntax(blocks: list) -> list:
    """[(block, "line N: what is wrong")] for each block whose script cannot be read: parsed in Node when it is on this
    machine (only to read it; nothing is run), else a count of brackets, quotes and comments that are left open."""
    node = shutil.which("node")
    if node and blocks:
        try:
            r = subprocess.run([node, "-e", NODE_PARSE], input=json.dumps([b.text for b in blocks]), capture_output=True,
                               text=True, encoding="utf-8", timeout=60)
            got = json.loads(r.stdout)
            return [(b, (f"line {b.first + o['line'] - 1}: " if o.get("line") else "") + o["message"])
                    for b, o in zip(blocks, got) if o]
        except (OSError, ValueError, subprocess.TimeoutExpired):
            pass
    out = []
    for b in blocks:
        why = open_brackets(b.text, b.first)
        if why:
            out.append((b, f"line {why[0]}: {why[1]}"))
    return out


NODE_DRAW = r"""
const core = require(process.argv[1]); let s = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => { s += d; }).on('end', () => {
  const o = JSON.parse(s), t = core.tokens(o.theme);
  process.stdout.write(JSON.stringify(o.jobs.map((j) => core.run(j.text, j.files, t, {}).error || null)));
});
"""


def theme_tokens() -> dict:
    """The dashboard's theme.css as host-runtime.js tokens() takes it: { css: { "--blue": "#..." }, series: [...] }."""
    try:
        text = (ROOT / str(read_map().get("theme") or "theme.css")).read_text(encoding="utf-8")
    except (OSError, ValueError, AttributeError):
        return {"css": {}, "series": []}
    css, series = {}, []
    for k, v in re.findall(r"(--[\w-]+)\s*:\s*([^;]+);", text):
        if k == "--series":
            series = v.split()
        else:
            css[k] = v.strip()
    nums = sorted((int(k.rsplit("-", 1)[1]), v) for k, v in css.items() if re.fullmatch(r"--series-\d+", k))
    if nums and not series:
        series = [re.sub(r"^var\((--[\w-]+)\)$", r"\1", v) for _, v in nums]
    return {"css": css, "series": series}


def js_draw(jobs: list):
    """[the error, or None] for each (picture text, {source: rows}): the script run in Node on its rows, as the page runs it
    (lib/host-runtime.js's core; nothing is drawn or written). None when Node or lib/host-runtime.js is not here."""
    node, rt = shutil.which("node"), ROOT / "lib" / "host-runtime.js"
    if not node or not rt.is_file() or not jobs:
        return None
    try:
        r = subprocess.run([node, "-e", NODE_DRAW, str(rt)], input=json.dumps(
            {"theme": theme_tokens(), "jobs": [{"text": t, "files": f} for t, f in jobs]}, ensure_ascii=False, default=str),
            capture_output=True, text=True, encoding="utf-8", timeout=120)
        out = json.loads(r.stdout)
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return None
    return out if isinstance(out, list) and len(out) == len(jobs) else None


def open_brackets(text: str, first: int = 1):
    """(line, what is wrong) for the first bracket, quote, template or comment of a script left open or closed wrongly; None.
    first: the number of the text's first line (a block's line in its pictures file)."""
    pairs, stack, i, line, n = {")": "(", "]": "[", "}": "{"}, [], 0, first, len(text)
    prev = ""   # the last character that was not a space: tells a regex /.../ from a division
    while i < n:
        ch = text[i]
        if ch == "\n":
            line += 1
        if stack and stack[-1][0] == "`":
            if ch == "\\":
                i += 2
                continue
            if ch == "`":
                stack.pop()
                prev = "`"
            elif text.startswith("${", i):
                stack.append(("${", line))
                i += 1
            i += 1
            continue
        if text.startswith("//", i):
            j = text.find("\n", i)
            i = n if j < 0 else j
            continue
        if text.startswith("/*", i):
            j = text.find("*/", i + 2)
            if j < 0:
                return line, "a /* comment is never closed with */"
            line += text.count("\n", i, j)
            i = j + 2
            continue
        if ch in "\"'":
            j = i + 1
            while j < n and text[j] != ch and text[j] != "\n":
                j += 2 if text[j] == "\\" else 1
            if j >= n or text[j] != ch:
                return line, f"a {ch} string is not closed on its line"
            i, prev = j + 1, ch
            continue
        if ch == "/" and (not prev or prev in "(,=:[!&|?{};+-*%<>~^"):
            j, cls = i + 1, False
            while j < n and text[j] != "\n" and (cls or text[j] != "/"):
                if text[j] == "\\":
                    j += 1
                elif text[j] == "[":
                    cls = True
                elif text[j] == "]":
                    cls = False
                j += 1
            if j < n and text[j] == "/":
                i, prev = j + 1, "/"
                continue
        if ch == "`":
            stack.append(("`", line))
        elif ch in "([{":
            stack.append((ch, line))
        elif ch in ")]}":
            if stack and stack[-1][0] == "${" and ch == "}":
                stack.pop()
            elif not stack or stack[-1][0] != pairs[ch]:
                return line, f'a "{ch}" that closes nothing' + (f' (the "{stack[-1][0]}" of line {stack[-1][1]} is still open)'
                                                                 if stack else "")
            else:
                stack.pop()
        if not ch.isspace():
            prev = ch
        i += 1
    if stack:
        what, at = stack[-1]
        return at, (f'a "{what}" that is never closed' if what != "`" else "a ` template is never closed")
    return None


def copied_id(text: str):
    """The library id a copy's line 1 names ("// TB-09 plain-table, copied from ..." or "// own, started from TB-09 ...")."""
    return layout.copied_id(text)


def format_slot(name: str, slots: list) -> str:
    if name != "format":
        return name[:-7]
    keys = [s["key"] for s in slots]
    if "value" in keys:
        return "value"
    fig = next((s for s in slots if s["count"] == "figure" or s["kind"] == "figure"), None)
    return fig["key"] if fig else "value"


NUMBER_TYPE = re.compile(r"(TINYINT|SMALLINT|INTEGER|INT|BIGINT|HUGEINT|UTINYINT|USMALLINT|UINTEGER|UBIGINT|UHUGEINT|"
                         r"FLOAT|REAL|DOUBLE|DECIMAL|NUMERIC)", re.I)


# ------------------------------------------------------------------ a section as a hand leaves it: its kind, notes, blocks, what it reads

KIND_OF_ID = layout.KIND_OF_ID   # a library id's letters -> section kind
LIB_ONLY = {   # blocks a library visual carries for its library page only; a dashboard never shows them
    "sample": "the library's made-up sample rows, not this dashboard's data",
    "basisLine": "the library page's basis line (the section's basis in its words file says what the data is)",
    "keyHtml": "the key the library page shows under the chart (say what the marks mean in the section's note)",
    "wrapHtml": "the library page's heading and frame round the chart (the section has its own)",
}
FILTER_USE = re.compile(r"""\bfilters\s*(?:\.get\(\s*|\[\s*)["']([^"']+)["']|["']([^"']+)["']\s+(?:not\s+)?in\s+filters\b""")


def export_blocks(text: str) -> list:
    """The script's "export const <name> = ..." blocks: [{name, start, end}] (1-based lines), as the deck tool reads them."""
    lines, out, i = (text or "").replace("\r\n", "\n").split("\n"), [], 0
    while i < len(lines):
        m = re.match(r"^export const (\w+)\s*=", lines[i])
        if m:
            j = i
            if not re.search(r";\s*$", lines[i]):
                j = i + 1
                while j < len(lines) and not re.match(r"^(`|\]|\})?;\s*$", lines[j]):
                    j += 1
            j = min(j, len(lines) - 1)
            out.append({"name": m.group(1), "start": i + 1, "end": j + 1})
            i = j
        i += 1
    return out


def blank_lines(text: str, blocks: list) -> str:
    """The text with those blocks' lines emptied (the line count kept)."""
    lines = (text or "").replace("\r\n", "\n").split("\n")
    for b in blocks:
        for n in range(b["start"] - 1, b["end"]):
            lines[n] = ""
    return "\n".join(lines)


def piece_notes(text, mark: str) -> list:
    """A piece's note: its comment lines starting "<mark> note:" in the comment lines at its top (directly under line 1).
    Notes are for the next builder: nothing shows them or reads them as words or figures."""
    out = []
    for ln in (text or "").replace("\r\n", "\n").split("\n")[1:]:
        s = ln.strip()
        if not s.startswith(mark):
            if s:
                break
            continue
        hit = re.match(rf"^{re.escape(mark)}\s*note:\s*(.*)$", s)
        if hit:
            out.append(hit.group(1).strip())
    return out


def purposes(m: dict) -> dict:
    """The map's "purpose" block: {section id: one or two sentences on why the section is there}."""
    p = m.get("purpose") if isinstance(m, dict) else None
    return {str(k): str(v) for k, v in p.items() if isinstance(v, str)} if isinstance(p, dict) else {}


def traced_run(fn, db, filters: dict):
    """A table function (db, filters), noting the tables it read, each where() it made and whether it asked for the period
    grain (pylib/dash.py TRACE). -> (out, seen)."""
    from pylib import dash
    dash.TRACE = []
    try:
        out = fn(db, filters)
    finally:
        seen, dash.TRACE = dash.TRACE, None
    return out, seen


def code_only(py: str) -> str:
    """Python code without its comment lines and its def lines (what a filter use or a table name is looked for in)."""
    return "\n".join(ln for ln in (py or "").split("\n") if not ln.strip().startswith("#") and not re.match(r"^\s*def \w+\s*\(", ln))


def table_code(fn, topic) -> str:
    """A table function's own code (for one made by another function, that function's code); else its topic file's."""
    import inspect
    parts = []
    for f in (fn, *[c.cell_contents for c in (getattr(fn, "__closure__", None) or []) if callable(getattr(c, "cell_contents", None))]):
        try:
            parts.append(inspect.getsource(f))
        except (OSError, TypeError):
            pass
    if parts:
        return "\n".join(parts)
    p = layout.calc_path(topic) if topic else None
    return p.read_text(encoding="utf-8") if p and p.is_file() else ""


def reads_of(seen: list, table_cols: dict, dtext: str) -> dict:
    """What a section's table read with no filter set: {"tables": [...], "wheres": [(table or None, [columns], {only})],
    "grain": whether it asked for the period grain}. A table that used no helper: the loaded tables its code names."""
    tables = list(dict.fromkeys(x[1] for x in seen if x[0] == "table" and x[1] in table_cols))
    wheres = []
    for x in seen:
        if x[0] != "where":
            continue
        cols = list(x[1])
        t = next((t for t in tables if list(table_cols[t]) == cols), None) or \
            next((t for t, c in table_cols.items() if list(c) == cols), None)
        wheres.append((t, cols, x[2]))
    if not tables:
        code = code_only(dtext)
        tables = [t for t in table_cols if re.search(rf"""(?<![\w.]){re.escape(t)}(?![\w])""", code)]
    return {"tables": tables, "wheres": wheres, "grain": any(x[0] == "grain" for x in seen)}


def filter_effects(sid: str, tab, ignores: list, specs: list, reads: dict, dtext: str) -> list:
    """How each page-map filter bears on a section's table: [(filter line, state, why)]; state is "changes", "ignored", "not reached"
    (placed on another tab or section), "regroups" (a period filter on a section grouped by month) or "cannot narrow"."""
    from pylib.dash import only_words, reaches
    out = []
    code = code_only(dtext)
    for f in specs:
        name = f["name"]
        kind = base_kind(f.get("kind"))
        if not reaches(f.get("place"), sid, tab):
            out.append((f, "not reached", f'placed at {f.get("place")}'))
        elif name in ignores:
            out.append((f, "ignored", 'its table lists it under "ignores"'))
        elif f.get("slow"):
            out.append((f, "changes", "it picks the saved copy"))
        elif kind == "period":
            grouped = reads.get("grain") or re.search(r"month\s*=\s*True|\bgrain\s*\(", code)
            out.append((f, "regroups" if grouped else "not grouped", "grouped by month" if grouped else "not grouped by month"))
        else:
            col = f.get("column") or name
            if reads["wheres"]:
                holders = [w for w in reads["wheres"] if col in w[1]]
                if holders and all(col in w[2] for w in holders):
                    out.append((f, "cannot narrow", f"the table always keeps {only_words({col: holders[0][2][col]})} (only=...)"))
                elif holders:
                    out.append((f, "changes", ""))
                else:
                    which = ", ".join(dict.fromkeys(w[0] or "the table it reads" for w in reads["wheres"]))
                    out.append((f, "cannot narrow", f"{which} has no {col} column"))
            elif re.search(r"\bfilters\b", code):
                ok = [t for t in reads["tables"] if col in TABLE_COLS.get(t, {})]
                out.append((f, "changes", "") if ok or not reads["tables"] else
                           (f, "cannot narrow", f"{', '.join(reads['tables'])} has no {col} column"))
            else:
                out.append((f, "cannot narrow", "its table does not use filters (pass filters to where(), sum_by or count_by)"))
    return out


TABLE_COLS: dict = {}   # table -> {column: type}, filled by status and check once the data is open


def is_num(v) -> bool:
    import decimal
    return isinstance(v, (int, float, decimal.Decimal)) and not isinstance(v, bool) and v == v


def plain_total(v) -> str:
    v = float(v)
    return f"{v:,.0f}" if abs(v - round(v)) < 1e-9 else f"{v:,.2f}"


def totals_line(rows: list, reads: dict, db) -> str:
    """Goal: a section's figures agree with its source. Its row count, and each number column's total beside the same total
    taken straight from the table it read (under its fixed only= conditions, no filter set)."""
    from pylib.dash import only_words, where
    nums = [c for c in dict.fromkeys(k for r in rows for k in r) if any(is_num(r.get(c)) for r in rows)]
    sources = list({(w[0], repr(sorted(w[2].items(), key=lambda kv: kv[0]))): (w[0], w[2])
                    for w in reads["wheres"] if w[0]}.values()) or [(t, {}) for t in reads["tables"]]
    found = []   # (table, only, {column: total}, row count)
    for t, only in sources:   # the same only= the table used (a pair stays a pair), so a wider rule is compared as written
        types = TABLE_COLS.get(t, {})
        tnum = [c for c, ty in types.items() if NUMBER_TYPE.match(ty)]
        w, p = where({}, list(types), only)
        got = db.execute(f'SELECT count(*), {", ".join(f"sum({chr(34)}{c}{chr(34)})" for c in tnum) or "0"} FROM "{t}" {w}', p).fetchone()
        found.append((t, only, dict(zip(tnum, got[1:])), got[0]))
    say = lambda t, only: t + (" where " + only_words(only) if only else "")  # noqa: E731
    parts = []
    for c in nums:
        total = sum(float(r[c]) for r in rows if is_num(r.get(c)))
        near = lambda x: x is not None and abs(float(x) - total) <= max(0.005, abs(total) * 1e-9)  # noqa: E731
        same = [(t, o, s[c]) for t, o, s, _ in found if c in s]
        hit = next(((t, o, c2) for t, o, s, n in found for c2, x in [*([(c, s[c])] if c in s else []), *s.items(), ("rows", n)] if near(x)), None)
        if hit:
            t, o, c2 = hit
            parts.append(f"{c} {plain_total(total)} = {'row count' if c2 == 'rows' else 'sum of ' + c2} in {say(t, o)}")
        elif same:
            t, o, x = same[0]
            parts.append(f"{c} {plain_total(total)}, but the sum of {c} in {say(t, o)} is {plain_total(x or 0)} "
                         f"(off by {plain_total(total - float(x or 0))}; a condition the table adds by hand is not seen here: "
                         f"put it in only= and this compares like with like)")
        else:
            parts.append(f"{c} {plain_total(total)} (matches no table total: fine for an average, a share or a peak)")
    head = f"{len(rows)} row{'s' if len(rows) != 1 else ''}"
    return head + ("; " + "; ".join(parts) if parts else "; no number column")


# ------------------------------------------------------------------ small readers check and status share

TEXT_BAD = 'const {name}: words shown on the picture are a "string" or null (a name ending in _text is never a column)'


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


RATIO_FORMATS = ("pct", "pts", "change", "direction", "signed")


def plain_number(v: float) -> str:
    return f"{v:,.0f}" if abs(v) >= 1000 else f"{v:g}"


def ratio_problem(inner: str, metric: str, figures: dict):
    """{x|pct} and the like take a ratio; a figure over 2 is most likely already in percent. -> a line, or None."""
    fmt = inner.partition("|")[2].split(":", 1)[0].strip()
    v = number(figures.get(metric))
    if fmt in RATIO_FORMATS and v is not None and abs(v) > 2:
        return (f'{{{inner}}}: "{fmt}" takes a ratio (0.066 shows 6.6%) and "{metric}" is {plain_number(v)}; return the ratio from the table '
                f"(divide by 100), or write {{{metric}|num:1}}% for a value already in percent")
    return None


# ------------------------------------------------------------------ filter kinds, and the masthead's files

FILTER_KINDS = ("dropdown", "multi-select", "date-range", "search", "toggle", "period", "range")
CONTROL_ITEM = {"dropdown": "CL-05-dropdown", "multi-select": "CL-06-multi-select", "date-range": "CL-07-date-range",
                "search": "CL-09-search-box", "toggle": "CL-08-toggle", "period": "CL-02-period-switch", "range": "CL-03-range-gate"}


def base_kind(kind) -> str:
    """A filter line's kind without a copy's number: "dropdown-2" -> "dropdown"."""
    return re.sub(r"-\d+$", "", str(kind or "dropdown"))




MASTHEAD_BOX = "masthead.visual.js"   # the period box: reads GET /api/meta (const file = "meta")
META_COLS = ("source", "data_through", "updated")   # the one row GET /api/meta returns
MASTHEAD_WORDS = ("title", "description", "prepared_by", "date", "logo")   # filled from the page map
PLACE_RE = re.compile(r"\{\{\s*([a-z][a-z0-9_]*)\s*\}\}")
MASTHEAD_PY = ROOT / "masthead.py"   # run(db) -> {"data_through": ...}: the masthead's "Data through" (server.py GET /api/meta)


def masthead_through(given=None):
    """What masthead.py gives as "Data through": (value, None) or (None, why in plain words). given: an open connection."""
    if not MASTHEAD_PY.is_file():
        return None, ('there is no masthead.py, so the page top\'s "Data through" is empty: copy masthead.py from the dashboard '
                      "skill's starter-plain folder here and set its TABLE and DATE_COLUMN, or write masthead.py beside run.py: "
                      'def run(db): return {"data_through": <the last date>}')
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
        empty = [k for k in ("TABLE", "DATE_COLUMN") if hasattr(mod, k) and not str(getattr(mod, k) or "").strip()]
        if empty:   # the starter's masthead.py, not filled in yet
            dates = [] if given is None else [f"{t}.{c}" for t, c in given.execute(
                "SELECT table_name, column_name FROM information_schema.columns WHERE data_type LIKE 'DATE%' "
                "OR data_type LIKE 'TIMESTAMP%' ORDER BY table_name, ordinal_position").fetchall()]
            return None, (f"{' and '.join(empty)} {'are' if len(empty) > 1 else 'is'} empty, so the page top's \"Data through\" is "
                          'blank: in masthead.py set TABLE = "<table>" and DATE_COLUMN = "<its date column>", the column whose last '
                          "day the data runs to" + (f" (date columns loaded: {', '.join(dates[:8])})" if dates else ""))
        manual = next((m.group(1).strip() for m in re.finditer(r"#\s*MANUAL:\s*(.*)$", MASTHEAD_PY.read_text(encoding="utf-8"), re.M)), "")
        return None, ('masthead.py returns no data_through, so "Data through" is empty: '
                      + (manual if manual else 'make run(db) return {"data_through": <the last date of the data>}'))
    return got, None


# ------------------------------------------------------------------ status

def tab_of_sections(m: dict) -> dict:
    """{section id: its tab id} from the page map's tabs (rows and ":N" shares included)."""
    out = {}
    for t in m.get("tabs") or []:
        for e in (t.get("sections") if isinstance(t, dict) and isinstance(t.get("sections"), list) else []):
            for x in (e if isinstance(e, list) else [e]):
                if isinstance(x, str):
                    out.setdefault(entry_name(x), t.get("id"))
    return out


def filter_lines(m: dict) -> list:
    """The page map's filter lines with a name, with the page's defaults filled (kind dropdown, column its name, place dashboard)."""
    fl = m.get("filters") if isinstance(m.get("filters"), list) else []
    return [{"kind": "dropdown", "place": "dashboard", **f} for f in fl if isinstance(f, dict) and f.get("name")]


def sections_report(m: dict, folders: list):
    """status: per section, what it is, the table it draws, its purpose, the filters that change it, and its totals against
    the data; then each topic, its tables and the sections that draw each."""
    db, why = open_db()
    if db is not None:
        TABLE_COLS.clear()
        TABLE_COLS.update({t: table_columns(db, t) for t in table_names(db)})
    tabs, specs, purpose = tab_of_sections(m), filter_lines(m), purposes(m)
    loaded = {}
    if folders:
        print("sections (no filter set; the totals beside the same totals taken straight from the data):")
    pics = layout.pictures()
    twice = {}   # block id -> its "is written twice" faults (the line starts visuals/<topic>.visual.js#<id>: ...)
    for f in pics.faults:
        if " is written twice: " in f:
            twice.setdefault(f.split(": ", 1)[0].split("#", 1)[-1], []).append(f)
    try:
        for sid in folders:
            pv = layout.picture(m, sid, pics)
            vtext = pv["text"] if pv else None
            ref = layout.drawn(m, sid)
            what = copied_id(vtext or "") or ("own visual" if vtext else "no visual")
            first = (vtext or "").split("\n", 1)[0]
            if copied_id(vtext or "") and (hit := re.match(r"^//\s*(?:own, started from\s+)?[A-Z]{2}-\d{2,}\s+([\w-]+)", first)):
                what += f" {hit.group(1)}"
            print(f"  {sid} ({what}, {layout.kind(m, sid, vtext)}, " + (f"tab {tabs[sid]}" if sid in tabs else "on no tab")
                  + f"; draws {ref or 'nothing: no draws line'})")
            print(f"    purpose: {purpose[sid]}" if sid in purpose else '    purpose: none (add it to "purpose" in page-map.json)')
            print(f"    picture: {layout.picture_line(pv)}" if pv else f"    picture: none (no block {sid} in visuals/)")
            for f in twice.get(sid, []):   # an id written twice: both places, as check says it
                print(f"    fault: {f}")
            try:
                fn, ref = layout.table(m, sid, loaded)
            except layout.Problem as e:
                print(f"    not run: {e}")
                continue
            if db is None:
                print(f"    not run: {why}")
                continue
            topic = layout.split(ref)[0]
            try:
                out, seen = traced_run(fn, db, {})
                rows = as_plain_rows((out or {}).get("rows")) if isinstance(out, dict) else None
            except Exception as e:   # noqa: BLE001 - said, not raised
                from pylib.dash import plain_error
                print(f"    not run: {plain_error(e, layout.calc_rel(topic))}")
                continue
            code = table_code(fn, topic)
            reads = reads_of(seen, TABLE_COLS, code)
            eff = filter_effects(sid, tabs.get(sid), layout.ignores(m, sid), specs, reads, code)
            label = lambda f: f.get("label") or f["name"]  # noqa: E731
            changes = [label(f) + (f" ({w})" if w else "") for f, s, w in eff if s in ("changes", "regroups")]
            print(f"    changes with: {', '.join(changes) or 'no filter'}")
            rest = [f"{label(f)}: {s}, {w}" for f, s, w in eff if s in ("ignored", "cannot narrow")]
            if rest:
                print(f"    does not change with: {'; '.join(rest)}")
            if rows is None:
                print(f'    totals: {ref} does not return {{"rows": [...], "figures": {{...}}}}')
            else:
                print(f"    totals: {totals_line(rows, reads, db)}")
    finally:
        if db is not None:
            db.close()
    for b in [b for b in pics.blocks if pics.index.get(b.id) is b and b.id not in folders]:   # blocks no section draws
        users = pics.users(b.id)
        print(f"  -  {b.ref} (not on the page)" + (f" (same picture as {b.same_as})" if b.same_as else "")
              + (f" (also drawn by {', '.join(users)})" if users else ""))
    for bid, fs in twice.items():   # an id written twice that no section draws
        if bid not in folders:
            for f in fs:
                print(f"  -  fault: {f}")
    topics_report(m, loaded)


def topics_report(m: dict, loaded: dict):
    """status: each topic (calculations/<topic>.py), its tables, the sections that draw each and the filters it ignores."""
    dr = layout.draws(m)
    names = list(dict.fromkeys(layout.topics() + [p[0] for p in map(layout.split, dr.values()) if p]))
    if not names:
        print("topics: none yet (a topic is calculations/<topic>.py with TABLES = {\"<table>\": <function (db, filters)>})")
        return
    print("topics (calculations/<topic>.py; each table: the sections that draw it):")
    for t in names:
        if not layout.calc_path(t).is_file():
            print(f"  {t}: no {layout.calc_rel(t)} (named in \"draws\")")
            continue
        if t not in loaded:
            try:
                loaded[t] = layout.load_topic(t)
            except layout.Problem as e:
                loaded[t] = e
        if isinstance(loaded[t], layout.Problem):
            print(f"  {t}: could not be read: {loaded[t]}")
            continue
        try:
            tables = layout.tables_of(loaded[t], t)
        except layout.Problem as e:
            print(f"  {t}: {e}")
            continue
        parts = []
        for name in tables:
            ref = f"{t}.{name}"
            by = [s for s, r in dr.items() if r == ref]
            ign = layout.table_ignores(m, ref)
            parts.append(f"{name} ({', '.join(by) or 'drawn by no section'}" + (f"; ignores {', '.join(ign)}" if ign else "") + ")")
        missing = sorted({layout.split(r)[1] for r in dr.values() if layout.split(r) and layout.split(r)[0] == t} - set(tables))
        print(f"  {t}: {', '.join(parts) or 'no tables'}" + (f"; named in \"draws\" but not in TABLES: {', '.join(missing)}" if missing else "")
              + (f"; words: {layout.words_rel(t)}" if layout.words_path(t).is_file() else "; no words file"))


def status_cmd(a) -> int:
    refuse_old()
    m = read_map()
    folders = layout.section_ids(m)
    dr = layout.draws(m)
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
            miss = [x for x in names if x not in dr]
            shown = "[" + " | ".join(str(x) for x in e) + "]  (one row)" if isinstance(e, list) else str(e)
            print(f"  {shown}" + (f"  (no draws line: {', '.join(miss)})" if miss else ""))
    loose = [f for f in folders if f not in listed]
    print(f"sections with a draws line on no tab: {', '.join(loose)}" if loose else "every section is on a tab")
    sections_report(m, folders)
    filters = m.get("filters") or []
    if isinstance(filters, dict):
        print("filters (the older form): " + ", ".join(f"{k} at {v}" for k, v in filters.items()))
    elif filters:
        print("filters:")
        for f in filters:
            k = f.get("kind", "dropdown")
            what = (f"slow ({k}{', version' if f.get('version') else ''}{', keep ' + str(f['keep']) if 'keep' in f else ''}): "
                    f"picks the saved copy" + (f", default {f.get('default')}" if f.get("default") else ", default the newest")
                    if f.get("slow") else "OLD: rename \"reloads\" to \"slow\"" if "reloads" in f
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
        print("masthead: the frame's own (no masthead line; a library page top: references/change-the-look.md)")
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
    copies_report(m)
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
            print("add a section: its picture as a block // ==== <id> ==== in visuals/<topic>.visual.js (a copy of a library "
                  "visual), its table in a "
                  "calculations/<topic>.py TABLES, its words in words/<topic>.json, and its id in a tab's \"sections\" and in "
                  "\"draws\" (\"<id>\": \"<topic>.<table>\") in page-map.json; python run.py check names any step left")
    return 0


def copies_report(m: dict):
    """status: the saved copies (newest first, which the page starts on), the version filter, each version's commentary file,
    then every file in commentary/ (commentary_files)."""
    from pylib import copies
    specs, found = slow_state()
    old = copies.old_layout(ROOT)
    if not specs:
        name = copies.commentary_name(m, {})
        print("data: one copy, data/app.duckdb (no slow filter)" + ("" if DB.is_file() else ": not loaded yet (python load.py)"))
        print(f"commentary: {name}" + ("" if (ROOT / name).is_file() else " (not there: no commentary shown)"))
    else:
        sets = " ".join(f"--set {f['name']}=<value>" for f in specs)
        print(f"saved copies (python load.py {sets} adds or replaces one):")
        first = copies.default_copy(specs, found) if found else None
        for c in found:
            tag = "  <- the page starts here" if c is first else ""
            print(f"  {copies.describe(c['set'])}: first saved {c['first_saved'][:16].replace('T', ' ')}, last saved "
                  f"{c['saved'][:16].replace('T', ' ')} (data/copies/{c['folder'].name}){tag}")
        if not found:
            print("  none yet")
        if found:
            print(f"newest: {copies.describe(found[0]['set'])} (by when first saved)"
                  + (f"; the page starts on {copies.describe(first['set'])} (a line's \"default\")" if first is not found[0] else ""))
        v = copies.version_spec(m)
        if v is None:
            name = copies.commentary_name(m, {})
            print(f"version filter: none; commentary: {name}" + ("" if (ROOT / name).is_file() else " (not there: no commentary shown)"))
        else:
            print(f"version filter: {v['name']} (its value names the commentary file, commentary/<value>.json"
                  + (f"; keep {v['keep']}: copies beyond the newest {v['keep']} versions are deleted after each load" if "keep" in v else "")
                  + ")")
            vals = list(copies.value_ages(found, v["name"]))
            for x in vals:
                f = ROOT / "commentary" / f"{x}.json"
                print(f"  {v['name']}={x}: commentary/{x}.json" + ("" if f.is_file() else " not there (no commentary shown)"))
        if DB.is_file():
            print("data/app.duckdb: no longer read (the page reads data/copies/); delete it")
    if old:
        print(f"commentary, old layout: {old}")
    commentary_files(m, specs, found)


def commentary_files(m: dict, specs: list, found: list):
    """status: one line per file in commentary/, saying what it is: the shell, the file of a version (and whether the page
    can show it: a saved copy of that version), or the one file the page reads when there is no version filter."""
    from pylib import copies
    folder = ROOT / "commentary"
    files = sorted(p for p in folder.glob("*.json") if p.is_file()) if folder.is_dir() else []
    if not files:
        print("commentary files: none in commentary/")
        return
    v = copies.version_spec(m) if specs else None
    saved = set(copies.value_ages(found, v["name"])) if v is not None else set()
    reads = None if v is not None else copies.commentary_name(m, {})
    print("commentary files (commentary/):")
    for p in files:
        name = f"commentary/{p.name}"
        if p.name == "shell.json":
            what = "the shell: what each note is for; never shown, each version's file is written from it"
        elif v is not None:
            what = (f"the words of version {v['name']}={p.stem}" + ("" if p.stem in saved else
                    f"; no saved copy of that version, so the page never shows it (python load.py --set {v['name']}={p.stem})"))
        else:
            what = "the words the page shows" if name == reads else f"not read (no version filter: the page reads {reads})"
        print(f"  {name}: {what}")


# ------------------------------------------------------------------ check: the page map, every section, the notes (no server)

from pylib.fill import WORD_FORMATS, LIB_SPEC  # noqa: E402  (lib/format.js and the library's number formats)
WORD_KEYS = layout.WORD_KEYS
SECTION_KINDS = ("chart", "table", "hero", "text")
FILTER_LINE_KEYS = ("name", "label", "kind", "column", "place", "order", "options", "labels", "default", "step", "slow", "version", "keep")
REF_RE = re.compile(r"\{([^{}]*)\}")
NOTE_RE = re.compile(r"\[\[(C\d+)\]\]")
MACHINE_RE = re.compile(r"(?<![A-Za-z0-9])[A-Za-z]:[\\/]+(?:Users|Documents and Settings)[\\/]+[^\s\"'`<>]*"
                        r"|(?<![\w/.:])/(?:Users|home)/[A-Za-z0-9._-]+/[^\s\"'`<>]*", re.I)
LIBRARY_RE = re.compile(r"[^\s\"'`<>()]*(?:[\\/]design-library\b|\bdesign-library[\\/])[^\s\"'`<>()]*")
SCAN_SUFFIXES = {".js", ".mjs", ".json", ".py", ".css", ".html", ".md", ".txt"}
SCAN_SKIP_DIRS = {"data", "exports", "Exports", "__pycache__", "node_modules", ".git"}   # data/, exports/: written, never flagged
SCAN_SKIP_FILES = {"run.py", "new_dashboard.py"}   # the tool (and an older copy's new_dashboard.py): it saves no path
SYSTEM_FONT = re.compile(r"^(segoe ui|system-ui|-apple-system|blinkmacsystemfont|roboto|helvetica( neue)?|arial|georgia|times( new roman)?|"
                         r"calibri|cambria|verdana|tahoma|trebuchet ms|consolas|cascadia (mono|code)|sfmono-regular|menlo|courier( new)?|"
                         r"ui-sans-serif|ui-serif|ui-monospace|sans-serif|serif|monospace|var\(.*)$", re.I)   # as app.js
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


def filter_choices(db, f: dict, table_cols: dict) -> list:
    """A dropdown filter's real values, as /api/filters lists them (its "order" first, then sorted)."""
    col = f.get("column", f.get("name"))
    values = set()
    for t, cols in table_cols.items():
        if col in cols:
            values.update(str(r[0]) for r in db.execute(f'SELECT DISTINCT "{col}" FROM "{t}"').fetchall() if r[0] is not None)
    order = [str(v) for v in f.get("order") or []]
    return [v for v in order if v in values] + sorted(values - set(order))


def first_choice(db, f: dict, table_cols: dict):
    """A dropdown filter's first real value, as /api/filters lists it (its "order" first, then sorted)."""
    listed = filter_choices(db, f, table_cols)
    return listed[0] if listed else None


CHOICES_CAP = 50   # check draws each picture under at most this many values of one filter


def check_cmd(a) -> int:
    refuse_old()
    errors, warnings = [], []
    err = lambda f, msg: errors.append(f"ERROR {f}: {msg}")        # noqa: E731
    warn = lambda f, msg: warnings.append(f"warning {f}: {msg}")   # noqa: E731
    import difflib
    folders = []
    near = lambda x, pool: (lambda c: f" (did you mean {c[0]}?)" if c else "")(difflib.get_close_matches(x, pool, 1, 0.6))  # noqa: E731

    told = []   # information lines printed before the verdict (the filter choices the pictures were drawn under)

    def finish(n_sections, n_filters):
        for line in dict.fromkeys(errors):
            print(line)
        for line in dict.fromkeys(warnings):
            print(line)
        for line in told:
            print(line)
        if errors:
            print(f"check FAILED: {len(dict.fromkeys(errors))} error(s)")
            return 1
        print(f"check OK: {n_sections} section(s), {n_filters} filter(s), {len(dict.fromkeys(warnings))} warning(s)")
        return 0

    try:   # the design library, for each copy's own sample words and item names; not found: no matter (a project needs no library)
        check_lib = find_library(getattr(a, "library", None))
    except Stop:
        if getattr(a, "library", None):
            raise
        check_lib = None

    def lib_item(kind_folder: str, suffix: str, ext: str) -> str:
        """The library file of a one-file piece by its name ("MO-02-grow.js"), when the library is found; else a pattern."""
        hit = sorted((check_lib / "items" / kind_folder).glob(f"*-{suffix}{ext}")) if check_lib is not None else []
        return hit[0].name if hit else f"<id>-{suffix}{ext}"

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
    folders = layout.section_ids(m)   # the tabs' sections, then any other with a "draws" line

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
                if name in listed:
                    err("page-map.json", f"{name} is listed twice")
                listed.append(name)
    # ---- purposes: one or two sentences per section on why it is there (status prints them; the page does not show them)
    pur = m.get("purpose")
    if pur is not None and not isinstance(pur, dict):
        err("page-map.json", '"purpose" is {"<section id>": "one or two sentences on why the section is there", ...}')
    for k, v in (pur.items() if isinstance(pur, dict) else []):
        if k not in listed:
            err("page-map.json", f'"purpose" names {k}, which no tab lists{near(k, listed)}: correct the id, or take the line out')
        if not isinstance(v, str) or not v.strip():
            err("page-map.json", f'"purpose" {k}: write one or two sentences on why the section is there')
    for sid in listed:
        if sid in folders and sid not in purposes(m):
            warn("page-map.json", f'{sid} has no purpose: add "{sid}": "<why it is there, one or two sentences>" to "purpose"')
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
    slow_lines, slow_found = slow_state()
    from pylib import copies
    if db is None:
        err("data/copies" if slow_lines else "data/app.duckdb", f"{why}; until then no section is run and no filter column checked")
    else:
        table_cols = {t: table_columns(db, t) for t in table_names(db)}
    TABLE_COLS.clear()
    TABLE_COLS.update(table_cols)
    fl = m.get("filters", [])
    if isinstance(fl, dict):
        if fl:
            err("page-map.json", '"filters" is the older form {"<name>": "<place>"}: write each as a line {"name", "label", "kind", "column", "place"}')
        fl = []
    if not isinstance(fl, list):
        err("page-map.json", '"filters" must be a list of {"name", "label", "kind", "column", "place"} lines')
        fl = []
    filter_names, periods, versions = [], [], []
    slow_text = None   # load.py and prepare/*.py, read once: a slow filter's name should appear in them
    slow_saved = {f["name"]: list(copies.value_ages(slow_found, f["name"])) for f in slow_lines}   # name -> values saved
    for i, f in enumerate(fl, 1):
        if not isinstance(f, dict):
            err("page-map.json", f"filter line {i} is not {{...}}")
            continue
        who = f"filter {f.get('name') or f'line {i}'}"
        kind = f.get("kind") or "dropdown"   # the page's defaults: kind dropdown, column its name, place dashboard
        bk = base_kind(kind)
        if "reloads" in f:
            err("page-map.json", copies.rename_line([f.get("name") or f"line {i}"]))
            filter_names.append(f.get("name"))
            continue
        slow = bool(f.get("slow"))
        if f.get("name") in (None, ""):
            err("page-map.json", f'{who}: no "name" (a line is {{"name": "claim_type", "label": "Claim type", "kind": "dropdown", '
                '"column": "claim_type", "place": "dashboard"}; kind, column and place may be left out: dropdown, its name, dashboard)')
        elif not f.get("label"):
            warn("page-map.json", f'{who}: no "label", so the page shows its name ({f["name"]}): add "label": "<the reader\'s words>"')
        for k in f:
            if k not in FILTER_LINE_KEYS:
                warn("page-map.json", f'{who}: unknown key "{k}" (keys: {", ".join(FILTER_LINE_KEYS)}){near(k, list(FILTER_LINE_KEYS))}')
        if f.get("name"):
            if f["name"] in filter_names:
                err("page-map.json", f"{who} is listed twice")
            filter_names.append(f["name"])
        if bk not in FILTER_KINDS:
            err("page-map.json", f'{who}: kind "{kind}" is not one of {", ".join(FILTER_KINDS)} (a copy: <kind>-2)')
        elif not (ROOT / "controls" / f"{kind}.js").is_file():
            err(f"controls/{kind}.js", f"missing, so {who} (a {kind}) shows no control: copy the library's "
                f"items/controls/{CONTROL_ITEM[bk]}.js here as controls/{kind}.js"
                + (f" (or copy controls/{bk}.js as {kind}.js)" if bk != kind else ""))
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
        if not slow and bk != "period" and not col:
            col = f.get("name")   # no column: the filter's name is the column (as the page and the server read it)
        if slow:
            have = slow_saved.get(f.get("name"), [])
            if bk in ("period", "range", "date-range", "search", "toggle", "multi-select"):
                err("page-map.json", f'{who}: "slow": true is one value from a list (kind dropdown), not a {bk}')
            if "choices" in f:
                warn("page-map.json", f'{who}: "choices" is no longer read (the dropdown offers each value saved with python load.py '
                     f'--set {f.get("name")}=<value>): delete the "choices" line')
            if f.get("version") is not None and f.get("version") is not True:
                err("page-map.json", f'{who}: "version" is true or left out')
            if f.get("version") is True:
                versions.append(f.get("name"))
                bad = [v for v in have if copies.UNSAFE.sub("", v) != v or v.strip(" .") != v]
                if bad:
                    warn("page-map.json", f'{who}: the version value {bad[0]} cannot be a file name, so commentary/{bad[0]}.json cannot '
                         "exist and that version shows no commentary: save it under a value without < > : \" / \\ | ? * = ,")
            if "keep" in f:
                k = f["keep"]
                if not f.get("version"):
                    warn("page-map.json", f'{who}: "keep" is read only on the version filter ("version": true): take it out')
                elif not isinstance(k, int) or isinstance(k, bool) or k < 1:
                    err("page-map.json", f'{who}: "keep" is a whole number of versions, 1 or more (copies beyond the newest that many '
                        "are deleted after each load)")
            if place not in (None, "", "dashboard"):
                warn("page-map.json", f'{who}: a slow filter picks the saved copy every section reads; place "{place}" only moves '
                     'its control: "place": "dashboard" says what it does')
            if "default" in f and slow_found and str(f["default"]) not in have:
                warn("page-map.json", f'{who}: "default" {json.dumps(f["default"])} has no saved copy (saved: {", ".join(have)}), so '
                     f'the page starts on the newest: python load.py --set {f.get("name")}={f["default"]}, or take the line out')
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
            warn("page-map.json", f'{who}: "choices" is not read (a list filter takes its values from the column): delete it')
        if "default" in f and bk != "period":
            warn("page-map.json", f'{who}: "default" is read only on a period or slow filter')
        for k in ("version", "keep"):
            if k in f:
                warn("page-map.json", f'{who}: "{k}" is read only on a slow filter ("slow": true): take it out')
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
            err("page-map.json", f'{who}: column "{col}" is in no loaded table'
                + ("" if f.get("column") else ' (it has no "column", so its name is taken as the column)') + " ("
                + "; ".join(f"{t}: {', '.join(c)}" for t, c in table_cols.items()) + ")")
        elif col and bk == "range" and table_cols and not any(NUMBER_TYPE.match(c[col]) for c in table_cols.values() if col in c):
            warn("page-map.json", f"{who}: a range on {col}, which is not a number column; its values that do not read as numbers drop out once a bound is set")
    if len(periods) > 1:
        err("page-map.json", f"{len(periods)} period filters ({', '.join(map(str, periods))}); a page has one time grain (grain() reads the first)")
    if len(versions) > 1:
        err("page-map.json", f'{len(versions)} filters say "version": true ({", ".join(map(str, versions))}); one names the '
            'commentary file: take it off the others')
    if versions and isinstance(m.get("version"), str):
        warn("page-map.json", f'"version": "{m["version"]}" is not read while the filter {versions[0]} says "version": true (its '
             'value names the commentary file): take the line out')
    if slow_lines and DB.is_file():
        warn("data/app.duckdb", "no longer read: with a slow filter the page reads the saved copies in data/copies/; delete it")

    # ---- the files the map names
    where_from = {"theme": "a theme (items/themes/TH-..-<name>.css, or a font theme's folder's theme.css)",
                  "fonts": "a font set (items/font-sets/FS-..-<name>.css, or a licensed set's folder's fonts.css)",
                  "card_frame": "a card frame (items/card-frames/CF-..-<name>.css)", "nav": "a nav (items/nav/NV-..-<name>.js)"}
    for k in ("theme", "fonts", "card_frame", "nav"):
        v = m.get(k)
        if v and not (ROOT / str(v)).is_file():
            err("page-map.json", f'"{k}": {v} does not exist: copy {where_from[k]} from the library here as {v}, or take the line out')
    named = {str(m.get(k)) for k in ("theme", "fonts", "card_frame", "nav", "masthead") if m.get(k)}
    cf = m.get("card_frames") or {}
    for sid, v in (cf.items() if isinstance(cf, dict) else []):
        named.add(str(v))
        if sid not in folders:
            err("page-map.json", f'"card_frames" names {sid}, which is no section{near(sid, folders)}')
        if v != "standard" and not (ROOT / str(v)).is_file():
            err("page-map.json", f'"card_frames" {sid}: {v} does not exist: copy a card frame (items/card-frames/CF-..-<name>.css) here as {v}')
    for p, line in ([(ROOT / "fonts.css", '"fonts": "fonts.css"'), (ROOT / "nav.js", '"nav": "nav.js"'),
                     (ROOT / "masthead.html", '"masthead": "masthead.html"')]
                    + [(x, f'"card_frame": "{x.name}" (every card) or "card_frames": {{"<section id>": "{x.name}"}}')
                       for x in sorted(ROOT.glob("card-frame*.css"))]):
        if p.is_file() and p.name not in named:
            warn(p.name, f"is here, but page-map.json does not name it, so the page does not use it: add {line} to page-map.json "
                 "(or delete the file)")
    theme_file = ROOT / str(m.get("theme") or "theme.css")
    if theme_file.is_file() and not m.get("fonts"):
        own_font = next((x.split(",")[0].strip().strip("\"'") for x in re.findall(r"--(?:heading|body)-font\s*:\s*([^;]+);",
                         theme_file.read_text(encoding="utf-8")) if not SYSTEM_FONT.match(x.split(",")[0].strip().strip("\"'"))), None)
        if own_font and not (theme_file.parent / "theme-fonts.css").is_file():
            warn(rel(theme_file), f'names the font {own_font}, which nothing loads (the page falls back to a system font): copy the '
                 "theme's theme-fonts.css beside it, or a font set's fonts.css with a \"fonts\" line")
    mo = m.get("motion") or {}
    if not isinstance(mo, dict):
        err("page-map.json", '"motion" must be {"<section id>": "<motion>"}')
        mo = {}
    used_motions = set()
    for sid, v in mo.items():
        if sid not in folders:
            err("page-map.json", f'"motion" on {sid}, which is no section{near(sid, folders)}')
        kind = v if isinstance(v, str) else v.get("kind") if isinstance(v, dict) else None
        used_motions.add(kind)
        if not kind:
            err("page-map.json", f'"motion" {sid}: give the motion\'s name ("grow" or {{"kind": "focus", ...}})')
        elif not (ROOT / "motion" / f"{kind}.js").is_file():
            err("page-map.json", f'"motion" {sid}: motion/{kind}.js does not exist, so the section does not move: copy the library '
                f"motion's file (items/motion/{lib_item('motion', kind, '.js')}) here as motion/{kind}.js")
    for p in sorted((ROOT / "motion").glob("*.js")) if (ROOT / "motion").is_dir() else []:
        made = re.findall(r"""__motions\s*\[\s*["']([\w-]+)["']\s*\]\s*=|__motions\.([\w$]+)\s*=""", p.read_text(encoding="utf-8"))
        made = [a or b for a, b in made]
        if made and p.stem not in made:
            err(f"motion/{p.name}", f'holds the motion "{made[0]}", so the name "{p.stem}" plays nothing: rename the file '
                f'motion/{made[0]}.js and name it "{made[0]}" in page-map.json "motion"')
        elif p.stem not in used_motions:
            warn(f"motion/{p.name}", f'is here, but no section uses it: add "motion": {{"<section id>": "{p.stem}"}} to '
                 "page-map.json (or delete the file)")

    # ---- each section: its files, then its table run with no filter, with each dropdown's first value and with each
    #      grain of the period filter but its default (a range and a slow filter stay at their defaults)
    shown_notes, shown_units = {}, {}   # commentary id -> the file that shows it
    first_rows = {}   # section id -> its rows with no filter set (a masthead box's columns are checked against them)
    runs = [("with no filter", None, None)]
    for f in fl:
        if not isinstance(f, dict) or not f.get("name") or f.get("slow") or "reloads" in f or db is None:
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
    # each fast dropdown's values (at most CHOICES_CAP): every picture is also drawn once per value of each filter that
    # reaches its section, one filter at a time (never combinations; a slow filter stays at the copy the page opens on)
    choice_values, choice_counts = {}, {}   # filter name -> the values drawn under; -> how many it has
    for f in fl:
        if isinstance(f, dict) and f.get("name") and not f.get("slow") and "reloads" not in f and db is not None \
                and base_kind(f.get("kind")) == "dropdown":
            vals = filter_choices(db, f, table_cols)
            choice_values[f["name"]], choice_counts[f["name"]] = vals[:CHOICES_CAP], len(vals)
    run_rows = {}       # (section id, filter name, value) -> its rows, from the table runs above (not worked out twice)
    choice_jobs = []    # (where, block, picture text, {source: rows}, section id, filter name, value)
    from pylib.dash import plain_error, reaches
    place_of = {f["name"]: f.get("place") for f in fl if isinstance(f, dict) and f.get("name")}
    tab_of = {}   # section id -> its tab: a filter placed "tab:<id>" or "section:<id>" runs only on the sections it reaches
    for t in tabs:
        for e in (t.get("sections") if isinstance(t, dict) and isinstance(t.get("sections"), list) else []):
            for x in (e if isinstance(e, list) else [e]):
                if isinstance(x, str):
                    tab_of.setdefault(x.split(":")[0], t.get("id"))
    kinds = {}   # section id -> its kind
    dr = layout.draws(m)
    shapes = {"draws": '{"<section id>": "<topic>.<table>", ...}: the table in calculations/<topic>.py each section shows',
              "ignores": '{"<topic>.<table>": ["<filter name>", ...]}: the filters a table never applies',
              "commentary": '{"<section id>": "C1"}: the commentary unit shown under the section',
              "kind": '{"<section id>": "hero"}: a kind other than the one its picture\'s line 1 names'}
    for key, shape in shapes.items():
        if key in m and not isinstance(m[key], dict):
            err("page-map.json", f'"{key}" is {shape}')
    # the topics: each calculations/<topic>.py read once; one that cannot be read is said once, and its sections are not run
    loaded, topic_tables, topic_text = {}, {}, {}
    named_topics = [x[0] for x in map(layout.split, dr.values()) if x and layout.calc_path(x[0]).is_file()]
    for t in dict.fromkeys(layout.topics() + named_topics):
        topic_text[t] = layout.calc_path(t).read_text(encoding="utf-8")
        try:
            loaded[t] = layout.load_topic(t)
        except layout.Problem as e:
            loaded[t] = e
            f_, _, w_ = str(e).partition(": ")
            err(f_, f"could not be read, so every section drawing one of its tables shows an error: {w_}")
            continue
        try:
            topic_tables[t] = layout.tables_of(loaded[t], t)
        except layout.Problem as e:
            f_, _, w_ = str(e).partition(": ")
            err(f_, w_)
            continue
        for name, fn in topic_tables[t].items():
            if not callable(fn):
                err(layout.calc_rel(t), f'TABLES "{name}" is not a function (db, filters): name a function there')
            elif f"{t}.{name}" not in dr.values():
                warn(layout.calc_rel(t), f'TABLES "{name}" is drawn by no section: name it in a page-map.json "draws" line '
                     f'("<section id>": "{t}.{name}"), or take it out')
        for n, ln in enumerate(topic_text[t].split("\n"), 1):
            hit = re.search(r"#\s*MANUAL:\s*(.*)$", ln)
            if hit:
                warn(layout.calc_rel(t), f"line {n}: MANUAL: {hit.group(1).strip()}")
        for a_, b_ in FILTER_USE.findall(code_only(topic_text[t])):
            nm = a_ or b_
            if nm not in filter_names:
                err(layout.calc_rel(t), f'reads the filter "{nm}", which page-map.json does not declare{near(nm, filter_names)}, '
                    f'so it never arrives: add a line for it to "filters", or correct the name')
    # the words files: {topic: {section id: entry}}
    word_data, bad_words = {}, set()
    for t in layout.word_topics():
        try:
            word_data[t] = layout.words_file(t)
        except layout.Problem as e:
            bad_words.add(t)
            f_, _, w_ = str(e).partition(": ")
            err(f_, w_)
            continue
        for k in word_data[t]:
            if k not in dr:
                warn(layout.words_rel(t), f'"{k}" names no section (page-map.json "draws" has no line for it), so nothing shows '
                     f"these words: take the entry out, or correct the id{near(k, list(dr))}")
    # the pictures: every block of visuals/*.visual.js (pylib/blocks.py); a fault line is "<file>: <what to do>"
    pics = layout.pictures()

    def picture_fault(line):
        f_, _, w_ = line.partition(": ")
        (warn if w_.startswith("warning: ") else err)(f_, w_.removeprefix("warning: "))

    for line in pics.faults:
        picture_fault(line)
    for b in pics.blocks:
        if pics.index.get(b.id) is b and b.id not in folders:
            warn(b.ref, f'not on the page: add "{b.id}" to a tab\'s "sections" in page-map.json with its "draws" line (and a '
                 "purpose), or delete the block if the section was dropped")
            if b.same_as is not None:   # a block not drawn still has its faults named (a broken reuse)
                for line in blocks_mod().resolve(b, pics)[1]:
                    picture_fault(line)
    unreadable = js_syntax([b for b in pics.blocks if pics.index.get(b.id) is b and b.same_as is None])
    draw_jobs = []   # (where, block, picture text, its rows): each picture run in Node once every section is read (js_draw)
    for b, why in unreadable:
        err(b.ref,f"the picture's script cannot be read, so this section shows an error in place of its picture (every other "
            f"section still draws): {why}")
    if layout.SECTIONS.is_dir():
        for p_ in sorted(layout.SECTIONS.iterdir()):
            if p_.is_file():
                warn(rel(p_), "is not read: this tool reads visuals/ (each section's picture a block in "
                     "visuals/<topic>.visual.js); move it there, or delete it")
    # the blocks keyed by table or section: each key names something
    drawn_refs = set(dr.values())
    for ref, v in (m.get("ignores") or {}).items() if isinstance(m.get("ignores"), dict) else []:
        parts = layout.split(ref)
        if ref not in drawn_refs:
            there = bool(parts) and parts[1] in topic_tables.get(parts[0], {})
            warn("page-map.json", f'"ignores" names {ref}, which no section draws' + ("" if there else " (no such table)")
                 + f'{near(ref, sorted(drawn_refs))}: write it as "<topic>.<table>" of a table a section draws, or take the line out')
        vals = [v] if isinstance(v, str) else v
        if not isinstance(vals, list):
            err("page-map.json", f'"ignores" {ref} must be a list of filter names')
            continue
        for x in vals:
            if x not in filter_names:
                err("page-map.json", f'"ignores" {ref} names {x}, which is no filter (filters: {", ".join(filter_names) or "none"})')
            elif x in {f["name"] for f in slow_lines}:
                warn("page-map.json", f'"ignores" {ref} names {x}, a slow filter: it picks the saved copy every section reads, so '
                     "it cannot be ignored: take it out")
    for sid, v in (m.get("commentary") or {}).items() if isinstance(m.get("commentary"), dict) else []:
        if sid not in folders:
            warn("page-map.json", f'"commentary" names {sid}, which is no section{near(sid, folders)}: correct the id, or take the line out')
        if not isinstance(v, str) or not re.fullmatch(r"C\d+", v):
            err("page-map.json", f'"commentary" {sid} is {json.dumps(v)}; write the commentary unit\'s id, such as "C1"')
    for sid, v in (m.get("kind") or {}).items() if isinstance(m.get("kind"), dict) else []:
        if sid not in folders:
            warn("page-map.json", f'"kind" names {sid}, which is no section{near(sid, folders)}: correct the id, or take the line out')
        if v not in SECTION_KINDS:
            err("page-map.json", f'"kind" {sid} is {json.dumps(v)}, not one of {", ".join(SECTION_KINDS)}')
    for sid in folders:
        ref = dr.get(sid)
        parts = layout.split(ref) if ref else None
        topic, tname = parts if parts else (None, None)
        cr = layout.calc_rel(topic) if topic else "page-map.json"
        wr = layout.words_rel(topic) if topic else "page-map.json"
        pv = layout.picture(m, sid, pics)
        base = pv["ref"] if pv else f"{layout.visuals_rel(topic or '<topic>')}#{sid}"
        # a "line N" of the picture as the line of its pictures file; a line a same-as block takes from the block it reuses:
        # "in <reused id>, line N of <file>" (pylib/blocks.py say_lines, as the errors say it)
        at_file = (lambda msg, b=pv["block"]: blocks_mod().say_lines(b, msg)) if pv else (lambda msg: msg)
        if pv:
            for line in pv["faults"]:
                picture_fault(line)
            if pv["home"] and pv["block"].file != pv["home"]:   # as words in another topic's file: named, the block moved by hand
                err(pv["block"].file, f"the picture of {sid} is in the wrong topic's file: {sid} draws {ref}, so move its block "
                    f"(// ==== {sid} ==== and the lines under it) to {pv['home']}")
        if sid not in listed:
            warn("page-map.json", f'"draws" names {sid}, which no tab lists, so it is not shown: add "{sid}" to a tab\'s '
                 '"sections", or take its "draws" line out')
        if not ref:
            err("page-map.json", f'{sid} has no "draws" line, so it has no table to show: add "{sid}": "<topic>.<table>" to '
                '"draws" (the table in calculations/<topic>.py it shows)')
        elif not parts:
            err("page-map.json", f'"draws" {sid} is "{ref}"; write "<topic>.<table>": the file calculations/<topic>.py and a name '
                'in its TABLES, e.g. "paid.by_month"')
        elif not layout.calc_path(topic).is_file():
            err("page-map.json", f'"draws" {sid} names {ref}, but there is no {cr}{near(topic, layout.topics())}: write it '
                f'(TABLES = {{"{tname}": <function (db, filters)>}}), or correct the topic')
            topic = None
        elif topic in topic_tables and tname not in topic_tables[topic]:
            have_t = list(map(str, topic_tables[topic]))
            err(cr, f'TABLES has no "{tname}", which page-map.json "draws" names for {sid} (its tables: {", ".join(have_t) or "none"})'
                f'{near(tname, have_t)}: add it, or correct the "draws" line')
        # its words: an entry in the words file of the topic it draws
        st = {}
        if parts:
            entry = word_data.get(parts[0], {}).get(sid)
            elsewhere = [t for t, d in word_data.items() if t != parts[0] and sid in d]
            if isinstance(entry, dict):
                st = entry
                for t in elsewhere:
                    warn(layout.words_rel(t), f"also holds words for {sid}, which draws {ref}, so the page reads {wr} and never "
                         "these: take this entry out")
            elif entry is not None:
                err(wr, f'"{sid}" must be {{"headline": "...", "note": ["..."], "basis": "..."}}')
            elif elsewhere:
                err(layout.words_rel(elsewhere[0]), f'holds the words of {sid}, but {sid} draws {ref}, so the page reads {wr} and '
                    f'finds none: move the "{sid}" entry to {wr}')
            elif parts[0] not in bad_words:
                err(wr, f'no words for {sid}: add "{sid}": {{"headline": "<the finding, with its {{figure|format}}>", "note": '
                    '["..."], "basis": "..."}' + ("" if layout.words_path(parts[0]).is_file() else f" (make the file {wr})"))
        for k in st:
            if k in ("kind", "ignores", "commentary"):
                warn(wr, f'{sid}: "{k}" is not read in a words file: it goes in page-map.json "{k}", keyed by '
                     + (f'the table, "{ref}"' if k == "ignores" else f'the section, "{sid}"'))
            elif k not in WORD_KEYS:
                warn(wr, f'{sid}: unknown key "{k}" (keys: {", ".join(WORD_KEYS)}){near(k, list(WORD_KEYS))}')
        if st and not str(st.get("headline") or "").strip():
            err(wr, f'{sid}: no headline: add "headline": "<the finding, with its {{figure|format}}>"')
        vtext = pv["text"] if pv else None
        kind = layout.kind(m, sid, vtext)
        kinds[sid] = kind
        lines = lambda key: [x for x in ([st.get(key)] if isinstance(st.get(key), str) else st.get(key) or []) if isinstance(x, str)]  # noqa: E731
        if "note" in st and not isinstance(st["note"], (list, str)):
            err(wr, f'{sid}: "note" must be a list of lines')
        unit = layout.commentary(m, sid)
        if st and kind in ("chart", "table") and not any(x.strip() for x in lines("note")) and not unit:
            warn(wr, f'{sid}: a {kind} section with no note line beyond its headline: add one or two in "note", '
                 "each saying what else to read from it, with a figure its table returns")
        ignores = layout.ignores(m, sid)
        if pv is None and kind != "text":
            home = base.split("#")[0]
            err(home, f"no block {sid}, so the section has no picture: copy a library visual into {home} as a block under a "
                f"line // ==== {sid} ==== (a chart, table or hero card file from items/charts, items/tables, items/hero-cards; "
                "a text box file from items/layout), or write your own")
        vconsts = header_consts(vtext or "")
        if vtext is not None and not isinstance(vconsts.get("file"), str):
            err(base, ('const file is null' if "file" in vconsts else "no const file line") + ", so it draws "
                'nothing: keep the library\'s const file = "sample"; at the top (any name works: the page hands a visual its '
                "own section's rows)")
        for k, v in vconsts.items():   # a *_text const holds words shown on the picture, never a column
            if k.endswith("_text") and v is not None and not isinstance(v, str):
                err(base, TEXT_BAD.format(name=k))
        if vtext is not None:
            n_default = len(re.findall(r"^[ \t]*export\s+default\b", vtext, re.M))
            if n_default != 1:
                err(base, ("no export default: a visual ends in export default (rows, h) => ... (what it draws)"
                           if not n_default else f"{n_default} export default lines; a visual has one"))
            if re.search(r"^[ \t]*import\b", vtext, re.M):
                err(base, "imports a file; a visual imports nothing (an outside chart library: a // loads: line)")
            for b in export_blocks(vtext):
                if b["name"] in LIB_ONLY:
                    span = f"line {b['start']}" if b["start"] == b["end"] else f"lines {b['start']} to {b['end']}"
                    err(base, at_file(f'{span}: library-only block "{b["name"]}": {LIB_ONLY[b["name"]]}. Delete {span} '
                                      f"(export const {b['name']} ...)"))
            head = "\n".join(ln for ln in vtext.split("\n") if ln.startswith("//"))
            for rx, urls in LIBRARIES:
                if rx.search(blank_lines(vtext, [b for b in export_blocks(vtext) if b["name"] in LIB_ONLY or b["name"] == "css"])) \
                        and not any(u in head for u in urls):
                    err(base, f"draws with an outside chart library but its top has no line naming it, so the page "
                        f"cannot load it: add // loads: {' '.join(urls)} under line 1")
            for mname in re.findall(r"^//\s*maps:\s*(.*)$", vtext, re.M):
                for mp in mname.split():
                    if not (ROOT / "lib" / "maps" / f"{mp}.js").is_file():
                        err(base, f'its "// maps:" line names the map {mp}, which is not in the dashboard, so it draws no '
                            f"map: copy the library's support/maps/{mp}.js (and {mp}-LICENSE.txt) to lib/maps/")
            cid = copied_id(vtext)
            if cid and layout.kind_override(m, sid):
                lib_kind = KIND_OF_ID.get(cid[:2])
                if lib_kind == "hero" and kind != "hero":
                    warn("page-map.json", f'"kind" {sid} is {kind}, but {cid} is a hero card, so the page puts it in a box with '
                         f'its headline above: take the "kind" line out (the page reads the kind from {base} line 1) or write "hero"')
                elif lib_kind in ("chart", "table") and kind in ("hero", "text"):
                    warn("page-map.json", f'"kind" {sid} is {kind}, but {cid} is a {lib_kind}: take the "kind" line out (the page '
                         f"reads the kind from {base} line 1)")
        if (vtext is not None or topic) and not piece_notes(vtext, "//") and not piece_notes(topic_text.get(topic, ""), "#"):
            warn(base, "no note for the next builder: add two or three sentences as // note: lines directly under line 1 "
                 + (f"here, or # note: lines directly under line 1 of {cr}" if topic else "here"))
        extra_src = [k for k, v in vconsts.items() if k.endswith("_file") and v]
        if extra_src:
            err(base, f"names a second source ({', '.join(extra_src)}); a dashboard visual reads only its section's "
                f"rows: add those columns to the rows of {ref} in {cr}")
        for n, ln in enumerate((vtext or "").split("\n"), 1):
            hit = re.search(r"//\s*MANUAL:\s*(.*)$", ln)
            if hit:
                warn(base, at_file(f"line {n}: MANUAL: {hit.group(1).strip()}"))
        if vtext:   # the library's sample words still in the copy (the item's own when the library is found)
            plain_v = blank_lines(vtext, [b for b in export_blocks(vtext) if b["name"] in LIB_ONLY])   # a block left is said once, above
            for n, w in sample_spots(plain_v, library_samples(check_lib, copied_id(vtext)) + recorded_samples(vtext)):
                warn(base, at_file(f'line {n}: the library\'s sample words "{cut(w, 90)}" are still there: write your own'))
            cid = copied_id(vtext)
            if check_lib is not None and cid and not re.search(r"^export const css\s*=", vtext, re.M):
                lf = [p for p in sorted((check_lib / "items").glob(f"*/{cid}-*")) if p.is_dir()]
                if lf and list(lf[0].glob("*.css")):
                    warn(base, f"{cid} keeps its styles in a css file, which this copy lacks, so it draws unstyled "
                         f"(an older copy): copy the library's {lf[0].name}/{next(iter(sorted(lf[0].glob('*.visual.js'))), Path('text.visual.js')).name} "
                         "over it again (its styles are inside), then redo your edits")
            vc = header_consts(vtext).get("value")
            body_rows = vtext.split("\nexport ", 1)[-1].count('"rows"')
            if kind == "table" and (vc == "rows" or (isinstance(vc, list) and "rows" in vc)) and re.search(r"h\.title\(", vtext) \
                    and not body_rows:
                warn(base, 'its value column "rows" shows as the heading "Rows": name the count for the reader '
                     f'(count_by(..., name="claim_lines") in {cr}, and the value line here)')
        # the words: formats now, figures after each run
        refs = []
        for key in ("headline", "note", "basis"):
            for t in lines(key):
                for x in NOTE_RE.findall(t):
                    shown_notes.setdefault(x, wr)
                for r in REF_RE.finditer(t):
                    inner = r.group(1)
                    metric, bar, fmt = inner.partition("|")
                    fmt = fmt.split(":", 1)[0].strip()
                    if not bar or not fmt:
                        err(wr, f"{sid} {key} {{{inner}}}: no format (write {{name|format}}, e.g. {{total|compact}})")
                    elif not format_ok(fmt):
                        err(wr, f'{sid} {key} {{{inner}}}: unknown format "{fmt}" (word formats: {", ".join(WORD_FORMATS)}; '
                            'or a library one: "$short", ",", ".1%" ...)')
                    refs.append((key, inner, metric.strip()))
        for x in NOTE_RE.findall(vtext or ""):
            shown_notes.setdefault(x, base)
        if unit:
            shown_units.setdefault(unit, "page-map.json")
        fn = topic_tables.get(topic, {}).get(tname) if topic else None
        if not callable(fn) or db is None:
            continue
        code = table_code(fn, topic)
        slots, vcols = visual_columns(vtext or "")
        want = list(dict.fromkeys(c for cs in vcols.values() for c in cs))
        num_cols = [c for s in slots if s["kind"] in ("number", "figure") for c in vcols.get(s["key"], [])]
        said, ran = {}, []   # (file, message with @ for the run) -> the runs it held under; one line when it held under every run
        say = lambda f, msg, label: said.setdefault((f, msg), []).append(label)  # noqa: E731
        for label, fname, fval in runs:
            if fname and (fname in ignores or not reaches(place_of.get(fname), sid, tab_of.get(sid))):
                continue
            ran.append(label)
            try:
                if fname:
                    out = fn(db, {fname: fval})
                else:   # with no filter set: what it reads, so a filter that reaches it but cannot narrow it is said
                    out, seen = traced_run(fn, db, {})
                    for f, state, why in filter_effects(sid, tab_of.get(sid), ignores, filter_lines(m), reads_of(seen, TABLE_COLS, code), code):
                        if state == "cannot narrow":
                            lab, col = f.get("label") or f["name"], f.get("column") or f["name"]
                            cure = (f'take {col} out of only= in {ref}' if "always keeps" in why else
                                    f"pass filters to where(), sum_by or count_by in {ref}" if "does not use filters" in why else
                                    f"add the column {col} to the table it reads (load.py or prepare/)")
                            warn(cr, f'{ref}: the filter {lab} reaches {sid} but cannot narrow it ({why}), so the page shows the '
                                 f'same figures whatever is chosen: {cure}, or add "{ref}": ["{f["name"]}"] to "ignores" in '
                                 f'page-map.json (the page then tags it "{lab}: all")')
            except Exception as e:   # noqa: BLE001
                said_at = plain_error(e, cr)   # "calculations/<topic>.py[ line N]: words"
                say(said_at.split(": ", 1)[0], f"{ref} failed @: {said_at.split(': ', 1)[1]}", label)
                continue
            if not isinstance(out, dict) or "rows" not in out or "figures" not in out:
                err(cr, f'{ref} must return {{"rows": [...], "figures": {{...}}}} ({label})')
                continue
            rows, figures = as_plain_rows(out.get("rows")), out.get("figures") or {}
            if rows is None or not isinstance(figures, dict):
                err(cr, f'{ref}: "rows" must be a list of dicts and "figures" a dict ({label})')
                continue
            if fname:
                run_rows[(sid, fname, str(fval))] = rows
            for key, inner, metric in refs:
                if metric not in figures:
                    say(wr, f'{sid} {key} {{{inner}}}: no figure "{metric}" @ ({ref} returns: '
                        f'{", ".join(figures) or "none"}){near(metric, list(figures))}: name one of those, or return '
                        f'"{metric}" from {ref}', label)
            if fname is None:   # with no filter set: figures in a ratio format, empty figures
                first_rows[sid] = rows
                used = {x for _, _, x in refs}
                for key, inner, metric in refs:
                    prob = ratio_problem(inner, metric, figures) if metric in figures else None
                    if prob:
                        warn(wr, f"{sid} {key} {prob}")
                for k, v in figures.items():
                    if v is None or (isinstance(v, float) and v != v):
                        warn(cr, f'{ref}: figure "{k}" is empty with no filter set' + (f" ({sid}'s words use it)" if k in used else ""))
            if vtext is None:
                continue
            if not rows:
                say(cr, f"{ref} returns no rows @: {sid}'s {kind} would be empty", label)
                continue
            have = set(k for r in rows for k in r)
            lost = [c for c in want if c not in have]
            if lost:
                named_by = [f"const {k}" for k, cs in vcols.items() if any(c in lost for c in cs)]
                say(base, f"{', '.join(named_by)} at its top name{'s' if len(named_by) == 1 else ''} the column"
                    f"{'s' if len(lost) > 1 else ''} {', '.join(lost)}, which the rows of {ref} do not have @ (they have: "
                    f"{', '.join(sorted(have))}): set each const to one of those columns, or return that column from {ref} "
                    f"in {cr}", label)
            if fname is None:   # the rows with no filter set: too many, numbers typed as text, a percent format on values over 2
                if len(rows) > ROW_LIMIT:
                    err(cr, f"{ref} returns {len(rows):,} rows with no filter set; a visual reads a prepared table: aggregate it")
                typed = [c for c in dict.fromkeys(k for r in rows for k in r)
                         if any(isinstance(r.get(c), str) and re.fullmatch(r"-?[\d,]*\d(\.\d+)?", r[c].strip()) and ("," in r[c] or "." in r[c])
                                for r in rows)]
                for c in typed:
                    warn(cr, f'{ref}: column "{c}" holds numbers typed as text, so no format reaches it (no $ or %): '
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
                        warn(base, f'const {fc} = "{spec}" shows {", ".join(vcols[s["key"]])} as a percent of a ratio '
                             f"(0.066 shows 6.6%), but the values reach {plain_number(max(vals))}: return ratios from {ref}, or choose a number format")
            if kind == "chart":
                cols = [c for c in num_cols if c in have] or [k for k in have if any(number(r.get(k)) is not None for r in rows)]
                vals = [number(r.get(c)) for r in rows for c in cols]
                if cols and all(not v for v in vals):
                    say(cr, f"{ref}: every value of {', '.join(cols)} is zero or empty @: {sid}'s chart would be blank", label)
                if fname is None:
                    series = len(vcols.get("value", [])) or 1
                    if re.search(r"""type\s*:\s*["']bar["']""", vtext) and len(rows) > 20:
                        warn(base, f"draws {len(rows)} bars with nothing chosen (20 at most reads well)")
                    if re.search(r"""type\s*:\s*["']line["']""", vtext) and series > 8:
                        warn(base, f"draws {series} lines with nothing chosen (8 at most reads well)")
        for (f, msg), labels in said.items():
            hint = ""
            set_by = list(dict.fromkeys(lb[5:].split("=", 1)[0] for lb in labels if lb.startswith("with ") and "=" in lb))
            if labels != ran and "with no filter" not in labels and set_by and ("would be blank" in msg or "would be empty" in msg):
                hint = (f'; if {sid} should not follow {" or ".join(set_by)}, add "{ref}": {json.dumps(set_by)} to "ignores" in '
                        "page-map.json")
            err(f, msg.replace(" @", "" if labels == ran else " " + ", ".join(labels)) + hint)
        if pv is not None and vtext is not None and first_rows.get(sid) and isinstance(vconsts.get("file"), str):
            draw_jobs.append((base, pv["block"], vtext, {vconsts["file"]: first_rows[sid]}))
            for fname, vals in choice_values.items():   # its rows under each value of each fast dropdown that reaches it
                if fname in ignores or not reaches(place_of.get(fname), sid, tab_of.get(sid)):
                    continue
                for v in vals:
                    rows = run_rows.get((sid, fname, v))
                    if rows is None:
                        try:
                            out = fn(db, {fname: v})
                        except Exception as e:   # noqa: BLE001 - its table fails under this choice: said as the runs above say it
                            said_at = plain_error(e, cr)
                            err(said_at.split(": ", 1)[0], f"{ref} failed with {fname}={v}: {said_at.split(': ', 1)[1]}")
                            continue
                        rows = as_plain_rows(out.get("rows")) if isinstance(out, dict) else None
                    if rows:
                        choice_jobs.append((base, pv["block"], vtext, {vconsts["file"]: rows}, sid, fname, v))

    # ---- each picture's script run on its section's rows with no filter set, as the page runs it (lib/host-runtime.js in
    # Node, when Node is here): a script that fails only while drawing shows "This chart failed" on the page
    bad_refs = {b.ref for b, _ in unreadable}   # a script that cannot be read is said once, above
    usable = lambda b: b.ref not in bad_refs and not (b.same_as and pics.find(b.same_as) is not None  # noqa: E731
                                                       and pics.find(b.same_as).ref in bad_refs)
    draw_jobs = [j for j in draw_jobs if usable(j[1])]
    failed_bare = set()   # the blocks that fail with no filter set: said once, not again for each filter choice
    for (where, blk, _, _), why in zip(draw_jobs, js_draw([(t, f) for _, _, t, f in draw_jobs]) or []):
        if why:
            failed_bare.add(where)
            err(where, "the picture's script failed while drawing, so this section shows an error in place of its picture "
                f"(every other section still draws): {blocks_mod().say_lines(blk, why)}")
    # ---- the same, once per value of each fast dropdown filter that reaches the section (one filter at a time): a script
    # that fails only under one choice shows "This chart failed" when that is chosen
    choice_jobs = [j for j in choice_jobs if usable(j[1]) and j[0] not in failed_bare]
    got = js_draw([(j[2], j[3]) for j in choice_jobs]) if choice_jobs else []
    labels = {f["name"]: f.get("label") or f["name"] for f in fl if isinstance(f, dict) and f.get("name")}
    failed_choice = {}   # (where, section, filter, message) -> the values it failed under
    for (where, blk, _, _, sid, fname, v), why in zip(choice_jobs, got or []):
        if why:
            failed_choice.setdefault((where, sid, fname, blocks_mod().say_lines(blk, why)), []).append(v)
    for (where, sid, fname, why), vals in failed_choice.items():
        err(where, f"the picture's script failed while drawing {sid} with the filter {labels.get(fname, fname)} ({fname}) set to "
            f"{', '.join(vals)}, so the section shows an error in place of its picture when that is chosen (it draws with "
            f"nothing chosen): {why}")
    if choice_values:
        per = "; ".join(f"{n}: {len(v)} of {choice_counts[n]} values tried (the first {CHOICES_CAP})" if choice_counts[n] > len(v)
                        else f"{n}: {len(v)} value{'' if len(v) == 1 else 's'}" for n, v in choice_values.items())
        told.append(f"filter choices: {len(choice_jobs)} picture(s) drawn once per value of each dropdown filter that reaches "
                     f"them, one filter at a time ({per})" if got is not None else
                     f"filter choices: not drawn ({len(choice_jobs)} to draw; Node or lib/host-runtime.js is not here)")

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
            err("page-map.json", f'"masthead": {json.dumps(mh)} does not exist: copy the library masthead\'s masthead.html and '
                "masthead.css here (references/change-the-look.md), or take the line out for the plain page top")
        else:
            if not mf.with_suffix(".css").is_file():
                warn(rel(mf), f"no {mf.with_suffix('.css').name} beside it, so the masthead draws unstyled: copy the library "
                     f"masthead's masthead.css here as {mf.with_suffix('.css').name}")
            places = list(dict.fromkeys(PLACE_RE.findall(mf.read_text(encoding="utf-8"))))
            pbox = ROOT / MASTHEAD_BOX
            if "period" in places and not pbox.is_file():
                warn(rel(mf), f"its {{{{period}}}} place has no box, so it shows no date: copy the library masthead's period.visual.js "
                     f'here as {MASTHEAD_BOX} and set its const value = "data_through";')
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
                if box == pbox:   # it reads the meta row whatever its const file says ("meta", or the library's "sample")
                    bad = [c for c in named if c not in META_COLS]
                    if bad:
                        err(box.name, f"its const lines name {', '.join(bad)}, which the masthead's meta row does not have, so it shows "
                            'nothing: set its const value = "data_through"; (the last day of the data, from masthead.py), "updated" '
                            'or "source"')
                    continue
                spot = box.name.split(".")[1]
                if spot not in places:
                    warn(box.name, f"{mf.name} has no {{{{{spot}}}}} place, so this box shows nowhere (its places: {', '.join(places) or 'none'})")
                if src is None:
                    continue   # its MANUAL line says it: not pointed at a section yet
                if not isinstance(src, str) or src not in folders:
                    err(box.name, f"const file is {json.dumps(src)}, which is no section{near(str(src), folders)}, so the box shows "
                        f"nothing: point it at the section whose rows it shows (const file = \"<section id>\";) and set its column "
                        "consts to columns of those rows")
                    continue
                rows = first_rows.get(src)
                have = set(k for r in rows or [] for k in r)
                lost = [c for c in named if c not in have]
                if rows and lost:
                    err(box.name, f"names {', '.join(lost)}, which {src}'s rows do not have (they have: {', '.join(sorted(have))})")
            for p in places:
                if p not in MASTHEAD_WORDS and p != "period" and not (ROOT / f"masthead.{p}.visual.js").is_file():
                    warn(rel(mf), f"its {{{{{p}}}}} place has no box, so it is left out: copy the library masthead's {p}.visual.js "
                         f"here as masthead.{p}.visual.js and point it at a section (const file = \"<section id>\";)")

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
            if f.get("slow"):
                have = slow_saved.get(n, [])
                if want.get("options"):
                    err(where, f'filters {n}: a slow filter; a file holds one saved copy: give one "value", no "options"')
                elif want.get("value") in (None, "", "All"):
                    err(where, f'filters {n}: a slow filter: name the saved copy, "{n}": {{"value": "<value>"}} (saved: '
                        f'{", ".join(have) or "none"}), or leave it out for the newest')
                elif slow_found and str(want["value"]) not in have:
                    err(where, f'filters {n}: no saved copy for {n}={want["value"]} (saved: {", ".join(have)}): python load.py '
                        f'--set {n}={want["value"]}')
                continue
            listed = base_kind(f.get("kind")) in ("dropdown", "multi-select")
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
            if base_kind(f.get("kind")) != "dropdown":
                err(where, f"filters {n}: a {base_kind(f.get('kind'))} filter cannot stay selectable "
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
                 f'{kinds[first[0]]}). Add one: a section whose picture is a copy of a text box (items/layout/LY-10, LY-11 or LY-12, '
                 'its .visual.js file) or a hero card, listed first in the tab')

    # ---- commentary: commentary/shell.json and the file(s) the page reads (the old loose files are not read)
    old = copies.old_layout(ROOT)
    if old:
        err("commentary.json" if (ROOT / "commentary.json").is_file() else "commentary-shell.json", old)
    shell = ROOT / "commentary" / "shell.json"
    if shell.is_file():
        try:
            if not isinstance(json.loads(shell.read_text(encoding="utf-8").lstrip("\ufeff")), list):
                err("commentary/shell.json", "must be a list of the items to write [{...}, ...] (as the old commentary-shell.json)")
        except ValueError as e:
            err("commentary/shell.json", f"not valid JSON ({e})")
    vline = copies.version_spec(m)
    first = copies.default_copy(slow_lines, slow_found) if slow_found else None
    in_use = copies.commentary_name(m, (first or {}).get("set", {}))   # the file the page starts on
    others = {f["name"] for f in slow_lines if not f.get("version")}   # slow filters every item's filters must name
    files = sorted(p for p in (ROOT / "commentary").glob("*.json") if p.name != "shell.json") if vline else \
        ([ROOT / in_use] if in_use else [])
    if vline and in_use and not (ROOT / in_use).is_file():
        warn(in_use, f"not there, so the version the page starts on ({copies.describe(first['set'])}) shows no commentary: write it "
             "(the commentary skill), or leave it if this version has none")
    for cpath in files:
        cname = rel(cpath)
        data, why = copies.read_commentary(cpath)
        if why:
            err(cname, why)
            continue
        is_main = cname == in_use
        items = [it for it in (data or {}).get("items") or [] if isinstance(it, dict) and isinstance(it.get("id"), str)]
        if data is not None:
            wf = data.get("written_for")
            if not isinstance(wf, dict):
                warn(cname, 'no "written_for": add {"deliverable": "...", "version": "...", "identified_by": "..."} (read by '
                     "people, never used to choose a file)")
            elif str(wf.get("version") or "") != cpath.stem:
                warn(cname, f'written_for.version is "{wf.get("version")}" but the file is named {cpath.name}; the page reads this '
                     f"file for {vline['name'] + '=' + cpath.stem if vline else 'this dashboard'}, whatever written_for says: correct "
                     "written_for or the file name")
        say = err if is_main or not vline else warn
        notes = {it["id"] for it in items if isinstance(it.get("commentary"), str) and not it.get("filters") and not it.get("generated")}
        units = {it["id"] for it in items if isinstance(it.get("commentary"), list)}
        if data is not None or not vline:
            for x, where in shown_notes.items():
                if x not in notes:
                    say(where, f"[[{x}]] has no note in {cname}"
                        + (" (that id is a generated unit: name it in page-map.json \"commentary\")" if x in units else ""))
            for x, where in shown_units.items():
                if x not in units:
                    say(where, f'"commentary": "{x}" has no entry in {cname}'
                        + (" (that id is a note: show it with [[%s]] in a note line)" % x if x in notes else ""))
        for x in sorted((notes | units) - set(shown_notes) - set(shown_units)):
            warn(cname, f"{x}: nothing shows it (no [[{x}]] in a note, no section given it in page-map.json \"commentary\")")
        for it in items:
            for tx in [it["commentary"]] if isinstance(it.get("commentary"), str) else it.get("commentary") or []:
                if isinstance(tx, str) and REF_RE.search(tx):
                    warn(cname, f"{it['id']}: {REF_RE.search(tx).group(0)} inside a note; a figure goes in the section's own sentence")
            fs = it.get("filters") if isinstance(it.get("filters"), dict) else {}
            if isinstance(it.get("commentary"), list) and others - set(fs):
                warn(cname, f'{it["id"]} ({", ".join(f"{k}={v}" for k, v in fs.items()) or "all"}): names no '
                     f'{", ".join(sorted(others - set(fs)))}, a slow filter that always holds a value, so it never shows: add it to '
                     '"filters"')
            if vline and vline["name"] in fs:
                warn(cname, f'{it["id"]}: its filters name the version filter {vline["name"]}, which only picks the file: take it out')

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
    failed: [...document.querySelectorAll('section.section .visual-failed')].filter(shown)
      .map((e) => [e.closest('section.section').id, e.textContent.trim().slice(0, 240)]),
    all: [...document.querySelectorAll('section.section')].filter(shown).map((s) => s.id),
    drawn: [...document.querySelectorAll('section.section')].filter(shown).filter((s) => !s.querySelector('.section-error, .visual-failed')
      && (s.querySelector('[data-visual][data-drawn]') || !s.querySelector('[data-visual]'))).map((s) => s.id),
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


EXPORT_SOURCE_DIRS = ("calculations", "words", "visuals", "controls", "motion", "commentary", "lib")


def export_sources(name: str) -> list:
    """Every file an offline report file exports/<name>.html is made from (tools/export.py): reports/<name>.json, the map,
    the page's files and css, each section's calculations, words and pictures, controls, motion, the commentary (not
    commentary/shell.json), lib/, and the saved copy of the data it holds (the one its slow filter names, else the copy the
    page starts on)."""
    from pylib import copies
    files = [ROOT / "reports" / f"{name}.json", MAP_FILE, ROOT / "app.js", ROOT / "data.export.js", ROOT / "masthead.py",
             *sorted(ROOT.glob("*.css")), *sorted(ROOT.glob("masthead*"))]
    for d in EXPORT_SOURCE_DIRS:
        if (ROOT / d).is_dir():
            files += [p for p in sorted((ROOT / d).rglob("*")) if p.is_file() and "__pycache__" not in p.parts
                      and p.relative_to(ROOT).as_posix() != "commentary/shell.json"]
    try:
        specs, found = slow_state()
        if not specs:
            files.append(DB)
        elif found:
            rep = json.loads((ROOT / "reports" / f"{name}.json").read_text(encoding="utf-8"))
            want = {k: (v or {}).get("value") for k, v in (rep.get("filters") or {}).items() if isinstance(v, dict)}
            files.append(copies.resolve(specs, found, want)["db"])
    except (OSError, ValueError, AttributeError, TypeError, KeyError):
        pass
    return [p for p in dict.fromkeys(files) if Path(p).is_file()]


def stale_export(fp: Path) -> str:
    """'' when an offline report file is as new as every file it is made from; else one plain line naming the newest file
    changed since it was exported, and the fix. A warning only: the picture is still taken."""
    try:
        made = fp.stat().st_mtime
    except OSError:
        return ""
    newer = [(p.stat().st_mtime, p) for p in export_sources(fp.stem) if p.stat().st_mtime > made]
    if not newer:
        return ""
    p = max(newer)[1]
    return (f"warning: the file is older than {rel(p)}: export it again first (python run.py export {fp.stem}); what follows "
            "is the file as last exported")


def shot_cmd(a) -> int:
    refuse_old()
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
    if not file_url:
        db, why = open_db()
        if db is None:
            raise Stop(why)
        db.close()
    from urllib.parse import urlencode
    proc = log = None
    port = int((json.loads((ROOT / "dashboard.config.json").read_text(encoding="utf-8")).get("server") or {}).get("port", 8766)) \
        if (ROOT / "dashboard.config.json").is_file() else 8766
    running = bool(file_url) or serves_this_folder(port)
    if file_url:
        said = stale_export(fp)
        if said:
            print(said)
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
    pics = layout.pictures()

    def at_file(sid, msg):   # a picture's "line N" as the line of its pictures file, as check says it
        pv = layout.picture(m, sid, pics)
        return blocks_mod().say_lines(pv["block"], msg) if pv else msg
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
            if found.get("all") is not None:
                print(f"  drawn: {len(found.get('drawn') or [])} of {len(found['all'])} section(s) on the tab"
                      + (f" ({', '.join(found.get('drawn') or [])})" if found.get("drawn") else ""))
            for sid, faults in found.get("faults") or []:
                for line in str(faults).split(" | "):
                    print(f"  check {sid} ({layout.visual_rel(sid)}): {line}")
            for sid, c in found.get("checks") or []:
                print(f"  {'warning' if c.startswith('warning: ') else 'check'} {sid} ({layout.visual_rel(sid)}): {at_file(sid, c.removeprefix('warning: '))}")
            failed = [f"{layout.visual_rel(sid)}: {at_file(sid, t)}" for sid, t in found.get("failed") or []]   # "This chart failed"
            errs = [e for e in dict.fromkeys(failed + (found.get("errors") or []) + (found.get("page") or []))
                    if not (a.dev and "/__dev/" in e) and not e.startswith("failed request: 404 /commentary/")]   # no commentary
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

COMMANDS = {"status": status_cmd, "check": check_cmd, "shot": shot_cmd}
PASSTHROUGH = ("export", "probe", "tables", "wording", "data")   # run tools/<name>.py with the same arguments
REMOVED = {   # commands that copied a library piece in or filled one in: now done by hand, the steps on this page
    "new-section": "add-a-section.md", "show": "add-a-section.md",
    "swap": "change-a-section.md", "reword": "change-a-section.md", "new-filter": "change-a-section.md", "control": "change-a-section.md",
    "theme": "change-the-look.md", "fonts": "change-the-look.md", "card-frame": "change-the-look.md", "nav": "change-the-look.md",
    "masthead": "change-the-look.md", "motion": "change-the-look.md", "update-library": "change-the-look.md"}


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
    if argv and argv[0] in REMOVED:
        print(f'STOP: "{argv[0]}" was removed: do it by hand with an ordinary file copy and edit, as the dashboard skill\'s '
              f"references/{REMOVED[argv[0]]} says. Nothing was written.")
        return 1
    ap = Args(add_help=False)
    ap.add_argument("command", nargs="?")
    ap.add_argument("rest", nargs="*")
    ap.add_argument("--library")
    ap.add_argument("--file")
    ap.add_argument("--set", action="append")
    ap.add_argument("--width", type=int)
    for o in ("--dev", "--no-picture"):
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
