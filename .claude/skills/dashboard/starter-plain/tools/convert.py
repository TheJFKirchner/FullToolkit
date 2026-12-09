# Converts an npm-form dashboard into a new plain dashboard folder; the old folder is only read.
# Reads: <npm dashboard>/page-map.json, dashboard.config.json, commentary.json, Src/ (sections, filters, css), Pipeline/,
#   Analysis/*.py; the plain machinery from the folder above this script.
# Writes: <new folder>/ (machinery, page-map.json, sections/<id>/, load.py TABLES, prepare/, masthead.py, css; the library
#   copies, by tools/_convert_pieces.py: controls/, nav.js, the masthead's files). Filters: choice, multi, dates, search,
#   toggle, period and range lines; a
#   "within" needs no key (the plain page narrows dependent lists itself); a config parameter with a fixed list becomes a
#   slow filter line ("reloads": true). What has no plain form yet is listed under "Needs a hand".
# Run: python tools/convert.py <npm dashboard folder> <new folder> [--library <design-library folder>]
import argparse
import ast
import json
import os
import re
import shutil
import sys
from pathlib import Path

MACHINE = Path(__file__).resolve().parent.parent
SKIP = {"new_dashboard.py", "page-map.json", "dashboard.config.json", "commentary.json", "theme.css", "fonts.css",
        "card-frame.css", "masthead.py", "nav.js", "sections", "data", "controls", "motion", "prepare", "__pycache__",
        "reports", "exports", "dev-checked.json", "masthead.html", "masthead.css", "theme-fonts.css"}
SKIP_RE = re.compile(r"^(masthead(\.[a-z0-9_]+)?\.visual\.js|card-frame-.*\.css|.*\.old\.txt)$")   # a dashboard's own content
KINDS = {"choice": "dropdown", "multi": "multi-select", "dates": "date-range", "search": "search", "toggle": "toggle",
         "period": "period", "range": "range"}
FORMATS = {"compact": "compact", "number": "int", "people": "int", "money": "money", "pct": "pct", "rate": "pct",
           "signed": "signed", "pts": "pts", "month": "month", "name": "name"}
META_PLAIN = {"id", "title", "use", "library", "frame", "description", "tables", "x", "y", "agg", "period", "ignore",
              "commentary", "size"}
WORDS = ("title", "description", "prepared_by", "date", "logo")

clean, hand = [], []


def need(where, why):
    hand.append(f"{where}: {why}")


# ---- reading the old files -------------------------------------------------------------------------------------

def js_value(text):
    """A JS object or array literal (strings, numbers, true/false/null, bare keys) as Python; None when it is not one."""
    out, i = [], 0
    tokens = re.findall(r"""'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|[A-Za-z_$][\w$]*|-?\d+(?:\.\d+)?|[{}\[\],:]|\S""", text)
    for t in tokens:
        if t[0] in "'\"":
            out.append(json.dumps(ast.literal_eval(t)))
        elif t in ("true", "false", "null") or re.fullmatch(r"-?\d+(?:\.\d+)?", t) or t in "{}[],:":
            out.append(t)
        elif re.fullmatch(r"[A-Za-z_$][\w$]*", t):
            out.append(json.dumps(t))   # a bare key
        else:
            return None
    try:
        return json.loads("".join(out).replace(",}", "}").replace(",]", "]"))
    except ValueError:
        return None


def block(src, start):
    """The text from start's opening bracket to its matching close."""
    i = src.find(start)
    if i < 0:
        return None
    j = i + len(start) - 1
    depth, k, quote = 0, j, None
    while k < len(src):
        c = src[k]
        if quote:
            if c == "\\":
                k += 1
            elif c == quote:
                quote = None
        elif c in "'\"`":
            quote = c
        elif c in "{[":
            depth += 1
        elif c in "}]":
            depth -= 1
            if depth == 0:
                return src[j:k + 1]
        k += 1
    return None


def js_string(src, name):
    """export const <name> = '...' | "..." | `...` (no ${}); None when absent; False when it is a function or other."""
    m = re.search(rf"^(?:export )?const {name}\s*=\s*", src, re.M)
    if not m:
        return None
    rest = src[m.end():]
    q = rest[:1]
    if q in "'\"":
        s = re.match(rf"{q}((?:\\.|[^{q}\\])*){q}", rest)
        return ast.literal_eval(q + s.group(1) + q) if s else False
    if q == "`":
        s = re.match(r"`((?:\\.|[^`\\])*)`", rest, re.S)
        return s.group(1) if s and "${" not in s.group(1) else False
    return False


