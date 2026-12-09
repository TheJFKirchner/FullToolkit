# Library copies tools/convert.py makes in a new dashboard: a filter line and its control, the nav, the masthead.
# Reads: the new folder's page-map.json, sections/, load.py and prepare/, through its run.py (convert imports this file only
#   once that folder is first on sys.path); the design library (convert's --library, else design-library beside a .claude folder).
# Writes, in the new folder: page-map.json (a filter line; the nav, nav_sits and masthead lines), controls/<kind>.js, nav.js,
#   masthead.html, masthead.css, masthead.visual.js, masthead.<spot>.visual.js, masthead.py (only when there is none).
#   A file already there with other text is kept as <file>.old.txt.
# Run: not by itself. add_filter, add_nav and add_masthead each return the MANUAL lines left, or raise run.Stop.
import json
import re
from pathlib import Path

from run import (CONST_LINE, FILTER_KINDS, ID_RE, LIBRARIES, MAP_FILE, MASTHEAD_BOX, MASTHEAD_PY, PLACE_RE, ROOT, Stop,
                 base_kind, find_library, format_slot, masthead_through, parse_note, read_map, section_folders)


# ------------------------------------------------------------------ the design library's folder items

def item_meta(folder: Path) -> dict:
    """item.md's `key: value` lines."""
    out = {}
    f = folder / "item.md"
    for ln in (f.read_text(encoding="utf-8").splitlines() if f.is_file() else []):
        m = re.match(r"^(\w+):\s*(.*)$", ln)
        if m:
            out[m.group(1)] = m.group(2).strip()
    return out


def piece(lib: Path, iid: str, kind: str):
    """(folder, item.md) of a folder item of that type, else a stop."""
    iid = (iid or "").upper()
    if not ID_RE.fullmatch(iid):
        raise Stop(f"{iid or 'no id'}: not a library id (two letters, a dash, two or more digits)")
    hits = [p for p in sorted((lib / "items").glob(f"*/{iid}-*")) if p.is_dir()]
    if not hits:
        raise Stop(f"{iid}: no folder item with that id in the design library (its support/index/ lists the ids)")
    meta = item_meta(hits[0])
    if meta.get("type") != kind:
        raise Stop(f"{iid} is a {meta.get('type')}, not a {kind}")
    return hits[0], meta


PIECE_SKIP = ("item.md", "sample.json", "preview.html")


def piece_files(folder: Path) -> dict:
    """The files a copy takes: every file of the folder but item.md, sample.json and preview.html."""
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


# ------------------------------------------------------------------ page-map.json, written one line per key, filter and section

MAP_ORDER = ("title", "description", "prepared_by", "date", "logo", "theme", "fonts", "fonts_from", "card_frame", "card_frames",
             "masthead", "nav", "nav_sits", "motion", "no_title", "filters", "controls", "tabs")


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


# ------------------------------------------------------------------ a library visual (a masthead box), its header filled

KEEP_EXPORTS = ("css",)   # the item's own styles stay; its sample, notes, basis and key lines are the library's, not the dashboard's
KINDS = {"chart": "chart", "animation": "chart", "table": "table", "hero card": "hero", "layout": "text"}
MONEY = re.compile(r"(paid|amount|cost|allowed|charge|spend|revenue|premium|price|dollar|pmpm|billed|payment|expense|sales|budget|reserve|ibnr)", re.I)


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
        elif copied:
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


def guess_format(cols: list, rows: list) -> str:
    """As the library: money words with values of 1,000 or more: $short; share, rate or pct between -1 and 1: .1%; else ","."""
    vals_all = [r.get(c) for r in rows or [] for c in cols if isinstance(r, dict) and r.get(c) is not None]
    vals = [v for v in vals_all if isinstance(v, (int, float)) and not isinstance(v, bool)]
    name = " ".join(cols)
    if not vals and vals_all:
        return "text"
    if not vals:
        return "$short" if MONEY.search(name) else ","
    if MONEY.search(name) and max(abs(v) for v in vals) >= 1000:
        return "$short"
    if re.search(r"(share|rate|pct)", name, re.I) and all(-1 <= v <= 1 for v in vals):
        return ".1%"
    return ","


def lit(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, list):
        return "[" + ", ".join(json.dumps(x, ensure_ascii=False) for x in v) + "]"
    return json.dumps(v, ensure_ascii=False)


