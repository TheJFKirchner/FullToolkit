# Where each section's parts are, and loading them: its table, words, picture, kind, ignores and commentary id.
# Reads: page-map.json ("tabs", "draws", "ignores", "commentary", "kind"), calculations/<topic>.py (its TABLES, read fresh
#   each time), words/<topic>.json, visuals/<topic>.visual.js (through pylib/blocks.py). Writes only words/<topic>.json, one
#   value at a time (set_words: server.py --dev, a click-edit of a headline, note line or basis); edit_value and edit_list
#   give back a JSON file's text with one value changed and every other byte as it was (server.py writes it).
# The layout: a section <id> draws "<topic>.<table>" (page-map.json "draws"): TABLES["<table>"] in calculations/<topic>.py,
#   a function (db, filters) -> {"rows": [...], "figures": {...}}. Its words are words/<topic>.json["<id>"] ({"headline",
#   "note", "basis"}), in the words file of the topic it draws; its picture is the block `// ==== <id> ====` in
#   visuals/<topic>.visual.js, found by its id across every visuals/*.visual.js (a block may be `// same as: <id>`). A
#   table's "ignores" (page-map.json, keyed "<topic>.<table>") are the filters it never applies. "commentary" and "kind" are
#   keyed by section.
# server.py, run.py and tools/ ask here; no other file builds these paths. The older form (a folder per section,
#   sections/<id>/data.py) and the earlier form (sections/<id>.visual.js, a picture file per section) are refused:
#   old_form() says so.
import importlib.util
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent   # the dashboard folder
SECTIONS = ROOT / "sections"   # the older forms' folder: refused
VISUALS = ROOT / "visuals"
CALCULATIONS = ROOT / "calculations"
WORDS = ROOT / "words"
WORD_KEYS = ("headline", "note", "basis")
KIND_OF_ID = {"CT": "chart", "AN": "chart", "TB": "table", "HC": "hero", "LY": "text"}   # a library id's letters -> kind
SECTION_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]*")
REF = re.compile(r"([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)")   # "<topic>.<table>"
OLD_FORM = ("this dashboard is in the older form, a folder per section; convert it with the dashboard skill's "
            "references/older-dashboards.md")


class Problem(Exception):
    """A section's part that cannot be found or read: str() is one plain line that starts with the file to fix."""


# ------------------------------------------------------------------ the older form

def old_form(root=None):
    """The one plain message when sections/ holds a folder per section (data.py, settings.json or visual.js in it), else None."""
    base = Path(root or ROOT) / "sections"
    old = sorted(p.name for p in base.iterdir() if p.is_dir() and any((p / n).is_file() for n in ("data.py", "settings.json", "visual.js"))) \
        if base.is_dir() else []
    if old:
        more = f" and {len(old) - 1} more" if len(old) > 1 else ""
        return f"{OLD_FORM} (found sections/{old[0]}/{more}). Nothing is run until it is converted"
    pics = sorted(p.name for p in base.glob("*.visual.js") if p.is_file()) if base.is_dir() else []
    if pics:
        more = f" and {len(pics) - 1} more" if len(pics) > 1 else ""
        return (f"this dashboard is in the earlier form, one picture file per section (found sections/{pics[0]}{more}); this "
                "tool reads visuals/<topic>.visual.js, one file per topic holding each section's picture as a block that "
                "starts at a line // ==== <section id> ====. Move each picture into its topic's file (the topic of the table "
                "page-map.json \"draws\" names for it), then delete sections/. Nothing is run until then")
    return None


# ------------------------------------------------------------------ the page map's blocks

def page_map() -> dict:
    """page-map.json as an object; {} when it is missing or not valid JSON (run.py check says why)."""
    f = ROOT / "page-map.json"
    try:
        m = json.loads(f.read_text(encoding="utf-8").lstrip("﻿")) if f.is_file() else {}
    except ValueError:
        return {}
    return m if isinstance(m, dict) else {}


def _block(pmap, key) -> dict:
    v = (pmap if pmap is not None else page_map()).get(key)
    return v if isinstance(v, dict) else {}


def tab_sections(pmap=None) -> list:
    """The section ids the tabs list, in page order (rows flattened, ":N" shares dropped), each once."""
    pmap = pmap if pmap is not None else page_map()
    out, tabs = [], pmap.get("tabs")
    for t in tabs if isinstance(tabs, list) else []:
        for e in (t.get("sections") if isinstance(t, dict) and isinstance(t.get("sections"), list) else []):
            for x in (e if isinstance(e, list) else [e]):
                if isinstance(x, str) and x.strip():
                    out.append(x.split(":", 1)[0].strip())
    return list(dict.fromkeys(out))


