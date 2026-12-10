# Where each section's parts are, and reading them: its table, words, picture, layout, height and export (a report).
# Reads: page-map.json ("sections", "tabs", "draws", "layout", "height", "export"), calculations/<topic>.py (its TABLES, read
#   fresh), words/<topic>.json, visuals/<topic>.visual.js (through pylib/blocks.py). Writes only words/<topic>.json, one value at a time (set_words: dev
#   mode, a click-edit of a headline, note line or basis).
# The layout, as in a dashboard: a section <id> draws "<topic>.<table>" (page-map.json "draws"): TABLES["<table>"] in
#   calculations/<topic>.py, a function (db, filters) -> {"rows": [...] or a DataFrame, "figures": {...}}; a report passes
#   filters = {}. Its words are words/<topic>.json["<id>"] ({"headline", "note", "basis"}, optional "question",
#   "question_note", "label", "kpis", "key"), in the words file of the topic it draws; its picture is the block
#   `// ==== <id> ====` in visuals/<topic>.visual.js (a second box: the block <id>.2), found by its id across every
#   visuals/*.visual.js; a library layout round it visuals/<id>.frame.html; a page-wide style visuals/<id>.css and a page
#   script visuals/<id>.script.js. "layout", "height" are keyed by section, "export" lists sections.
# run.py asks here; no other file builds these paths. The older form (sections/sN_<name>.py, a calculation per section) and
#   the earlier form (sections/<id>.visual.js, a picture file per section) are refused: old_form() says so.
import importlib.util
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent   # the report folder
SECTIONS = ROOT / "sections"   # the earlier forms' folder: refused
VISUALS = ROOT / "visuals"
CALCULATIONS = ROOT / "calculations"
WORDS = ROOT / "words"
WORD_KEYS = ("headline", "note", "basis")
WORD_EXTRA = ("question", "question_note", "label", "kpis", "key")   # the footer's questions, a tab's name, figure tiles, a key
SECTION_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]*")
REF = re.compile(r"([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)")   # "<topic>.<table>"
OLD_FILE = re.compile(r"^s\d+_[a-z][a-z0-9_]*\.py$")
OLD_FORM = ("this report is in the older form, a calculation file per section; convert it with the reports skill's "
            "references/older-reports.md")
LAYOUTS = ("side", "flip", "above", "below")


class Problem(Exception):
    """A section's part that cannot be found or read: str() is one plain line that starts with the file to fix."""


# ------------------------------------------------------------------ the older form

def old_form(root=None):
    """The one plain message when sections/ holds a calculation per section (sections/sN_<name>.py), or a picture file per
    section (sections/<id>.visual.js), else None."""
    base = Path(root or ROOT) / "sections"
    old = sorted(p.name for p in base.glob("*.py") if OLD_FILE.match(p.name)) if base.is_dir() else []
    if old:
        more = f" and {len(old) - 1} more" if len(old) > 1 else ""
        return f"{OLD_FORM} (found sections/{old[0]}{more}). Nothing is run until it is converted"
    pics = sorted(p.name for p in base.glob("*.js") if re.search(r"\.visual(-\d+)?\.js$", p.name)) if base.is_dir() else []
    if pics:
        more = f" and {len(pics) - 1} more" if len(pics) > 1 else ""
        return (f"this report is in the earlier form, one picture file per section (found sections/{pics[0]}{more}); this "
                "tool reads visuals/<topic>.visual.js, one file per topic holding each section's picture as a block that "
                "starts at a line // ==== <section id> ====. Move each picture into its topic's file (a second box "
                "sections/<id>.visual-2.js is the block <id>.2; sections/<id>.css, .script.js and .frame.html go to "
                "visuals/), then delete sections/. Nothing is run until then")
    return None


# ------------------------------------------------------------------ the page map's blocks

def page_map() -> dict:
    """page-map.json as an object; {} when it is missing or not valid JSON (run.py says why)."""
    f = ROOT / "page-map.json"
    try:
        m = json.loads(f.read_text(encoding="utf-8").lstrip("﻿")) if f.is_file() else {}
    except ValueError:
        return {}
    return m if isinstance(m, dict) else {}


def _block(pmap, key) -> dict:
    v = (pmap if pmap is not None else page_map()).get(key)
    return v if isinstance(v, dict) else {}


