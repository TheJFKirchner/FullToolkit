# Offline report file: one self-contained HTML of chosen tabs, every kept filter choice precomputed.
# Reads: reports/<name>.json, page-map.json, each section's table, words and picture (calculations/<topic>.py,
#   words/<topic>.json, the block <id> of visuals/<topic>.visual.js: found by pylib/layout.py, embedded as the page asks
#   for it, api/picture/<id>), controls/, nav and motion
#   files, the masthead's files (page map "masthead"), theme and css files, the commentary file of the copy exported, lib/,
#   data.export.js, one saved copy of the data (read-only, as server.py does; never a load); React from lib/react/ (or
#   --react <node_modules folder>).
# Writes: exports/<name>.html (opens from a file path: no server, no internet).
# Run (in the dashboard folder): python tools/export.py <report name> [--react <node_modules folder>]
#   reports/<name>.json: {"title": "...", "tabs": ["overview"] or "sections": ["s1_summary"],
#     "filters": {"claim_type": {"options": ["facility", "professional"]}, "region": {"value": "West", "locked": true}}}
#   No "filters": every dropdown filter stays selectable with all its values. A filter not listed: All, not shown.
#   Only dropdowns stay selectable; their lists follow each other as on the page (from the combinations kept). Others:
#   locked (period "m"/"q"/"y", range {"low", "high"}, date-range {"from", "to"}) or left out, said in a printed line.
#   A slow filter ("slow": true): "filters": {"as_of": {"value": "2026-09"}} names the saved copy the file holds (not
#   listed: the copy the page starts on, the newest); never selectable, one copy per file. The file shows that copy's
#   version's commentary (commentary/<value>.json), its items narrowed to the other slow filters' values.
import base64
import itertools
import json
import mimetypes
import re
import sys
from pathlib import Path
from urllib.parse import urlencode

HERE = Path(__file__).resolve().parent.parent
MAX_COMBINATIONS = 200
sys.path.insert(0, str(HERE))
REACT_FILES = {   # module name -> file under node_modules
    "react": "react/cjs/react.production.js",
    "react-dom": "react-dom/cjs/react-dom.production.js",
    "react-dom/client": "react-dom/cjs/react-dom-client.production.js",
    "scheduler": "scheduler/cjs/scheduler.production.js",
}


def fail(words):
    print(f"export: {words}", file=sys.stderr)
    sys.exit(1)


def read_text(rel):
    return (HERE / rel).read_text(encoding="utf-8")


def read_json(rel):
    p = HERE / rel
    try:
        return json.loads(p.read_text(encoding="utf-8").lstrip("\ufeff")) if p.is_file() else None
    except ValueError as e:
        fail(f"{rel} is not valid JSON: {e}")


def args():
    a = sys.argv[1:]
    react = None
    if "--react" in a:
        i = a.index("--react")
        if i + 1 >= len(a):
            fail("--react needs a node_modules folder")
        react = Path(a[i + 1])
        del a[i:i + 2]
    if len(a) != 1 or a[0].startswith("-"):
        fail("usage: python tools/export.py <report name> [--react <node_modules folder>]")
    return a[0], react


def find_react(given):
    """{module name: source} of a production React build on this machine, or None."""
    places = [given] if given else [HERE / "lib" / "react"] + [d / "node_modules" for d in [HERE, *HERE.parents]]
    for nm in places:
        if nm and all((nm / f).is_file() for f in REACT_FILES.values()):
            return {k: (nm / f).read_text(encoding="utf-8") for k, f in REACT_FILES.items()}
        flat = nm and {k: nm / Path(f).name for k, f in REACT_FILES.items()}   # lib/react/: the four files side by side
        if flat and all(p.is_file() for p in flat.values()):
            return {k: p.read_text(encoding="utf-8") for k, p in flat.items()}
    if given:
        fail(f"--react: no production React 19 build under {given} (react/cjs/react.production.js and the rest)")
    return None


def cdn_react():
    """React from the web (used only when lib/react/ and every node_modules folder lack it)."""
    return {"react": "https://esm.sh/react@19.1.0", "react-dom/client": "https://esm.sh/react-dom@19.1.0/client?external=react"}


def ids_of(tab):
    """The section ids a page-map tab lists, rows flattened, ":N" shares dropped."""
    out = []
    for e in tab.get("sections") or []:
        for x in (e if isinstance(e, list) else [e]):
            if isinstance(x, str) and x:
                out.append(x.split(":")[0])
    return out