def js_const(src, name):
    """const <name> = <a string, number, array, object, true/false or null> as Python; None when absent or null."""
    s = js_string(src, name)
    if isinstance(s, str):
        return s
    m = re.search(rf"^(?:export )?const {name}\s*=\s*(.+?);?\s*(?://.*)?$", src, re.M)
    if not m:
        return None
    v = m.group(1).strip().rstrip(";").strip()
    if v == "null":
        return None
    if v in ("true", "false"):
        return v == "true"
    if re.fullmatch(r"-?\d+(?:\.\d+)?", v):
        return float(v) if "." in v else int(v)
    return js_value(v)


def template_words(t):
    """A JS template's ${w.fmt(m.x)} parts as {x|fmt}, tags stripped; None when a part does not fit."""
    def one(m):
        fn, name, arg = m.group(1), m.group(2), m.group(3)
        fmt = FORMATS.get(fn)
        if not fmt:
            raise ValueError(fn)
        if fmt in ("pct", "signed", "pts"):
            fmt += f":{arg or 1}"
        return f"{{{name}|{fmt}}}"
    try:
        t = re.sub(r"\$\{\s*(?:w\.esc\()?\s*w\.(\w+)\(m\.(\w+)(?:,\s*(\d))?\)\s*\)?\s*\}", one, t)
    except ValueError:
        return None
    if "${" in t:
        return None
    return re.sub(r"<[^>]+>", "", t).replace("&amp;", "&").strip()


def headline_of(src, where):
    s = js_string(src, "headline")
    if isinstance(s, str):
        return s
    m = re.search(r"const head\s*=\s*\(m\)\s*=>\s*`((?:\\.|[^`\\])*)`", src, re.S)
    if m and re.search(r"const headline\s*=\s*\(m\)\s*=>\s*w\.plain\(head\(m\)\)", src):
        words = template_words(m.group(1))
        if words is not None:
            return words
    line = re.search(r"^export const headline.*$", src, re.M)
    need(where, f"headline is code; write it as a template in settings.json (old: {line.group(0).strip() if line else 'none'})")
    return ""


def note_of(src, where):
    s = js_string(src, "note")
    if s is None:
        return []
    if s is False:
        need(where, "note is code; write its lines as templates in settings.json")
        return []
    return [ln.strip()[2:].strip() for ln in s.splitlines() if ln.strip().startswith("- ")]


def kind_of(meta):
    use = str(meta.get("use", ""))
    if meta.get("frame") == "bare" or use.startswith(("HC", "LY")):
        return "hero"
    if use.startswith("TB"):
        return "table"
    if use.startswith("TX"):
        return "text"
    return "chart"


def analytic_of(old, sid):
    """The old Analysis/<tab>.py function for a section: (file name, its source lines) or None."""
    for f in sorted((old / "Analysis").glob("*.py")):
        src = f.read_text(encoding="utf-8")
        m = re.search(rf"^@(?:section|card)\(\s*['\"]{re.escape(sid)}['\"].*$", src, re.M)
        if m:
            rest = src[m.start():].splitlines()
            body = [rest[0]]
            for ln in rest[1:]:
                if ln.startswith("@") or (ln and not ln[0].isspace() and not ln.startswith(("def ", "#"))):
                    break
                if ln.startswith("def ") and len(body) > 1 and body[-1].strip() == "":
                    break
                body.append(ln)
            while body and not body[-1].strip():
                body.pop()
            return f.name, body
    return None


# ---- writing the new files -------------------------------------------------------------------------------------

def visual_with_css(visual, jsx):
    """The visual script, with the section file's css (if any) moved in as export const css, [data-item] prefixes gone."""
    m = re.search(r"const css\s*=\s*`((?:\\.|[^`\\])*)`", jsx, re.S)
    if not m or "export const css" in visual:
        return visual
    css = re.sub(r'\[data-item="[^"]+"\]\s*', "", m.group(1)).strip()
    head, sep, rest = visual.partition("\n\n")
    return f"{head}\n\nexport const css = `\n{css}\n`;\n\n{rest}" if sep else f"{visual}\nexport const css = `\n{css}\n`;\n"