def _names(entries) -> list:
    out = []
    for e in entries if isinstance(entries, list) else []:
        for x in (e if isinstance(e, list) else [e]):
            if isinstance(x, str) and x.strip() and not re.match(r"^text:", x.strip()):
                out.append(x.strip().split(":", 1)[0].strip())
    return out


def listed_sections(pmap=None) -> list:
    """The section ids "sections" (and any tab) lists, in page order, rows opened, ":N" shares dropped, texts left out."""
    pmap = pmap if pmap is not None else page_map()
    out = _names(pmap.get("sections"))
    for t in pmap.get("tabs") if isinstance(pmap.get("tabs"), list) else []:
        out += _names(t.get("sections") if isinstance(t, dict) else None)
    return list(dict.fromkeys(out))


def draws(pmap=None) -> dict:
    """{section id: "<topic>.<table>"} from page-map.json "draws" (values that are not text left out)."""
    return {str(k): v for k, v in _block(pmap, "draws").items() if isinstance(v, str)}


def section_ids(pmap=None) -> list:
    """Every section: those the map lists in page order, then any other with a "draws" line."""
    pmap = pmap if pmap is not None else page_map()
    on = listed_sections(pmap)
    return on + [s for s in draws(pmap) if s not in on]


def split(ref):
    """("<topic>", "<table>") of a "<topic>.<table>" value, or None when it is not written so."""
    m = REF.fullmatch(ref.strip()) if isinstance(ref, str) else None
    return (m.group(1), m.group(2)) if m else None


def drawn(pmap, sid):
    """The "<topic>.<table>" a section draws, or None."""
    return draws(pmap).get(sid)


def topic_of(pmap, sid):
    parts = split(drawn(pmap, sid))
    return parts[0] if parts else None


def bare(sid) -> str:
    """A section's bare name: s2_paid_by_type -> paid_by_type (an id without the sN_ start is its own name)."""
    m = re.match(r"^s\d+_(.+)$", str(sid))
    return m.group(1) if m else str(sid)


def find_section(pmap, given):
    """The section id a person or a deck names: its full id or its bare name; None when no section has it."""
    ids = section_ids(pmap)
    g = str(given or "").strip()
    if g in ids:
        return g
    hits = [s for s in ids if bare(s) == g]
    return hits[0] if len(hits) == 1 else None


def layout(pmap, sid) -> str:
    """page-map.json "layout" for the section: side (the default), flip, above, below."""
    v = _block(pmap, "layout").get(sid)
    return v if isinstance(v, str) and v else "side"


def height(pmap, sid):
    """page-map.json "height" for the section (the chart's height in pixels), or None."""
    v = _block(pmap, "height").get(sid)
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def exported(pmap) -> list:
    """page-map.json "export": the sections whose table is saved as CSV beside the report on every build."""
    v = (pmap if pmap is not None else page_map()).get("export")
    return [str(x) for x in v] if isinstance(v, list) else []


# ------------------------------------------------------------------ files

def pictures():
    """Every picture block of visuals/*.visual.js, read fresh: a pylib.blocks Pictures (index by id, blocks, faults)."""
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from pylib import blocks
    return blocks.read_folder(VISUALS, "visuals")


def visuals_rel(topic) -> str:
    """The pictures file of a topic: the sections drawing its tables keep their blocks there."""
    return f"visuals/{topic}.visual.js"


def block_id(sid, n=1) -> str:
    """A section's picture block: its id; a further box n: <id>.<n> (the second box <id>.2)."""
    return str(sid) if n == 1 else f"{sid}.{n}"


def more_blocks(pics, sid) -> list:
    """[(n, block)] of a section's further boxes, the blocks <id>.2, <id>.3 ..., in order."""
    out = []
    for bid, b in pics.index.items():
        m = re.fullmatch(re.escape(str(sid)) + r"\.(\d+)", bid)
        if m and int(m.group(1)) >= 2:
            out.append((int(m.group(1)), b))
    return sorted(out, key=lambda x: x[0])


def section_of_block(bid, ids) -> str:
    """The section a block id belongs to (its own id, or <id>.<n> for a further box), or None."""
    if bid in ids:
        return bid
    m = re.fullmatch(r"(.+)\.(\d+)", str(bid))
    return m.group(1) if m and m.group(1) in ids and int(m.group(2)) >= 2 else None