def keep_tab(tab, wanted):
    """The tab with only the wanted sections (a row keeps its wanted items), or None when none is left."""
    kept = []
    for e in tab.get("sections") or []:
        if isinstance(e, list):
            row = [x for x in e if isinstance(x, str) and x.split(":")[0] in wanted]
            if row:
                kept.append(row)
        elif isinstance(e, str) and e.split(":")[0] in wanted:
            kept.append(e)
    return {**tab, "sections": kept} if kept else None


def logo_inline(logo):
    """A logo file in this folder as a data: address (an address on the web stays as it is)."""
    if not logo or re.match(r"^(https?:|data:)", logo):
        return logo
    p = HERE / logo
    if not p.is_file():
        return ""
    kind = mimetypes.guess_type(p.name)[0] or "image/png"
    return f"data:{kind};base64,{base64.b64encode(p.read_bytes()).decode()}"


def base_kind(f):
    """A filter line's kind without a copy's number: "dropdown-2" -> "dropdown"."""
    return re.sub(r"-\d+$", "", str(f.get("kind") or "dropdown"))


def open_db(path):
    """The saved copy, read-only, as the server opens it."""
    import duckdb
    if not path.is_file():
        fail("no data yet: run python load.py")
    try:
        return duckdb.connect(str(path), read_only=True)
    except Exception as e:  # noqa: BLE001 - e.g. load.py is writing the file
        fail(f"the data cannot be opened: {e}")


def pick_copy(server, copies, report, name):
    """The saved copy the file holds: {"set", "db", ...}, from the report's slow filter values (none: the default copy)."""
    asked = {}
    slow = {f["name"]: f for f in server.slow_specs()}
    for fname, want in (report.get("filters") or {}).items():
        if fname in slow:
            if not isinstance(want, dict) or want.get("value") in (None, "", "All"):
                fail(f'reports/{name}.json filters: {fname} is a slow filter: name its saved copy, "{fname}": {{"value": "<value>"}}'
                     ", or leave it out for the copy the page starts on")
            if want.get("options"):
                fail(f'reports/{name}.json filters: {fname} is a slow filter; a file holds one saved copy: give one "value", no "options"')
            asked[fname] = str(want["value"])
    if not slow:
        return {"set": {}, "db": HERE / "data" / "app.duckdb"}
    found = copies.usable(copies.saved(HERE), list(slow.values()))
    if not found:
        fail("no saved copy of the data yet: python load.py " + " ".join(f"--set {n}=<value>" for n in slow))
    hit = copies.resolve(list(slow.values()), found, asked)
    missing = {k: v for k, v in asked.items() if hit["set"].get(k) != v}
    if missing:
        fail(f"reports/{name}.json filters: no saved copy for {copies.describe(asked)} (saved: "
             + "; ".join(copies.describe(c["set"]) for c in found) + "); python load.py "
             + " ".join(f"--set {k}={v}" for k, v in asked.items()) + " saves it")
    return hit


def list_choices(db, f):
    """A list filter's every value as text, those the line's "order" names first, then the rest sorted (as the server)."""
    col = f.get("column", f["name"])
    tables = [r[0] for r in db.execute(
        "SELECT DISTINCT table_name FROM information_schema.columns WHERE column_name = ? ORDER BY 1", [col]).fetchall()]
    values = set()
    for t in tables:
        values.update(str(r[0]) for r in db.execute(f'SELECT DISTINCT "{col}" FROM "{t}"').fetchall() if r[0] is not None)
    order = [str(v) for v in f.get("order") or []]
    return [v for v in order if v in values] + sorted(values - set(order))


def script_safe(text):
    """Text that can sit inside an inline <script>/<style> element."""
    return re.sub(r"</(script|style)", r"<\\/\1", text, flags=re.I).replace("<!--", "<\\!--")