def data_py(meta, sid, analytic, old_jsx_meta):
    """data.py for a section: a helper call when the meta is a plain group-and-sum or count, else MANUAL lines."""
    tables, x, y, agg, period = meta.get("tables") or [], meta.get("x"), meta.get("y") or [], meta.get("agg"), meta.get("period")
    plain = (not analytic and set(meta) <= META_PLAIN and len(tables) == 1 and isinstance(x, str) and len(y) == 1
             and agg in ("sum", "count") and period in (None, "month"))
    if not plain:
        why = (f"port the old {analytic[0]} function quoted below" if analytic else
               "the old meta is not one group-and-sum or count: work out its rows and figures")
        quoted = analytic[1] if analytic else old_jsx_meta.splitlines()
        lines = [f"# {sid}: MANUAL, converted from the npm form; {why}.",
                 "# MANUAL: rows = the columns visual.js names; figures = every {name} settings.json uses.",
                 "# MANUAL: old code:"] + [f"#   {ln}" for ln in quoted] + [
                 "from pylib.dash import columns, count_by, extremes, one, rows, sum_by, where", "", "",
                 "def run(db, filters):",
                 f'    raise NotImplementedError("{sid}: data.py still MANUAL (see its top lines)")', ""]
        return "\n".join(lines), why
    table, col, month = tables[0], y[0], period == "month"
    m = ", month=True" if month else ""
    if col == "rows" or agg == "count":
        call, desc = f'count_by(db, "{table}", by="{x}", name="{col}", filters=filters{m})', f"{table} rows counted by {x}"
    else:
        call, desc = f'sum_by(db, "{table}", by="{x}", value="{col}", filters=filters{m})', f"{col} summed by {x}"
    body = [f"# {meta.get('title', sid)}: {desc}{', by month' if month else ''} (converted from the npm form).",
            "from pylib.dash import extremes, " + ("count_by" if "count_by" in call else "sum_by"), "", "",
            "def run(db, filters):",
            f"    rows = {call}",
            f'    figures = {{**extremes(rows, "{x}", "{col}"), "count": len(rows)}}']
    if month:
        body += ["    if rows:",
                 f'        figures.update(latest=rows[-1]["{col}"], latest_label=rows[-1]["{x}"])',
                 "    if len(rows) > 1 and rows[-2][\"" + col + "\"]:",
                 f'        figures.update(change=rows[-1]["{col}"] / rows[-2]["{col}"] - 1, change_label=rows[-2]["{x}"])']
    body += ['    return {"rows": rows, "figures": figures}', ""]
    return "\n".join(body), None


_PIECES = []
BY_HAND = {"add_filter": "its line in page-map.json filters and controls/<kind>.js copied from the library "
                         "(the dashboard skill's references/change-a-section.md, A filter)",
           "add_nav": "the library nav's nav.js copied as nav.js and a \"nav\" line in page-map.json "
                      "(the dashboard skill's references/change-the-look.md)",
           "add_masthead": "the library masthead's files copied and a \"masthead\" line in page-map.json "
                           "(the dashboard skill's references/change-the-look.md)"}


def pieces(new):
    """tools/_convert_pieces.py, working in the new folder (it imports the new folder's run.py)."""
    if not _PIECES:
        sys.path.insert(0, str(new))
        import _convert_pieces
        _PIECES.append(_convert_pieces)
    return _PIECES[0]


def library_copy(new, where, fn, **kw):
    """One library copy in the new folder (_convert_pieces.<fn>): True when made; each MANUAL line it leaves, or why it
    could not be made with the by-hand steps, go on the needs-a-hand list."""
    p = pieces(new)
    try:
        manual = getattr(p, fn)(**kw)
    except Exception as e:   # noqa: BLE001 - said, not raised: the rest of the conversion goes on
        why = str(e) if isinstance(e, p.Stop) else f"{type(e).__name__}: {e}"
        need(where, f"not copied ({why}); by hand: {BY_HAND[fn]}")
        return False
    for ln in manual:
        need(where, ln)
    return True