def draws(pmap=None) -> dict:
    """{section id: "<topic>.<table>"} from page-map.json "draws" (values that are not text left out)."""
    return {str(k): v for k, v in _block(pmap, "draws").items() if isinstance(v, str)}


def section_ids(pmap=None) -> list:
    """Every section: those the tabs list in page order, then any other with a "draws" line."""
    pmap = pmap if pmap is not None else page_map()
    on = tab_sections(pmap)
    return on + [s for s in draws(pmap) if s not in on]


def split(ref):
    """("<topic>", "<table>") of a "draws" value, or None when it is not written <topic>.<table>."""
    m = REF.fullmatch(ref.strip()) if isinstance(ref, str) else None
    return (m.group(1), m.group(2)) if m else None


def drawn(pmap, sid):
    """The "<topic>.<table>" a section draws, or None."""
    return draws(pmap).get(sid)


def topic_of(pmap, sid):
    """The topic a section draws from, or None."""
    parts = split(drawn(pmap, sid))
    return parts[0] if parts else None


def table_ignores(pmap, ref) -> list:
    """The filters a table never applies: page-map.json "ignores" ["<topic>.<table>"]."""
    v = _block(pmap, "ignores").get(ref) if ref else None
    v = [v] if isinstance(v, str) else v
    return [str(x) for x in v] if isinstance(v, list) else []


def ignores(pmap, sid) -> list:
    """The filters a section's table never applies (every section drawing that table ignores the same)."""
    return table_ignores(pmap, drawn(pmap, sid))


def commentary(pmap, sid):
    """The commentary unit a section shows under its picture (page-map.json "commentary"), or None."""
    v = _block(pmap, "commentary").get(sid)
    return v if isinstance(v, str) and v else None


def copied_id(text):
    """The library id a picture's line 1 names ("// TB-09 plain-table, copied from ..." or "// own, started from TB-09 ...")."""
    m = re.match(r"^//\s*(?:own, started from\s+)?([A-Z]{2}-\d{2,})\b", (text or "").lstrip())
    return m.group(1) if m else None


def kind_override(pmap, sid):
    v = _block(pmap, "kind").get(sid)
    return v if isinstance(v, str) and v else None


def kind(pmap, sid, vtext=False) -> str:
    """A section's kind: page-map.json "kind", else what its picture's line 1 names (CT, AN chart; TB table; HC hero; LY text),
    else chart. vtext: the picture's text when already read (None: it has none)."""
    over = kind_override(pmap, sid)
    if over:
        return over
    text = visual_text(sid) if vtext is False else vtext
    cid = copied_id(text) if text else None
    return KIND_OF_ID.get(cid[:2], "chart") if cid else "chart"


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


def picture(pmap, sid, pics=None):
    """A section's picture: {"block", "ref" (visuals/<file>#<id>), "home" (its topic's file, or None), "text" (what it
    draws; None when a "same as" cannot be used), "same_as", "drawn_by" (the blocks reusing it), "faults", "line0" (the file
    line of the block's line 1; 0 for a same-as, whose picture is put together)}; None when no block has its id."""
    pics = pics if pics is not None else pictures()
    b = pics.find(str(sid)) if SECTION_ID.fullmatch(str(sid)) else None
    if b is None:
        return None
    from pylib import blocks
    text, faults = blocks.resolve(b, pics)
    topic = topic_of(pmap, sid)
    return {"block": b, "ref": b.ref, "home": visuals_rel(topic) if topic else None, "text": text, "same_as": b.same_as,
            "drawn_by": pics.users(b.id), "faults": faults, "line0": b.first if b.same_as is None else 0}


def picture_line(v) -> str:
    """A picture as status and the source card name it: visuals/<topic>.visual.js#<id>, with what it shares."""
    if v.get("same_as"):
        return f'{v["ref"]} (same picture as {v["same_as"]})'
    if v.get("drawn_by"):
        return f'{v["ref"]} (also drawn by {", ".join(v["drawn_by"])})'
    return v["ref"]


def no_picture(pmap, sid) -> str:
    """The plain line for a section with no block."""
    home = visual_rel(sid, pmap)
    return f"{home.split('#')[0]} has no block {sid}: put its picture there under a line // ==== {sid} ===="