def main():
    name, react_dir = args()
    import server   # the local server's own helpers: the same choices, meta, row conversion and module loading
    from pylib import copies, layout
    from pylib.dash import plain_error, reaches

    if not re.fullmatch(r"[A-Za-z0-9_.-]+", name):
        fail(f'"{name}" is not a report name (letters, digits, - _ .)')
    report = read_json(f"reports/{name}.json")
    if report is None:
        fail(f"no reports/{name}.json")
    if layout.old_form():
        fail(layout.old_form())
    pmap = read_json("page-map.json") or {}
    if copies.old_reloads(pmap):
        fail(f"page-map.json: {copies.rename_line(copies.old_reloads(pmap))}")
    copy = pick_copy(server, copies, report, name)
    slow = copy["set"]   # the slow filters' values: the saved copy this file holds
    tabs = [t for t in pmap.get("tabs") or [] if isinstance(t, dict) and t.get("id")]
    every = [s for t in tabs for s in ids_of(t)]

    # ---- which sections and tabs
    if report.get("sections"):
        wanted = [str(s) for s in report["sections"]]
        bad = [s for s in wanted if s not in every]
        if bad:
            fail(f"sections not on the page map: {', '.join(bad)} (sections: {', '.join(every)})")
    elif report.get("tabs"):
        bad = [t for t in report["tabs"] if t not in [x["id"] for x in tabs]]
        if bad:
            fail(f"no tab {', '.join(bad)} (tabs: {', '.join(x['id'] for x in tabs)})")
        wanted = [s for t in tabs if t["id"] in report["tabs"] for s in ids_of(t)]
    else:
        wanted = every
    kept_tabs = [k for k in (keep_tab(t, set(wanted)) for t in tabs) if k]
    sections = list(dict.fromkeys(s for t in kept_tabs for s in ids_of(t)))
    for sid in sections:
        if not layout.drawn(pmap, sid):
            fail(f'page-map.json: "draws" has no line for {sid}, so it has no table (python run.py check names the fix)')

    # ---- which filters stay selectable, which are locked, which are left at All
    tab_ids = {t["id"] for t in kept_tabs}
    shown = lambda f: (f.get("place", "dashboard") == "dashboard" or f.get("place") in {f"tab:{t}" for t in tab_ids}
                       or f.get("place") in {f"section:{s}" for s in sections})
    specs = [f for f in server.page_filters() if shown(f)]
    db = open_db(copy["db"])
    try:
        choices = {f["name"]: {"choices": list_choices(db, f)} for f in server.page_filters() if base_kind(f) in ("dropdown", "multi-select")}
    finally:
        db.close()
    asked = report.get("filters")
    selectable, locked = {}, {}
    if slow:
        print(f"saved copy: the file holds the copy for {copies.describe(slow)} (data/copies/{copy['folder'].name}); "
              "its slow filters are not shown")
    if asked is None:
        for f in specs:
            if f.get("slow"):
                continue
            if base_kind(f) == "dropdown":
                selectable[f["name"]] = choices.get(f["name"], {}).get("choices", [])
            else:
                print(f"filter {f['name']} ({f.get('kind')}): only dropdown filters stay selectable in a report file; left at All, not shown")
    else:
        names = {f["name"]: f for f in server.page_filters()}
        for fname, want in asked.items():
            if fname not in names:
                fail(f'filters: no filter "{fname}" on the page map (filters: {", ".join(names) or "none"})')
            want = want if isinstance(want, dict) else {}
            have = choices.get(fname, {}).get("choices")
            if names[fname].get("slow"):
                continue   # picked the saved copy above
            kind = base_kind(names[fname])
            if want.get("locked") and kind == "period" and str(want.get("value")) not in ("m", "q", "y"):
                fail(f'filters: {fname} is a period filter; lock it on "m", "q" or "y"')
            if want.get("locked") and kind in ("range", "date-range") and not isinstance(want.get("value"), dict):
                fail(f'filters: {fname} is a {kind} filter; lock it on '
                     + ('{"low": 0, "high": 100}' if kind == "range" else '{"from": "2026-01-01", "to": "2026-06-30"}'))
            if want.get("locked"):
                if "value" not in want:
                    fail(f'filters: {fname} is locked but has no "value"')
                if isinstance(have, list) and str(want["value"]) not in have:
                    fail(f'filters: {fname} has no value "{want["value"]}" (values: {", ".join(have)})')
                locked[fname] = str(want["value"]) if isinstance(have, list) else want["value"]
                continue
            if base_kind(names[fname]) != "dropdown":
                fail(f"filters: {fname} is a {names[fname].get('kind')} filter; only dropdown filters stay selectable (lock it or leave it out)")
            if names[fname] not in specs:
                fail(f"filters: {fname} sits on a tab or section this report leaves out")
            opts = [str(x) for x in want.get("options") or have or []]
            bad = [x for x in opts if x not in (have or [])]
            if bad:
                fail(f'filters: {fname} has no value {", ".join(bad)} (values: {", ".join(have or [])})')
            selectable[fname] = opts
            if want.get("value") not in (None, "All") and str(want["value"]) not in opts:
                fail(f'filters: {fname} starts on "{want["value"]}", which is not among its options')
        for f in specs:   # a filter the page shows that the report does not list: left out, said here
            if f["name"] in asked or f.get("slow"):
                continue
            kind = base_kind(f)
            keep = ('lock it: "%s": {"value": "q", "locked": true}' % f["name"] if kind == "period"
                    else 'keep it selectable: "%s": {}' % f["name"] if kind == "dropdown"
                    else 'lock it on a value: "%s": {"value": ..., "locked": true}' % f["name"])
            at = "its default grain" if kind == "period" else "All"
            print(f"filter {f['name']} ({f.get('kind')}): left out (reports/{name}.json \"filters\" does not list it), so the file "
                  f"shows {at} and no control; to {keep} in \"filters\"")

    count = 1
    for opts in selectable.values():
        count *= len(opts) + 1
    if count > MAX_COMBINATIONS:
        sizes = ", ".join(f"{k} ({len(v)} values)" for k, v in selectable.items())
        fail(f"{count} filter combinations is over the limit of {MAX_COMBINATIONS}. Drop or lock one of: {sizes}; "
             f"or keep fewer values with \"options\" in reports/{name}.json")

    # ---- the filters' lists for every combination, as the server answers them; a combination the server would change is
    #      not kept (data.export.js sets the value back to All, as the page does with the server)
    from starlette.requests import Request
    states = {}
    sel = sorted(selectable)
    for values in itertools.product(*[[None, *selectable[k]] for k in sel]):
        chosen = {k: v for k, v in zip(sel, values) if v is not None}
        query = [(k, v) for k, v in {**slow, **locked, **chosen}.items() if isinstance(v, str)]
        got = server.filter_choices(Request({"type": "http", "method": "GET", "path": "/", "headers": [],
                                             "query_string": urlencode(query).encode()}))
        if not isinstance(got, dict):
            fail(f"filter choices: {json.loads(got.body).get('error')}")
        if got["changes"]:
            continue
        key = json.dumps(dict(sorted(chosen.items())), separators=(",", ":"), ensure_ascii=False)
        states[key] = {k: {"choices": [x for x in (got["filters"].get(k) or {}).get("choices", selectable[k]) if x in selectable[k]]}
                       for k in sel}

    # ---- the masthead's files (page map "masthead") and the sections its boxes read
    mast_files = []
    if pmap.get("masthead"):
        mh = str(pmap["masthead"])
        folder = (HERE / mh).parent
        mast_files = [mh, re.sub(r"\.html$", ".css", mh)] + sorted(
            p.relative_to(HERE).as_posix() for p in folder.glob("masthead*.visual.js"))
    box_sections = []
    for rel in mast_files:
        m = re.search(r"""^\s*const\s+file\s*=\s*["']([^"']+)["']""", read_text(rel), re.M) if rel.endswith(".visual.js") and (HERE / rel).is_file() else None
        if m and m.group(1) != "meta" and m.group(1) not in sections and not rel.endswith("masthead.visual.js"):   # the period box: the meta
            if not layout.drawn(pmap, m.group(1)):
                fail(f'{rel} reads section {m.group(1)}, which has no "draws" line in page-map.json')
            box_sections.append(m.group(1))

    # ---- every section's answers for every kept combination
    db = open_db(copy["db"])
    answers, varies, errors, combos = {}, {}, 0, 0
    place_of, tab_of = {f["name"]: f.get("place") for f in server.page_filters()}, server.section_tabs()
    loaded, done = {}, {}   # topic -> module; (table, filters) -> answer: a table two sections draw is worked out once
    try:
        for sid in sections + box_sections:
            ignores = layout.ignores(pmap, sid)
            here = lambda k: k not in ignores and reaches(place_of.get(k), sid, tab_of.get(sid))  # noqa: E731 - as the server
            keys = sorted(k for k in selectable if here(k))
            varies[sid] = keys
            fixed = {k: v for k, v in locked.items() if here(k)}
            try:
                fn, ref = layout.table(pmap, sid, loaded)
                problem = None
            except layout.Problem as e:
                fn, ref, problem = None, layout.drawn(pmap, sid), str(e)
            answers[sid] = {}
            for values in itertools.product(*[[None, *selectable[k]] for k in keys]):
                chosen = {k: v for k, v in zip(keys, values) if v is not None}
                key = json.dumps(dict(sorted(chosen.items())), separators=(",", ":"), ensure_ascii=False)
                combos += 1
                same = (ref, json.dumps({**fixed, **chosen}, sort_keys=True, default=str))
                try:
                    if problem:
                        raise layout.Problem(problem)
                    if same not in done:
                        out = fn(db, {**fixed, **chosen}) or {}
                        if not isinstance(out, dict):
                            raise ValueError(f'{ref} must return {{"rows": [...], "figures": {{...}}}}')
                        done[same] = {"rows": server.as_rows(out.get("rows")),
                                      "figures": {str(k): server.plain(v) for k, v in (out.get("figures") or {}).items()}}
                    answers[sid][key] = done[same]
                except Exception as e:  # noqa: BLE001 - said on the page, as the server does
                    errors += 1
                    answers[sid][key] = {"error": str(e) if isinstance(e, layout.Problem)
                                         else plain_error(e, layout.calc_rel((layout.split(ref) or ("?",))[0]))}
                    print(f"section {sid} failed with filters {key}: {answers[sid][key]['error']}")
    finally:
        db.close()
    meta = server.meta_for(slow)
    meta = meta if isinstance(meta, dict) else {}

    # ---- the page map the file shows
    out_map = {k: v for k, v in pmap.items() if k not in ("tabs", "filters")}
    out_map["tabs"] = kept_tabs
    out_map["filters"] = [f for f in specs if f["name"] in selectable]
    for f in out_map["filters"]:
        f.pop("order", None)
    if report.get("title"):
        out_map["title"] = report["title"]
    version = copies.version_spec(pmap)
    if version is not None:   # the file has no slow filter: the page map's "version" names the commentary file
        out_map["version"] = slow.get(version["name"])
    out_map["logo"] = logo_inline(pmap.get("logo"))
    for key in ("motion", "card_frames", "draws", "commentary", "kind", "purpose"):
        if isinstance(pmap.get(key), dict):
            out_map[key] = {s: v for s, v in pmap[key].items() if s in sections + box_sections}
    if isinstance(pmap.get("ignores"), dict):   # keyed by table: those the kept sections draw
        drawn_refs = {layout.drawn(pmap, s) for s in sections + box_sections}
        out_map["ignores"] = {t: v for t, v in pmap["ignores"].items() if t in drawn_refs}
    if isinstance(pmap.get("no_title"), list):
        out_map["no_title"] = [s for s in pmap["no_title"] if s in sections]

    # ---- the files the frame asks for
    files, modules = {}, []

    def add(rel, module=False, optional=False):
        p = HERE / rel
        if not p.is_file():
            if optional:
                return
            fail(f"{rel} is missing")
        files[rel] = p.read_text(encoding="utf-8")
        if module:
            modules.append(rel)

    files["page-map.json"] = json.dumps(out_map, ensure_ascii=False)
    cname = copies.commentary_name(pmap, slow)   # this copy's version's words, narrowed to its other slow filters' values
    cdata, cwhy = copies.read_commentary(HERE / cname) if cname else (None, None)
    if cwhy:
        fail(f"{cname}: {cwhy}")
    if cdata is not None:
        others = {k: v for k, v in slow.items() if not (version and k == version["name"])}
        items = []
        for it in cdata["items"]:
            fs = it.get("filters") if isinstance(it, dict) and isinstance(it.get("filters"), dict) else None
            if fs is None:
                items.append(it)
            elif all(str(fs.get(k)) == v for k, v in others.items()):
                rest = {k: v for k, v in fs.items() if k not in others and not (version and k == version["name"])}
                items.append({**{k: v for k, v in it.items() if k != "filters"}, **({"filters": rest} if rest else {})})
        files[cname] = json.dumps({**cdata, "items": items}, ensure_ascii=False)
        print(f"commentary: {cname}, {len(items)} item(s)")
    elif cname:
        print(f"commentary: none ({cname} is not there)")
    theme = str(pmap.get("theme") or "theme.css")
    add(theme, optional=True)
    add(re.sub(r"[^/]*$", "", theme) + "theme-fonts.css", optional=True)
    for rel in [pmap.get("fonts"), pmap.get("card_frame"), *((pmap.get("card_frames") or {}).values())]:
        if isinstance(rel, str) and rel and rel != "standard":
            add(rel)
    pics, texts = layout.pictures(), {}
    for sid in sections:
        topic = layout.topic_of(pmap, sid)
        if topic and layout.words_rel(topic) not in files:
            add(layout.words_rel(topic), optional=True)   # its words (run.py check says when they are missing)
        pic = layout.picture_answer(pmap, sid, pics)   # its block, cut out as the server does (a same-as put together)
        files[f"api/picture/{sid}"] = json.dumps(pic, ensure_ascii=False)
        texts[sid] = pic.get("text") or ""
        for line in re.findall(r"^//\s*maps:\s*(.+)$", texts[sid], re.M):   # a map it draws
            for mp in line.split():
                add(f"lib/maps/{mp}.js")
    for kind in sorted({f.get("kind", "dropdown") for f in out_map["filters"]}):
        add(f"controls/{kind}.js", module=True)
    if pmap.get("nav"):
        add(str(pmap["nav"]), module=True)
    for m in (out_map.get("motion") or {}).values():
        kind = m if isinstance(m, str) else (m or {}).get("kind")
        if isinstance(kind, str) and re.fullmatch(r"[\w-]+", kind):
            add(f"motion/{kind}.js")
    for rel in mast_files:
        add(rel, optional=rel.endswith(".css"))
    add("lib/format.js", module=True)
    add("lib/fit.js", module=True)
    add("data.export.js", module=True)

    react = find_react(react_dir)
    if react:
        files["__react.js"] = ("const R = window.__dashRequire('react'); export default R;\n"
                               "export const { Children, Component, Fragment, createElement, createContext, forwardRef, memo, "
                               "useCallback, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } = R;\n")
        files["__react-dom-client.js"] = ("const C = window.__dashRequire('react-dom/client'); export default C;\n"
                                          "export const { createRoot, hydrateRoot } = C;\n")
        modules += ["__react.js", "__react-dom-client.js"]
        react_map = {"react": "__react.js", "react-dom/client": "__react-dom-client.js"}
    else:
        react_map = cdn_react()

    online = []
    for sid in sections:
        m = re.search(r"^//\s*loads:\s*(.+)$", texts.get(sid, ""), re.M)
        if m:
            online.append(f"{json.loads(files[f'api/picture/{sid}'])['ref']} ({m.group(1).strip()})")
    if any(re.search(r"https?://", t) for p, t in files.items() if p.endswith(".css")):
        online.append("fonts named in the css (system fonts without internet)")

    payload = {
        "files": files, "modules": modules, "react": react_map, "cjs": react or {},
        "answers": {"filters": {k: {"choices": v} for k, v in selectable.items()}, "meta": meta,
                    "sections": answers, "varies": varies, "states": states},
        "start": {k: str(v["value"]) for k, v in (asked or {}).items()
                  if isinstance(v, dict) and not v.get("locked") and v.get("value") not in (None, "All")},
    }
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    data = data.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    title = str(out_map.get("title") or "Dashboard")
    esc = lambda t: t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
    html = "\n".join([
        "<!doctype html>",
        "<!-- A dashboard report file: opens with no server. Made by tools/export.py. -->",
        '<html lang="en">', "<head>",
        '<meta charset="UTF-8" />',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
        '<link rel="icon" href="data:," />',
        f"<title>{esc(title)}</title>",
        f"<style>{script_safe(read_text('lib/host.css'))}</style>",
        f"<style>{script_safe(read_text('styles.css'))}</style>",
        f'<script type="application/json" id="dash-export">{data}</script>',
        f"<script>{BOOT}</script>",
        f"<script>{script_safe(read_text('lib/echarts.min.js'))}</script>",
        f"<script>{script_safe(read_text('lib/host-runtime.js'))}</script>",
        "</head>", "<body>",
        '<div id="root"><div class="page loading">Loading...</div></div>',
        f'<script type="module">{script_safe(read_text("app.js"))}</script>',
        "</body>", "</html>", ""])

    out = HERE / "exports" / f"{name}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    size = out.stat().st_size
    shown_size = f"{size / 1048576:.1f} MB" if size >= 1048576 else f"{size / 1024:.0f} KB"
    print(f"Tabs: {', '.join(t['id'] for t in kept_tabs)}; sections: {', '.join(sections)}")
    print(f"Selectable: {', '.join(f'{k} ({len(v)} values)' for k, v in selectable.items()) or 'none'}; "
          f"locked: {json.dumps(locked, ensure_ascii=False) if locked else 'none'}; {combos} section answers")
    print(f"Exported exports/{name}.html ({shown_size})")
    print(f"To picture it: python run.py shot --file exports/{name}.html")
    if not react:
        print("this file needs internet for React; everything else is inside "
              "(to put React inside: --react <a node_modules folder holding react 19>)")
    if online:
        print("Also loads from the internet when online: " + "; ".join(online))
    if errors:
        print(f"{errors} section answer(s) failed; the page shows the plain line in their place")
        sys.exit(1)