def frame_rel(sid) -> str:
    return f"visuals/{sid}.frame.html"


def css_rel(sid) -> str:
    """A section's page-wide style (the older form's CSS); its picture's own export const css styles its box only."""
    return f"visuals/{sid}.css"


def script_rel(sid) -> str:
    """A section's page script, run once on the page (the older form's SCRIPT)."""
    return f"visuals/{sid}.script.js"


def calc_rel(topic) -> str:
    return f"calculations/{topic}.py"


def calc_path(topic) -> Path:
    return ROOT / calc_rel(topic)


def topics() -> list:
    """Every topic: the files calculations/<topic>.py (a name starting with _ is a helper, not a topic)."""
    return sorted(p.stem for p in CALCULATIONS.glob("*.py") if not p.name.startswith("_")) if CALCULATIONS.is_dir() else []


def words_rel(topic) -> str:
    return f"words/{topic}.json"


def words_path(topic) -> Path:
    return ROOT / words_rel(topic)


def word_topics() -> list:
    return sorted(p.stem for p in WORDS.glob("*.json")) if WORDS.is_dir() else []


# ------------------------------------------------------------------ tables

def load_topic(topic):
    """calculations/<topic>.py, read fresh. Raises Problem with one plain line naming the file (and its line) when it fails."""
    p = calc_path(topic)
    if not p.is_file():
        raise Problem(f"{calc_rel(topic)}: missing")
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))   # so the file can say: from pylib.dash import ...
    from pylib.dash import plain_error
    try:
        spec = importlib.util.spec_from_file_location(f"calculations_{topic}", p)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
    except Exception as e:   # noqa: BLE001 - said in plain words
        raise Problem(plain_error(e, calc_rel(topic))) from e
    return mod


def tables_of(mod, topic) -> dict:
    t = getattr(mod, "TABLES", None)
    if not isinstance(t, dict):
        raise Problem(f'{calc_rel(topic)}: no TABLES = {{"<table>": <function (db, filters)>, ...}}, so none of its tables can '
                      "be drawn: add it at the end of the file")
    return t


def table_fn(ref, loaded=None, why=""):
    """The function of a table "<topic>.<table>". loaded: {topic: module or Problem} reused within one run. why: who names
    it, for the message ('page-map.json "draws" names it for s1_x'). Raises Problem, one plain line naming the file to fix."""
    parts = split(ref)
    if not parts:
        raise Problem(f'"{ref}" is not a table: write "<topic>.<table>", e.g. "paid.by_month"' + (f" ({why})" if why else ""))
    topic, name = parts
    if not calc_path(topic).is_file():
        raise Problem(f"{why or ref}: there is no {calc_rel(topic)}" + (f" (topics: {', '.join(topics())})" if topics() else ""))
    if loaded is None:
        mod = load_topic(topic)
    else:
        if topic not in loaded:
            try:
                loaded[topic] = load_topic(topic)
            except Problem as e:
                loaded[topic] = e
        mod = loaded[topic]
        if isinstance(mod, Problem):
            raise mod
    tabs = tables_of(mod, topic)
    fn = tabs.get(name)
    if fn is None:
        raise Problem(f'{calc_rel(topic)}: TABLES has no "{name}" (its tables: {", ".join(map(str, tabs)) or "none"})'
                      + (f", which {why}" if why else ""))
    if not callable(fn):
        raise Problem(f'{calc_rel(topic)}: TABLES "{name}" is not a function (db, filters)')
    return fn


def table(pmap, sid, loaded=None):
    """(the function a section draws, "<topic>.<table>"). Raises Problem, one plain line naming the file to fix."""
    ref = drawn(pmap, sid)
    if not ref:
        raise Problem(f'page-map.json: "draws" has no line for {sid}, so it has no table: add "{sid}": "<topic>.<table>"')
    if not split(ref):
        raise Problem(f'page-map.json: "draws" {sid} is "{ref}"; write "<topic>.<table>", e.g. "paid.by_month"')
    return table_fn(ref, loaded, f'page-map.json "draws" names for {sid}'), ref


# ------------------------------------------------------------------ words