def set_filter_keys(new, name, keys):
    """Extra keys on a filter's page-map line (written after add_filter made it), in the file's one-line-per-filter form."""
    m = json.loads((new / "page-map.json").read_text(encoding="utf-8"))
    for f in m.get("filters") or []:
        if isinstance(f, dict) and f.get("name") == name:
            f.update(keys)
    (new / "page-map.json").write_text(pieces(new).map_text(m), encoding="utf-8")


def convert_filter(new, name, place, src, where, library):
    """One Src/Filters/<name>.filter.jsx into a page-map filter line and its control (_convert_pieces.add_filter)."""
    h = {k: js_const(src, k) for k in ("column", "label", "type", "within", "options", "labels", "start", "step", "measure", "format")}
    use = js_string(src, "use")
    kind = KINDS.get(h["type"] or "choice")
    if not kind:
        need(where, f"type {h['type']} has no plain kind; left out")
        return
    if kind != "period" and not h["column"]:
        need(where, f"no column: a {kind} filter needs one; left out")
        return
    kw = {"name": name, "kind": kind, "label": str(h["label"] or name), "place": place, "library": library}
    said = []
    if kind == "period":
        opts = h["options"] if isinstance(h["options"], list) and h["options"] else ["m", "q", "y"]
        kw.update(options=",".join(map(str, opts)), **({"default": str(h["start"])} if h["start"] else {}))
        said.append(f"grains {', '.join(map(str, opts))}" + (f", starts on {h['start']}" if h["start"] else ""))
    else:
        kw["column"] = str(h["column"])
        if kind == "range" and isinstance(h["step"], (int, float)) and not isinstance(h["step"], bool):
            kw["step"] = str(h["step"])
            said.append(f"step {h['step']}")
    if not library_copy(new, where, "add_filter", **kw):
        return
    if kind == "period" and isinstance(h["labels"], dict) and h["labels"]:
        set_filter_keys(new, name, {"labels": h["labels"]})
        said.append("its labels")
    if kind == "range" and h["measure"]:
        need(where, f'measure "{h["measure"]}" (a per-row sum): the plain range filters a column; it filters {h["column"]} '
             "for now: make the measure a column (prepare/<table>.py) and point the line's column at it")
    if kind == "range" and h["format"]:
        need(where, f'format "{h["format"]}" ($ or % on the bounds): the plain range shows plain numbers; dropped')
    if h["type"] in (None, "choice") and use == "CL-02":
        need(where, "drawn with CL-02 (a switch over the column's values): the plain form draws a choice as a dropdown")
    clean.append(f"filter {name}: {kind}" + (f" on {h['column']}" if kind != "period" else "") + f", {place}"
                 + (f" ({'; '.join(said)})" if said else ""))
    if h["within"]:
        clean.append(f"filter {name}: within {h['within']}: the plain page narrows dependent lists by itself (no key); picking a "
                     f"{name} no longer sets {h['within']}, a {h['within']} left with no rows goes back to All instead")


def convert_slow(new, name, spec, library):
    """A dashboard.config.json parameter with a fixed list into a slow filter line (_convert_pieces.add_filter, reloads)."""
    where = f"dashboard.config.json parameters.{name}"
    if not isinstance(spec, dict) or not isinstance(spec.get("options"), list) or not spec["options"]:
        need(where, "its choices are worked out (month ends), not a fixed list: the plain slow filter takes \"choices\": "
             "[...] in its page-map line; its default is in load.py SETTINGS")
        return
    choices = [str(x) for x in spec["options"]]
    kw = {"name": name, "reloads": True, "choices": ",".join(choices), "label": str(spec.get("label") or name), "library": library}
    if spec.get("default") is not None and str(spec["default"]) in choices:
        kw["default"] = str(spec["default"])
    if library_copy(new, where, "add_filter", **kw):
        clean.append(f"slow filter {name}: choices {', '.join(choices)}, default {spec.get('default', choices[0])} "
                     "(a change reruns load.py --set; the old pipeline's use of it is in the prepare/ stubs)")