def picture_answer(pmap, sid, pics=None) -> dict:
    """What the page reads for a section's picture (server.py GET /api/picture/<id>, and the offline file): {"ref", "text"
    (null when there is none to draw), "same_as", "drawn_by", "error" (why there is no text)}."""
    v = picture(pmap, sid, pics)
    if v is None:
        return {"ref": visual_rel(sid, pmap), "text": None, "same_as": None, "drawn_by": [], "error": no_picture(pmap, sid)}
    out = {"ref": v["ref"], "text": v["text"], "same_as": v["same_as"], "drawn_by": v["drawn_by"]}
    if v["text"] is None:
        out["error"] = v["faults"][0] if v["faults"] else f"{v['ref']}: draws no picture"
    return out


def visual_rel(sid, pmap=None) -> str:
    """A section's picture as messages name it: its block, visuals/<file>.visual.js#<id> (where no block has its id yet:
    the block it should be, in its topic's file)."""
    pics = pictures()
    b = pics.find(str(sid))
    if b is not None:
        return b.ref
    topic = topic_of(pmap if pmap is not None else page_map(), sid)
    return f"{visuals_rel(topic or '<topic>')}#{sid}"


def visual_text(sid, pics=None):
    """The picture a section draws (a same-as block's put together), or None."""
    pmap = page_map()
    v = picture(pmap, sid, pics)
    return v["text"] if v else None


def visual_ids() -> list:
    """The ids of every picture block in visuals/ (each once)."""
    return list(pictures().index)


def visual_files() -> list:
    """The pictures files, visuals/*.visual.js (paths)."""
    return sorted(p for p in VISUALS.glob("*.visual.js") if p.is_file()) if VISUALS.is_dir() else []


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
    """The topics that have a words file, words/<topic>.json."""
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
    """A loaded topic's TABLES, or a Problem when it has none."""
    t = getattr(mod, "TABLES", None)
    if not isinstance(t, dict):
        raise Problem(f'{calc_rel(topic)}: no TABLES = {{"<table>": <function (db, filters)>, ...}}, so none of its tables can '
                      "be drawn: add it at the end of the file")
    return t


def table(pmap, sid, loaded=None):
    """(the function a section draws, "<topic>.<table>"). loaded: {topic: module or Problem} to reuse within one run
    (none: the topic file is read fresh). Raises Problem, one plain line naming the file to fix."""
    ref = drawn(pmap, sid)
    if not ref:
        raise Problem(f'page-map.json: "draws" has no line for {sid}, so it has no table: add "{sid}": "<topic>.<table>"')
    parts = split(ref)
    if not parts:
        raise Problem(f'page-map.json: "draws" {sid} is "{ref}"; write "<topic>.<table>", e.g. "paid.by_month"')
    topic, name = parts
    if not calc_path(topic).is_file():
        raise Problem(f'page-map.json: "draws" {sid} names {ref}, but there is no {calc_rel(topic)}')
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
        raise Problem(f'{calc_rel(topic)}: TABLES has no "{name}" (its tables: {", ".join(map(str, tabs)) or "none"}), which '
                      f'page-map.json "draws" names for {sid}')
    if not callable(fn):
        raise Problem(f'{calc_rel(topic)}: TABLES "{name}" is not a function (db, filters)')
    return fn, ref


# ------------------------------------------------------------------ words

def words_file(topic) -> dict:
    """words/<topic>.json as {section id: entry}; {} when missing; a Problem when it is not valid JSON or not an object."""
    p = words_path(topic)
    if not p.is_file():
        return {}
    try:
        data = json.loads(p.read_text(encoding="utf-8").lstrip("﻿"))
    except ValueError as e:
        raise Problem(f"{words_rel(topic)}: not valid JSON ({e})") from e
    if not isinstance(data, dict):
        raise Problem(f'{words_rel(topic)}: must be one object {{"<section id>": {{"headline": "...", "note": [...], "basis": "..."}}}}')
    return data


def words(pmap, sid) -> dict:
    """A section's words entry ({"headline", "note", "basis"}) from the words file of the topic it draws; {} when there is none."""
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


def _spans(raw):
    """(data, spans, members) of a JSON file's text (a leading BOM allowed); ValueError when it is not valid JSON."""
    body = 1 if raw.startswith("﻿") else 0
    spans, members = {}, {}
    data = json.loads(raw[body:])
    _walk(raw, body, (), spans, members)
    return data, spans, members


def edit_value(raw, path, new):
    """A JSON file's text with the one value at path (a tuple of keys and list indexes) replaced by new (any JSON value);
    every other byte, line ends included, stays. -> the new text, or None when the file is not valid JSON or has no such
    value."""
    try:
        _, spans, _ = _spans(raw)
    except ValueError:
        return None
    if tuple(path) not in spans:
        return None
    a, b = spans[tuple(path)]
    return raw[:a] + json.dumps(new, ensure_ascii=False) + raw[b:]