def words_file(topic) -> dict:
    """words/<topic>.json as {section id: entry}; {} when missing; a Problem when it is not valid JSON or not an object."""
    p = words_path(topic)
    if not p.is_file():
        return {}
    try:
        data = json.loads(p.read_text(encoding="utf-8").lstrip("﻿"))
    except ValueError as e:
        raise Problem(f"{words_rel(topic)}: not valid JSON ({e}); a comma, bracket or quote is off") from e
    if not isinstance(data, dict):
        raise Problem(f'{words_rel(topic)}: must be one object {{"<section id>": {{"headline": "...", "note": [...], "basis": "..."}}}}')
    return data


def words(pmap, sid) -> dict:
    """A section's words entry from the words file of the topic it draws; {} when there is none."""
    topic = topic_of(pmap, sid)
    if not topic:
        return {}
    entry = words_file(topic).get(sid)
    return entry if isinstance(entry, dict) else {}


def note_lines(entry) -> list:
    """An entry's note lines with words (a single string counts as one line)."""
    n = (entry or {}).get("note")
    return [str(x) for x in ([n] if isinstance(n, str) else n if isinstance(n, list) else []) if str(x).strip()]


# ------------------------------------------------------------------ one value changed in place (dev mode)

_WS = re.compile(r"[ \t\r\n]*")
_DECODER = json.JSONDecoder()


def _walk(text, i, path, spans, members):
    """Parse the JSON value at text[i:]; record spans[path] = (start, end) of every value and members[path] = [(key, start of
    the key)] of every object. Returns the end."""
    i = _WS.match(text, i).end()
    start = i
    ch = text[i:i + 1]
    if ch in ("{", "["):
        close, keyed, n = ("}" if ch == "{" else "]"), ch == "{", 0
        if keyed:
            members[path] = []
        i = _WS.match(text, i + 1).end()
        if text[i:i + 1] == close:
            spans[path] = (start, i + 1)
            return i + 1
        while True:
            if keyed:
                kstart = i
                key, i = _DECODER.raw_decode(text, i)
                i = _WS.match(text, i).end()
                if text[i:i + 1] != ":":
                    raise ValueError(f"':' expected at character {i}")
                members[path].append((key, kstart))
                i = _walk(text, i + 1, path + (key,), spans, members)
            else:
                i = _walk(text, i, path + (n,), spans, members)
                n += 1
            i = _WS.match(text, i).end()
            if text[i:i + 1] == ",":
                i = _WS.match(text, i + 1).end()
                continue
            if text[i:i + 1] != close:
                raise ValueError(f"'{close}' expected at character {i}")
            spans[path] = (start, i + 1)
            return i + 1
    _, end = _DECODER.raw_decode(text, i)
    spans[path] = (start, end)
    return end


def piece_key(topic, sid) -> str:
    """A section's words as dev mode keeps their ticks (dev-checked.json): words/<topic>.json#<section id>."""
    return f"{words_rel(topic)}#{sid}"


def _parsed(raw, rel):
    body = 1 if raw.startswith("﻿") else 0
    spans, members = {}, {}
    data = json.loads(raw[body:])
    _walk(raw, body, (), spans, members)
    return data, spans, members


def edit_words(raw, rel, sid, field, index, text, was):
    """The words file's text with one value of a section's entry changed (its headline, basis, or note line <index>); only
    that value's characters change. -> (new text, None, None), or (None, status, one plain line)."""
    if field not in WORD_KEYS:
        return None, 400, "field must be headline, note or basis"
    try:
        data, spans, members = _parsed(raw, rel)
    except ValueError as e:
        return None, 409, f"{rel} is not valid JSON ({e}); not changed"
    entry = data.get(sid) if isinstance(data, dict) else None
    if not isinstance(entry, dict):
        return None, 404, f"no words for {sid} in {rel}"
    new = json.dumps(text, ensure_ascii=False)
    if field == "note":
        notes = entry.get("note")
        path = (sid, "note") if isinstance(notes, str) else (sid, "note", index)
        lines = [notes] if isinstance(notes, str) else notes
        if not isinstance(lines, list) or not isinstance(index, int) or not 0 <= index < len(lines):
            return None, 404, f"no note line {index} for {sid} in {rel}"
        if lines[index] != was:
            return None, 409, f"{rel} changed on disk since the page read it; reload the page"
        a, b = spans[path]
        return raw[:a] + new + raw[b:], None, None
    if field in entry:
        if (entry.get(field) or "") != (was or ""):
            return None, 409, f"{rel} changed on disk since the page read it; reload the page"
        a, b = spans[(sid, field)]
        return raw[:a] + new + raw[b:], None, None
    if (was or "") != "":
        return None, 409, f"{rel} changed on disk since the page read it; reload the page"
    if not text:
        return raw, None, None
    return _add_key(raw, spans, members, sid, field, new), None, None