def convert_masthead(old, new, pm, library):
    """The npm masthead (Src/Shell/masthead.html, its MH id on line 1) copied fresh from the library; the old period box
    (Src/Shell/masthead.visual.js, file "meta") becomes masthead.visual.js reading data_through (masthead.py)."""
    if not pm.get("masthead"):
        return
    mid = library_id(old / pm["masthead"], "MH")
    if not mid:
        need("page-map.json", f"masthead {pm['masthead']}: no MH id on its first line; by hand: {BY_HAND['add_masthead']}")
        return
    if library_copy(new, "page-map.json masthead", "add_masthead", mid=mid, library=library):
        period = old / Path(pm["masthead"]).parent / "masthead.visual.js"
        clean.append(f"masthead: {mid} (masthead.html, .css)" + (" and its period box (masthead.visual.js, data_through from "
                                                                  "masthead.py)" if period.exists() else ""))
        for box in sorted((old / Path(pm["masthead"]).parent).glob("*.visual.js")):
            if box.name == "masthead.visual.js":
                continue
            src = js_const(box.read_text(encoding="utf-8"), "file")
            need(f"{Path(pm['masthead']).parent.as_posix()}/{box.name}",
                 f'a box reading "{src}": the plain masthead has the period box (the meta) and boxes that read a section\'s '
                 'rows; the date and other words are page-map.json lines. Not carried over')


def sources(old, new):
    """Pipeline/sources.py write_source lines -> TABLES; the first as_of_from -> masthead.py; other scripts -> prepare/."""
    tables, as_of = {}, None
    src_file = old / "Pipeline" / "sources.py"
    if src_file.exists():
        for node in ast.walk(ast.parse(src_file.read_text(encoding="utf-8"))):
            if isinstance(node, ast.Call) and getattr(node.func, "id", None) == "write_source":
                try:
                    name = ast.literal_eval(node.args[0])
                    kw = {k.arg: ast.literal_eval(k.value) for k in node.keywords}
                    path = ast.literal_eval(node.args[1]) if len(node.args) > 1 else None
                except ValueError:
                    need("Pipeline/sources.py", f"a write_source line is not plain values (line {node.lineno})")
                    continue
                if not path or "report" in kw:
                    need("Pipeline/sources.py", f"{name}: loaded from a report, not a file: add its file to TABLES by hand")
                    continue
                full = Path(path) if Path(path).is_absolute() else (old / path).resolve()
                tables[name] = os.path.relpath(full, new).replace("\\", "/")
                as_of = as_of or (kw.get("as_of_from") and (name, kw["as_of_from"]))
    load = (new / "load.py").read_text(encoding="utf-8")
    lines = "".join(f'    "{n}": "{p}",\n' for n, p in tables.items())
    load = re.sub(r"^TABLES = \{\n.*?^\}", lambda _: "TABLES = {\n" + lines + "}", load, count=1, flags=re.M | re.S)
    (new / "load.py").write_text(load, encoding="utf-8")
    if tables:
        clean.append(f"load.py: TABLES {', '.join(tables)}")
    if as_of:
        t, c = as_of
        (new / "masthead.py").write_text(
            f'# Masthead figure: the last {c} in the {t} table, shown as "Data through ...".\n'
            f"# Reads: the {t} table in data/app.duckdb (the server passes the connection). Writes nothing.\n"
            f'# Run: called by server.py for GET /api/meta; run(db) -> {{"data_through": a date}}.\n\n\n'
            f'def run(db):\n    return {{"data_through": db.execute(\'SELECT max("{c}") FROM "{t}"\').fetchone()[0]}}\n',
            encoding="utf-8")
        clean.append(f"masthead.py: data through max({c}) of {t}")
    for script in sorted((old / "Pipeline").glob("*.py")) if (old / "Pipeline").exists() else []:
        if script.name in ("sources.py", "run_all.py") or script.name.startswith("_") or script.name.startswith("example_"):
            continue
        text = script.read_text(encoding="utf-8")
        m = re.search(r"write_dataset\(\s*['\"](\w+)['\"]", text)
        name = m.group(1) if m else script.stem
        (new / "prepare").mkdir(exist_ok=True)
        uses = " It reads slow filter values (params()): they arrive as settings." if "params(" in text else ""
        (new / "prepare" / f"{name}.py").write_text("\n".join(
            [f"# Prepares the {name} table: MANUAL port of the npm form's Pipeline/{script.name}, quoted below.",
             "# Reads: tables already loaded (db). Writes: the table, saved by load.py. Run: python load.py",
             "# MANUAL: return a SELECT on the loaded tables, or a DataFrame; until then load.py stops here." + uses,
             "# MANUAL: old script:"] + [f"#   {ln}" for ln in text.splitlines()] + [
             "", "", "def build(db, settings):",
             f'    raise NotImplementedError("prepare/{name}.py: still MANUAL (see its top lines)")', ""]),
            encoding="utf-8")
        need(f"prepare/{name}.py", f"port Pipeline/{script.name} (pandas, own file paths) to a SELECT or DataFrame on db")