# The script at the top of the file: answers the frame's fetch() calls and its stylesheet, script and module addresses
# from the files embedded in #dash-export, sets up React (inside the file, or from the web) and drops ?dev=1.
BOOT = r"""
(function () {
  var E = JSON.parse(document.getElementById('dash-export').textContent);
  var F = E.files;
  window.__DASH_EXPORT__ = E.answers;
  var q = new URLSearchParams(location.search);
  if (q.has('dev')) { q.delete('dev'); var s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); }
  if (!location.hash && Object.keys(E.start).length) history.replaceState(null, '', '#' + new URLSearchParams(E.start).toString());
  var base = new URL('.', location.href).href;
  function rel(u) {
    try { var a = new URL(String(u), location.href); a.hash = ''; a.search = ''; var t = a.href; return t.indexOf(base) === 0 ? decodeURIComponent(t.slice(base.length)) : null; }
    catch (e) { return null; }
  }
  var TYPES = { css: 'text/css', js: 'text/javascript', json: 'application/json' };
  var typeOf = function (p) { return TYPES[p.split('.').pop()] || 'text/plain'; };
  var blobs = {};
  function blobOf(p) { return blobs[p] || (blobs[p] = URL.createObjectURL(new Blob([F[p]], { type: typeOf(p) }))); }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var p = rel(typeof input === 'string' ? input : input && input.url);
    if (p === null || /^(blob|data|https?):/.test(String(typeof input === 'string' ? input : input.url))) return realFetch(input, init);
    if (Object.prototype.hasOwnProperty.call(F, p)) return Promise.resolve(new Response(F[p], { status: 200, headers: { 'Content-Type': typeOf(p) } }));
    return Promise.resolve(new Response('not in this file: ' + p, { status: 404 }));
  };
  function hook(proto, prop) {
    var d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) {
      var p = /^(blob|data|https?):/.test(String(v)) ? null : rel(v);
      d.set.call(this, p !== null && Object.prototype.hasOwnProperty.call(F, p) ? blobOf(p) : v);
    } });
  }
  hook(HTMLScriptElement.prototype, 'src');
  hook(HTMLLinkElement.prototype, 'href');
  var cache = {};
  window.__dashRequire = function need(name) {
    if (cache[name]) return cache[name].exports;
    if (!E.cjs[name]) throw new Error('React module ' + name + ' is not in this file');
    var m = cache[name] = { exports: {} };
    new Function('module', 'exports', 'require', 'process', E.cjs[name] + '\n//# sourceURL=react/' + name + '.js')(m, m.exports, need, { env: { NODE_ENV: 'production' } });
    return m.exports;
  };
  var imports = {};
  Object.keys(E.react).forEach(function (k) { var v = E.react[k]; imports[k] = /^https?:/.test(v) ? v : blobOf(v); });
  imports['dashboard-data'] = blobOf('data.export.js');
  E.modules.forEach(function (p) {
    if (p.indexOf('__') === 0) return;
    imports['./' + p] = blobOf(p);
    if (p.indexOf('controls/') === 0) for (var i = 1; i <= 200; i++) imports['./' + p + '?run=' + i] = blobOf(p) + '#run' + i;
  });
  var map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({ imports: imports });
  document.currentScript.after(map);
})();
"""

if __name__ == "__main__":
    main()