def fill_visual(it: dict, sid: str, cols: dict, rows: list, lib: Path) -> tuple:
    """The item's script with line 1 naming it and its header filled: file, each slot's column(s), each format guessed.
    A required slot with no column is null with a MANUAL comment. -> (text, manual)."""
    manual = []
    top = [f"// {it['id']} {it['name']}, copied from the design library. Edit freely."]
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
            value = "," if cs and cs[0] == "rows" else guess_format(cs, rows)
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
        lines[n] = m.group(1) + lit(value) + ";" + comment
    text = "\n".join(top) + "\n" + "\n".join(lines)
    if it["kind"] != "chart":   # the section's headline is the heading
        text = re.sub(r'(<div class="lib-panelhead">\s*<div>)\s*<h2>[\s\S]*?</h2>', r"\1", text)
    return text, manual


# ------------------------------------------------------------------ a filter line and its control

KIND_CONTROL = {"period": "CL-02"}   # a kind whose library control's item.md names another kind (CL-02: switch)
GRAINS = {"m": "m", "month": "m", "q": "q", "quarter": "q", "y": "y", "year": "y"}


def kind_control(lib: Path, kind: str):
    """(folder, item.md) of the library control that draws this filter kind."""
    if kind in KIND_CONTROL:
        return piece(lib, KIND_CONTROL[kind], "control")
    for folder in sorted((lib / "items" / "controls").glob("CL-*")):
        meta = item_meta(folder)
        if folder.is_dir() and meta.get("kind") == kind:
            return folder, meta
    raise Stop(f"no library control draws a {kind} filter (items/controls)")


def split_list(v) -> list:
    return [x.strip() for x in str(v or "").split(",") if x.strip()]


def add_filter(name, kind=None, label=None, place=None, column=None, options=None, default=None, step=None, reloads=False,
               choices=None, library=None) -> list:
    """A filter line in page-map.json filters, and controls/<kind>.js copied once. options and choices: "a,b,c"; step: a
    number as text. A period filter has no column; a slow one (reloads) has choices and no column. -> MANUAL lines."""
    given = name
    name = re.sub(r"[^a-z0-9]+", "_", str(name).lower()).strip("_")
    if not re.fullmatch(r"[a-z][a-z0-9_]*", name):
        raise Stop(f'"{given}" is not a usable filter name (letters, numbers, _; e.g. claim_type)')
    kind = kind or "dropdown"
    if kind not in FILTER_KINDS:
        raise Stop(f"kind {kind}: one of {', '.join(FILTER_KINDS)}")
    slow = bool(reloads)
    if slow and kind in ("period", "range", "date-range", "search", "toggle", "multi-select"):
        raise Stop(f"a slow filter is one value from a list (a dropdown), not a {kind}")
    if (slow or kind == "period") and column:
        raise Stop("a slow filter has no column: load.py gets its value" if slow else
                   "a period filter has no column: it sets the grain of every section grouped by month")
    if not slow and kind != "period" and not column:
        raise Stop(f"a {kind} filter needs a column (python run.py status lists the tables and their columns)")
    place = place or "dashboard"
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
        raise Stop(f'place {place}: "dashboard", "tab:<tab id>" or "section:<section id>"')
    line = {"name": name, "label": label or (column or name).replace("_", " ").capitalize(), "kind": kind}
    if slow:
        choices = split_list(choices)
        if not choices:
            raise Stop("a slow filter needs its choices: the values load.py can be run with")
        default = default if default is not None else choices[0]
        if default not in choices:
            raise Stop(f'default {default} is not one of its choices ({", ".join(choices)})')
        line.update(reloads=True, choices=choices, default=default)
    elif kind == "period":
        if any(isinstance(f, dict) and base_kind(f.get("kind")) == "period" for f in filters):
            raise Stop("a period filter is already in page-map.json; a page has one time grain (grain() reads the first)")
        grains = split_list(options) or ["m", "q", "y"]
        bad = [g for g in grains if g.lower() not in GRAINS]
        if bad:
            raise Stop(f"grains {', '.join(bad)}: the grains are month, quarter, year (or m, q, y)")
        options = list(dict.fromkeys(GRAINS[g.lower()] for g in grains))
        start = GRAINS.get(str(default).lower()) if default is not None else options[0]
        if start not in options:
            raise Stop(f"default {default}: not one of the grains ({', '.join(options)})")
        line.update(options=options, default=start)
    else:
        if any(isinstance(f, dict) and f.get("column") == column and f.get("place", "dashboard") == place for f in filters):
            raise Stop(f"a filter on {column} at {place} is already in page-map.json")
        line["column"] = column
        if kind == "range" and step is not None:
            try:
                n = float(step)
            except ValueError:
                n = 0
            if n <= 0:
                raise Stop(f"step {step}: a positive number (the sliders move by it)")
            line["step"] = int(n) if n == int(n) else n
    line["place"] = place
    folder, meta = kind_control(find_library(library), kind)
    dest = ROOT / "controls" / f"{kind}.js"
    if not dest.exists():
        if not (folder / "control.js").is_file():
            raise Stop(f"{folder.name} has no control.js in the library")
        copy_keeping(dest, (folder / "control.js").read_text(encoding="utf-8"))
    filters.append(line)
    m["filters"] = filters
    write_map(m)
    manual = []
    if slow:
        load_text = (ROOT / "load.py").read_text(encoding="utf-8") if (ROOT / "load.py").is_file() else ""
        prep = " ".join(p.read_text(encoding="utf-8") for p in sorted((ROOT / "prepare").glob("*.py"))) if (ROOT / "prepare").is_dir() else ""
        if name not in load_text and name not in prep:
            manual.append(f"load.py: nothing uses {name} yet: add \"{name}\": \"{line['default']}\" to SETTINGS and use {{{name}}} "
                          f"in a TABLES path, or settings[\"{name}\"] in a prepare/<table>.py build(db, settings)")
    return manual