def config(old, new, load_settings):
    cfg = json.loads((old / "dashboard.config.json").read_text(encoding="utf-8"))
    out = json.loads((MACHINE / "dashboard.config.json").read_text(encoding="utf-8"))
    for k in ("project", "dataSource", "staleDays"):
        if k in cfg:
            out[k] = cfg[k]
    if isinstance(cfg.get("server"), dict) and "port" in cfg["server"]:
        out["server"] = {**out.get("server", {}), "port": cfg["server"]["port"]}
    params = {k: v for k, v in (cfg.get("parameters") or {}).items() if not k.startswith("_")}
    for k, v in params.items():   # its default in load.py SETTINGS; its page-map line: convert_slow
        load_settings[k] = str(v.get("default", "")) if isinstance(v, dict) else str(v)
    for k in cfg:
        if k not in ("project", "dataSource", "staleDays", "server", "parameters", "python"):
            need("dashboard.config.json", f"{k} has no place in the plain form; carry it over by hand")
    (new / "dashboard.config.json").write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    clean.append(f"dashboard.config.json: port {out.get('server', {}).get('port')}, source line")
    return params


def library_id(path, prefix):
    if not path.exists():
        return None
    m = re.search(rf"{prefix}-\d+", path.read_text(encoding="utf-8").splitlines()[0] if path.stat().st_size else "")
    return m.group(0) if m else None