def edit_list(raw, path, lines):
    """A JSON file's text with the list at path replaced by lines. The same number of lines: each changed one alone; else the
    list is written again laid out as it was (one line each, or on one line), with the line end it had. Every byte outside
    the list stays. -> the new text, or None when the file is not valid JSON or has no list there."""
    try:
        data, spans, _ = _spans(raw)
    except ValueError:
        return None
    path = tuple(path)
    cur = data
    try:
        for k in path:
            cur = cur[k]
    except (KeyError, IndexError, TypeError):
        return None
    if path not in spans or not isinstance(cur, list):
        return None
    if len(lines) == len(cur):
        out = raw
        for i in reversed(range(len(lines))):
            if lines[i] != cur[i]:
                a, b = spans[path + (i,)]
                out = out[:a] + json.dumps(lines[i], ensure_ascii=False) + out[b:]
        return out
    a, b = spans[path]
    old = raw[a:b]
    nl = "\r\n" if "\r\n" in old or ("\n" not in old and "\r\n" in raw) else "\n"
    if "\n" in old and lines:
        first = spans.get(path + (0,))
        ind = raw[raw.rfind("\n", 0, first[0]) + 1:first[0]] if first else raw[raw.rfind("\n", 0, a) + 1:a] + "  "
        close = raw[raw.rfind("\n", 0, b - 1) + 1:b - 1]
        body = "[" + nl + ("," + nl).join(ind + json.dumps(x, ensure_ascii=False) for x in lines) + nl + close.rstrip("\r") + "]"
    else:
        body = json.dumps(lines, ensure_ascii=False)
    return raw[:a] + body + raw[b:]


def set_words(pmap, sid, field, index, text, was):
    """Change one value in a section's words entry: its headline, basis, or note line <index>. Only that value's characters
    change; every other byte of the file stays as it was (the same sentence elsewhere in the file is left alone).
    -> (None, None) when written, else (HTTP status, one plain line)."""
    if field not in WORD_KEYS:
        return 400, "field must be headline, note or basis"
    topic = topic_of(pmap, sid)
    if not topic:
        return 404, f'page-map.json "draws" has no line for {sid}, so its words file is not known'
    p, rel = words_path(topic), words_rel(topic)
    if not p.is_file():
        return 404, f"{rel} not found"
    raw = p.read_bytes().decode("utf-8")
    body = 1 if raw.startswith("﻿") else 0
    spans, members = {}, {}
    try:
        data = json.loads(raw[body:])
        _walk(raw, body, (), spans, members)
    except ValueError as e:
        return 409, f"{rel} is not valid JSON ({e}); not changed"
    entry = data.get(sid) if isinstance(data, dict) else None
    if not isinstance(entry, dict):
        return 404, f"no words for {sid} in {rel}"
    new = json.dumps(text, ensure_ascii=False)
    if field == "note":
        notes = entry.get("note")
        path = (sid, "note") if isinstance(notes, str) else (sid, "note", index)
        lines = [notes] if isinstance(notes, str) else notes
        if not isinstance(lines, list) or not isinstance(index, int) or not 0 <= index < len(lines):
            return 404, f"no note line {index} for {sid} in {rel}"
        if lines[index] != was:
            return 409, f"{rel} changed on disk since the page read it; reload the page"
        a, b = spans[path]
        out = raw[:a] + new + raw[b:]
    elif field in entry:
        if (entry.get(field) or "") != (was or ""):
            return 409, f"{rel} changed on disk since the page read it; reload the page"
        a, b = spans[(sid, field)]
        out = raw[:a] + new + raw[b:]
    else:   # not there yet (a basis never written): added as the entry's last key, laid out like the others
        if (was or "") != "":
            return 409, f"{rel} changed on disk since the page read it; reload the page"
        if not text:
            return None, None
        a, b = spans[(sid,)]
        keys = members.get((sid,)) or []
        if keys:
            lead = raw[a + 1:keys[0][1]]   # what sits between { and the first key: a new line and indent, or a space
            last_end = spans[(sid, keys[-1][0])][1]
            out = raw[:last_end] + "," + (lead or " ") + json.dumps(field) + ": " + new + raw[last_end:]
        else:
            out = raw[:a + 1] + json.dumps(field) + ": " + new + raw[b - 1:]
    p.write_bytes(out.encode("utf-8"))
    return None, None