# ------------------------------------------------------------------ the nav and the masthead

def add_nav(nid, library=None) -> list:
    """nav.js copied from the library nav; the map's nav and nav_sits lines. -> MANUAL lines (none)."""
    folder, meta = piece(find_library(library), nid, "nav")
    if not (folder / "nav.js").is_file():
        raise Stop(f"{nid} has no nav.js")
    copy_keeping(ROOT / "nav.js", (folder / "nav.js").read_text(encoding="utf-8"))
    m = read_map()
    m["nav"], m["nav_sits"] = "nav.js", "side" if meta.get("sits", "").strip() == "side" else "top"
    write_map(m)
    return []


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


def add_masthead(mid, library=None) -> list:
    """The library masthead copied: masthead.html and .css; its period box as masthead.visual.js reading the meta
    (data_through); each other box as masthead.<spot>.visual.js, not yet pointed at a section; masthead.py when there is
    none; the map's masthead line. -> MANUAL lines."""
    lib = find_library(library)
    folder, meta = piece(lib, mid, "masthead")
    names = piece_files(folder)
    if "masthead.html" not in names:
        raise Stop(f"{mid} has no masthead.html")
    manual = []
    for fn in ("masthead.html", "masthead.css"):
        if fn in names:
            copy_keeping(ROOT / fn, names[fn].read_text(encoding="utf-8"))
    if "period.visual.js" in names:
        it = parse_visual(names["period.visual.js"].read_text(encoding="utf-8"))
        it["id"], it["name"] = it.get("copied_id") or mid, it.get("copied_name") or meta.get("name", "")
        text, man = fill_visual(it, "meta", {"value": ["data_through"]},
                                [{"source": "", "data_through": "2026-01-31", "updated": "2026-02-01"}], lib)
        copy_keeping(ROOT / MASTHEAD_BOX, text)
        manual += man
    for spot in sorted(n[:-len(".visual.js")] for n in names if n.endswith(".visual.js") and n != "period.visual.js"):
        it = parse_visual(names[f"{spot}.visual.js"].read_text(encoding="utf-8"))   # every other box
        lines = it["script"].split("\n")
        for n, ln in enumerate(lines):
            if ln.startswith("export "):
                break
            mm = CONST_LINE.match(ln)
            if mm and mm.group(2) == "file":
                lines[n] = mm.group(1) + "null;   // MANUAL: the section whose rows this box shows (a section id)"
        top = [f"// {it.get('copied_id') or mid} {it.get('copied_name') or meta.get('name', '')}, copied from the design library. Edit freely."]
        top += [f"// {k}: {it[k]}" for k in ("data", "recipe") if it.get(k)]
        copy_keeping(ROOT / f"masthead.{spot}.visual.js", "\n".join(top) + "\n" + "\n".join(lines))
        manual.append(f"masthead.{spot}.visual.js: point it at a section: const file = \"<section id>\"; and set its slot consts "
                      f"({', '.join(s['key'] for s in it['slots'])}) to columns of that section's rows")
    m = read_map()
    m["masthead"] = "masthead.html"
    write_map(m)
    if "period" in PLACE_RE.findall((ROOT / "masthead.html").read_text(encoding="utf-8")) and (ROOT / MASTHEAD_BOX).is_file():
        if not MASTHEAD_PY.is_file():
            MASTHEAD_PY.write_text(MASTHEAD_PY_TEXT, encoding="utf-8")
        _, why = masthead_through()
        if why:
            manual.append(why)
    return manual