def main() -> int:
    ap = argparse.ArgumentParser(description="Convert an npm-form dashboard into a new plain dashboard folder.")
    ap.add_argument("old")
    ap.add_argument("new")
    ap.add_argument("--library")
    a = ap.parse_args()
    old, new = Path(a.old).resolve(), Path(a.new).resolve()
    library = str(Path(a.library).resolve()) if a.library else None
    if not (old / "Src").is_dir() or not (old / "page-map.json").exists():
        print(f"STOP: {old} is not an npm-form dashboard with a page map (Src/ and page-map.json); an older one: "
              "convert it with the npm tool first (older-dashboards.md)")
        return 1
    if new.exists() and any(new.iterdir()):
        print(f"STOP: {new} is not empty: give a new folder; nothing was written")
        return 1
    new.mkdir(parents=True, exist_ok=True)
    for f in MACHINE.iterdir():
        if f.name in SKIP or SKIP_RE.match(f.name) or f.name.startswith("."):
            continue
        if f.is_dir():
            shutil.copytree(f, new / f.name, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        else:
            shutil.copyfile(f, new / f.name)

    pm = json.loads((old / "page-map.json").read_text(encoding="utf-8"))
    npm = {k: pm[k] for k in WORDS if k in pm}
    for key, name in (("theme", "theme.css"), ("fonts", "fonts.css"), ("card_frame", "card-frame.css")):
        if pm.get(key):
            shutil.copyfile(old / pm[key], new / name)
            npm[key] = name
    if isinstance(pm.get("card_frames"), dict):
        npm["card_frames"] = {}
        for sid, path in pm["card_frames"].items():
            shutil.copyfile(old / path, new / Path(path).name)
            npm["card_frames"][sid] = Path(path).name
    npm["filters"] = []
    npm["tabs"] = pm.get("tabs", [])
    if "no_title" in pm:
        npm["no_title"] = pm["no_title"]
    if isinstance(pm.get("motion"), dict):
        npm["motion"] = pm["motion"]
        for sid, mo in pm["motion"].items():
            name = mo if isinstance(mo, str) else mo.get("kind")
            src = old / "Src" / "Motion" / f"{name}.js"
            if src.exists():
                (new / "motion").mkdir(exist_ok=True)
                shutil.copyfile(src, new / "motion" / f"{name}.js")
            else:
                need("page-map.json", f"motion {name} on {sid}: Src/Motion/{name}.js missing; by hand: the library motion's "
                     f"motion.js copied as motion/{name}.js (the dashboard skill's references/change-the-look.md)")
    for k in pm:
        if k not in npm and k not in ("frame", "masthead", "nav", "filters", "motion"):
            need("page-map.json", f'"{k}" not carried over: not a plain page map key')
    (new / "page-map.json").write_text(json.dumps(npm, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    clean.append("page-map.json: words, " + ", ".join(k for k in npm if k not in WORDS))
    custom, stock = old / "Src" / "custom.css", MACHINE.parent / "starter" / "Src" / "custom.css"   # stock: the npm starter's
    text = custom.read_text(encoding="utf-8") if custom.exists() else ""
    if (re.sub(r"/\*.*?\*/", "", text, flags=re.S).strip()
            and not (stock.exists() and stock.read_text(encoding="utf-8") == text)):
        need("Src/custom.css", "has rules; the plain form has no custom.css: move them into a section's visual.js css")
    shutil.copyfile(old / "commentary.json", new / "commentary.json") if (old / "commentary.json").exists() else \
        (new / "commentary.json").write_text("[]\n", encoding="utf-8")

    settings = {}
    params = config(old, new, settings)
    sources(old, new)
    if settings:
        load = (new / "load.py").read_text(encoding="utf-8")
        (new / "load.py").write_text(re.sub(r"^SETTINGS = \{\}", "SETTINGS = " + json.dumps(settings), load, count=1, flags=re.M),
                                     encoding="utf-8")

    if pm.get("nav"):
        nv = library_id(old / pm["nav"], "NV")
        if not nv or not library_copy(new, "page-map.json nav", "add_nav", nid=nv, library=library):
            need("page-map.json", f"nav: {nv or 'NV-01 or NV-02'}: {BY_HAND['add_nav']}")
    convert_masthead(old, new, pm, library)
    for name, place in (pm.get("filters") or {}).items():
        f = old / "Src" / "Filters" / f"{name}.filter.jsx"
        where = f"Src/Filters/{name}.filter.jsx"
        if not f.exists():
            need(where, f"missing; by hand: {BY_HAND['add_filter']}")
            continue
        convert_filter(new, name, place, f.read_text(encoding="utf-8"), where, library)
    for name, spec in params.items():
        convert_slow(new, name, spec, library)

    for tab in npm["tabs"]:
        for entry in tab.get("sections", []):
            for sid in (entry if isinstance(entry, list) else [entry]):
                sid = sid.split(":")[0]
                jsx_f, vis_f = old / "Src" / "Sections" / f"{sid}.jsx", old / "Src" / "Sections" / f"{sid}.visual.js"
                where = f"sections/{sid}"
                if not jsx_f.exists() or not vis_f.exists():
                    need(where, f"Src/Sections/{sid}.jsx or .visual.js missing: nothing written")
                    continue
                jsx = jsx_f.read_text(encoding="utf-8")
                meta_text = block(jsx, "export const meta = {") or ""
                meta = js_value(meta_text) or {}
                if not meta:
                    need(where, "its meta could not be read")
                out = new / "sections" / sid
                out.mkdir(parents=True)
                (out / "visual.js").write_text(visual_with_css(vis_f.read_text(encoding="utf-8"), jsx), encoding="utf-8")
                before = len(hand)
                s = {"headline": headline_of(jsx, where), "note": note_of(jsx, where)}
                if meta.get("commentary"):
                    s["commentary"] = meta["commentary"]
                s["basis"] = js_string(jsx, "basis") or ""
                s["kind"] = kind_of(meta)
                if meta.get("ignore"):
                    s["ignores"] = meta["ignore"]
                (out / "settings.json").write_text(json.dumps(s, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
                code, why = data_py(meta, sid, analytic_of(old, sid), meta_text)
                (out / "data.py").write_text(code, encoding="utf-8")
                if why:
                    need(f"{where}/data.py", why)
                if not why and len(hand) == before:
                    clean.append(f"{where}: visual, settings, data.py")

    print(f"Converted {old} -> {new}")
    print("Converted cleanly:")
    print("\n".join(f"  {c}" for c in clean) or "  (nothing)")
    print("Needs a hand:")
    print("\n".join(f"  {h}" for h in hand) or "  (nothing)")
    print("Next, in the new folder: fix each MANUAL line, python load.py, python run.py check, python run.py shot")
    return 0


if __name__ == "__main__":
    sys.exit(main())