def _add_key(raw, spans, members, sid, field, new):
    """A key not there yet, added as the entry's last key, laid out like the others."""
    a, b = spans[(sid,)]
    keys = members.get((sid,)) or []
    if keys:
        lead = raw[a + 1:keys[0][1]]   # what sits between { and the first key: a new line and indent, or a space
        last_end = spans[(sid, keys[-1][0])][1]
        return raw[:last_end] + "," + (lead or " ") + json.dumps(field) + ": " + new + raw[last_end:]
    return raw[:a + 1] + json.dumps(field) + ": " + new + raw[b - 1:]


def edit_note_list(raw, rel, sid, lines, was):
    """The words file's text with a section's note lines replaced by lines (added, taken out or moved); laid out as the list
    was (one line each, or on one line). was: the lines the page read. -> (new text, None, None) or (None, status, line)."""
    try:
        data, spans, members = _parsed(raw, rel)
    except ValueError as e:
        return None, 409, f"{rel} is not valid JSON ({e}); not changed"
    entry = data.get(sid) if isinstance(data, dict) else None
    if not isinstance(entry, dict):
        return None, 404, f"no words for {sid} in {rel}"
    cur = entry.get("note")
    cur = [cur] if isinstance(cur, str) else cur if isinstance(cur, list) else []
    if cur != list(was):
        return None, 409, f"{rel} changed on disk since the page read it; reload the page"
    if (sid, "note") not in spans:
        return _add_key(raw, spans, members, sid, "note", json.dumps(lines, ensure_ascii=False)), None, None
    if isinstance(entry.get("note"), list) and len(lines) == len(cur):   # the same lines, reworded: each changed value alone
        out = raw
        for i in reversed(range(len(lines))):
            if lines[i] != cur[i]:
                a, b = spans[(sid, "note", i)]
                out = out[:a] + json.dumps(lines[i], ensure_ascii=False) + out[b:]
        return out, None, None
    a, b = spans[(sid, "note")]
    old = raw[a:b]
    nl = "\r\n" if "\r\n" in old or ("\n" not in old and "\r\n" in raw) else "\n"   # the file's own line ends
    if "\n" in old and lines:
        first = spans.get((sid, "note", 0))
        line_start = raw.rfind("\n", 0, first[0]) + 1 if first else raw.rfind("\n", 0, a) + 1
        ind = raw[line_start:first[0]] if first else raw[raw.rfind("\n", 0, a) + 1:a] + "  "
        close = raw[raw.rfind("\n", 0, b - 1) + 1:b - 1]
        body = "[" + nl + ("," + nl).join(ind + json.dumps(x, ensure_ascii=False) for x in lines) + nl + close.rstrip("\r") + "]"
    else:
        body = json.dumps(lines, ensure_ascii=False)
    return raw[:a] + body + raw[b:], None, None


def edit_value(raw, path, new):
    """A JSON file's text with the one value at path (a tuple of keys and list indexes) replaced by new (any JSON value);
    every other byte, line ends included, stays. -> the new text, or None when the file is not valid JSON or has no such
    value."""
    try:
        _, spans, _ = _parsed(raw, "")
    except ValueError:
        return None
    if tuple(path) not in spans:
        return None
    a, b = spans[tuple(path)]
    return raw[:a] + json.dumps(new, ensure_ascii=False) + raw[b:]


def set_words(pmap, sid, field, index, text, was):
    """Change one value in a section's words entry in its file (edit_words). -> (None, None) when written, else (status, line)."""
    topic = topic_of(pmap, sid)
    if not topic:
        return 404, f'page-map.json "draws" has no line for {sid}, so its words file is not known'
    p, rel = words_path(topic), words_rel(topic)
    if not p.is_file():
        return 404, f"{rel} not found"
    out, status, msg = edit_words(p.read_bytes().decode("utf-8"), rel, sid, field, index, text, was)
    if out is None:
        return status, msg
    p.write_bytes(out.encode("utf-8"))
    return None, None
