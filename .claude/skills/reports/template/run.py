#!/usr/bin/env python3
"""Run and build this report. Do not edit. Do not read unless a command ended in a Python
traceback (not a STOP: line) whose last lines are in this file.

  python run.py list             the registry: sections in order (file, visual, title, description),
                                 then sources with their columns; section, text and control files page-map.json does
                                 not list are named
  python run.py                  run every section's analytic; print question, metrics, table columns
  python run.py NAME [NAME ...]  run only those (a section name or file id) [--rows N]
  python run.py report           build <folder>.html: each section's sections/sN_NAME.visual.js and the rows it names go
                                 into the page, drawn by host-runtime.js (the report's own copy; python run.py update-library refreshes it)
  python run.py show ID          a library item's parts, the columns that fit them, an add-section to copy
  python run.py add-section NAME --use ID --source SRC --slot SLOT=COL[,COL] ...
        [--agg sum|mean|count] [--by COL] [--where COL=VALUE] [--desc "..."] [--bullets N] [--after SECTION]
                                 the calculation and words into sections/sN_NAME.py, the library item's visual script
                                 into sections/sN_NAME.visual.js with its table and columns filled in at its top
  python run.py add-section NAME --own chart|html --source SRC
                                 a blank section with a visual script of your own to write
  python run.py convert          old-form pieces into the new form: sections (CHART, HTML, SLOTS) into .visual.js files,
                                 texts/NAME.html into texts/NAME.visual.js, WHEN marks into the controls' lists,
                                 an older report's page.html, controls and FRAMEs into the map's pieces; replaced parts kept in *.old.txt;
                                 then page-map.json written from report.py's SECTIONS, CONTROLS, TEXTS and the masthead's
                                 typed words (those three names leave report.py). A report with no page-map.json stops
                                 every other command and names this one
  python run.py swap ID ITEM [--spot chart-2] [--slot SLOT=COL ...]
                                 the visual of a section (or a text box, by name) replaced by another library item; keeps
                                 its data, asks only for the columns the new item needs
  python run.py theme TH-02      copy a library theme (theme.css, and its font) into page/ and name it in the map; also its paired font set unless one was chosen (--no-fonts skips)
  python run.py fonts FS-03      copy a design-library font set (fonts.css) into page/ and name it in the map; loaded after the theme
  python run.py card-frame CF-04 [--in SECTION]
                                 copy a design-library card frame into page/ and name it in the map: the outside of every
                                 card and table, or only those of one section
  python run.py masthead MH-02 [--file SRC --col value=COL]
                                 copy a design-library masthead (the page top) into page/; its words are in the map;
                                 --file: its period box reads that source (page/masthead.visual.js)
  python run.py shell SH-01      copy the design-library shell (the page frame: one column, a {{nav}} place) into page/
  python run.py nav NV-01        copy a design-library nav (tabs across the top, NV-02: a rail down the side) into page/; the map's
                                 "tabs" line says what each tab shows (the frame needs a {{nav}} place: shell SH-01)
  python run.py control CL-05 [--again]
                                 copy a design-library control's kind (dropdown, show-hide ...) into controls/<kind>.js (its markup,
                                 styles and script in one file), once (--again copies again); prints the line to paste into page-map.json `controls`
  python run.py add-control CL-05 --label "Region" [--place masthead|SECTION] [--option "East=s1,s2" ...] [--shows T,T]
                                 [--rows SECTION] [--start X]: only a shortcut for editing the map: copies the kind if missing,
                                 appends one line to `controls`
  python run.py convert-controls an older-form report's controls (one set of files each) into map lines, when each came from a
                                 library control (line 1); the older files kept as *.old.txt; otherwise nothing changes
  python run.py add-text NAME --use LY-14 [--in SECTION | --after SECTION] [--file SRC] --slot figure=COL ...
                                 copy a design-library summary or note into texts/NAME.visual.js: a script reading one row
                                 of figures (SECTION::metrics by default) and returning its sentences
  python run.py motion MO-01 [--on SECTION] [--set on=West]
                                 copy a design-library motion (draw-in, grow, count-up, focus) into motion/<name>.js, once;
                                 --on: also one line in the map's `motion` for that section (SECTION.visual-2: its second box)
  python run.py update-library   replace host-runtime.js, host.css and host-motion.js with the library's; one line per file
  python run.py shot [OUT.png]   screenshot the built report with Chrome (Edge if Chrome writes none); prints
                                 the page's script errors and failed requests; --dev: the dev page instead
                                 also prints layout faults: a table or tiles wider than their column, chart text cut off
                                 or overlapping; --no-picture: the same lines, no picture written
  python run.py dev              dev mode: serves the report on 127.0.0.1 with a label on every piece, marked words and
                                 click-to-edit text (a save writes only that text into its file); writes nothing here
  python run.py data NAME [TABLE] [--json] [--out FILE]
                                 one table of an analytic (or TABLE=metrics) as CSV or JSON;
                                 --out FILE.xlsx: a workbook, one sheet per table when TABLE is left out
  --refresh                      pull sources listed in KEEP again

Sources and tables are held in memory for one run. Nothing is written except the report, CSV files a section exports, sources listed in KEEP (saved in
data/), and a --out file.
Adding from the library, swap and changing the theme need Node.js; building does not (with Node on the path, a
build also runs each visual script in Node for its run checks).
"""
from __future__ import annotations

import argparse
import copy
import datetime as dt
import difflib
import hashlib
import html
import importlib.util
import json
import math
import os
import re
import shutil
import string
import subprocess
import sys
import traceback
from pathlib import Path

sys.dont_write_bytecode = True   # no __pycache__ folders in the report
ROOT = Path(__file__).resolve().parent
KEEP_DIR = ROOT / "data"
ECHARTS_VERSION = "6.1.0"
ECHARTS_CDN = f"https://cdn.jsdelivr.net/npm/echarts@{ECHARTS_VERSION}/dist/echarts.min.js"
NAME_RE = re.compile(r"^[a-z][a-z0-9_]*$")
NUM_RE = re.compile(r"(?<![\w.])\$?\d[\d,]*(?:\.\d+)?[%KMB]?(?![\w])")
LAYOUTS = ("side", "flip", "above", "below")

class Stop(Exception):
    """A problem the author must fix. Printed as one STOP: line, no traceback."""


# ------------------------------------------------------------------ loading

def _load(path: Path, name: str):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_report():
    p = ROOT / "report.py"
    if not p.exists():
        raise Stop("report.py is missing")
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    r = _load(p, "report_settings")
    for f in ("QUESTION",):
        if not str(getattr(r, f, "") or "").strip():
            raise Stop(f"report.py: {f} is missing or empty")
        if "TODO" in str(getattr(r, f)):
            raise Stop(f"report.py: {f} still says TODO")
    # the masthead's words are in page-map.json; these report.py settings are the old form (convert)
    r.OLD_MASTHEAD = [k for k in MASTHEAD_SETTINGS if hasattr(r, k)]
    r.OLD_VALUES = {k: getattr(r, k) for k in r.OLD_MASTHEAD}
    r.OLD_NAMES = [k for k in OLD_NAMES if hasattr(r, k)]   # SECTIONS, CONTROLS, TEXTS: now in page-map.json (convert)
    r.MAP = read_map()
    r.SOURCES = getattr(r, "SOURCES", None) or {}
    r.PARAMS = getattr(r, "PARAMS", None) or {}
    r.KEEP = list(getattr(r, "KEEP", None) or [])
    r.ANSWER = getattr(r, "ANSWER", None) or {}
    if r.MAP is None:   # no page-map.json: only convert runs, reading the old names
        r.TITLE = page_title(str(getattr(r, "TITLE", "") or "").strip() or r.QUESTION)
        r.SECTION_IDS = [str(s) for s in (getattr(r, "SECTIONS", None) or [])]
    else:
        apply_map(r, r.MAP)
    if not isinstance(r.SOURCES, dict):
        raise Stop("report.py: SOURCES must be a dict of name -> file or function")
    for name in list(r.SOURCES) + r.KEEP:
        if not NAME_RE.match(str(name)):
            raise Stop(f"report.py: source name '{name}' must be lower_snake_case")
    for name in r.KEEP:
        if name not in r.SOURCES:
            raise Stop(f"report.py: KEEP names '{name}', which is not in SOURCES")
    return r


# ------------------------------------------------------------------ the page map (page-map.json)
# What is on the page and where: the masthead's words, the order of the sections and full-width texts, the texts inside a
# section, each control's place. Every command that places something writes it; nothing rewrites Python source.

MAP_NAME = "page-map.json"
OLD_NAMES = ("SECTIONS", "CONTROLS", "TEXTS")   # report.py names the map replaced
MAP_WORDS = ("title", "description", "prepared_by", "date", "logo")
MAP_ORDER = MAP_WORDS + ("theme", "fonts", "fonts_from", "card_frame", "card_frames", "text_kinds", "frame", "masthead", "nav", "nav_sits", "controls", "sections", "no_title", "tabs", "inside", "motion")
MAP_SPOT = {"title": "title", "description": "description", "prepared_by": "prepared-by", "date": "date", "logo": "logo"}
TEXT_ENTRY = re.compile(r"^text:\s*([a-z][a-z0-9_-]*)$")
TEXT_PREFIX = re.compile(r"^text:\s*")


def entry_text(entry: str):
    """The text name of a sections entry "text: <name>", else None (a section id)."""
    m = TEXT_ENTRY.match(str(entry).strip())
    return m.group(1) if m else None


def split_share(entry, where: str = "sections"):
    """A sections entry "name" or "name:N" -> (name, share). N is a positive whole number; no N is share 1 (equal shares)."""
    e = str(entry).strip()
    pre = "text: " if TEXT_PREFIX.match(e) else ""
    body = TEXT_PREFIX.sub("", e)
    name, sep, n = body.partition(":")
    name, n = name.strip(), n.strip()
    if sep and not (n.isdigit() and int(n) >= 1):
        raise Stop(f'{MAP_NAME} {where}: "{e}" has a bad width share "{n}": write a positive whole number, e.g. "{name}:2"')
    return pre + name, (int(n) if sep else 1)


def parse_sections(entries, where: str = "sections") -> list:
    """The `sections` list (or a tab's) as items: ("one", name) for a plain entry, ("row", [(name, share), ...]) for a nested
    list. name is a section id or "text: <name>". A row inside a row, or a bad share, stops the build."""
    out = []
    for e in entries:
        if isinstance(e, list):
            if any(isinstance(x, list) for x in e):
                raise Stop(f"{MAP_NAME} {where}: a row inside a row ({e}): a row holds names, not rows")
            if not e:
                raise Stop(f"{MAP_NAME} {where}: an empty row []")
            out.append(("row", [split_share(x, where) for x in e]))
        else:
            out.append(("one", split_share(e, where)[0]))
    return out


def flatten_sections(entries, where: str = "sections") -> list:
    """Every name in a `sections` list, rows opened, ":N" shares stripped, in page order (a text is "text: <name>")."""
    out = []
    for kind, v in parse_sections(entries, where):
        out += [v] if kind == "one" else [n for n, _ in v]
    return out


def read_map():
    """page-map.json as a dict (every key checked for its kind), or None when the report has none."""
    f = ROOT / MAP_NAME
    if not f.is_file():
        return None
    try:
        m = json.loads(f.read_text(encoding="utf-8"))
    except ValueError as e:
        raise Stop(f"{MAP_NAME}: not valid JSON ({e}). A comma, bracket or quote is off")
    if not isinstance(m, dict):
        raise Stop(f"{MAP_NAME}: must be one JSON object {{...}}")
    for k in MAP_WORDS:
        if not isinstance(m.setdefault(k, ""), str):
            raise Stop(f'{MAP_NAME}: "{k}" is words in quotes ("" for none)')
    for k, kind, shape in (("sections", list, '["s1_name", "text: name", ["s2_a:2", "s3_b:1"], ...]'), ("inside", dict, '{"<text>": "<section id>"}')):
        if not isinstance(m.setdefault(k, kind()), kind):
            raise Stop(f'{MAP_NAME}: "{k}" is {shape}')
    ctl = m.setdefault("controls", [])
    if isinstance(ctl, list):   # one line per control; the older form is an object {"<name>": place} (see "older form")
        for n, x in enumerate(ctl, 1):
            ok = isinstance(x, dict) and isinstance(x.get("kind"), str) and x["kind"].strip()
            ok = ok and all(isinstance(x.get(k, ""), str) for k in ("label", "place")) and isinstance(x.get("options", {}), dict)
            ok = ok and all(isinstance(v, (list, str)) for v in x.get("options", {}).values())
            if not ok:
                raise Stop(f'{MAP_NAME}: controls line {n} is {{"kind": "dropdown", "label": "Region", "place": "masthead", '
                           '"options": {"East": ["s1_name"]}}')
    elif not isinstance(ctl, dict):
        raise Stop(f'{MAP_NAME}: "controls" is a list of lines {{"kind": "dropdown", "label": "...", "place": "masthead", ...}}')
    for k in ("fonts", "card_frame"):
        if k in m and not isinstance(m[k], str):
            raise Stop(f'{MAP_NAME}: "{k}" is a file name in quotes ("page/{"fonts" if k == "fonts" else "card-frame"}.css")')
    if "card_frames" in m and not (isinstance(m["card_frames"], dict) and all(isinstance(v, str) for v in m["card_frames"].values())):
        raise Stop(f'{MAP_NAME}: "card_frames" is {{"<section id>": "page/card-frame-<name>.css"}}')
    for k in ("nav", "nav_sits"):
        if k in m and not isinstance(m[k], str):
            raise Stop(f'{MAP_NAME}: "{k}" is a file name in quotes ("page/nav.js"), "nav_sits" is "top" or "side"')
    if "tabs" in m and not (isinstance(m["tabs"], list) and all(
            isinstance(t, dict) and isinstance(t.get("label"), str) and isinstance(t.get("sections"), list)
            and all(isinstance(x, (str, list)) for x in t["sections"]) for t in m["tabs"])):
        raise Stop(f'{MAP_NAME}: "tabs" is [{{"label": "Paid", "sections": ["s1_name", "text: name"]}}, ...]')
    if "no_title" in m and not (isinstance(m["no_title"], list) and all(isinstance(x, str) for x in m["no_title"])):
        raise Stop(f'{MAP_NAME}: "no_title" is a list of section ids in quotes: ["s3_total_paid", "s4_claim_lines"]')
    if "text_kinds" in m and not (isinstance(m["text_kinds"], dict) and all(v in ("summary", "beside", "plain") for v in m["text_kinds"].values())):
        raise Stop(f'{MAP_NAME}: "text_kinds" is {{"<text>": "summary", "beside" or "plain"}}')
    if "motion" in m and not (isinstance(m["motion"], dict) and all(
            isinstance(v, str) or (isinstance(v, dict) and isinstance(v.get("kind"), str)) for v in m["motion"].values())):
        raise Stop(f'{MAP_NAME}: "motion" is {{"<section id>": "draw-in", "<section id>": {{"kind": "focus", "on": "West"}}}}')
    if not all(isinstance(x, str) or (isinstance(x, list) and all(isinstance(y, (str, list)) for y in x)) for x in m["sections"]):
        raise Stop(f"{MAP_NAME}: sections hold names in quotes, or rows of names [...]")
    flatten_sections(m["sections"])
    for t in m.get("tabs") or []:
        flatten_sections(t["sections"], f'tab "{t["label"]}"')
    if not all(
            isinstance(v, str) for k in ("controls", "inside") if isinstance(m[k], dict) for v in m[k].values()):
        raise Stop(f"{MAP_NAME}: sections, controls and inside hold only text")
    return m


def map_text(m: dict) -> str:
    """The map as the file holds it: one line per key, one per section, control and text, so moving a line moves a piece."""
    keys = [k for k in MAP_ORDER if k in m] + [k for k in m if k not in MAP_ORDER]
    dump = lambda v: json.dumps(v, ensure_ascii=False)  # noqa: E731
    out = []
    for k in keys:
        v = m[k]
        if isinstance(v, dict) and v:
            body = "{\n" + ",\n".join(f"    {dump(a)}: {dump(b)}" for a, b in v.items()) + "\n  }"
        elif isinstance(v, list) and v:
            body = "[\n" + ",\n".join(f"    {dump(x)}" for x in v) + "\n  ]"
        else:
            body = dump(v)
        out.append(f"  {dump(k)}: {body}")
    return "{\n" + ",\n".join(out) + "\n}\n"


def write_map(m: dict):
    (ROOT / MAP_NAME).write_text(map_text(m), encoding="utf-8")


def apply_map(r, m: dict):
    """The map's places as the build reads them: r.SECTION_IDS (page order), r.CONTROLS (name -> "masthead" or a section id),
    r.TEXTS (name -> "masthead" | "after <section>" | "in <section>"), r.TITLE. A text listed in `sections` before any section
    is under the masthead; after a section, it is its own full-width block at that place, in no section; `inside` puts one
    within a section."""
    ids, texts, last = [], {}, ""
    in_row = {x for kind, v in parse_sections(m["sections"]) if kind == "row" for x, _ in v}
    for e in flatten_sections(m["sections"]):
        n = entry_text(e)
        if n is None:
            e = str(e).strip()
            if e in ids:
                raise Stop(f"{MAP_NAME}: section {e} is listed twice")
            ids.append(e)
            last = e
        elif n in texts:
            raise Stop(f"{MAP_NAME}: text {n} is listed twice")
        else:
            texts[n] = "row" if e in in_row else f"after {last}" if last else "masthead"
    for n, sid in m["inside"].items():
        if n in texts:
            raise Stop(f"{MAP_NAME}: text {n} is in `sections` and in `inside`: keep one")
        if sid not in ids:
            raise Stop(f"{MAP_NAME} inside: \"{n}\" goes in {sid}, which is not in `sections`")
        texts[n] = f"in {sid}"
    for n in texts:
        if not (ROOT / "texts" / f"{n}.visual.js").is_file():
            raise Stop(f"{MAP_NAME} lists text {n}, but texts/{n}.visual.js is missing. Take it out of the map, or add it "
                       f"again: python run.py add-text {n} --use LY-..")
    have = {p.stem for p in SECTIONS_DIR.glob("s*.py") if SECTION_FILE_RE.match(p.stem)}
    for where, entries in [("sections", m["sections"])] + [(f'tab "{t["label"]}"', t["sections"]) for t in m.get("tabs") or []]:
        for e in flatten_sections(entries, where):
            if entry_text(e) is None and str(e).strip() not in have:
                raise Stop(f'{MAP_NAME} {where}: "{str(e).strip()}" is not a section: no sections/{str(e).strip()}.py exists. '
                           f"Check the spelling against the files in sections/")
    old = m["controls"] if isinstance(m["controls"], dict) else {}
    for n, where in old.items():   # older form: one controls/<name>.html, .css, .js per control
        if not (ROOT / "controls" / f"{n}.html").is_file():
            raise Stop(f"{MAP_NAME} lists control {n}, but controls/{n}.html is missing. Take it out of the map, or add "
                       f"it again: python run.py add-control CL-.. (a line in `controls`)")
        if where != "masthead" and where not in ids:
            raise Stop(f"{MAP_NAME} controls: \"{n}\" goes in \"{where}\", which is not a section. Use \"masthead\" or "
                       f"one of: {', '.join(ids) or 'no sections yet'}")
    r.CONTROL_LINES = control_lines(m, ids, texts) if isinstance(m["controls"], list) else []
    r.SECTION_IDS, r.CONTROLS, r.TEXTS = ids, dict(old), texts
    r.MOTIONS = {}   # "<section id>" or "<section id>.visual-2" -> (motion name, settings)
    for key, v in (m.get("motion") or {}).items():
        sid = key.split(".visual-")[0]
        if sid not in ids:
            raise Stop(f"{MAP_NAME} motion: \"{key}\" is not a section of `sections` ({', '.join(ids) or 'none'})")
        name, st = (v, {}) if isinstance(v, str) else (v["kind"], {k: x for k, x in v.items() if k != "kind"})
        if not (ROOT / "motion" / f"{name}.js").is_file():
            raise Stop(f"{MAP_NAME} motion: \"{key}\" uses {name}, but motion/{name}.js is missing. Copy it: python run.py motion MO-..")
        r.MOTIONS[key] = (name, json.dumps(st, ensure_ascii=False) if st else "")
    r.NO_TITLE = {str(x).strip() for x in m.get("no_title") or []}
    for n in sorted(r.NO_TITLE):
        if n not in ids:
            raise Stop(f"{MAP_NAME} no_title: \"{n}\" is not a section of `sections` ({', '.join(ids) or 'none'})")
    r.LAYOUT = page_layout(m)
    r.TITLE = m["title"].strip() or r.QUESTION


def page_layout(m: dict) -> list:
    """The page's order as items: ("one", name) or ("row", [(name, share), ...]). A tab's row (when tabs are set) takes its
    names out of where they sat and stands at the place of the first of them."""
    items = parse_sections(m["sections"])
    for t in m.get("tabs") or []:
        for kind, row in parse_sections(t["sections"], f'tab "{t["label"]}"'):
            if kind != "row":
                continue
            names = {n for n, _ in row}
            at = next((i for i, (k, v) in enumerate(items) if (v in names if k == "one" else any(n in names for n, _ in v))), None)
            if at is None:
                continue
            kept = []
            for i, (k, v) in enumerate(items):
                if k == "one":
                    left = [] if v in names else [("one", v)]
                else:
                    v2 = [x for x in v if x[0] not in names]
                    left = [("row", v2)] if v2 else []
                kept += ([("row", row)] if i == at else []) + left
            items = kept
    return items


def top_index(entries: list, name: str) -> int:
    """The index in the `sections` list of the plain entry or the row that holds this name."""
    for i, e in enumerate(entries):
        if name in flatten_sections([e]):
            return i
    raise Stop(f"{MAP_NAME}: {name} is not in `sections`")


def resolve_target(given, ids: list, texts: dict, where: str) -> str:
    """A target as a person writes it (section id or name, `<section>.body`, `<section>.visual`, a text name) -> the page id."""
    t = str(given).strip()
    sec = lambda g: next((s for s in ids if s == g or (SECTION_FILE_RE.match(s) and SECTION_FILE_RE.match(s).group(2) == g)), None)  # noqa: E731
    if t in texts:
        return t
    base, dot, part = t.rpartition(".")
    hit = f"{sec(base)}_{part}" if dot and part in ("body", "visual") and sec(base) else (sec(t) if not dot else None)
    if not hit:
        raise Stop(f'{MAP_NAME} controls {where}: "{t}" is not on the page. Sections: {", ".join(ids) or "none"}; '
                   f'texts: {", ".join(texts) or "none"}; or <section>.body, <section>.visual')
    return hit


def control_lines(m: dict, ids: list, texts: dict) -> list:
    """The map's `controls` lines checked: the kind's files are there, the place exists, each target is on the page (turned into
    page ids). Each: kind, label, place, settings (what the kind's script reads)."""
    out = []
    for n, ln in enumerate(m["controls"], 1):
        kind, where = ln["kind"].strip(), f'line {n} ({ln["kind"]})'
        js_f = ROOT / "controls" / f"{kind}.js"
        miss = ["js"] if not js_f.is_file() else [] if split_one_file(js_f.read_text(encoding="utf-8"))[0] is not None else \
            [e for e in ("html",) if not (ROOT / "controls" / f"{kind}.{e}").is_file()]
        if miss:
            raise Stop(f'{MAP_NAME} controls {where}: no files for the kind "{kind}" (controls/{kind}.{miss[0]} is missing). '
                       "Copy it from the library: python run.py control CL-..")
        place = ln.get("place") or "masthead"
        if place != "masthead" and place not in ids:
            raise Stop(f'{MAP_NAME} controls {where}: place "{place}" is not a section. Use "masthead" or one of: '
                       f"{', '.join(ids) or 'no sections yet'}")
        st = {k: v for k, v in ln.items() if k not in ("kind", "label", "place")}
        res = lambda ts: [resolve_target(t, ids, texts, where) for t in ([ts] if isinstance(ts, str) else ts)]  # noqa: E731
        if "options" in st:
            st["options"] = {o: res(ts) for o, ts in st["options"].items()}
        for k in ("shows", "shows_off", "rows"):
            if k in st:
                st[k] = res(st[k])
        out.append({"kind": kind, "label": str(ln.get("label") or kind.replace("-", " ").capitalize()), "place": place, "settings": st})
    return out


def need_map(rep):
    if rep.MAP is None:
        raise Stop(f"this report has no {MAP_NAME} (its sections, controls and texts are named in report.py). "
                   "Copy the skill's template/run.py over this run.py, then: python run.py convert")


def text_run_end(entries: list, i: int) -> int:
    """The index just after entries[i] and the texts that follow it (they close that section)."""
    j = i + 1
    while j < len(entries) and isinstance(entries[j], str) and entry_text(entries[j]) is not None:
        j += 1
    return j


def map_add_section(m: dict, sid: str, after: str | None):
    """The section's line into `sections`: at the end; after the summary and top texts (after "0"); or after that section
    and the texts that close it."""
    ent = m["sections"]
    if after is None:
        ent.append(sid)
    elif after == "0":
        ent.insert(next((k for k, e in enumerate(ent) if isinstance(e, list) or entry_text(e) is None), len(ent)), sid)
    else:
        ent.insert(text_run_end(ent, top_index(ent, after)), sid)


def placed_line(ent: list, sid: str) -> str:
    """add-section's placed: line, in plain words: what the new section's line in `sections` now follows."""
    k = next((i for i, e in enumerate(ent) if e == sid), None)
    if k is None:
        return ""
    j, texts = k - 1, []
    while j >= 0 and isinstance(ent[j], str) and entry_text(ent[j]) is not None:
        texts.insert(0, entry_text(ent[j]))
        j -= 1
    tw = (f"the text {texts[0]}" if len(texts) == 1 else f"the texts {', '.join(texts)}") if texts else ""
    if j < 0:
        where = f"{tw} at the top of the page" if texts else "first on the page"
    else:
        names = [n for n in flatten_sections([ent[j]]) if entry_text(n) is None]
        what = f"the row {', '.join(names)}" if isinstance(ent[j], list) else names[0] if names else str(ent[j])
        below = (f"the text below it ({texts[0]})" if len(texts) == 1 else f"the texts below it ({', '.join(texts)})") if texts else ""
        where = what + (f" and {below}" if texts else "")
    last = ", last on the page" if k == len(ent) - 1 and k > 0 else ""
    return f"placed: {sid} goes after {where}{last}. Move its line in {MAP_NAME} to change that."


def unlisted_by_controls(rep, sids: list) -> list:
    """(label, sections no option lists) for each map control whose options list sections (a section, or its _body /
    _visual); a control whose options list only texts, or no options, is left out. Texts are never named."""
    out = []
    for ln in getattr(rep, "CONTROL_LINES", None) or []:
        opts = (ln.get("settings") or {}).get("options")
        if not isinstance(opts, dict):
            continue
        targets = {t for ts in opts.values() for t in (ts if isinstance(ts, list) else [ts])}
        listed = {s for s in sids if {s, f"{s}_body", f"{s}_visual"} & targets}
        if listed:
            out.append((ln["label"], [s for s in sids if s not in listed]))
    return out


def map_add_text(m: dict, name: str, where: str, kind_of: str = ""):
    """The text's line: first in `sections` (under the masthead); after a section's texts; or in `inside`."""
    kind, _, sid = where.partition(" ")
    if kind_of:   # what the library says of this text box, kept here so a build reads nothing from the library
        m.setdefault("text_kinds", {})[name] = kind_of
    if kind == "masthead":
        m["sections"].insert(0, f"text: {name}")
    elif kind == "after":
        m["sections"].insert(text_run_end(m["sections"], top_index(m["sections"], sid)), f"text: {name}")
    else:
        m["inside"][name] = sid


SECTIONS_DIR = ROOT / "sections"
SECTION_FILE_RE = re.compile(r"^s(\d+)_([a-z][a-z0-9_]*)$")
SECTION_ATTRS = {"TITLE": "title", "BULLETS": "bullets", "CHART": "chart", "HTML": "html", "KEY": "key",
                 "BASIS": "basis", "KPIS": "kpis", "LAYOUT": "layout", "EXPORT": "export", "HEIGHT": "height",
                 "DESCRIPTION": "description", "USE": "use", "DATA": "data", "SLOTS": "slots", "NAMES": "names",
                 "FORMAT": "format", "CSS": "css", "SCRIPT": "script",
                 "MOTION": "motion", "SCRIPTS": "scripts", "LABEL": "label", "WHEN": "when", "FRAME": "frame_old"}
VISUAL_N_RE = re.compile(r"\.visual-(\d+)\.js$")


def load_sections(rep) -> dict:
    """Each sections/sN_<name>.py is one block: DESCRIPTION, <name>(src, params), TITLE, BULLETS, CHART ...
    sections/_shared.py holds DEFAULTS and helpers. Returns name -> (function, file, DEFAULTS) and sets
    rep.SECTIONS (dicts, in report order) and rep.UNUSED (section files not in the order)."""
    if str(SECTIONS_DIR) not in sys.path:
        sys.path.insert(0, str(SECTIONS_DIR))  # so a section can `from _shared import ...`
    shared = SECTIONS_DIR / "_shared.py"
    defaults = (getattr(_load(shared, "_shared"), "DEFAULTS", None) or {}) if shared.exists() else {}
    if not isinstance(defaults, dict):
        raise Stop("sections/_shared.py: DEFAULTS must be a dict")
    found, secs = {}, {}
    for p in sorted(SECTIONS_DIR.glob("s*.py"), key=lambda p: (len(p.stem), p.stem)):
        m = SECTION_FILE_RE.match(p.stem)
        if not m:
            continue
        name = m.group(2)
        try:
            mod = _load(p, p.stem)
        except NameError as e:
            if re.search(r"'(true|false|null)'", str(e)):
                raise Stop(f"sections/{p.name}: write True, False and None (Python), not true, false, null")
            raise
        except SyntaxError as e:
            raise Stop(f"sections/{p.name} line {e.lineno}: {e.msg} (a bracket, comma or quote is off)")
        fn = getattr(mod, name, None)
        if not callable(fn):
            raise Stop(f"sections/{p.name} must define its analytic: def {name}(src, params)")
        if name in found:
            raise Stop(f"two section files are named '{name}' ({found[name][1]} and sections/{p.name})")
        found[name] = (fn, f"sections/{p.name}", defaults)
        sec = {"analytic": name, "file": p.name}
        sec.update({k: getattr(mod, a) for a, k in SECTION_ATTRS.items() if hasattr(mod, a)})
        fr = SECTIONS_DIR / f"{p.stem}.frame.html"   # a library layout round the visual: its markup, with {{chart}} places
        if fr.is_file():
            sec["frame"] = fr.read_text(encoding="utf-8")
        vis = SECTIONS_DIR / f"{p.stem}.visual.js"   # the section's visual: same name, .visual.js
        if vis.is_file():
            text = vis.read_text(encoding="utf-8")
            sec["visual"] = {"file": f"sections/{vis.name}", "text": text, "header": vis_header(text), "spot": "chart"}
        more = []   # a second box (a layout's chart-2 spot, or one more visual): sN_<name>.visual-2.js, -3 ...
        for v2 in SECTIONS_DIR.glob(f"{p.stem}.visual-*.js"):
            m2 = VISUAL_N_RE.search(v2.name)
            if m2 and int(m2.group(1)) >= 2:
                t2 = v2.read_text(encoding="utf-8")
                more.append({"file": f"sections/{v2.name}", "text": t2, "header": vis_header(t2), "spot": f"chart-{m2.group(1)}",
                             "n": int(m2.group(1))})
        sec["visuals_more"] = sorted(more, key=lambda x: x["n"])
        secs[p.stem] = sec
    missing = [s for s in rep.SECTION_IDS if s not in secs]
    if missing:
        raise Stop(f"{MAP_NAME} lists section {', '.join(missing)}, but sections/ has: {', '.join(secs) or 'nothing'}")
    rep.SECTIONS = [secs[s] for s in rep.SECTION_IDS]
    rep.UNUSED = [s for s in secs if s not in rep.SECTION_IDS]
    rep.ALL_SECTIONS = secs
    return found


# ------------------------------------------------------------------ sources

class Sources:
    """Analytics call src("name"). Each source is read once per run and held in memory."""

    def __init__(self, rep, refresh: bool):
        self.rep, self.refresh = rep, refresh
        self.cache: dict = {}
        self.used: dict = {}
        self.calls: list = []

    def __call__(self, name: str):
        import pandas as pd
        self.calls.append(name)
        if name in self.cache:
            return self.cache[name].copy()
        if name not in self.rep.SOURCES:
            raise Stop(f"an analytic asked for source '{name}', but report.py SOURCES only has: "
                       f"{', '.join(self.rep.SOURCES) or 'nothing'}")
        spec = self.rep.SOURCES[name]
        kept = KEEP_DIR / f"{name}.parquet"
        note = ""
        if name in self.rep.KEEP and kept.exists() and not self.refresh:
            df = pd.read_parquet(kept)
            note = "kept copy from " + dt.datetime.fromtimestamp(kept.stat().st_mtime).strftime("%Y-%m-%d %H:%M")
            print(f"  {name}: using the {note} (--refresh to pull again)", file=sys.stderr, flush=True)
        else:
            df = self._read(name, spec)
            if name in self.rep.KEEP:
                KEEP_DIR.mkdir(exist_ok=True)
                df.to_parquet(kept, index=False)
                note = "kept copy from " + now()
        label = getattr(spec, "__name__", "function") + "()" if callable(spec) else Path(str(spec)).name
        self.cache[name] = df
        self.used[name] = {"from": label, "rows": int(len(df)), "note": note}
        return df.copy()

    def _read(self, name, spec):
        import pandas as pd
        if callable(spec):
            df = spec()
        else:
            path = Path(str(spec))
            path = Path(os.path.normpath(path if path.is_absolute() else ROOT / path))
            if not path.exists():
                raise Stop(f"source '{name}': file not found: {spec} (looked for {path}). Repoint it in report.py "
                           "SOURCES, relative to this report folder")
            ext = path.suffix.lower()
            if ext == ".sql":
                run_query = getattr(self.rep, "run_query", None)
                if run_query is None:
                    raise Stop(f"source '{name}' is a .sql file, but report.py has no run_query(sql) function")
                sql = path.read_text(encoding="utf-8")
                for k, v in self.rep.PARAMS.items():
                    sql = sql.replace("{" + str(k) + "}", str(v))
                print(f"  pulling {name} ...", file=sys.stderr, flush=True)
                df = run_query(sql)
            elif ext == ".csv":
                df = pd.read_csv(path)
            elif ext in (".tsv", ".txt"):
                df = pd.read_csv(path, sep="\t")
            elif ext == ".parquet":
                df = pd.read_parquet(path)
            elif ext in (".xlsx", ".xls"):
                df = pd.read_excel(path)
            else:
                raise Stop(f"source '{name}': unsupported file type {ext} (.csv .tsv .parquet .xlsx .sql)")
        if not isinstance(df, pd.DataFrame):
            raise Stop(f"source '{name}' did not give a pandas DataFrame")
        return df


# ------------------------------------------------------------------ analytics

def scalar(v):
    if hasattr(v, "item") and not isinstance(v, (str, bytes)):
        try:
            v = v.item()
        except (ValueError, TypeError):
            pass
    if hasattr(v, "isoformat") and not isinstance(v, (str, int, float)):
        s = v.isoformat()
        return s[:10] if s.endswith("T00:00:00") or len(s) == 10 else s
    return v


class Runner:
    def __init__(self, rep, analytics: dict, refresh: bool):
        self.rep, self.analytics = rep, analytics
        self.src = Sources(rep, refresh)
        self.results: dict = {}

    def all_params(self) -> dict:
        """Every analytics file's DEFAULTS, then the report's PARAMS on top."""
        merged = {}
        for _, _, d in self.analytics.values():
            merged.update(d)
        return {**merged, **self.rep.PARAMS}

    def run(self, name: str) -> dict:
        import pandas as pd
        m = SECTION_FILE_RE.match(name.removesuffix(".py"))
        name = m.group(2) if m and m.group(2) in self.analytics else name   # s2_paid_by_month -> paid_by_month
        if name in self.results:
            return self.results[name]
        if name not in self.analytics:
            raise Stop(f"no section or analytic named '{name}'. Sections: {', '.join(self.analytics) or 'none'}")
        fn, where, defaults = self.analytics[name]
        print(f"  running {name} ...", file=sys.stderr, flush=True)
        self.src.calls = []
        try:
            out = fn(self.src, {**defaults, **self.rep.PARAMS})
        except Stop:
            raise
        except Exception:
            traceback.print_exc()
            raise Stop(f"{where}: {name}() failed (traceback above)")
        if not isinstance(out, dict):
            raise Stop(f"{where}: {name}() must return a dict with question, tables, metrics, notes")
        extra = set(out) - {"question", "tables", "metrics", "notes"}
        if extra:
            raise Stop(f"{where}: {name}() returned unknown keys {sorted(extra)}; "
                       "allowed: question, tables, metrics, notes")
        q = str(out.get("question") or "").strip()
        if not q or "TODO" in q:
            raise Stop(f"{where}: {name}() needs a 'question' (one plain sentence)")
        tables = out.get("tables") or {}
        metrics = out.get("metrics") or {}
        for t, df in tables.items():
            if not NAME_RE.match(str(t)):
                raise Stop(f"{where}: {name}() table name '{t}' must be lower_snake_case")
            if isinstance(df, pd.Series):
                df = tables[t] = df.reset_index()
            if not isinstance(df, pd.DataFrame):
                raise Stop(f"{where}: {name}() table '{t}' is not a DataFrame")
        clean = {}
        for m, v in metrics.items():
            if not NAME_RE.match(str(m)):
                raise Stop(f"{where}: {name}() metric name '{m}' must be lower_snake_case")
            v = scalar(v)
            if not (v is None or isinstance(v, (int, float, str, bool))):
                raise Stop(f"{where}: {name}() metric '{m}' must be one value, not {type(v).__name__}")
            clean[m] = v
        res = {"name": name, "where": where, "question": q, "tables": tables, "metrics": clean,
               "notes": str(out.get("notes") or "").strip(), "reads": list(dict.fromkeys(self.src.calls))}
        self.results[name] = res
        return res


# ------------------------------------------------------------------ figures in text

def fmt_value(v, spec: str = "") -> str:
    """Python format specs, plus a leading + (always a sign), $, 'short' (4.1M, 820K) and 'abs' (drop the sign)."""
    v = scalar(v)
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return ""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return format(str(v), spec) if spec and not spec.startswith(("$", "+")) else str(v)
    plus = spec.startswith("+")
    spec = spec[1:] if plus else spec
    cur = spec.startswith("$")
    spec = spec[1:] if cur else spec
    if cur and "%" in spec:
        raise Stop(f"format '${spec}' mixes $ and %. Use one: '$short' or '.0%'")
    if "abs" in spec:
        v, spec = abs(v), spec.replace("abs", "")
    neg, a = v < 0, abs(v)
    if "short" in spec:
        unit = ""
        for size, u in ((1e9, "B"), (1e6, "M"), (1e3, "K")):
            if a >= size:
                a, unit = a / size, u
                break
        s = f"{a:.1f}".removesuffix(".0") if a < 10 else f"{a:,.0f}"
        s += unit
    elif spec:
        s = format(a, spec)
    elif isinstance(v, int) and 1900 <= v <= 2099:
        s = str(v)                                   # a year: no thousands comma
    else:
        s = f"{a:,.0f}" if isinstance(a, int) or (float(a).is_integer() and a >= 1000) else f"{a:,.2f}"
    sign = "-" if neg and s.strip("0.,%$KMB") else ("+" if plus and v > 0 and s.strip("0.,%$KMB") else "")
    return sign + ("$" if cur else "") + s


FIG_O, FIG_S, FIG_C, TYP_O, TYP_C = "\ue000", "\ue001", "\ue002", "\ue003", "\ue004"   # dev mode marker characters


class _NS:
    def __init__(self, label: str, values: dict):
        self._label, self._values = label, values

    def get(self, key):
        if key not in self._values:
            raise Stop(f"{self._label} has no metric '{key}'. It has: {', '.join(self._values) or 'none'}")
        return self._values[key]


# ---- notes: commentary.json, human-written words shown where a bullet or sentence holds [[C1]]
NOTES_NAME = "commentary.json"
NOTE_TOKEN = re.compile(r"\[\[(C\d+)\]\]")
NOTE_O, NOTE_C = "\ue005", "\ue006"   # marks a note's place in a filled bullet until rich() draws it
NOTES: dict = {}        # id -> {"commentary", "source"}, read at the start of each build
NOTES_USED: set = set()


def notes_load(warns: list):
    """commentary.json -> NOTES (absent file: no notes). A {..} in a note's words is a warning: notes are words only."""
    NOTES.clear()
    NOTES_USED.clear()
    f = ROOT / NOTES_NAME
    if not f.is_file():
        return
    try:
        data = json.loads(f.read_text(encoding="utf-8"))
    except ValueError as e:
        raise Stop(f"{NOTES_NAME} is not valid JSON ({e})")
    if not isinstance(data, list):
        raise Stop(f'{NOTES_NAME} is a list of {{"id": "C1", "commentary": "...", "source": "..."}}')
    for e in data:
        if not (isinstance(e, dict) and re.fullmatch(r"C\d+", str(e.get("id", ""))) and isinstance(e.get("commentary"), str)):
            raise Stop(f'{NOTES_NAME}: each note is {{"id": "C1", "commentary": "...", "source": "..."}}')
        if e["id"] in NOTES:
            raise Stop(f"{NOTES_NAME}: {e['id']} is given twice")
        NOTES[e["id"]] = {"commentary": e["commentary"], "source": str(e.get("source") or "")}
        if re.search(r"\{[^{}]*\}", e["commentary"]):
            warns.append(f"{NOTES_NAME} {e['id']}: has a {{...}} placeholder; notes are words only: put the figure in a "
                         "{metric} sentence beside it")


def note_words(cid: str, where: str) -> str:
    if cid not in NOTES:
        raise Stop(f"{where}: [[{cid}]] has no note in {NOTES_NAME}: add {{\"id\": \"{cid}\", \"commentary\": ..., \"source\": ...}}")
    NOTES_USED.add(cid)
    return NOTES[cid]["commentary"]


def note_plain(s: str) -> str:
    return re.sub(NOTE_O + r"(C\d+)" + NOTE_C, lambda m: NOTES[m.group(1)]["commentary"], s)


def note_script(text: str, where: str) -> str:
    """A text box's script with each [[C1]] as the note's words in a span (as the literal part of a template string)."""
    return NOTE_TOKEN.sub(lambda m: f'<span data-note="{m.group(1)}">'
                          + js_template(html.escape(note_words(m.group(1), where), quote=False)) + "</span>", text)


class Filler(string.Formatter):
    """Fills {analytic.metric:spec}, {params.x} and, inside a section, {metric} of its own analytic."""

    def __init__(self, runner: Runner):
        super().__init__()
        self.runner = runner
        self.own: dict = {}
        self.own_name = ""
        self.answer: dict = {}
        nums =[v for v in runner.all_params().values() if isinstance(v, (int, float)) and not isinstance(v, bool)]
        self.param_nums = [float(v) for v in nums]

    def get_field(self, field_name, args, kwargs):
        parts = field_name.split(".")
        if len(parts) == 1:
            if parts[0] in self.own:
                return self.own[parts[0]], field_name
            if not self.own_name:  # in ANSWER: name the analytic that has this metric
                names = [s.get("analytic") for s in self.runner.rep.SECTIONS if isinstance(s, dict)]
                has = [n for n in dict.fromkeys(names) if n in self.runner.analytics
                       and parts[0] in self.runner.run(n)["metrics"]]
                if has:
                    raise Stop(f"ANSWER needs the analytic name: write {{{has[0]}.{field_name}}}")
            hint = f" ({self.own_name} has: {', '.join(self.own) or 'none'})" if self.own_name else ""
            raise Stop(f"'{{{field_name}}}' is not a metric{hint}. Use {{analytic.metric}} for another analytic")
        if len(parts) != 2:
            raise Stop(f"'{{{field_name}}}': use {{analytic.metric}} or {{params.name}}")
        head, key = parts
        if head == "answer":   # a summary text item takes the answer's headline and basis
            if key not in ("headline", "basis"):
                raise Stop(f"'{{{field_name}}}': the answer gives {{answer.headline}} and {{answer.basis}}")
            return self.answer.get(key, ""), field_name
        if head == "params":
            return _NS("PARAMS or DEFAULTS", self.runner.all_params()).get(key), field_name
        res = self.runner.run(head)
        return _NS(f"analytic '{head}'", res["metrics"]).get(key), field_name

    def format_field(self, value, format_spec):
        return fmt_value(value, format_spec)

    def fill(self, text: str, where: str, warns: list, check: bool = True, notes: bool = False) -> str:
        """notes: a [[C1]] stays marked for rich() to draw as a span; otherwise it is the note's words."""
        text = str(text)
        if NOTE_TOKEN.search(text):
            parts = NOTE_TOKEN.split(text)
            return "".join((NOTE_O + p + NOTE_C if notes and note_words(p, where) is not None else note_words(p, where)) if k % 2
                           else self.fill(p, where, warns, check) for k, p in enumerate(parts))
        try:
            out = self.format(text)
        except Stop as e:
            raise Stop(f"{where}: {e}")
        except (ValueError, IndexError, KeyError) as e:
            raise Stop(f"{where}: cannot fill '{text}': {e}")
        if check:
            bad = [t for t in NUM_RE.findall(re.sub(r"\{[^{}]*\}|&#?\w+;", " ", text)) if not self._allowed(t)]
            if bad:
                warns.append(f"{where}: typed {', '.join(bad)}. Pull results from a metric; "
                             "a threshold must equal a PARAMS value")
        return out

    def fill_marked(self, text: str, where: str):
        """Dev mode only: the same text as fill(), with each filled figure wrapped in marker characters that carry its
        placeholder (FIG_O raw FIG_S value FIG_C) and each typed number in TYP_O ... TYP_C. None when it cannot be marked."""
        out = []
        try:
            for lit, field, spec, conv in string.Formatter().parse(str(text)):
                out.append(NUM_RE.sub(lambda m: m.group(0) if self._allowed(m.group(0)) else TYP_O + m.group(0) + TYP_C, lit))
                if field is None:
                    continue
                obj, _ = self.get_field(field, (), {})
                if conv:
                    obj = self.convert_field(obj, conv)
                raw = "{" + field + ("!" + conv if conv else "") + (":" + spec if spec else "") + "}"
                val = self.format_field(obj, self.format(spec) if "{" in (spec or "") else spec or "")
                out.append(f"{FIG_O}{raw}{FIG_S}{val}{FIG_C}")
        except (Stop, ValueError, IndexError, KeyError):
            return None
        return "".join(out)

    def _allowed(self, token: str) -> bool:
        """Years 1900-2099, and numbers equal to a PARAMS value (5000 = $5,000, 0.25 = 25%)."""
        t = token.replace("$", "").replace(",", "")
        if re.fullmatch(r"(19|20)\d\d", t):
            return True
        mult = {"K": 1e3, "M": 1e6, "B": 1e9, "%": 0.01}.get(t[-1:], 1)
        try:
            v = float(t.rstrip("KMB%")) * mult
        except ValueError:
            return False
        return any(math.isclose(v, p, rel_tol=1e-9, abs_tol=1e-12) for p in self.param_nums)

    def refs(self, text: str) -> list[str]:
        return [f for _, f, _, _ in string.Formatter().parse(str(text)) if f]


def rich(text: str) -> str:
    """Escape, then **bold** lead-ins."""
    out = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", html.escape(text))
    return re.sub(NOTE_O + r"(C\d+)" + NOTE_C,
                  lambda m: f'<span data-note="{m.group(1)}">{html.escape(NOTES[m.group(1)]["commentary"], quote=False)}</span>', out)

# ------------------------------------------------------------------ charts and tables

def jsonable(o):
    import numpy as np
    import pandas as pd
    if isinstance(o, dict):
        return {str(k): jsonable(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [jsonable(v) for v in o]
    if isinstance(o, (pd.Series, pd.Index, np.ndarray)):
        return jsonable(o.tolist())
    if isinstance(o, pd.DataFrame):
        return jsonable(o.values.tolist())
    o = scalar(o)
    if isinstance(o, float) and (math.isnan(o) or math.isinf(o)):
        return None
    if o is None or isinstance(o, (str, bool, int, float)):
        return o
    try:
        if pd.isna(o):
            return None
    except (TypeError, ValueError):
        pass
    return str(o)


def pretty(col: str) -> str:
    s = str(col).replace("_", " ").strip()
    return s[:1].upper() + s[1:]


def table_of(res: dict, name, where: str):
    tables = res["tables"]
    if name is None:
        if len(tables) != 1:
            raise Stop(f"{where}: say which table ('table': one of {', '.join(tables) or 'none'})")
        name = next(iter(tables))
    if name not in tables:
        raise Stop(f"{where}: analytic '{res['name']}' has no table '{name}'. It has: {', '.join(tables) or 'none'}")
    return tables[name]


# ------------------------------------------------------------------ HTML pieces (mastheads, shells, controls, texts)

VOID_RE = re.compile(r"^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$", re.I)
TAG_RE = re.compile(r"<!--[\s\S]*?-->|<(/?)([a-zA-Z][\w-]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>")
ATTR_RE = re.compile(r"([^\s=]+)(?:\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s\"']+))?")
STATES_RE = re.compile(r"^(good|bad|neutral|over|under|up|down|dn)$")


def h_parse(s: str) -> dict:
    root = {"tag": "#root", "attrs": [], "children": []}
    stack, last, pos = [root], 0, 0
    while True:
        m = TAG_RE.search(s, pos)
        if not m:
            break
        if m.start() > last:
            stack[-1]["children"].append(s[last:m.start()])
        last = pos = m.end()
        if m.group(0).startswith("<!--"):
            stack[-1]["children"].append({"comment": m.group(0)})
            continue
        tag = m.group(2).lower()
        if m.group(1):
            tags = [n["tag"] for n in stack]
            if tag in tags[1:]:
                del stack[len(tags) - 1 - tags[::-1].index(tag):]
            continue
        raw = m.group(3)
        node = {"tag": tag, "attrs": _attrs(re.sub(r"/\s*$", "", raw)), "children": []}
        stack[-1]["children"].append(node)
        if tag in ("script", "style"):
            end = s.lower().find(f"</{tag}", last)
            node["raw"] = s[last:end if end != -1 else len(s)]
            last = pos = len(s) if end == -1 else s.find(">", end) + 1
        elif not VOID_RE.match(tag) and not re.search(r"/\s*$", raw):
            stack.append(node)
    if last < len(s):
        stack[-1]["children"].append(s[last:])
    return root


def _attrs(s: str) -> list:
    out = []
    for m in ATTR_RE.finditer(s):
        v = m.group(2)
        out.append([m.group(1), None if v is None else re.sub(r"^[\"']|[\"']$", "", v)])
    return out


def is_el(n) -> bool:
    return isinstance(n, dict) and "tag" in n


def h_attr(n, k):
    for a, v in n.get("attrs") or []:
        if a == k:
            return "" if v is None else v
    return None


def h_set(n, k, v):
    if v is None:
        n["attrs"] = [a for a in n["attrs"] if a[0] != k]
        return
    for a in n["attrs"]:
        if a[0] == k:
            a[1] = v
            return
    n["attrs"].append([k, v])


def h_serialize(n) -> str:
    if isinstance(n, str):
        return n
    if "comment" in n:
        return n["comment"]
    inner = n["raw"] if "raw" in n else "".join(h_serialize(c) for c in n["children"])
    if n["tag"] == "#root":
        return inner
    attrs = "".join(f" {k}" if v is None else f' {k}="{v}"' for k, v in n["attrs"])
    return f"<{n['tag']}{attrs}>" if VOID_RE.match(n["tag"]) else f"<{n['tag']}{attrs}>{inner}</{n['tag']}>"


def h_walk(n, fn, parent=None):
    if not is_el(n):
        return
    if fn(n, parent) is False:
        return
    for c in list(n.get("children") or []):
        h_walk(c, fn, n)


# ------------------------------------------------------------------ visual scripts
# Each section's visual is sections/sN_<name>.visual.js (design library support/chart-scripts.md): a header naming its rows
# and columns, then one export default the shared runtime (host-runtime.js) runs in the page. Below: the header parse and the
# static checks, the same as the runtime's core (support/header-cases.json holds the cases both must pass), so a build
# needs no Node.

VIS_CONST = re.compile(r"^const\s+([A-Za-z_$][\w$]*)\s*=\s*(?=[\"'\[{\d-]|null\b)", re.A)
VIS_NUMBER = re.compile(r"^-?\d+(\.\d+)?([eE][-+]?\d+)?$", re.A)
VIS_SLOT = re.compile(r"^([a-z][a-z0-9-]*) \((text|number|figure), (one|one or more|optional|any)\)$")
VIS_ROW_LIMIT = 10000
VIS_FORMATS = '",", "$,", "$cents", "short", "$short", ",.2", "$short.1", ".1%", "month", "text", "{v} days", "+" before any'
VIS_KINDS = {"CT": "chart", "TB": "table", "HC": "tiles", "AN": "animation"}


def cell_value(s):
    """The row-value rule for a CSV cell: a number is a number, an empty cell None, any other text a string."""
    if s is None:
        return None
    t = str(s)
    if not t.strip():
        return None
    t2 = t.strip()
    if VIS_NUMBER.match(t2):
        return int(t2) if re.fullmatch(r"-?\d+", t2) else float(t2)
    return t


def _json_end(s: str) -> int:
    if s[:1] in ('"', "[", "{"):
        depth, q, i = 0, False, 0
        while i < len(s):
            ch = s[i]
            if q:
                if ch == "\\":
                    i += 1
                elif ch == '"':
                    q = False
                    if not depth:
                        return i + 1
                i += 1
                continue
            if ch == '"':
                q = True
            elif ch in "[{":
                depth += 1
            elif ch in "]}":
                depth -= 1
                if not depth:
                    return i + 1
            i += 1
        return -1
    m = re.match(r"(-?\d+(\.\d+)?([eE][-+]?\d+)?|null)\b", s, re.A)
    return len(m.group(0)) if m else -1


def vis_header(text) -> dict:
    """The header of a visual script: { file, from, data, recipe, loads, maps, manual, consts, files, columns, formats, lines,
    problems }, as host-runtime.js header() gives it."""
    lines = re.sub(r"\r\n?", "\n", "" if text is None else str(text)).split("\n")
    out = {"file": None, "from": None, "data": None, "recipe": None, "loads": [], "maps": [], "manual": [], "consts": {},
           "files": [], "columns": {}, "formats": {}, "lines": len(lines), "problems": []}
    bad = "its value is not JSON on one line (a \"string\", a [\"list\"], a {\"map\"}, a number or null)"

    def comment(c, i):
        if i == 0 and (m := re.match(r"(\S+ \S+), copied from the design library\b", c)):
            out["from"] = m.group(1)
        elif i == 0 and re.match(r"own\b", c):
            out["from"] = "own"
        elif m := re.match(r"data:\s*(.*)$", c):
            out["data"] = m.group(1).strip()
        elif m := re.match(r"recipe:\s*(.*)$", c):
            out["recipe"] = m.group(1).strip()
        elif m := re.match(r"loads:\s*(.*)$", c):
            out["loads"] += [x for x in re.split(r"\s+", m.group(1)) if x]
        elif m := re.match(r"maps:\s*(.*)$", c):
            out["maps"] += [x for x in re.split(r"\s+", m.group(1)) if x]
        elif m := re.match(r"MANUAL:\s*(.*)$", c):
            out["manual"].append({"line": i + 1, "text": m.group(1).strip()})

    for i, ln in enumerate(lines):
        t = ln.strip()
        if not t:
            continue
        if t.startswith("//"):
            comment(re.sub(r"^//\s?", "", t, count=1).strip(), i)
            continue
        m = VIS_CONST.match(t)
        if not m:
            out["lines"] = i
            break
        name, rest = m.group(1), t[m.end():]
        end = _json_end(rest)
        try:
            if end == -1:
                raise ValueError
            v = json.loads(rest[:end])
        except ValueError:
            out["problems"].append(f"line {i + 1}: const {name}: {bad}")
            continue
        tail = re.match(r"^\s*;?\s*(//(.*))?$", rest[end:])
        if not tail:
            out["problems"].append(f'line {i + 1}: const {name}: only ";" and a // comment may follow its value')
            continue
        if tail.group(2) is not None and (mc := re.match(r"^\s*MANUAL:\s*(.*)$", tail.group(2))):
            out["manual"].append({"line": i + 1, "text": mc.group(1).strip()})
        if name in out["consts"]:
            out["problems"].append(f"line {i + 1}: const {name} is written twice")
            continue
        out["consts"][name] = v
        if name == "file" or name.endswith("_file"):
            if not isinstance(v, str) or not v:
                out["problems"].append(f'const {name}: a source is a "string"')
            else:
                out["files"].append(v)
        elif name == "format" or name.endswith("_format"):
            if not isinstance(v, str) and not (isinstance(v, dict) and all(isinstance(x, str) for x in v.values())):
                out["problems"].append(f'const {name}: a number format is a "spec", or a {{"column": "spec"}} map')
            out["formats"][name] = v
        else:
            ok = v is None or isinstance(v, str) or (isinstance(v, list) and all(isinstance(x, str) for x in v))
            if not ok:
                out["problems"].append(f'const {name}: a column is a "name", a ["list", "of names"] or null')
            out["columns"][name] = v
    if isinstance(out["consts"].get("file"), str):
        out["file"] = out["consts"]["file"]
    elif "file" not in out["consts"]:
        out["problems"].append('no const file: the header names the rows the script reads (const file = "...";)')
    return out


def parse_note(line) -> list:
    out = []
    for s in [x.strip() for x in str(line or "").split(";") if x.strip()]:
        m = VIS_SLOT.match(s)
        out.append({"name": m.group(1), "kind": m.group(2), "count": m.group(3)} if m else {"bad": s})
    return out


def spec_ok(spec) -> bool:
    if not isinstance(spec, str):
        return False
    return bool(re.search(r"\{v(\.[0-3])?\}", spec)) or spec in ("month", "text") or bool(re.fullmatch(r"\+?((,|\$,|short|\$short)(\.[0-3])?|\$cents|\.[0-3]%)", spec, re.A))


def _comma(v) -> str:
    s = f"{abs(v):,.2f}".rstrip("0").rstrip(".")
    return ("-" if v < 0 and s.strip("0.,") else "") + s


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


VIS_FIGURE = re.compile(r"[$€£]\s?\d|\d(\.\d+)?\s?%|\b\d{1,3}(,\d{3})+\b|(?<![\w.,-])\d{2,}(\.\d+)?(?![\w.%,])", re.A)


def typed_figure(s: str):
    if spec_ok(s.strip()) or re.fullmatch(r"-?\d+(\.\d+)?(%|px|em|rem)", s.strip(), re.A):
        return None
    t = re.sub(r"var\(--[\w-]+\)", " ", s, flags=re.A)
    t = re.sub(r"\s(?!title|aria-label|alt)[\w-]+=\"[^\"]*\"", " ", t, flags=re.A)
    for m in VIS_FIGURE.finditer(t):
        x = m.group(0)
        if re.fullmatch(r"\d{4}", x) and 1900 <= int(x) <= 2099:
            continue
        return x
    return None


def _columns_of(rows) -> list:
    seen = []
    for r in (rows or [])[:200]:
        if isinstance(r, dict):
            seen += [k for k in r if k not in seen]
    return seen


def vis_lint(text: str, files: dict, opts: dict | None = None, hd: dict | None = None) -> list:
    """The static checks of a visual script (the runtime's lint): opts { note, words, basis, samples }."""
    opts, hd, files = opts or {}, hd or vis_header(text), files or {}
    c, src = list(hd["problems"]), hd["file"]
    rows, manual_on = files.get(src), set()
    lines = re.sub(r"\r\n?", "\n", str(text)).split("\n")
    for m in hd["manual"]:
        c.append(f"MANUAL: {m['text']} (line {m['line']})")
        k = re.match(r"^const\s+([\w$]+)", (lines[m["line"] - 1] if m["line"] - 1 < len(lines) else "").strip())
        if k:
            manual_on.add(k.group(1))
    for s in parse_note(hd["data"] or opts.get("note")):
        if "bad" in s:
            continue
        k = s["name"].replace("-", "_")
        if k not in hd["consts"]:
            c.append(f"slot {s['name']} has no const {k} in the header")
            continue
        v = hd["consts"][k]
        many, need = s["count"] in ("one or more", "any"), s["count"] in ("one", "one or more")
        if need and (v is None or (isinstance(v, list) and not v)):
            if k not in manual_on:
                c.append(f"{k} is null: give it a {'number' if s['kind'] == 'number' else 'text'} column of {src}")
            continue
        if v is not None and (not isinstance(v, list) if many else isinstance(v, list)):
            shape = 'a ["list"] of columns' if many else 'one "column"' if need else 'one "column" or null'
            c.append(f"const {k} must be {shape} ({s['name']} takes {s['count']})")
    if isinstance(rows, list) and rows:
        own, other = _columns_of(rows), []
        for f in hd["files"]:
            if f != src and isinstance(files.get(f), list):
                other += _columns_of(files[f])
        for k, v in hd["columns"].items():
            for col in ([] if v is None else v if isinstance(v, list) else [v]):
                if isinstance(col, str) and col not in own and col not in other:
                    c.append(f'column "{col}" is not in {src} (its columns: {", ".join(own)})')
        named = [x for v in hd["columns"].values() for x in ([] if v is None else v if isinstance(v, list) else [v])]
        for k, spec in hd["formats"].items():
            is_map = isinstance(spec, dict)
            if not isinstance(spec, str) and not is_map:
                continue
            slot = "value" if k == "format" else k[:-7]
            v = hd["columns"].get(slot)
            cols = [] if v is None else v if isinstance(v, list) else [v]
            # a map: each column its own spec; a column not in the map shows ","
            pairs = list(spec.items()) if is_map else [(col, spec) for col in cols]
            if is_map:
                c += [f'const {k} gives a format for "{col}", which no column const names' for col in spec if col not in named]
            elif not spec_ok(spec):
                c.append(f'const {k}: "{spec}" is not a number format ({VIS_FORMATS})')
                continue
            for col, s in pairs:
                who = f"const {k} for {col}" if is_map else f"const {k}"
                if not spec_ok(s):
                    c.append(f'{who}: "{s}" is not a number format ({VIS_FORMATS})')
                    continue
                vs = [r.get(col) for r in rows if isinstance(r, dict)]
                vs = [x for x in vs if isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)]
                if not vs:
                    continue
                top, p = max(abs(x) for x in vs), s.lstrip("+")
                if p.endswith("%") and top > 1.5:
                    c.append(f'{who} is "{s}" but {col} reaches {_comma(top)}: a % format shows a fraction (0.052 as 5.2%)')
                elif p.startswith("$") and 0 < top <= 1:
                    c.append(f'{who} is "{s}" but {col} holds fractions (up to {_comma(top)}): a $ format shows money')
                elif p == "month":
                    c.append(f'{who} is "month" but {col} holds numbers')
    body = "\n".join(lines[hd["lines"]:])
    body = re.sub(r"export\s+const\s+css\s*=\s*`[^`]*`", lambda m: re.sub(r"[^\n]", " ", m.group(0)), body)   # the css block holds no figures
    strs, said = strings_of(body, hd["lines"] + 1), set()
    for s in strs:
        f = typed_figure(s["text"])
        if f and f not in said:
            said.add(f)
            c.append(f'typed figure "{f}" in the script (line {s["line"]}): take it from a column')
    if src != "sample":
        words = [w for w in list(opts.get("words") or []) + list(opts.get("samples") or []) if w and len(str(w).strip()) >= 4]
        look = [(s["text"], f"line {s['line']}") for s in strs] + ([(str(opts["basis"]), "the basis line")] if opts.get("basis") else [])
        for t, where in look:
            t = re.sub(r"\s+", " ", t)
            for w in words:
                if str(w).lower() in t.lower() and ("w" + str(w)) not in said:
                    said.add("w" + str(w))
                    c.append(f'sample wording "{w}" left in ({where}): write your own')
    return c


def project_dir() -> Path:
    """Where a visual's data path is read from: the project folder, two above reports/<r>/; else this report's folder."""
    return ROOT.parent.parent if ROOT.parent.name.lower() == "reports" else ROOT


def frame_rows(df, name: str) -> list:
    if len(df) > VIS_ROW_LIMIT:
        raise Stop(f"{name} has {len(df):,} rows; a visual reads a prepared table: aggregate it in Python")
    cols = [str(c) for c in df.columns]
    return [{c: jsonable(v) for c, v in zip(cols, r)} for r in df.itertuples(index=False, name=None)]


def file_rows(src: str, where: str) -> list:
    """A data file a visual names, read as a deck reads it: CSV as text with the row-value rule, .parquet, .xlsx (first sheet),
    .json (a list of records)."""
    import pandas as pd
    p = Path(os.path.normpath(project_dir() / src))
    if not p.is_file():
        raise Stop(f"{where}: const file names {src}, which is not there (looked for {p}). A path is read from the project "
                   "folder; a bare name is a table the section's calculation returns")
    ext = p.suffix.lower()
    if ext == ".json":
        rows = json.loads(p.read_text(encoding="utf-8-sig"))
        if not isinstance(rows, list):
            raise Stop(f"{where}: {src} is not a list of records")
        if len(rows) > VIS_ROW_LIMIT:
            raise Stop(f"{src} has {len(rows):,} rows; a visual reads a prepared table: aggregate it in Python")
        return rows
    if ext == ".csv":
        df = pd.read_csv(p, dtype=str, keep_default_na=False)
        if len(df) > VIS_ROW_LIMIT:
            raise Stop(f"{src} has {len(df):,} rows; a visual reads a prepared table: aggregate it in Python")
        return [{str(c): cell_value(v) for c, v in zip(df.columns, r)} for r in df.itertuples(index=False, name=None)]
    if ext == ".parquet":
        return frame_rows(pd.read_parquet(p), src)
    if ext in (".xlsx", ".xls"):
        return frame_rows(pd.read_excel(p, sheet_name=0), src)
    raise Stop(f"{where}: {src}: a visual reads .csv, .parquet, .xlsx or .json")


def section_result(runner, sid: str, where: str, src: str) -> dict:
    """The calculation's result of the section a "<section id>::..." source names (its file id, or its name)."""
    rep = runner.rep
    ids = list(getattr(rep, "ALL_SECTIONS", {}) or rep.SECTION_IDS)
    name = SECTION_FILE_RE.match(sid).group(2) if SECTION_FILE_RE.match(sid) else sid
    if sid not in ids and name not in runner.analytics:
        raise Stop(f'{where}: "{src}" names the section {sid}, which is not there. Sections: {", ".join(rep.SECTION_IDS) or "none yet"}')
    return runner.run(name)


def source_rows(src: str, res, where: str, runner) -> list:
    """The rows of one source a visual's header names: "<section id>::metrics" (that section's metrics, one row),
    "<section id>::<table>", a data file (a path), or a bare name (a table this section's calculation returns)."""
    if "::" in src:
        sid, _, tab = src.partition("::")
        r = section_result(runner, sid.strip(), where, src)
        if tab == "metrics":
            return [{str(k): jsonable(v) for k, v in r["metrics"].items()}]
        if tab in r["tables"]:
            return frame_rows(r["tables"][tab], src)
        raise Stop(f'{where}: "{src}": {r["name"]}() returns the tables {", ".join(r["tables"]) or "none"}, and metrics '
                   f'("{sid}::metrics")')
    if re.search(r"\.\w+$", src):
        return file_rows(src, where)
    if res is None:
        raise Stop(f'{where}: a source is "<section id>::metrics", "<section id>::<table>" or a data file (data/<file>.csv), '
                   f'not "{src}"')
    if src in res["tables"]:
        return frame_rows(res["tables"][src], src)
    raise Stop(f"{where}: the source \"{src}\" is not a table {res['name']}() returns ({', '.join(res['tables']) or 'none'}); "
               "or name a data file (data/<file>.csv), \"<section id>::<table>\" or \"<section id>::metrics\"")


def visual_rows(hd: dict, res, where: str, runner=None) -> dict:
    """{source: rows} for every source the header names (source_rows)."""
    return {src: source_rows(src, res, where, runner) for src in hd["files"]}


def item_id_of(hd: dict) -> str:
    m = re.match(r"^([A-Z]{2}-\d{2,})\b", str(hd.get("from") or ""))
    return m.group(1) if m else ""


def is_chart_script(text: str, hd: dict) -> bool:
    """A chart box (.chart: a fixed height) or an HTML box (a table, hero cards: its own height)."""
    iid = item_id_of(hd)
    if iid[:2] in ("TB", "HC"):
        return False
    if iid[:2] == "CT":
        return True
    return "h.html`" not in "\n".join(re.sub(r"\r\n?", "\n", text).split("\n")[hd["lines"]:])


def script_tag_text(s: str) -> str:
    return re.sub(r"</(script)", r"<\\/\1", s, flags=re.I)


_SAMPLE_CACHE: dict = {}


def sample_words(rep) -> list:
    """support/wording.json "sample": the library's sample wording, flagged outside the library."""
    if "words" not in _SAMPLE_CACHE:
        words = ["Sample values", "What is measured, the period and the basis", "What is counted, the period and the basis",
                 "Heading: what", "Caption: the"]
        try:
            f = find_library(rep) / "support" / "wording.json"
            d = json.loads(f.read_text(encoding="utf-8"))
            words = [str(w) for w in d.get("sample") or []] or words
        except (Stop, OSError, ValueError, AttributeError):
            pass
        _SAMPLE_CACHE["words"] = words
    return _SAMPLE_CACHE["words"]


def _sample_rows(rows_by_spot, out: list):
    """The text of a library item's sample rows (labels, notes) into out."""
    for rows in (rows_by_spot or {}).values():
        if isinstance(rows, dict):
            rows = rows.get("sample")
        for r in rows if isinstance(rows, list) else []:
            for x in (r or {}).values():
                if isinstance(x, str) and len(x.strip()) >= 4 and re.search(r"[a-z]{2}", x, re.I) and x.strip() not in out:
                    out.append(x.strip())


def _sample_script(script: str, out: list):
    """An item's own sample words in a box script: a heading, a caption, an axis or panel name, and every run of five words or
    more in its text (a text box's sample sentences, cut at each tag and each ${...})."""
    body = "\n".join(script.split("\n")[vis_header(script)["lines"]:])
    found = []
    for rx in (r"<h[1-4][^>]*>([^<$]*)", r'class="cap"[^>]*>([^<$]*)', r'\b(?:name|text):\s*"([^"]*)"'):
        found += re.findall(rx, body)
    for s in strings_of(body):
        found += [x for x in re.split(r"<[^>]*>", s["text"]) if len(x.split()) >= 5]
    for t in found:
        t = re.sub(r"\s+", " ", html.unescape(t)).strip(" ;,:")
        if len(t) >= 4 and re.search(r"[a-z]{2}", t, re.I) and " " in t and t not in out:
            out.append(t)


def sample_texts(rep, iid: str) -> list:
    """The text of a library item's sample rows (labels, notes) and sample sentences: a copy still holding it is flagged."""
    if not iid:
        return []
    if iid not in _SAMPLE_CACHE:
        out = []
        try:
            lib = find_library(rep)
            folder = item_folder(lib, iid)
            if folder is not None:   # a folder item: its sample.json rows, and every box script in the folder
                sj = folder / "sample.json"
                _sample_rows((json.loads(sj.read_text(encoding="utf-8")).get("rows") if sj.is_file() else {}), out)
                for p in sorted(folder.glob("*.visual.js")):
                    _sample_script(p.read_text(encoding="utf-8"), out)
            else:
                f = next(iter(sorted((lib / "items").glob(f"*/{iid}-*.html"))), None)
                text = f.read_text(encoding="utf-8") if f else ""
                m = re.search(r'<script type="application/json" data-rows>([\s\S]*?)</script>', text)
                _sample_rows(json.loads(m.group(1)) if m else {}, out)
                for sm in re.finditer(r'<script type="text/x-visual">([\s\S]*?)</script>', text):
                    _sample_script(sm.group(1), out)
        except (Stop, OSError, ValueError, AttributeError):
            out = []
        _SAMPLE_CACHE[iid] = out
    return _SAMPLE_CACHE[iid]


def frame_samples(rep, lay: str, frame: str) -> list:
    """The layout's own sample words (its headings, captions, source lines) still in a section's frame file, word for word."""
    if not lay:
        return []
    key = "frame:" + lay
    if key not in _SAMPLE_CACHE:
        segs = []
        try:
            folder = item_folder(find_library(rep), lay)
            text = (folder / "layout.html").read_text(encoding="utf-8") if folder is not None and (folder / "layout.html").is_file() else ""
            text = re.sub(r"<(script|style)\b[\s\S]*?</\1>", " ", text, flags=re.I)
            segs = [re.sub(r"\s+", " ", html.unescape(x)).strip() for x in re.split(r"<[^>]*>", text)]
        except (Stop, OSError):
            pass
        _SAMPLE_CACHE[key] = [s for s in segs if len(s) >= 6 and re.search(r"[a-z]{2}", s, re.I) and " " in s]
    mine = {re.sub(r"\s+", " ", html.unescape(x)).strip() for x in re.split(r"<[^>]*>", frame)}
    return [s for s in dict.fromkeys(_SAMPLE_CACHE[key]) if s in mine]


def frame_html(sec: dict, frame: str, boxes: dict, where: str) -> str:
    """A section framed by a library layout (sections/sN_<name>.frame.html): its {{chart}}, {{chart-2}} ... places hold the
    section's visuals and {{bullets}} its bullets, filled in one pass. A box with no place in the frame stops the build."""
    places = PLACE_RE.findall(frame)
    for p in places:
        if p not in boxes and p != "bullets":
            raise Stop(f"{where}: sections/{sec['file'][:-3]}.frame.html has {{{{{p}}}}}, which the build does not fill "
                       "(chart, chart-2 ... and bullets)")
    lost = [s for s in boxes if s != "bullets" and boxes[s] and s not in places]
    if lost:
        raise Stop(f"{where}: sections/{sec['file'][:-3]}.frame.html has no {{{{{lost[0]}}}}} place; add one, or delete "
                   f"sections/{sec['file'][:-3]}.visual-{lost[0].split('-')[-1]}.js")
    return PLACE_RE.sub(lambda m: boxes.get(m.group(1), ""), frame)


# The run checks in Node (when node is on the path): host-runtime.js's core runs the script on its rows, as the page will.
NODE_RUN = r"""
const core = require(process.argv[1]); let s = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', d => { s += d; }).on('end', () => {
  const o = JSON.parse(s), t = core.tokens(o.theme);
  const out = o.jobs.map(j => { const r = core.run(j.text, j.files, t, {});
    return { error: r.error, checks: r.error ? [] : core.checks(r.out, (j.files || {})[r.header.file], r.header) }; });
  process.stdout.write(JSON.stringify(out));
});
"""
RUN_CHECKS = {"on": True}
OFFLINE = False   # set by main for commands that build: they read nothing from the design library


def node_checks(text: str, files: dict):
    """The run checks of one script in Node: a list, or None when Node or the runtime copy is not here."""
    node, rt = shutil.which("node"), ROOT / "host-runtime.js"
    if not RUN_CHECKS["on"] or not node or not rt.is_file():
        return None
    try:
        r = subprocess.run([node, "-e", NODE_RUN, str(rt)], input=json.dumps({"theme": page_theme(), "jobs": [
            {"text": text, "files": files}]}, ensure_ascii=False), capture_output=True, text=True, encoding="utf-8", timeout=120)
        o = json.loads(r.stdout)[0]
    except (OSError, ValueError, IndexError, subprocess.TimeoutExpired) as e:
        return [f"the run checks could not be made in Node ({type(e).__name__})"]
    return ([f"the script failed: {o['error']}"] if o.get("error") else []) + list(o.get("checks") or [])


# ------------------------------------------------------------------ the report

def kpis_html(kpis, filler: Filler, where: str, warns: list, text: list, values: list) -> str:
    """values: figures already shown in the answer; a section repeating one gets a check: line."""
    tiles = []
    for i, k in enumerate(kpis or []):
        if not isinstance(k, (list, tuple)) or len(k) not in (2, 3):
            raise Stop(f"{where}: kpi {i + 1} must be (\"Label\", \"{{metric}}\") or (label, value, note)")
        label = filler.fill(k[0], f"{where} kpi {i + 1}", warns, check=False)
        value = filler.fill(k[1], f"{where} kpi {i + 1}", warns)
        note = filler.fill(k[2], f"{where} kpi {i + 1}", warns) if len(k) == 3 and k[2] else ""
        if where != "ANSWER" and value in values:
            warns.append(f"{where} kpi {i + 1}: {value} repeats a figure in the answer")
        values.append(value)
        text.append(f"  [figure] {label}: {value}" + (f" ({note})" if note else ""))
        tiles.append(f'<div class="kpi"><div class="kpi-value">{html.escape(value)}</div>'
                     f'<div class="kpi-label">{html.escape(label)}</div>'
                     + (f'<div class="kpi-note">{rich(note)}</div>' if note else "") + "</div>")
    return f'<div class="kpis n{len(tiles)}">{"".join(tiles)}</div>' if tiles else ""


def bullets_html(bullets, filler: Filler, where: str, warns: list, text: list, cls: str = "", dev=None, ref=None) -> str:
    """dev, ref: dev mode only (marks and editing); ref names the file and variable the bullets were written in."""
    was_list = not isinstance(bullets, str)
    if isinstance(bullets, str):
        bullets = [bullets]
    lis, units = [], []
    if dev and ref:
        dev.list_check(ref, bullets if was_list else None)
    for i, b in enumerate(bullets or []):
        t = filler.fill(b, f"{where} bullet {i + 1}", warns, notes=True)
        text.append(f"  - {note_plain(t).replace('**', '')}")
        if dev and ref:
            attrs, inner = dev.py_unit(filler, str(b), ref, i, f"{ref['part']}.bullet-{i + 1}")
            units.append(attrs)
            lis.append(f"<li{attrs}>{inner}</li>")
        else:
            lis.append(f"<li>{rich(t)}</li>")
    if not lis:
        return ""
    lattrs = dev.list_attrs(ref, units) if dev and ref else ""
    return f'<ul class="bullets{cls}"{lattrs}>{"".join(lis)}</ul>'


OLD_FORM = {"chart": "CHART", "html": "HTML", "slots": "SLOTS", "use": "USE", "data": "DATA", "names": "NAMES",
            "format": "FORMAT", "scripts": "SCRIPTS", "frame_old": "FRAME"}


def old_form(sec: dict) -> list:
    """The old-form names a section file still defines (its visual written in Python: CHART, HTML, SLOTS ...)."""
    return [v for k, v in OLD_FORM.items() if k in sec]


WHEN_ATTR_RE = re.compile(r"\sdata-when(-[\w-]+)?=")


def visual_checks(v: dict, files: dict, rep, basis: str = "") -> list:
    """The static checks of one visual script, then its run checks in Node (when node is here), then its .visual.old.txt."""
    hd, text = v["header"], v["text"]
    checks = vis_lint(text, files, {"words": sample_words(rep), "basis": basis, "samples": sample_texts(rep, item_id_of(hd))}, hd)
    ran = node_checks(text, files)
    checks += [c for c in (ran or []) if c not in checks]
    old = ROOT / (v["file"][:-3] + ".old.txt")   # sections/sN.visual.js -> sections/sN.visual.old.txt
    if old.is_file():
        checks.append(f"{old.relative_to(ROOT).as_posix()}: the visual before conversion; redo any hand edits in {v['file']}, "
                      "then delete it")
    return checks


FRAME_SEL = re.compile(r'\[data-card-frame="([^"]+)"\]')
FRAME_JS = """// card frame: hero cards and tables are drawn in the browser, so each top-level .lib-card gets its frame name when it appears
(function () {
  function mark(box) {
    var name = box.getAttribute('data-frame-name');
    Array.prototype.forEach.call(box.querySelectorAll('.lib-card'), function (c) {
      if (!c.parentElement.closest('.lib-card') && c.getAttribute('data-card-frame') !== name) c.setAttribute('data-card-frame', name);
    });
  }
  function all() { Array.prototype.forEach.call(document.querySelectorAll('[data-frame-name]'), mark); }
  all();
  new MutationObserver(all).observe(document.body, { childList: true, subtree: true });
})();"""


def frame_files(rep) -> dict:
    """The card frames the map lists: { section id or "": (file name, frame name, css) }; a listed file that is missing stops."""
    out = {}
    pairs = ([("", rep.MAP["card_frame"])] if rep.MAP.get("card_frame") else []) + list((rep.MAP.get("card_frames") or {}).items())
    for sid, name in pairs:
        if name == "standard":   # "<section>": "standard": this card does not fit the frame, so it has the standard card
            continue
        f = ROOT / name
        if not f.is_file():
            raise Stop(f'{MAP_NAME} names {name} as a card frame, but {name} is missing. Put it back, or copy another: '
                       'python run.py card-frame <id>')
        css = f.read_text(encoding="utf-8")
        m = FRAME_SEL.search(css) or re.match(r"/\*\s*[A-Z]{2}-\d+\s+([\w-]+)", css)
        if not m:
            raise Stop(f'{name}: no frame name (its rules start [data-card-frame="<name>"])')
        out[sid] = (name, m.group(1), css)
    return out


def hero_frames(rep, iid: str) -> str:
    """The `frames:` line of a hero card's or table's header in the library ("any" when it has none or is not found)."""
    try:
        lib = find_library(rep, RUN_CHECKS.get("library"))
    except Stop:
        return "any"
    for f in sorted((lib / "items").glob(f"*/{iid}-*.html")):
        for ln in f.read_text(encoding="utf-8").splitlines()[:30]:
            if m := re.match(r"^frames:\s*(.*)$", ln):
                return m.group(1).strip() or "any"
    return "any"


def record_card_fits(rep) -> None:
    """After a hero card, table or card frame is added: each one whose item lists frames without the frame it would get is
    written as "<section>": "standard" under card_frames (with the warning, once); one that now fits loses that line."""
    mp = copy.deepcopy(rep.MAP)
    cf = mp.get("card_frames") or {}
    for sid in [s for s, v in cf.items() if v == "standard"]:
        del cf[sid]
    rep.MAP = mp
    got = frame_files(rep)
    for sid in rep.SECTION_IDS:
        iid = first_line_id(SECTIONS_DIR / f"{sid}.visual.js") if (SECTIONS_DIR / f"{sid}.visual.js").is_file() else ""
        pick = got.get(sid) or got.get("")
        if not iid or iid[:2] not in ("HC", "TB") or not pick:
            continue
        ok = hero_frames(rep, iid)
        if ok.lower() != "any" and pick[1] not in [x.strip() for x in re.split(r"[;,]", ok) if x.strip()]:
            cf[sid] = "standard"
            print(f"note: sections/{sid}.py: {iid} fits the frames {ok}, not {pick[1]}: the standard card is used for it")
    if cf:
        mp["card_frames"] = cf
    else:
        mp.pop("card_frames", None)
    write_map(mp)
    rep.MAP = mp


def card_frame_attr(rep, sec: dict, iid: str, warns: list) -> str:
    """data-frame-name for a section's visual box (the page's frame, or this section's own), else ''. The page script
    tags the top-level .lib-card boxes drawn inside it; a chart has none."""
    got = frame_files(rep)
    sid = sec["file"][:-3] if str(sec.get("file", "")).endswith(".py") else str(sec.get("file", ""))
    pick = got.get(sid) or got.get("")
    if not pick:
        return ""
    if (rep.MAP.get("card_frames") or {}).get(sid) == "standard":   # recorded when the card or the frame was added
        return ""
    return f' data-frame-name="{html.escape(pick[1], quote=True)}"'


def visual_box(v: dict, files: dict, motion: str = "", tag: str = "div", attrs: str = "", settings: str = "") -> str:
    """The box the page's runtime draws: the script and the rows of every source it names."""
    text, hd = v["text"], v["header"]
    chart = tag == "div" and is_chart_script(text, hd)
    rows = json.dumps(files, ensure_ascii=False).replace("</", "<\\/")
    return (f'<{tag}' + (' class="chart"' if chart else "") + " data-visual" + attrs
            + (f' data-motion="{html.escape(motion, quote=True)}"' if motion else "")
            + (f" data-motion-settings='{html.escape(settings, quote=False).replace(chr(39), '&#39;')}'" if motion and settings else "")
            + f'>\n<script type="text/x-visual">{script_tag_text(text)}</script>\n'
            + f'<script type="application/json" data-rows>{rows}</script>\n</{tag}>')


USED_MOTIONS: dict = {}   # motion names the page uses (their files are included once)


def visual_html(sec: dict, res: dict, filler, where: str, warns: list, said: list | None = None, dev_part: str = "",
                v: dict | None = None, with_basis: bool = True) -> str:
    """One visual of a section (its .visual.js, or v: a second box, .visual-2.js) and the rows of every source it names, in
    one box the page's runtime draws: <div data-item>...</div>, or '' for a section with no visual. Its checks go to warns
    and to sec["checks"]."""
    old = old_form(sec)
    if old:
        raise Stop(f"{where} is in the old form ({', '.join(old)}): a build reads the section's visual from "
                   f"sections/{sec['file'][:-3]}.visual.js. Convert it: python run.py convert")
    main = v is None
    v = sec.get("visual") if main else v
    if main:
        sec["checks"] = []
    if not v:
        return ""
    hd, vfile = v["header"], v["file"]
    rep = filler.runner.rep
    files = visual_rows(hd, res, vfile, filler.runner)
    basis = filler.fill(sec["basis"], f"{where} BASIS", warns) if (with_basis and sec.get("basis")) else ""
    if basis and said is not None:
        said.append((f"{where} BASIS", basis))
    iid = item_id_of(hd)
    checks = visual_checks(v, files, rep, basis)
    sec["checks"] = sec.get("checks", []) + checks
    warns += [c if c.startswith(("sections/", "texts/")) else f"{vfile}: {c}" for c in checks]
    motion = str(sec.get("motion") or "") if main else ""
    if motion and motion != "count-up":
        raise Stop(f"{where}: MOTION is \"count-up\" (the section's big figures count up when they come into view)")
    chart = is_chart_script(v["text"], hd)
    mkey = (sec["file"][:-3] if main else f"{sec['file'][:-3]}.visual-{(sec.get('visuals_more') or []).index(v) + 2}")
    mapped = (getattr(rep, "MOTIONS", None) or {}).get(mkey)
    mset = ""
    if mapped:   # the map's `motion` line wins over the section's MOTION
        motion, mset = mapped
        USED_MOTIONS.setdefault(motion, None)
    box = visual_box(v, files, motion, settings=mset)
    h = sec.get("height")
    style = f' style="--chart-height: {int(h)}px"' if h else ""
    kind = VIS_KINDS.get(iid[:2], "chart" if chart else "visual")
    part = f' data-dv-part="{dev_part}.{kind}"' if dev_part else ""
    bpart = f' data-dv-part="{dev_part}.basis"' if dev_part else ""
    key = str(sec.get("key") or "").strip() if main else ""
    fr = card_frame_attr(rep, sec, iid, warns) if main else ""
    return (f'<div data-item="{html.escape(iid or "own-" + res["name"])}"{style}{part}{fr}>\n{box}\n'
            + (key + "\n" if key else "")
            + (f'<p class="basis"{bpart}>{rich(basis)}</p>\n' if basis else "") + "</div>")


def build(rep, runner: Runner, dev=None):
    """The report page. dev: a Dev (dev mode): the page gets labels, marks and editing, is kept in dev.page and is
    never written; without it the page is written to <folder>.html exactly as before."""
    warns: list = []
    notes_load(warns)
    if dev:
        dev.read(NOTES_NAME)
    filler = Filler(runner)

    # answer (a report with no sections yet builds as a shell, so it can be looked at)
    ans = dict(rep.ANSWER)
    bad = set(ans) - {"headline", "basis", "bullets", "kpis"}
    if bad:
        raise Stop(f"report.py ANSWER: unknown keys {sorted(bad)}; allowed: headline, basis, bullets, kpis")
    if not rep.SECTIONS:
        warns.append("no sections yet: python run.py add-section NAME --use <id> ...")
    old = old_report_forms(rep)   # texts/*.html, report.py masthead settings, WHEN or data-when: convert first
    if old:
        raise Stop(f"this report has old-form pieces ({'; '.join(old[:4])}{' ...' if len(old) > 4 else ''}). "
                   "Convert them: python run.py convert")
    texts = load_texts(rep, warns)   # summaries and notes (texts/NAME.visual.js, placed by page-map.json)
    summary = next((t for t in texts if t["where"] == "masthead" and t["summary"]), None)
    for k, say in (("headline", "the answer in one sentence"),
                   ("basis", "which date, compared with what, what is excluded, data through when")):
        if not str(ans.get(k) or "").strip():
            ans[k] = f"({k} to write in report.py ANSWER)"
            if rep.SECTIONS and not summary:
                warns.append(f"report.py ANSWER: '{k}' is empty; write {say}")
    headline = filler.fill(ans["headline"], "ANSWER headline", warns)
    basis = filler.fill(ans["basis"], "ANSWER basis", warns)
    filler.answer = {"headline": headline, "basis": basis}
    said = [(f"{MAP_NAME} title", rep.TITLE), ("report.py ANSWER headline", headline), ("report.py ANSWER basis", basis)]
    shown, scratch = [], []
    if dev:
        dev.figs = []
        dev.cur_label = "A · answer"
    a_bul = bullets_html(ans.get("bullets"), filler, "ANSWER", warns, scratch, dev=dev,
                         ref={"file": "report.py", "var": "ANSWER", "key": "bullets", "part": "A", "max": 3} if dev else None)
    a_kpi = kpis_html(ans.get("kpis"), filler, "ANSWER", warns, scratch, shown)
    said += [(f"report.py ANSWER {'bullet' if s.startswith('  - ') else 'kpi'}", s.strip(" -")) for s in scratch]
    h_attrs, h_inner = "", rich(headline)
    if dev:
        h_attrs, h_inner = dev.py_unit(filler, str(ans["headline"]), {"file": "report.py", "var": "ANSWER", "key": "headline",
                                                                       "part": "A"}, None, "A.headline")
    a_host, a_pill = "", ""
    if dev:
        a_host, a_pill = " data-dv-host", dev.answer_pill()
    answer = (f'<section class="answer" data-label="The answer"{a_host}>{a_pill}<div class="label">The answer</div>'
              f'<p class="headline"{h_attrs}>{h_inner}</p><p class="basis">{rich(basis)}</p>'
              f'{a_bul}{a_kpi}</section>')

    # controls (controls/<kind>.js, placed by page-map.json): under the masthead or inside a section; each lists in
    # its own const shows what it shows and hides
    controls = load_controls(rep, warns)
    item_css, item_js, item_libs, item_maps = [], [], [], []
    for sec in rep.SECTIONS:   # an old-form section stops the build before anything is written
        if old_form(sec):
            raise Stop(f"sections/{sec['file']} is in the old form ({', '.join(old_form(sec))}): a build reads the section's "
                       f"visual from sections/{sec['file'][:-3]}.visual.js. Convert it: python run.py convert")
    said_note = copy_runtime(rep)
    if said_note:
        print(said_note, file=sys.stderr)
    for c in controls + texts:
        for part, store in ((c["css"], item_css), (c["js"], item_js)):
            for p in part:
                if p.strip() and p.strip() not in store:
                    store.append(p.strip())
    for c in controls:
        said.append((c.get("file") or f"controls/{c['name']}.html", plain_text(c.get("said") or c["html"])))
    if dev:
        for c in controls:
            c["html"] = dev.control_html(c)
    if texts:
        item_css.append(TEXT_CSS)
    top_texts = [t for t in texts if t["where"] == "masthead"]
    if summary:   # the summary takes the answer box's place: one answer per page, written in its script
        if any(str(rep.ANSWER.get(k) or "").strip() for k in ("headline", "bullets", "kpis")):
            warns.append(f"report.py ANSWER is not shown: texts/{summary['name']}.visual.js takes the answer box's place. "
                         "Write the answer in its script, or delete it from ANSWER")
        answer = (f'<section class="answer-summary" data-label="The answer">'
                  f'{text_box_html(summary, runner, warns, said, dev)}</section>')
    answer += "".join(f'<div class="text-item">{text_box_html(t, runner, warns, said, dev)}</div>'
                      for t in top_texts if t is not summary)

    # sections
    sec_cells, contents, method, exported = {}, [], [], []
    seen_q: dict = {}
    shown = 0   # numbers count only the sections that show a title
    for i, sec in enumerate(rep.SECTIONS, 1):
        res = runner.run(sec["analytic"])
        where = f"sections/{sec['file']}"
        if not str(sec.get("description") or "").strip():
            warns.append(f"{where}: no DESCRIPTION (8 to 10 words, shown by `python run.py list`)")
        for k, ln in enumerate((SECTIONS_DIR / sec["file"]).read_text(encoding="utf-8").splitlines(), 1):
            if "MANUAL" in ln or "TODO" in ln or '"(to fill)"' in ln:
                what = ln.split("#", 1)[1].strip() if "#" in ln else "a column still to make"
                warns.append(f"{where}:{k}: placeholder data, not filled yet: {what}")
        filler.own, filler.own_name = res["metrics"], f"analytic '{res['name']}'"
        title = filler.fill(sec.get("title") or "", f"{where} TITLE", warns)
        if not title:
            raise Stop(f"{where}: needs a TITLE (the finding, as a sentence)")
        if dev:
            dev.start_piece(sec)
            h2_attrs, h2_inner = dev.py_unit(filler, str(sec.get("title") or ""), {"file": where, "var": "TITLE", "key": None,
                                                                                   "part": dev.slabel(sec)}, None,
                                             f"{dev.slabel(sec)}.title")
        else:
            h2_attrs, h2_inner = "", rich(title)
        said.append((f"{where} TITLE", title))
        kpi = kpis_html(sec.get("kpis"), filler, where, warns, scratch, shown)
        layout = {"wide": "above"}.get(sec.get("layout"), sec.get("layout") or "side")
        framed = bool(str(sec.get("frame") or "").strip())   # a library layout round the visuals (its markup: the .frame.html)
        if not framed and layout not in LAYOUTS:
            raise Stop(f"{where}: LAYOUT is side (text, then the visual beside it), flip (visual left), above (visual above "
                       f"the text), below, or a library layout whose markup is in sections/{sec['file'][:-3]}.frame.html "
                       "(add-section --layout writes it)")
        sid = rep.SECTION_IDS[i - 1]
        if sid in rep.NO_TITLE:
            num = ""
        else:
            shown += 1
            num = f"{shown:02d}"
        in_t = [t for t in texts if t["where"] == "in" and t["section"] == sid]
        holder = next((t for t in in_t if t["beside"]), None)   # a note beside the chart (LY-15)
        if holder or framed:
            layout = "above"
        vis = visual_html(sec, res, filler, where, warns, said, dev.slabel(sec) if dev else "")
        more = {v2["spot"]: visual_html(sec, res, filler, where, warns, said, dev.slabel(sec) if dev else "", v=v2,
                                        with_basis=False) for v2 in sec.get("visuals_more") or []}
        said_bul = []
        bul = bullets_html(sec.get("bullets"), filler, where, warns, said_bul, " cols" if layout == "above" else "", dev=dev,
                           ref={"file": where, "var": "BULLETS", "key": None, "part": dev.slabel(sec), "max": 3} if dev else None)
        said += [(f"{where} bullet {k}", s.strip(" -")) for k, s in enumerate(said_bul, 1)]
        if not filler.refs(sec.get("title") or "") and not data_word(title, res):
            warns.append(thin_title(where, title, sec, res))
        hero = item_id_of((sec.get("visual") or {}).get("header") or {}).startswith("HC-")
        if vis and not bul and not in_t and not (hero and title):
            warns.append(f"thin section: {where} has a visual and no BULLETS. Add one to three lines saying what the "
                         f"reader should take from it, figures as placeholders: BULLETS = [\"{example_line(sec, res)}\"]")
        if holder and not vis:
            raise Stop(f"texts/{holder['name']}.visual.js is a note beside a chart ({holder['id']}), and {where} has no "
                       f"visual (.visual.js). Give the section a visual, or move the note: page-map.json, "
                       f"\"text: {holder['name']}\" after {sid} in `sections`, out of `inside`")
        note = text_box_html(holder, runner, warns, said, dev) if holder else ""
        if framed:
            fname = f"sections/{sec['file'][:-3]}.frame.html"
            left = frame_samples(rep, str(sec.get("layout") or ""), str(sec["frame"]))
            warns += [f"{fname}: sample wording \"{w}\" left in: write your own" for w in left]
            if left:
                sec.setdefault("checks", []).extend(f"{fname}: sample wording \"{w}\" left in" for w in left)
            held = "{{bullets}}" in sec["frame"]   # the frame holds the bullets itself: they leave the text column
            vis = frame_html(sec, sec["frame"], {"chart": vis, **more, "bullets": bul if held else ""}, where)
            if held:
                bul = ""
        else:
            vis += "".join(f"\n{more[k]}" for k in more)
        if holder:
            vis = f'<div class="vis-note"><div class="vis-note-chart">{vis}</div><div class="vis-note-text">{note}</div></div>'
        notes = "".join(f'<div class="text-item">{text_box_html(t, runner, warns, said, dev)}</div>' for t in in_t if t is not holder)
        bul += notes
        for part, store in ((sec.get("css"), item_css), (sec.get("script"), item_js)):
            if part and str(part).strip() not in store:
                store.append(str(part).strip())
        for v_ in ([sec["visual"]] if sec.get("visual") else []) + list(sec.get("visuals_more") or []):
            hd = v_["header"]
            libs = hd.get("loads") or []   # a freeform visual's drawing library (its // loads: line): loaded once by the page
            bad_u = [u for u in libs if not re.match(r"^https://[^\s\"'<>]+$", u)]
            if bad_u:
                raise Stop(f"{v_['file']}: // loads: lists script addresses (https://...), not {bad_u[0]}")
            item_libs += [u for u in libs if u not in item_libs]
            item_maps += [m for m in hd.get("maps") or [] if m not in item_maps]
        links = []
        for t in sec.get("export") or []:
            if t not in res["tables"]:
                raise Stop(f"{where}: EXPORT names '{t}', which {res['name']}() did not return")
            fn = f"{ROOT.name}_{t}.csv"
            if not dev:
                res["tables"][t].to_csv(ROOT / fn, index=False)
            exported.append(fn)
            links.append(f'<a href="{html.escape(fn)}">{html.escape(fn)}</a> ({len(res["tables"][t]):,} rows)')
        exp = f'<p class="export">Full list, saved beside this report: {"; ".join(links)}</p>' if links else ""
        if not (bul or vis or kpi):
            raise Stop(f"{where}: add bullets or a visual")
        parts = (f'<div class="text">{bul}</div>' if bul else "") + (f'<div class="visual" id="{sid}_visual">{vis}</div>' if vis else "")
        lay = layout if (bul and vis) else "one"
        label = str(sec.get("label") or "").strip()
        attrs = f' data-label="{html.escape(label, quote=True)}"' if label else ""
        own = [c["html"] for c in controls if c["where"] == rep.SECTION_IDS[i - 1]]
        ctl = f'<div class="sec-controls">{"".join(own)}</div>' if own else ""
        pill = ""
        if dev:
            attrs += " data-dv-host"
            pill = dev.section_pill(sec, res, rep, filler, where)
        sec_cells[sid] = (
            f'<section class="sec" id="{sid}" data-section="{sid}"{attrs}>{pill}<div class="sec-head"{" style=\"display:none\"" if sid in rep.NO_TITLE else ""}><span class="num">{num}</span>'
            f'<h2{h2_attrs}>{h2_inner}</h2></div>{ctl}<div class="sec-content" id="{sid}_body">{kpi}<div class="body lay-{lay}">{parts}</div>{exp}</div></section>')
        if sid not in rep.NO_TITLE:
            contents.append(f'<a href="#{sid}"><span class="num">{num}</span>{html.escape(title)}</a>')
        m = (f"<li><b>{num}</b> " if num else "<li>") + html.escape(res["question"]) + (
            f" <i>{html.escape(res['notes'])}</i>" if res["notes"] else "")
        method.append(m + "</li>")
        qsrc = (SECTIONS_DIR / sec["file"]).read_text(encoding="utf-8") if (SECTIONS_DIR / sec["file"]).is_file() else ""
        if "# reword: the question this section answers" in qsrc:
            warns.append(f"{where}: its question is still the generated one: write what this section answers on the "
                         "\"question\" line of its calculation, then delete the `# reword:` comment beside it (this check "
                         "looks for that comment)")
        if res["question"] in seen_q:
            warns.append(f"{where}: same question as {seen_q[res['question']]}: write each section's own")
        seen_q.setdefault(res["question"], where)
    filler.own, filler.own_name = {}, ""
    secs_html = layout_html(rep, texts, sec_cells, lambda t, cls: f'<div class="{cls}" data-section="{html.escape(t["name"], quote=True)}">'
                            f'{text_box_html(t, runner, warns, said, dev)}</div>', item_css)

    # footer
    srcs = "".join(f"<li><b>{html.escape(pretty(n))}</b>: "
                   + f"{u['rows']:,} rows"
                   + (f", {html.escape(u['note'])}" if u["note"] else "") + "</li>"
                   for n, u in runner.src.used.items()) or "<li>none read</li>"
    footer = ('<div class="foot-body"><h3>How this was made</h3><div class="foot-grid">'
              f'<div><h4>Data</h4><ul>{srcs}</ul></div>'
              f'<div><h4>What each section answers</h4><ul>{"".join(method)}</ul></div></div>'
              f'<p class="foot-line">Every figure and chart is drawn from the data when the report is built '
              f'({now()}).</p></div>')

    parts = page_files(rep)   # the map's theme, frame and masthead, and page/settings.css: a missing one stops here
    runtime = '<script id="host-runtime">\n' + script_tag_text((ROOT / "host-runtime.js").read_text(encoding="utf-8")) + "\n</script>"
    lib = ROOT / "echarts.min.js"
    lib_text = lib.read_text(encoding="utf-8") if lib.exists() else ""
    if lib_text and ECHARTS_VERSION not in lib_text[:4000] and f'"{ECHARTS_VERSION}"' not in lib_text:
        warns.append(f"echarts.min.js beside run.py is not ECharts {ECHARTS_VERSION}: replace it with {ECHARTS_CDN}")
    echarts = ("<script>" + lib_text.replace("</script", "<\\/script") + "</script>"
               if lib_text else f'<script src="{ECHARTS_CDN}"></script>')
    echarts += "".join(f'\n<script src="{html.escape(u, quote=True)}"></script>' for u in item_libs)
    # maps the visuals draw (their // maps: line; maps/<name>.js, copied by add-section): inlined once, before host-runtime
    for name in item_maps:
        if not (ROOT / "maps" / f"{name}.js").is_file():
            warns.append(f"a visual draws the map {name}; maps/{name}.js is not here: copy it from the library's support/maps/")
    echarts += "".join("\n<script>\n" + p.read_text(encoding="utf-8").replace("</script", "<\\/script") + "\n</script>"
                       for p in sorted((ROOT / "maps").glob("*.js")))
    frame = parts["frame"].read_text(encoding="utf-8")
    toc = (f'<nav class="contents"><div class="label">In this report</div>{"".join(contents)}</nav>'
           if len(contents) >= 3 and "data-nav" not in frame and not rep.MAP.get("tabs") else "")   # a side menu or tabs list them already
    mast, mast_css = masthead_fill(rep, runner, warns, said, dev)
    warns += control_checks(controls, rep, texts)
    warns += [f'{MAP_NAME} controls, the "{label}" control: warning: {s} is in none of its options, so it shows under every '
              f"option. Add it under `controls` in {MAP_NAME} to the options it belongs with"
              for label, left in unlisted_by_controls(rep, list(rep.SECTION_IDS)) for s in left]
    warns += [f"{NOTES_NAME} {c}: no piece shows this note: put [[{c}]] in a bullet or a text box, or delete it"
              for c in NOTES if c not in NOTES_USED]
    warns += wording_check(rep, said)
    top = [c["html"] for c in controls if c["where"] == "masthead"]
    item_js.append(PAGE_JS)
    nav_html = ""
    tabs = tab_entries(rep)
    if tabs:
        if "{{nav}}" not in frame:
            raise Stop(f'{MAP_NAME} has "tabs" but {parts["frame"].relative_to(ROOT).as_posix()} has no {{{{nav}}}} place. '
                       "Copy the frame that has it: python run.py shell SH-01")
        navf = ROOT / str(rep.MAP["nav"])   # page/nav.js: markup, styles and script in one file; older: page/nav.html, .css, .js
        nav_html, nav_css, nav_js = split_one_file(navf.read_text(encoding="utf-8")) if navf.suffix == ".js" else (None, None, None)
        if nav_html is None:
            nav_html = navf.with_suffix(".html").read_text(encoding="utf-8")
            nav_css = navf.with_suffix(".css").read_text(encoding="utf-8") if navf.with_suffix(".css").is_file() else ""
            nav_js = navf.with_suffix(".js").read_text(encoding="utf-8") if navf.with_suffix(".js").is_file() else ""
        if nav_css.strip():
            item_css.append(nav_css.strip())
        data = json.dumps([{"label": l, "sections": ids} for l, ids in tabs], ensure_ascii=False).replace("</", "<\\/")
        item_js.append(f"window.__tabs = {data};")
        if nav_js.strip():
            item_js.append(nav_js.strip())
        sits = str(rep.MAP.get("nav_sits") or "")
        if sits:
            frame = re.sub(r"<(\w+)\b([^>]*\bdata-shell=[^>]*)>", lambda mm: f'<{mm.group(1)}{mm.group(2)} data-nav-sits="{sits}">',
                           frame, count=1)
    body = fill_places(frame, {"masthead": mast, "controls": "\n".join(top), "nav": nav_html,
                               "sections": answer + toc + "\n".join(secs_html), "footer": footer}, f"page/{parts['frame'].name}")
    host_css, motion = host_assets(rep)
    motion += "".join("\n" + (ROOT / "motion" / f"{n}.js").read_text(encoding="utf-8").strip() for n in USED_MOTIONS)
    theme = parts["theme"]
    fonts = "\n".join(p.read_text(encoding="utf-8") for p in sorted(theme.parent.glob("*-fonts.css")))
    fonts_css = (ROOT / str(rep.MAP["fonts"])).read_text(encoding="utf-8") if rep.MAP.get("fonts") else ""
    frames_css = "\n".join(dict.fromkeys(c for _, _, c in frame_files(rep).values()))
    if frames_css and "data-frame-name=" in body:
        item_js.append(FRAME_JS)
    page = page_html(rep, parts, body, rep.TITLE, {
        "fonts": fonts_css, "frames": frames_css,
        "theme": theme.read_text(encoding="utf-8") + ("\n" + fonts if fonts else ""), "host": host_css, "masthead": mast_css,
        "frame": parts["frame"].with_suffix(".css").read_text(encoding="utf-8") if parts["frame"].with_suffix(".css").is_file() else "",
        "settings": parts["settings"].read_text(encoding="utf-8"), "items": "\n".join(item_css).replace("</", "<\\/")}, {
        "libs": echarts, "motion": motion, "runtime": runtime,
        "frame": (parts["frame"].with_suffix(".js").read_text(encoding="utf-8")
                  if parts["frame"].with_suffix(".js").is_file() else ""),
        "items": "".join("<script>\n" + j.replace("</script", "<\\/script") + "\n</script>\n" for j in item_js)})
    if dev:
        dev.page = dev.finish(page)
        return None, warns
    out = ROOT / f"{ROOT.name}.html"
    out.write_text(page, encoding="utf-8")
    return out, warns


def now() -> str:
    return dt.datetime.now().strftime("%Y-%m-%d %H:%M")


# ------------------------------------------------------------------ explore and main

def print_result(res: dict, rows: int = 3):
    import pandas as pd
    print(f"\n{res['name']}  ({res['where']})\n  {res['question']}")
    print("  metrics: " + (", ".join(f"{m}={(f'{v:,.0f}' if abs(v) >= 1000 else f'{v:.4g}') if isinstance(v, float) else v}"
                                     for m, v in res["metrics"].items()) or "none"))
    for t, df in res["tables"].items():
        print(f"  table {t} ({len(df):,} rows): {', '.join(map(str, df.columns))}")
        if rows:
            with pd.option_context("display.width", 160, "display.max_columns", 12):
                print("\n".join("    " + line for line in df.head(rows).to_string(index=False).splitlines()))
    if res["notes"]:
        print(f"  notes: {res['notes']}")


def export_data(runner: Runner, args: list, as_json: bool, out: str | None) -> int:
    """data NAME [TABLE]: one table (or 'metrics') as CSV or JSON, to stdout or --out. Nothing else saved."""
    m = SECTION_FILE_RE.match(args[0].removesuffix(".py")) if args else None
    known = args and (args[0] in runner.analytics or (m and m.group(2) in runner.analytics))
    if not known or len(args) > 2:
        print("Analytics and their tables (python run.py data NAME TABLE [--json] [--out FILE]):")
        print("\n".join(_analytic_line(runner, n, _live(runner.rep)) for n in runner.analytics))
        raise Stop(f"no analytic named '{args[0]}'" if args and not known else
                   "use: python run.py data NAME [TABLE] [--json] [--out FILE]")
    res = runner.run(args[0])
    name = args[1] if len(args) == 2 else None
    if out and out.lower().endswith(".xlsx"):   # a real workbook: the named table, or one sheet per table
        try:
            import openpyxl  # noqa: F401
        except ImportError:
            raise Stop("an .xlsx file needs openpyxl: python -m pip install openpyxl (or use --out FILE.csv)")
        import pandas as pd
        sheets = {"metrics": pd.DataFrame([{"metric": k, "value": jsonable(v)} for k, v in res["metrics"].items()])} \
            if name == "metrics" else {t: table_of(res, t, f"data {args[0]}") for t in ([name] if name else res["tables"])}
        if not sheets:
            raise Stop(f"{args[0]} returned no tables")
        Path(out).parent.mkdir(parents=True, exist_ok=True)
        with pd.ExcelWriter(out, engine="openpyxl") as xl:
            for t, df in sheets.items():
                df.to_excel(xl, sheet_name=re.sub(r"[\[\]:*?/\\]", "_", t)[:31], index=False)
        print(f"Wrote {out} (sheets: {', '.join(sheets)})", file=sys.stderr)
        return 0
    if name == "metrics":
        body = json.dumps(jsonable(res["metrics"]), indent=1) if as_json else \
            "metric,value\n" + "".join(f"{k},{jsonable(v)}\n" for k, v in res["metrics"].items())
    else:
        if name is None and len(res["tables"]) != 1:
            raise Stop(f"{args[0]} has tables: {', '.join(res['tables']) or 'none'} (and metrics). Name one")
        df = table_of(res, name, f"data {args[0]}")
        body = df.to_json(orient="records", date_format="iso", indent=1) if as_json else df.to_csv(index=False)
    if out:
        Path(out).write_text(body, encoding="utf-8", newline="")
        print(f"Wrote {out}", file=sys.stderr)
    else:
        sys.stdout.write(body)
    return 0


# ------------------------------------------------------------------ the design library

def find_library(rep, given: str | None = None) -> Path:
    """The design library, looked up at add time only: --library; design-library beside a .claude folder
    (searched up from this folder); the map's `Design library:` line; Toolkit Update/design-library; ~/design-library.
    Nothing is remembered in the project."""
    if OFFLINE:
        raise Stop("a build reads nothing from the design library")
    cands, ups = [], [ROOT, *ROOT.parents]
    if given:
        p = Path(given).expanduser()
        cands.append(p if p.is_absolute() else Path.cwd() / p)
    cands += [d / "design-library" for d in ups if (d / ".claude").is_dir()]
    for d in ups:
        md = d / "CLAUDE.md"
        if md.is_file():
            m = re.search(r"Design library:\**\s*`?([^`\n|]+?)`?\s*(?:\||$)", md.read_text(encoding="utf-8"), re.M)
            if m:
                p = Path(m.group(1).strip()).expanduser()
                cands.append(p if p.is_absolute() else d / p)
    cands += [d / "design-library" for d in ups] + [d / "Toolkit Update" / "design-library" for d in ups]
    cands.append(Path.home() / "design-library")
    for c in cands:
        c = Path(os.path.normpath(os.path.abspath(c)))      # no "../.." left: Windows limits path length
        if (c / "support" / "item.js").is_file():
            return c
    raise Stop("design library not found: pass --library <folder with support/item.js>")


def node_item(lib: Path, *args) -> str:
    node = shutil.which("node")
    if not node:
        raise Stop("this needs Node.js (node on the path) to read the design library. Building does not")
    r = subprocess.run([node, str(lib / "support" / "item.js"), *args], capture_output=True, text=True, encoding="utf-8", cwd=lib)
    if r.returncode:
        raise Stop("design library: " + (r.stderr.strip() or r.stdout.strip()).replace("STOP: ", ""))
    return r.stdout


# ------------------------------------------------------------------ helpers for the page's pieces

CONTROLS_DIR = ROOT / "controls"


def _all(n) -> list:
    out = []
    h_walk(n, lambda x, _: out.append(x))
    return out


MASTHEAD_SETTINGS = ("TITLE", "DESCRIPTION", "PREPARED_BY", "DATE", "PERIOD", "LOGO")   # the old form: now in page-map.json
MASTHEAD_FILE = "masthead.visual.js"


def _same(a: str, b: str) -> bool:
    norm = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower())  # noqa: E731
    return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio() >= 0.7


IMAGE_KINDS = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
               ".svg": "image/svg+xml"}


def logo_markup(v) -> str:
    """The old LOGO setting as the logo spot's typed markup: an .svg file's own <svg> (it follows the theme's colours),
    another image as <img src="<file beside the page>">, <svg> markup as is."""
    v = str(v or "").strip()
    if not v or v.startswith("<"):
        return v
    p = Path(v).expanduser()
    p = p if p.is_absolute() else ROOT / p
    if p.suffix.lower() == ".svg" and p.is_file():
        s = p.read_text(encoding="utf-8")
        return s[s.find("<svg"):].strip()
    return f'<img src="{html.escape(v, quote=True)}" alt="Logo">'


def inline_images(markup: str, warns: list) -> str:
    """Every <img src> naming a file beside the page, put in as a data: address, so the report stays one file."""
    import base64

    def one(m):
        src = html.unescape(m.group(2))
        if re.match(r"^(data:|https?:)", src, re.I):
            return m.group(0)
        p = Path(src).expanduser()
        p = p if p.is_absolute() else ROOT / p
        kind = IMAGE_KINDS.get(p.suffix.lower())
        if not p.is_file() or not kind:
            warns.append(f"masthead: the image {src} is not an image file beside the report (looked for {p})")
            return m.group(0)
        return f'{m.group(1)}data:{kind};base64,{base64.b64encode(p.read_bytes()).decode()}{m.group(3)}'
    return re.sub(r'(<img\b[^>]*?\bsrc=")([^"]*)(")', one, markup)


def _cols(a) -> dict:
    """--col / --slot SLOT=COLUMN[,COLUMN] pairs, in order."""
    out = {}
    for s in list(getattr(a, "col", None) or []) + list(getattr(a, "slot", None) or []):
        k, eq, v = str(s).partition("=")
        if not eq or not k.strip():
            raise Stop(f"--slot {s}: write SLOT=COLUMN")
        out[k.strip()] = v.strip()
    return out


def script_from_library(lib: Path, iid: str, src: str, rows: list | None, cols: dict, runner=None, spot: str = "",
                        extra: list | None = None) -> dict:
    """item.js script: the item's (or one of its boxes') script with its header filled: {script, manual, info, notes}."""
    import tempfile
    with tempfile.TemporaryDirectory(prefix="report-add-") as tmp:
        args = ["script", iid, "--file", src, "--json"] + (["--spot", spot] if spot else []) + list(extra or [])
        if rows is not None:
            data = Path(tmp) / "rows.json"
            data.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
            args += ["--data", str(data)]
        for k, v in cols.items():
            args += ["--col", f"{k}={v}"]
        return json.loads(node_item(lib, *args))


# ------------------------------------------------------------------ the page's files and the library's piece folders
# page/ holds this report's own copies: theme.css (+ theme-fonts.css and a font licence), frame.html, .css and .js,
# masthead.html and .css, masthead.visual.js (the period box), settings.css. page-map.json names theme, frame and masthead.
# `theme`, `shell` and `masthead` copy a library folder's files into page/ (the one before kept as <file>.old.txt); the
# build fills the frame's and the masthead's {{places}}. A control is controls/<name>.html, .css and .js.

PAGE_DIR = ROOT / "page"
PIECE_SKIP = ("item.md", "sample.json", "preview.html")   # what `item.js files` leaves out: a tool copies the rest
PLACE_RE = re.compile(r"\{\{([A-Za-z][\w-]*)\}\}")
PAGE_FILE_KEYS = (("theme", "page/theme.css", "theme TH-01"), ("frame", "page/frame.html", "shell SH-01"),
                  ("masthead", "page/masthead.html", "masthead MH-03"))


def item_folder(lib: Path, iid: str):
    """The library's folder for a folder item (themes, shells, mastheads, controls, slides, layouts, text boxes)."""
    hits = [p for p in sorted((lib / "items").glob(f"*/{iid}-*")) if p.is_dir()]
    return hits[0] if hits else None


def item_meta(folder: Path) -> dict:
    """item.md's `key: value` lines."""
    out = {}
    for ln in (folder / "item.md").read_text(encoding="utf-8").splitlines():
        m = re.match(r"^(\w+):\s*(.*)$", ln)
        if m:
            out[m.group(1)] = m.group(2).strip()
    return out


def piece_item(lib: Path, iid: str, kind: str):
    """(folder, item.md) of a folder item of that type, else a STOP."""
    folder = item_folder(lib, iid)
    if folder is None:
        raise Stop(f"{iid}: no folder item with that id in the design library (its support/index/ lists the ids)")
    meta = item_meta(folder)
    if meta.get("type") != kind:
        raise Stop(f"{iid} is a {meta.get('type')}, not a {kind}")
    return folder, meta


def piece_files(folder: Path) -> dict:
    """The files a tool copies: every file of the folder but item.md, sample.json and preview.html."""
    return {p.name: p for p in sorted(folder.iterdir()) if p.is_file() and p.name not in PIECE_SKIP}


def split_one_file(text: str):
    """A control's or nav's one file (controls/<kind>.js, page/nav.js): (html, css, script). html and css are the text inside
    its `export const html = `...`;` and `export const css = `...`;`; script is the rest, as the page runs it. html is None
    for an older file (the three-file form: <name>.html, .css, .js)."""
    text, out = text.replace("\r\n", "\n"), {}
    for part in ("html", "css"):
        m = re.search(r"^export const " + part + r" = `\n?([\s\S]*?)`;[ \t]*\n(?:[ \t]*\n)?", text, re.M)
        if m:
            out[part] = m.group(1)
            text = text[:m.start()] + text[m.end():]
    return out.get("html"), out.get("css", ""), text


def first_line_id(path: Path) -> str:
    """The library id named on line 1 of a copied file ("<!-- CL-05 dropdown, copied from ..."), else ""."""
    try:
        first = path.read_text(encoding="utf-8").split("\n", 1)[0]
    except OSError:
        return ""
    m = re.search(r"\b([A-Z]{2}-\d{2,})\b", first)
    return m.group(1) if m else ""


def set_const(text: str, name: str, value_js: str):
    """A script's `const NAME = ...;` line with a new value (its trailing comment kept) -> (text, found)."""
    m = re.search(rf"^(const\s+{re.escape(name)}\s*=\s*)(.*?)(;[ \t]*(?://.*)?)$", text, re.M)
    if not m:
        return text, False
    return text[:m.start(2)] + value_js + text[m.end(2):], True


def const_value(text: str, name: str):
    """(value, found) of a script's `const NAME = <JSON>;`; a value that is not JSON gives (None, True)."""
    m = re.search(rf"^const\s+{re.escape(name)}\s*=\s*", text, re.M)
    if not m or m.end() >= len(text) or text[m.end()] not in "{[":
        return None, bool(m)
    depth, quote, i = 0, "", m.end()
    for j in range(i, len(text)):
        c = text[j]
        if quote:
            if c == "\\":
                continue
            quote = "" if c == quote and text[j - 1] != "\\" else quote
        elif c in "\"'":
            quote = c
        elif c in "{[":
            depth += 1
        elif c in "}]":
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(text[i:j + 1]), True
                except ValueError:
                    return None, True
    return None, True


def guess_format(rows: list, col: str) -> str:
    vals = [r.get(col) for r in rows if isinstance(r, dict) and r.get(col) is not None]
    if vals and all(isinstance(v, str) and MONTH_RE.match(v) for v in vals):
        return "month"
    if vals and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in vals):
        return ","
    return "text"


def fill_visual(text: str, src: str, cols: dict, rows: list | None, where: str = ""):
    """A library box script (a folder item's .visual.js, whose file is "sample") with its header filled: const file, a const per
    slot given, each slot's format guessed from its column. A slot of its `// data:` line with no column is null. -> (text, info)."""
    info = []
    text, _ = set_const(text, "file", json.dumps(src))
    data = re.search(r"^// data: (.*)$", text, re.M)
    order = [x.split(" (")[0].strip() for x in data.group(1).split(";")] if data else []
    first = rows[0] if rows else {}
    for slot in order:
        if slot not in cols:
            text, found = set_const(text, slot, "null")
            if found:
                info.append(f"info: {slot}: no column given, so null (--slot {slot}=<column>)")
    for slot, col in cols.items():
        names = [c.strip() for c in str(col).split(",") if c.strip()]
        if rows:
            bad = [c for c in names if c not in first]
            if bad:
                raise Stop(f'{where}column "{bad[0]}" is not in {src} (its columns: {", ".join(map(str, first))})')
        m = re.search(rf"^const\s+{re.escape(slot)}\s*=\s*(\[)?", text, re.M)
        if not m or not names:
            info.append(f"note: the script has no slot {slot}: ignored")
            continue
        text, _ = set_const(text, slot, json.dumps(names) if m.group(1) else json.dumps(names[0]))
        fmt = json.dumps(guess_format(rows or [], names[0]))
        fname = "format" if slot == (order[0] if order else slot) else f"{slot}_format"
        text, _ = set_const(text, fname, fmt)
    return text, info


def put_page_file(dest: Path, text: str):
    """A file written into page/ (or controls/); the one before kept beside it as <file>.old.txt."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        dest.replace(dest.with_name(dest.name + ".old.txt"))
    dest.write_text(text, encoding="utf-8")


def install_piece(folder: Path, names: dict, said: list):
    """The folder's files into page/ under their page names; a page file the new item has no counterpart for is put aside."""
    for lname, pname in names.items():
        src, dest = folder / lname, PAGE_DIR / pname
        if src.is_file():
            put_page_file(dest, src.read_text(encoding="utf-8"))
            said.append(f"page/{pname}")
        elif dest.exists():
            dest.replace(dest.with_name(pname + ".old.txt"))
            said.append(f"page/{pname} put aside as {pname}.old.txt (this item has none)")


def set_map_line(rep, key: str, value: str):
    m = copy.deepcopy(rep.MAP)
    m[key] = value
    write_map(m)
    rep.MAP = m


def set_theme(rep, tid: str, given: str | None, no_fonts: bool = False) -> int:
    """theme TH-nn: the library theme's files (theme.css, and a theme with its own font: theme-fonts.css and its licence) into
    page/, the map's theme line written. The theme's `fonts:` line (item.md) names its paired font set: applied unless the map
    holds one the user chose (a set a theme applied is replaced), or no_fonts."""
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", tid or ""):
        raise Stop("use: python run.py theme TH-02 (themes: the library's support/index/themes.md)")
    folder, meta = piece_item(find_library(rep, given), tid, "theme")
    names = piece_files(folder)
    if "theme.css" not in names:
        raise Stop(f"{tid} has no theme.css")
    said = []
    for n, p in names.items():
        put_page_file(PAGE_DIR / n, p.read_text(encoding="utf-8"))
        said.append(f"page/{n}")
    for old in sorted(PAGE_DIR.glob("*-fonts.css")) + [p for p in sorted(PAGE_DIR.glob("*.txt")) if not p.name.endswith(".old.txt")]:
        if old.name not in names:   # an earlier theme's font and licence: this theme does not embed them
            if old.suffix == ".css":
                old.replace(old.with_name(old.name + ".old.txt"))
                said.append(f"page/{old.name} put aside as {old.name}.old.txt (this theme has no font file)")
            else:
                old.unlink()
                said.append(f"{old.name} removed (this theme does not embed that font)")
    set_map_line(rep, "theme", "page/theme.css")
    print(f"Theme {tid} ({meta.get('name')}): {', '.join(said)}. The map's theme line names page/theme.css. Next: python run.py report")
    pair = re.search(r"[A-Z]{2}-\d{2,}", meta.get("fonts", ""))
    if pair and not no_fonts:
        fid = pair.group(0)
        if "fonts" not in rep.MAP or rep.MAP.get("fonts_from") == "theme":
            set_fonts(rep, fid, given, from_theme=True, quiet=True)
            print(f"fonts: {fid} applied with this theme; `python run.py fonts <id>` to change, remove the `fonts` line to use the theme's own")
        else:
            print(f"fonts: this theme pairs with {fid}; kept the font set already chosen. `python run.py fonts {fid}` to switch")
    return 0


def set_fonts(rep, fid: str, given: str | None, from_theme: bool = False, quiet: bool = False) -> int:
    """fonts FS-nn: the library font set's fonts.css (and any licence file) into page/, the map's fonts line written."""
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", fid or ""):
        raise Stop("use: python run.py fonts FS-03 (font sets: the library's support/index/)")
    folder, meta = piece_item(find_library(rep, given), fid, "font-set")
    names = piece_files(folder)
    if "fonts.css" not in names:
        raise Stop(f"{fid} has no fonts.css")
    said = []
    for n, p in names.items():
        put_page_file(PAGE_DIR / ("fonts.css" if n == "fonts.css" else n), p.read_text(encoding="utf-8"))
        said.append(f"page/{n}")
    m = copy.deepcopy(rep.MAP)
    m["fonts"] = "page/fonts.css"
    if from_theme:
        m["fonts_from"] = "theme"
    else:
        m.pop("fonts_from", None)
    write_map(m)
    rep.MAP = m
    if not quiet:
        print(f"Fonts {fid} ({meta.get('name')}): {', '.join(said)}. The map's fonts line names page/fonts.css; it loads after the theme. Next: python run.py report")
    return 0


def set_card_frame(rep, cid: str, given: str | None, section: str | None) -> int:
    """card-frame CF-nn [--in SECTION]: frame.css into page/card-frame.css (or card-frame-<name>.css for one section), written
    in the map as card_frame (or under card_frames)."""
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", cid or ""):
        raise Stop("use: python run.py card-frame CF-04 [--in <section id>] (card frames: the library's support/index/)")
    folder, meta = piece_item(find_library(rep, given), cid, "card-frame")
    if "frame.css" not in piece_files(folder):
        raise Stop(f"{cid} has no frame.css")
    text = (folder / "frame.css").read_text(encoding="utf-8")
    m = FRAME_SEL.search(text)
    if not m:
        raise Stop(f'{cid}: frame.css has no [data-card-frame="<name>"] rule')
    if section:
        sid = next((i for i in rep.SECTION_IDS if section in (i, i.split("_", 1)[-1]) or i.startswith(section + "_")), None)
        if sid is None:
            raise Stop(f"--in {section}: not a section of page-map.json ({', '.join(rep.SECTION_IDS)})")
        dest = f"page/card-frame-{m.group(1)}.css"
        put_page_file(ROOT / dest, text)
        mp = copy.deepcopy(rep.MAP)
        mp.setdefault("card_frames", {})[sid] = dest
        write_map(mp)
        rep.MAP = mp
        print(f"Card frame {cid} ({meta.get('name')}): {dest}. The map's card_frames line for {sid} names it. Next: python run.py report")
        record_card_fits(rep)
        return 0
    else:
        put_page_file(PAGE_DIR / "card-frame.css", text)
        set_map_line(rep, "card_frame", "page/card-frame.css")
        print(f"Card frame {cid} ({meta.get('name')}): page/card-frame.css. The map's card_frame line names it. Next: python run.py report")
    record_card_fits(rep)
    return 0


RETIRED = {"SH-02": "tabs and a side rail are `tabs` in page-map.json plus python run.py nav NV-01 (across the top) or NV-02 (down the side)",
           "SH-03": "tabs and a side rail are `tabs` in page-map.json plus python run.py nav NV-01 (across the top) or NV-02 (down the side)",
           **{f"LY-0{n}": "layouts round a visual are gone: add the visual (add-section --use ID) and a text box (add-text --use LY-10..LY-15)" for n in (2, 3, 4, 5)},
           **{f"TB-{n}": "pick another table: see the library's tables index" for n in (10, 16)},
           **{f"AN-0{n}": "a motion goes on an existing chart: python run.py motion MO-nn --on SECTION" for n in (1, 2, 6, 9)}}


def retired_stop(iid: str) -> None:
    if (iid or "").upper() in RETIRED:
        raise Stop(f"{iid.upper()} is retired: {RETIRED[iid.upper()]}")


def set_shell(rep, sid: str, given: str | None) -> int:
    """shell SH-nn: the library shell's frame.html, .css and .js into page/, the map's frame line written."""
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", sid or ""):
        raise Stop("use: python run.py shell SH-01 (the only shell)")
    retired_stop(sid)
    folder, meta = piece_item(find_library(rep, given), sid, "shell")
    if not (folder / "frame.html").is_file():
        raise Stop(f"{sid} has no frame.html")
    said = []
    install_piece(folder, {"frame.html": "frame.html", "frame.css": "frame.css", "frame.js": "frame.js"}, said)
    set_map_line(rep, "frame", "page/frame.html")
    print(f"Shell {sid} ({meta.get('name')}): {', '.join(said)}. The map's frame line names page/frame.html. The build fills its "
          "places: " + ", ".join(sorted(set(PLACE_RE.findall((PAGE_DIR / 'frame.html').read_text(encoding='utf-8'))))) + ".")
    if "data-nav" in (PAGE_DIR / "frame.html").read_text(encoding="utf-8"):
        print("  Its nav lists \"The answer\", then each section by its LABEL (in its file), else its title.")
    print("Next: python run.py report")
    return 0


def tab_entries(rep) -> list:
    """The map's tabs, checked: [(label, [page ids])]. A text entry ("text: name") is the text box's element id."""
    m = rep.MAP
    tabs = m.get("tabs") or []
    if not tabs:
        return []
    if not str(m.get("nav") or "").strip():
        raise Stop(f'{MAP_NAME} has "tabs" but no "nav" line: copy a nav (tabs across the top, or a rail down the side): '
                   "python run.py nav NV-01 (or NV-02)")
    if not (ROOT / str(m["nav"])).is_file():
        raise Stop(f'{MAP_NAME} names {m["nav"]} as the nav, but it is missing. Put it back, or copy one: python run.py nav NV-01')
    listed = [e.strip() for e in flatten_sections(m["sections"])]
    seen, out = {}, []
    for t in tabs:
        ids = []
        for e in flatten_sections(t["sections"], f'tab "{t["label"]}"'):
            e = str(e).strip()
            if e not in listed:
                raise Stop(f'{MAP_NAME} tab "{t["label"]}": {e} is not in `sections`')
            if e in seen:
                raise Stop(f'{MAP_NAME}: {e} is in two tabs ("{seen[e]}" and "{t["label"]}"): keep one')
            seen[e] = t["label"]
            n = entry_text(e)
            ids.append(n if n is not None else e)
        out.append((str(t["label"]), ids))
    return out


def set_nav(rep, nid: str, given: str | None) -> int:
    """nav NV-nn: the library nav's nav.js (markup, styles and script in one file) into page/; the map's nav and nav_sits
    lines written. An older page/nav.html and .css are put aside as *.old.txt."""
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", nid or ""):
        raise Stop("use: python run.py nav NV-01 (tabs across the top) or NV-02 (a rail down the side)")
    folder, meta = piece_item(find_library(rep, given), nid, "nav")
    if not (folder / "nav.js").is_file():
        raise Stop(f"{nid} has no nav.js")
    said = []
    install_piece(folder, {"nav.js": "nav.js", "nav.html": "nav.html", "nav.css": "nav.css"}, said)
    m = copy.deepcopy(rep.MAP)
    m["nav"] = "page/nav.js"
    m["nav_sits"] = meta.get("sits") or "top"
    write_map(m)
    rep.MAP = m
    print(f"Nav {nid} ({meta.get('name')}): {', '.join(said)}. The map's nav line names page/nav.js (sits: {m['nav_sits']}). "
          'Its tabs come from the map\'s "tabs" line.')
    frame = ROOT / str(m.get("frame") or "")
    if not frame.is_file() or "{{nav}}" not in frame.read_text(encoding="utf-8"):
        print("  This report's frame has no {{nav}} place, so the nav will not show. Copy the frame that has it: python run.py shell SH-01")
    print("Next: python run.py report" if m.get("tabs") else "Next: add \"tabs\" to page-map.json, then python run.py report")
    return 0


def set_masthead(rep, mid: str, a) -> int:
    """masthead MH-nn [--file SRC --col value=COL]: the library masthead's masthead.html and .css into page/, the map's masthead
    line written; with --file its period box reads that source (page/masthead.visual.js, from the item's period.visual.js)."""
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", mid or ""):
        raise Stop("use: python run.py masthead MH-03 [--file SRC --col value=COLUMN] (mastheads: the library's "
                   "support/index/mastheads.md)")
    lib = find_library(rep, a.library)
    folder, meta = piece_item(lib, mid, "masthead")
    names = piece_files(folder)
    if "masthead.html" not in names:
        raise Stop(f"{mid} has no masthead.html")
    box, said, info = None, [], []
    if a.file:
        if "period.visual.js" not in names:
            raise Stop(f"{mid} has no period box, so it cannot read a source. Leave out --file")
        runner = Runner(rep, load_sections(rep), False)
        rows = source_rows(a.file, None, "--file", runner)
        box, info = fill_visual(names["period.visual.js"].read_text(encoding="utf-8"), a.file, _cols(a), rows)
    install_piece(folder, {"masthead.html": "masthead.html", "masthead.css": "masthead.css"}, said)
    if box is not None:
        put_page_file(PAGE_DIR / MASTHEAD_BOX, box.rstrip("\n") + "\n")
        said.append(f"page/{MASTHEAD_BOX}")
    spots = sorted(n[:-len(".visual.js")] for n in names if n.endswith(".visual.js") and n != "period.visual.js")
    manual = []
    for spot in spots:   # every other box of the item: page/masthead.<spot>.visual.js, its header still "sample"
        put_page_file(PAGE_DIR / f"masthead.{spot}.visual.js", names[f"{spot}.visual.js"].read_text(encoding="utf-8").rstrip("\n") + "\n")
        said.append(f"page/masthead.{spot}.visual.js")
        manual.append(f"MANUAL: page/masthead.{spot}.visual.js: point its header (const file, its columns) at this report's data, "
                      f'e.g. "<section id>::metrics" or a table')
    for old in sorted(PAGE_DIR.glob("masthead.*.visual.js")):   # a box of the masthead before that this one has no place for
        if old.name.split(".")[1] not in spots:
            old.replace(old.with_name(old.name + ".old.txt"))
            said.append(f"page/{old.name} put aside as {old.name}.old.txt (this item has none)")
    set_map_line(rep, "masthead", "page/masthead.html")
    places = sorted(set(PLACE_RE.findall((PAGE_DIR / "masthead.html").read_text(encoding="utf-8"))))
    print(f"Masthead {mid} ({meta.get('name')}): {', '.join(said)}. The map's masthead line names page/masthead.html. "
          f"Its words are in page-map.json ({', '.join(p for p in places if p != 'period' and p not in spots)}), filled at every build.")
    if "period" in places and not (PAGE_DIR / MASTHEAD_BOX).is_file():
        print(f"  Its period place has no box yet: python run.py masthead {mid} --file <source> --col value=<column>")
    for ln in info + manual:
        print(ln)
    print("Next: python run.py report")
    return 0


MASTHEAD_BOX = "masthead.visual.js"


def masthead_fill(rep, runner, warns: list, said: list, dev=None) -> tuple:
    """(the masthead's markup with every {{place}} filled from the map and its period box, its css) for the build."""
    m, f = rep.MAP, ROOT / str(rep.MAP.get("masthead") or "")
    tpl = f.read_text(encoding="utf-8")
    css_f = f.with_suffix(".css")
    vals = {}
    for key in ("title", "description", "prepared_by", "date"):
        raw = str(m.get(key) or "").strip()
        v = html.escape(raw)
        if dev and raw:   # dev mode: a click on the word edits it, saved into page-map.json
            v = f"<span{dev.map_unit(key, raw)}>{v}</span>"
        vals[key] = v
    vals["logo"] = logo_markup(str(m.get("logo") or "").strip())
    box = ""
    bf = PAGE_DIR / MASTHEAD_BOX
    if bf.is_file():
        text = bf.read_text(encoding="utf-8")
        v = {"file": f"page/{MASTHEAD_BOX}", "text": text, "header": vis_header(text)}
        files = visual_rows(v["header"], None, v["file"], runner)
        warns += [f"page/{MASTHEAD_BOX}: {c}" for c in visual_checks(v, files, rep)]
        box = visual_box(v, files, tag="span")
    vals["period"] = box
    for p in sorted(set(PLACE_RE.findall(tpl)) - set(vals)):   # another box of the masthead: page/masthead.<spot>.visual.js
        sf = PAGE_DIR / f"masthead.{p}.visual.js"
        if not sf.is_file():
            continue   # fill_places stops and names it
        text = sf.read_text(encoding="utf-8")
        v = {"file": f"page/{sf.name}", "text": text, "header": vis_header(text)}
        files = visual_rows(v["header"], None, v["file"], runner)
        warns += [f"page/{sf.name}: {c}" for c in visual_checks(v, files, rep)]
        vals[p] = (f'<div data-item="{html.escape(item_id_of(v["header"]) or "masthead-" + p)}">\n'
                   + visual_box(v, files) + "\n</div>")   # the wrap the page's chart and card styles hang on
    out = fill_places(tpl, vals, f"page/{f.name}")
    out = inline_images(out, warns)
    said.append(("masthead", plain_text(out)))
    return out, (css_f.read_text(encoding="utf-8") if css_f.is_file() else "")


def fill_places(tpl: str, values: dict, where: str) -> str:
    """A copied file's {{places}} filled in one pass (what is put in is never read again). An empty place takes out the element
    that holds only it, so nothing is left behind; a place with nothing to fill it stops the build and is named."""
    for p in PLACE_RE.findall(tpl):
        if p not in values:
            raise Stop(f"{where}: {{{{{p}}}}} has nothing to fill it (the build fills: {', '.join(values)})")
    for p, v in values.items():
        if not v:
            tpl = re.sub(r"<(\w+)\b[^>]*>\s*\{\{" + re.escape(p) + r"\}\}\s*</\1>[ \t]*\n?", "", tpl)
    return PLACE_RE.sub(lambda m: values[m.group(1)], tpl)


def page_files(rep) -> dict:
    """The report's own copies the map names (theme, frame, masthead) and settings.css, each checked to be there."""
    out = {}
    for key, default, cmd in PAGE_FILE_KEYS:
        name = str(rep.MAP.get(key) or "")
        if not name:
            raise Stop(f'{MAP_NAME} has no "{key}" line. Copy one from the library: python run.py {cmd.split()[0]} {cmd.split()[1]}')
        if not (ROOT / name).is_file():
            raise Stop(f'{MAP_NAME} names {name} as the {key}, but {name} is missing. Put it back, or copy another: '
                       f'python run.py {cmd.split()[0]} <id>')
        out[key] = ROOT / name
    name = str(rep.MAP.get("fonts") or "")
    if name and not (ROOT / name).is_file():
        raise Stop(f'{MAP_NAME} names {name} as the fonts, but {name} is missing. Put it back, or copy another: python run.py fonts <id>')
    if not (PAGE_DIR / "settings.css").is_file():
        raise Stop("page/settings.css is missing: spacing, widths and the report's own look. Copy it from the skill's template/")
    out["settings"] = PAGE_DIR / "settings.css"
    return out


def host_assets(rep) -> tuple:
    """(host.css, host-motion.js): this report's own copies beside run.py. Nothing is read from the library."""
    return ((ROOT / "host.css").read_text(encoding="utf-8").strip(), (ROOT / "host-motion.js").read_text(encoding="utf-8").strip())


def page_theme() -> dict:
    """The theme in page/ as host-runtime.js tokens() takes it: { css: { "--blue": "#..." }, series: ["--blue", ...] }."""
    try:
        text = (PAGE_DIR / "theme.css").read_text(encoding="utf-8")
    except OSError:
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


SHARED_FILES = ("host-runtime.js", "host.css", "host-motion.js")


def _library_quiet(rep):
    """The library folder, or None; ignores the build's no-library rule (used only by the copy commands)."""
    global OFFLINE
    old, OFFLINE = OFFLINE, False
    try:
        return find_library(rep, RUN_CHECKS.get("library"))
    except Stop:
        return None
    finally:
        OFFLINE = old


def copy_runtime(rep) -> str:
    """Every build: the report's own shared files only. A file missing (a report made before they were copied) is copied from
    the library once, with one line saying so; no library then: the build stops and names the files."""
    missing = [n for n in SHARED_FILES if not (ROOT / n).is_file()]
    if not missing:
        return ""
    lib = _library_quiet(rep)
    if lib is None or any(not (lib / "support" / n).is_file() for n in missing):
        raise Stop(f"this report needs its own copy of {', '.join(missing)} beside run.py, and the design library is not found to copy "
                   "them from: give it once with python run.py report --library <folder with support/item.js>")
    for n in missing:
        shutil.copyfile(lib / "support" / n, ROOT / n)
    return f"note: copied {', '.join(missing)} from the design library once; later builds use these copies (python run.py update-library to refresh)"


def _size_hash(f: Path) -> str:
    b = f.read_bytes()
    return f"{len(b)} bytes, {hashlib.sha1(b).hexdigest()[:8]}"


def update_library(rep) -> int:
    lib = _library_quiet(rep)
    if lib is None:
        raise Stop("design library not found: pass --library <folder with support/item.js>")
    for n in SHARED_FILES:
        src, dst = lib / "support" / n, ROOT / n
        if not src.is_file():
            raise Stop(f"{n} is not in the library's support/")
        if dst.is_file() and dst.read_bytes() == src.read_bytes():
            print(f"{n}: unchanged")
            continue
        old = _size_hash(dst) if dst.is_file() else "none"
        shutil.copyfile(src, dst)
        print(f"{n}: updated ({old} -> {_size_hash(dst)})")
    return 0


def shared_older_note(rep) -> None:
    """After an add from the library: one line when any shared file here differs from the library's. Nothing is refreshed."""
    lib = _library_quiet(rep)
    if lib is None:
        return
    for n in SHARED_FILES:
        s, d = lib / "support" / n, ROOT / n
        if s.is_file() and d.is_file() and s.read_bytes() != d.read_bytes():
            print("note: this report's shared files (host-runtime.js, host.css, host-motion.js) are older than the library's; "
                  "if the new piece does not draw right, run python run.py update-library")
            return


PAGE_JS = r"""/* The page frame, written by run.py: a tabbed page prints (and screenshots) every section, its charts drawn at their size;
   a control that hid or showed something (item:layout) redraws the charts to their new width (a row's entries fill it). */
(function () {
  document.addEventListener('item:layout', function () { if (window.ItemHost && window.ItemHost.resize) window.ItemHost.resize(); });
  if (!document.querySelector('[data-shell="tabs"]')) return;
  var all = function (on) { document.documentElement.classList.toggle('all-tabs', on); if (window.ItemHost) window.ItemHost.draw(); };
  window.addEventListener('beforeprint', function () { all(true); });
  window.addEventListener('afterprint', function () { all(false); });
})();"""

HEAD_JS = """  /* script errors, reported by `python run.py shot`; #shot shows every animation's end state */
  window.addEventListener('error', function (e) { var r = document.documentElement;
    r.setAttribute('data-errors', (r.getAttribute('data-errors') || '') + (e.message || 'error') + ' | '); });
  if (location.hash === '#shot' || /[?&]shot/.test(location.search)) document.documentElement.classList.add('is-export');
"""
HEIGHT_JS = """/* the page's height, for `python run.py shot` */
(function () {
  function mark() { document.documentElement.setAttribute('data-height', Math.ceil(document.body.getBoundingClientRect().height)); }
  window.addEventListener('load', mark);
  window.addEventListener('item:draw', function () { setTimeout(mark, 0); });
})();"""
# Layout faults, for `python run.py shot`: written on each visual box as data-faults (one line each) after it draws. The same
# measures as the plain dashboard's fit.js, carried here so the report needs nothing outside itself. A box not on screen (a
# hidden tab, a section a control hid) measures zero wide and is not measured.
LAYOUT_JS = r"""/* layout faults, for `python run.py shot`: a table or tiles wider than their column, chart text cut off at its box's edge,
   chart texts overlapping; on each visual box as data-faults */
(function () {
  function squash(t) { return String(t).replace(/\s+/g, ''); }
  function list(v) { return [].concat(v == null ? [] : v).filter(function (a) { return a && typeof a === 'object'; }); }
  function short(t) { return t.length > 40 ? t.slice(0, 40) + '...' : t; }
  function up4(n) { return Math.ceil(n / 4) * 4; }
  function catText(a, d, i) {
    var v = d && typeof d === 'object' ? d.value : d, f = a.axisLabel && a.axisLabel.formatter;
    try { if (typeof f === 'function') return String(f(v, i)); if (typeof f === 'string') return f.replace(/\{value\}/g, v); } catch (e) { /* the raw value */ }
    return String(v);
  }
  /* the chart's own texts, to name what is cut off or overlapping: axis names, category labels, legend entries */
  function parts(o) {
    var names = [], cats = [], legend = {};
    ['xAxis', 'yAxis'].forEach(function (key) {
      list(o[key]).forEach(function (a) {
        var axis = key === 'xAxis' ? 'x' : 'y';
        if (a.show === false) return;
        if (typeof a.name === 'string' && a.name.trim()) names.push({ text: squash(a.name), axis: axis });
        if (a.type === 'category' && !(a.axisLabel && a.axisLabel.show === false) && Array.isArray(a.data))
          a.data.forEach(function (d, j) { cats.push({ text: squash(catText(a, d, j)), axis: axis }); });
      });
    });
    if (list(o.legend).some(function (l) { return l.show !== false; }))
      list(o.series).forEach(function (s) { legend[squash(s.name == null ? '' : s.name)] = 1; });
    return { names: names, cats: cats, legend: legend };
  }
  function whatIs(t, p) {
    var x = squash(t), i;
    for (i = 0; i < p.cats.length; i++) if (p.cats[i].text === x) return { kind: 'category', axis: p.cats[i].axis };
    for (i = 0; i < p.names.length; i++) if (p.names[i].text === x || (x.length >= 5 && p.names[i].text.indexOf(x) >= 0)) return { kind: 'name', axis: p.names[i].axis };
    if (p.legend[x]) return { kind: 'legend' };
    if (x.length >= 4) for (i = 0; i < p.cats.length; i++) if (p.cats[i].text.indexOf(x) >= 0) return { kind: 'category', axis: p.cats[i].axis };
    return { kind: 'label' };
  }
  function named(x) {
    var w = { name: 'the ' + x.is.axis + '-axis name', category: 'the ' + x.is.axis + '-axis label', legend: 'the legend entry', label: 'the label' }[x.is.kind];
    return w + ' "' + short(x.t) + '"';
  }
  /* the margin a grid side has now, in px, when the chart has one grid */
  function gridSide(o, side, r) {
    var g = list(o.grid), size = side === 'left' || side === 'right' ? r.width : r.height, v = g.length === 1 ? g[0][side] : null;
    if (typeof v === 'number') return v;
    if (typeof v === 'string' && /%$/.test(v)) return parseFloat(v) / 100 * size;
    return null;
  }
  function room(o, side, by, r) {
    if (list(o.grid).length !== 1) {
      var round = list(o.series).some(function (s) { return ['pie', 'gauge', 'radar', 'sunburst'].indexOf(s.type) >= 0; });
      return round ? "make the series' radius smaller" : 'give the series more room on its ' + side;
    }
    var now = gridSide(o, side, r);
    return 'give the chart more room on its ' + side + ' (grid.' + side + (now == null ? '' : ' to ' + up4(now + by + 8)) + ')';
  }
  /* texts in a drawn chart that leave its box or overlap each other */
  function chartFaults(box, chart) {
    var edge = box.getBoundingClientRect(), o = chart.getOption() || {}, p = parts(o), out = [];
    var texts = Array.prototype.map.call(box.querySelectorAll('svg text'), function (el) {
      return { t: (el.textContent || '').trim(), r: el.getBoundingClientRect(),
               turned: /matrix\((?!1[ ,]+0[ ,]+0[ ,]+1[ ,])/.test(el.getAttribute('transform') || '') };
    }).filter(function (x) { return x.t && x.r.width > 0; });
    texts.forEach(function (x) { x.is = whatIs(x.t, p); });
    texts.forEach(function (x) {
      var over = { left: edge.left - x.r.left, right: x.r.right - edge.right, top: edge.top - x.r.top, bottom: x.r.bottom - edge.bottom };
      var side = Object.keys(over).sort(function (a, b) { return over[b] - over[a]; })[0];
      if (over[side] <= 2) return;
      var said = named(x) + " is cut off at the chart's " + side + ' edge by ' + Math.ceil(over[side]) + 'px. Fix: ';
      out.push(said + (x.is.kind === 'legend' ? "set legend.type to 'scroll'" : room(o, side, over[side], edge)));
    });
    for (var i = 0; i < texts.length; i++) {
      for (var j = i + 1; j < texts.length; j++) {
        if (texts[i].turned || texts[j].turned) continue;
        var a = texts[i].r, b = texts[j].r;
        var w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (!(w > 3 && h > 0.5 * Math.min(a.height, b.height))) continue;
        var first = texts[i].is.kind === 'name' || (texts[i].is.kind === 'legend' && texts[j].is.kind !== 'name');
        var x = first ? texts[i] : texts[j], y = first ? texts[j] : texts[i], fix;
        if (x.is.kind === 'name') fix = x.is.axis === 'x' ? 'move the axis name (nameGap) or ' + room(o, 'right', w, edge) : 'move the axis name (nameGap) or ' + room(o, 'top', h, edge);
        else if (x.is.kind === 'legend') fix = room(o, list(o.legend).some(function (l) { return l.bottom !== undefined && l.bottom !== 'auto'; }) ? 'bottom' : 'top', h, edge);
        else if (x.is.kind === 'category' && y.is.kind === 'category')
          fix = x.is.axis === 'x' ? 'show fewer labels or turn them (xAxis.axisLabel: { interval, rotate: 35 })' : 'give the section a taller chart';
        else fix = 'on that series set labelLayout to { hideOverlap: true }';
        out.push(named(x) + ' overlaps ' + named(y) + '. Fix: ' + fix);
      }
    }
    return out;
  }
  /* a table or tiles wider than their column (a wide table scrolls sideways in .lib-scroll: still a fault) */
  function htmlFaults(box) {
    var els = [box].concat(Array.prototype.slice.call(box.querySelectorAll('.lib-scroll, .visual-out > *, .item-html > *')));
    var tight = els.filter(function (el) { return !el.closest('.item-sr') && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2; })[0];
    if (!tight) return [];
    var t = !!box.querySelector('table');
    return [(t ? 'the table is' : 'the tiles are') + ' wider than ' + (t ? 'its' : 'their') + ' column: ' + (t ? 'it needs ' : 'they need ') +
            tight.scrollWidth + 'px and ' + (t ? 'has ' : 'have ') + tight.clientWidth + 'px. Fix: give ' + (t ? 'its columns' : 'the tiles') + ' shorter words'];
  }
  function measure() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-visual]'), function (box) {
      var f = [];
      if (box.clientWidth > 0) {   /* zero wide: not on screen (a hidden tab, a hidden section), so not measured */
        try {
          if (box._chart && !box._chart.isDisposed()) f = chartFaults(box, box._chart);
          else if (box._holderKind === 'html') {
            f = htmlFaults(box);
            (box._subs || []).forEach(function (s) { if (s._chart && !s._chart.isDisposed() && s.clientWidth > 0) f = f.concat(chartFaults(s, s._chart)); });
          }
        } catch (e) { f = []; }
      }
      var seen = {};
      f = f.filter(function (l) { var k = l.split('Fix: ')[1] || l; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 8);
      if (f.length) box.setAttribute('data-faults', f.join('\n')); else box.removeAttribute('data-faults');
    });
  }
  var t1, t2;
  function soon() { clearTimeout(t1); clearTimeout(t2); t1 = setTimeout(measure, 300); t2 = setTimeout(measure, 2000); }
  ['load', 'item:draw', 'item:layout', 'item:tab', 'resize'].forEach(function (k) { window.addEventListener(k, soon); });
})();"""


def page_html(rep, parts: dict, body: str, title: str, css: dict, scripts: dict) -> str:
    """The one HTML file: head (theme, host styles, the report's own copies' styles), the frame filled, scripts."""
    def block(tag, ident, text, attrs=""):
        text = (text or "").strip()
        return f'<{tag} id="{ident}"{attrs}>\n{text}\n</{tag}>\n' if text else ""
    head = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            f"<title>{html.escape(title)}</title>\n<script>\n{HEAD_JS}</script>\n"
            + block("style", "tokens", css["theme"]) + block("style", "page-fonts", css.get("fonts", ""))
            + block("style", "host-css", css["host"]) + block("style", "card-frames", css.get("frames", ""))
            + block("style", "masthead-css", css["masthead"]) + block("style", "frame-css", css["frame"])
            + block("style", "page-settings", css["settings"]) + block("style", "item-css", css["items"])
            + "</head>\n<body>\n")
    tail = (scripts["libs"] + "\n" + block("script", "host-motion", scripts["motion"]) + block("script", "frame-js", scripts["frame"])
            + scripts["items"] + f"<script>\n{HEIGHT_JS}\n</script>\n<script>\n{LAYOUT_JS}\n</script>\n" + scripts["runtime"] + "\n</body></html>\n")
    return head + body + "\n" + tail


# Controls: controls/<kind>.js, one file per kind (markup, styles, script); one instance per page-map line. Older form below:
# controls/<name>.html (the library control's markup, with its options), .css and .js. The .js opens with
# `const name`, `const shows` (value: [section ids and text names]) and `const rows` (sections whose table rows it matches);
# the script below applies them. The map's `controls` line says where it shows.

def load_controls(rep, warns: list) -> list:
    out = []
    for name, where in rep.CONTROLS.items():   # page-map.json "controls" (apply_map checked each file and place)
        f = CONTROLS_DIR / f"{name}.html"
        markup = re.sub(r"^\s*<!--[\s\S]*?-->\s*", "", f.read_text(encoding="utf-8"), count=1).strip()
        css_f, js_f = f.with_suffix(".css"), f.with_suffix(".js")
        css = [css_f.read_text(encoding="utf-8").strip()] if css_f.is_file() and css_f.read_text(encoding="utf-8").strip() else []
        js_text = js_f.read_text(encoding="utf-8") if js_f.is_file() else ""
        out.append({"name": name, "where": str(where), "html": markup, "css": css,
                    "js": ["{\n" + js_text.strip() + "\n}"] if js_text.strip() else [], "js_text": js_text,
                    "id": first_line_id(f)})   # the script sits in a block: its consts stay its own
    seen = set()
    for i, ln in enumerate(getattr(rep, "CONTROL_LINES", []), 1):   # one instance per map line; each kind's css and js once
        kind = ln["kind"]
        f = CONTROLS_DIR / f"{kind}.js"   # one file: markup, styles, script; an older kind: <kind>.html, .css, .js
        one_html, one_css, one_js = split_one_file(f.read_text(encoding="utf-8"))
        if one_html is None:
            f = CONTROLS_DIR / f"{kind}.html"
            one_html = re.sub(r"^\s*<!--[\s\S]*?-->\s*", "", f.read_text(encoding="utf-8"), count=1)
            css_f, js_f = f.with_suffix(".css"), f.with_suffix(".js")
            one_css = css_f.read_text(encoding="utf-8") if css_f.is_file() else ""
            one_js = js_f.read_text(encoding="utf-8") if js_f.is_file() else ""
        raw = one_html.strip()
        name = f"{kind}-{i}"
        markup = fill_places(raw, {"name": name, "label": html.escape(ln["label"])}, f"controls/{f.name}")
        tag = ('<script type="application/json" data-settings>'
               + json.dumps(ln["settings"], ensure_ascii=False).replace("</", "<\\/") + "</script>")
        end = re.search(r"</\w+>\s*$", markup)
        inst = markup[:end.start()] + tag + markup[end.start():] if end else markup + tag
        css = [one_css.strip()] if kind not in seen and (one_css or "").strip() else []
        js_text = (one_js or "").strip() if kind not in seen else ""
        seen.add(kind)
        out.append({"name": name, "file": f"controls/{f.name}", "where": ln["place"], "html": inst, "said": markup, "css": css,
                    "js": ["{\n" + js_text + "\n}"] if js_text else [], "js_text": "", "id": first_line_id(f), "new": True})
    if CONTROLS_DIR.is_dir():
        for stem in sorted({f.stem for f in list(CONTROLS_DIR.glob("*.html")) + list(CONTROLS_DIR.glob("*.js")) if f.name.count(".") == 1}):
            if stem not in rep.CONTROLS and stem not in seen:
                warns.append(f"controls/{stem}.js is not on the page: add a line with \"kind\": \"{stem}\" to "
                             f"{MAP_NAME} controls, or delete it")
    return out


def control_checks(controls: list, rep, texts: list) -> list:
    """A check: line for a control whose script does not open with its consts, and for a target that is not on the page."""
    ids = set(rep.SECTION_IDS) | {t["name"] for t in texts} | {f"{s}_{p}" for s in rep.SECTION_IDS for p in ("body", "visual")}
    out = []
    for c in controls:
        if c.get("new"):   # a map line: its targets were checked when the map was read
            continue
        where = f"controls/{c['name']}.js"
        shows, found = const_value(c["js_text"], "shows")
        rows, rfound = const_value(c["js_text"], "rows")
        if not found or not rfound:
            out.append(f"{where}: it does not open with const name, const shows and const rows, so it shows and hides nothing. "
                       "python run.py convert writes them")
            continue
        if not isinstance(shows, dict) or not isinstance(rows, list):
            out.append(f"{where}: const shows is a JSON object ({{\"value\": [\"section id\", ...]}}) and const rows a JSON list "
                       "([\"section id\"])")
            continue
        for k, targets in shows.items():
            for t in targets if isinstance(targets, list) else [targets]:
                if t not in ids:
                    raise Stop(f'{where}: shows "{k}" lists "{t}", which is not a section id, a text name, or a section\'s '
                               f"<id>_body / <id>_visual on the page (sections: {', '.join(rep.SECTION_IDS) or 'none'})")
        for t in rows:
            if t not in rep.SECTION_IDS:
                out.append(f'{where}: rows lists "{t}", which is not a section')
        if not shows and not rows:
            out.append(f"{where}: shows and rows are both empty, so it hides nothing: list what each value shows")
    return out


def _section_of(rep, given: str) -> str:
    ids = rep.SECTION_IDS
    if given in ids:
        return given
    named = [s for s in ids if SECTION_FILE_RE.match(s).group(2) == given]
    if named:
        return named[0]
    if given.isdigit() and 1 <= int(given) <= len(ids):
        return ids[int(given) - 1]
    raise Stop(f"{given}: no such section. Sections: {', '.join(ids) or 'none yet'} (a file id, a name or a number)")


def _target_of(rep, given: str) -> str:
    """A shows target: a section (file id, name or number), a text name, or <section>.body / <section>.visual (its content
    or its visual; the page ids <section id>_body, <section id>_visual)."""
    texts = getattr(rep, "TEXTS", None) or {}
    if given in texts:
        return given
    base, dot, part = given.rpartition(".")
    if dot and part in ("body", "visual"):
        return f"{_section_of(rep, base)}_{part}"
    try:
        return _section_of(rep, given)
    except Stop:
        raise Stop(f"{given}: not a section or a text. Sections: {', '.join(rep.SECTION_IDS) or 'none yet'}; texts: "
                   f"{', '.join(texts) or 'none'}")


def kind_of_item(rep, iid: str, library):
    """(kind, files, meta, folder) of a library control: the kind word is its item.md `kind:` line."""
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", iid or ""):
        raise Stop("give a library control id: python run.py control CL-05 (the library's support/index/controls.md lists them)")
    folder, meta = piece_item(find_library(rep, library), iid, "control")
    kind, files = meta.get("kind", "").strip(), piece_files(folder)
    if not re.fullmatch(r"[a-z][a-z0-9-]*", kind):
        raise Stop(f"{iid}: its item.md has no `kind:` line, so the kind's files cannot be named: tell the library's owner")
    if "control.js" not in files:
        raise Stop(f"{iid} has no control.js in the library")
    return kind, files, meta, folder


def sample_line(folder: Path, kind: str, meta: dict) -> dict:
    """One map line for the kind, from the item's sample.json: its sample targets are written as s1_name, s2_name ..."""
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
            st[k] = [f"s{i}_name" + (".body" if k != "rows" else "") for i, _ in enumerate(st[k], 1)]
    return {"kind": kind, "label": sj.get("label") or kind, "place": "masthead", **st}


def copy_kind(rep, kind: str, files: dict, again: bool) -> bool:
    """controls/<kind>.js (markup, styles and script in one file) copied from the library once; False (nothing changed) when
    the kind is already there. An older kind's controls/<kind>.html and .css are put aside as *.old.txt."""
    if (CONTROLS_DIR / f"{kind}.js").exists() and not again:
        return False
    CONTROLS_DIR.mkdir(exist_ok=True)
    for src, ext in (("control.html", "html"), ("control.css", "css"), ("control.js", "js")):
        dest = CONTROLS_DIR / f"{kind}.{ext}"
        if src in files:
            shutil.copyfile(files[src], dest)
        elif dest.is_file():
            dest.replace(dest.with_name(dest.name + ".old.txt"))
    return True


def control_cmd(rep, rest, a) -> int:
    """control CL-nn [--again]: copy a kind's file into controls/ (once), and print the line to paste into the map."""
    kind, files, meta, folder = kind_of_item(rep, rest[0] if len(rest) == 1 else "", a.library)
    if copy_kind(rep, kind, files, bool(a.again)):
        print(f"Copied controls/{kind}.js ({rest[0]} {meta.get('name')}): its markup, styles and script.")
    else:
        print(f"controls/{kind}.js is already there: nothing changed (--again copies it again, over your edits).")
    print(f"A line for page-map.json `controls` (replace s1_name, s2_name with your section ids):\n  "
          + json.dumps(sample_line(folder, kind, meta), ensure_ascii=False))
    if meta.get("settings"):
        print(f"  keys of this kind: {meta['settings']}")
    return 0


def add_control(rep, rest, a) -> int:
    """add-control CL-nn --label W --place masthead|SECTION --option "East=s1,s2" ...: only a shortcut for editing the map:
    the kind copied if missing, then one line appended to `controls`."""
    kind, files, meta, folder = kind_of_item(rep, rest[0] if len(rest) == 1 else "", a.library)
    if not isinstance(rep.MAP["controls"], list):
        raise Stop("this report's controls are in the older form: python run.py convert-controls first")
    line = {"kind": kind, "label": a.label or kind.replace("-", " ").capitalize(), "place": a.place or "masthead"}
    if a.option:
        opts = {}
        for o in a.option:
            k, eq, v = str(o).partition("=")
            if not eq or not k.strip():
                raise Stop(f'--option {o}: write "Label=target,target" (a section id, <section>.body, a text name); "Label=" shows nothing')
            opts[k.strip()] = [x.strip() for x in v.split(",") if x.strip()]
        line["options"] = opts
    for key, vals in (("shows", a.shows), ("rows", a.rows)):
        if vals:
            line[key] = [x.strip() for v in vals for x in str(v).split(",") if x.strip()]
    if a.start:
        line["start"] = a.start
    said = f"copied controls/{kind}.js" if copy_kind(rep, kind, files, False) else f"controls/{kind}.js was already there"
    new_map = copy.deepcopy(rep.MAP)
    new_map["controls"].append(line)
    flat = flatten_sections(new_map["sections"])
    ids = [s for s in flat if entry_text(s) is None]
    texts = {entry_text(s): 1 for s in flat if entry_text(s)} | dict.fromkeys(new_map["inside"], 1)
    control_lines(new_map, ids, texts)   # stops on a target or place that is not on the page, before the map is written
    write_map(new_map)
    print(f"Added a {kind} line to {MAP_NAME} controls ({said}).")
    return 0


# ---- convert-controls: the older form (one set of files per control) into map lines
def old_control_line(rep, name: str, where: str, library):
    """(map line, kind, files) for an older control recognised by the library id on its file's line 1; else (None, reason, None)."""
    hf = CONTROLS_DIR / f"{name}.html"
    iid = first_line_id(hf) or first_line_id(hf.with_suffix(".js"))
    if not iid:
        return None, "no library id on line 1 of its files", None
    try:
        kind, files, meta, folder = kind_of_item(rep, iid, library)
    except Stop as e:
        return None, str(e), None
    h = hf.read_text(encoding="utf-8")
    js = hf.with_suffix(".js").read_text(encoding="utf-8") if hf.with_suffix(".js").is_file() else ""
    shows = const_value(js, "shows")[0]
    shows = shows if isinstance(shows, dict) else {}
    rows = const_value(js, "rows")[0]
    back = lambda t: re.sub(r"_(body|visual)$", r".\1", t)  # noqa: E731
    ts = lambda v: [back(t) for t in ([v] if isinstance(v, str) else v)]  # noqa: E731
    lab = re.search(r'class="cl-(?:label|what)"[^>]*>([^<]*)<', h)
    line = {"kind": kind, "label": html.unescape(lab.group(1)).strip() if lab else name, "place": where}
    opts = [(m.group(1), html.unescape(re.sub(r"<[^>]+>", "", m.group(3))).strip(), 'aria-selected="true"' in m.group(0) or " selected" in m.group(2))
            for m in re.finditer(r'<(?:li|button|label|option)\b[^>]*?\bdata-(?:value|k)="([^"]*)"([^>]*)>([\s\S]*?)</(?:li|button|label|option)>', h)]
    if kind == "toggle":
        line["shows"] = ts(shows.get("true", []))
        if shows.get("false"):
            line["shows_off"] = ts(shows["false"])
    elif kind == "show-hide":
        line["shows"] = sorted({t for v in shows.values() for t in ts(v)})
    elif opts:
        line["options"] = {text or v: ts(shows.get(v, [])) for v, text, _ in opts}
        sel = next((text or v for v, text, s in opts if s), None)
        if sel and sel != next(iter(line["options"])):
            line["start"] = sel
    if isinstance(rows, list) and rows:
        line["rows"] = [back(t) for t in rows]
    m = re.search(r'^const\s+start\s*=\s*"([^"]*)"', js, re.M)
    if m and kind in ("show-hide", "toggle"):
        line["start"] = m.group(1)
    return line, kind, files


def convert_controls_cmd(rep, a) -> int:
    """convert-controls: an older-form report's controls into map lines (the kind's files from the library; the older files kept as
    *.old.txt). Nothing changes unless every control is recognised."""
    old = rep.MAP["controls"]
    if isinstance(old, list):
        print("The controls are already map lines: nothing to convert.")
        return 0
    lines, kinds, bad = [], {}, []
    for name, where in old.items():
        line, kind, files = old_control_line(rep, name, str(where), a.library)
        if line is None:
            bad.append(f"{name} ({kind})")
        else:
            lines.append(line)
            kinds[kind] = files
    if bad:
        print("Left in the older form (nothing changed; a control with no library id on line 1 cannot be converted): " + "; ".join(bad))
        return 0
    for name in old:   # the older files aside first: a kind may carry the same name
        for ext in ("html", "css", "js"):
            f = CONTROLS_DIR / f"{name}.{ext}"
            if f.is_file():
                f.replace(CONTROLS_DIR / f"{name}.{ext}.old.txt")
    for kind, files in kinds.items():
        copy_kind(rep, kind, files, False)
    new_map = copy.deepcopy(rep.MAP)
    new_map["controls"] = lines
    write_map(new_map)
    print(f"{len(lines)} controls are now lines in {MAP_NAME}; the kinds' files are in controls/; the older files are *.old.txt.")
    return 0


# Text boxes: a library summary or note (LY-10 to LY-15) as a script, texts/NAME.visual.js: its header names one row of
# figures ("<section id>::metrics" or a table, a data file), its function returns the sentences, figures included, as
# h.html. Its own styles: texts/NAME.css. page-map.json says where it shows: "text: NAME" first in `sections` (under the
# masthead; a summary there takes the answer box's place), in `inside` (its text column; a note beside a chart, LY-15,
# beside the section's visual) or "text: NAME" after a section (its own full-width block there).
TEXTS_DIR = ROOT / "texts"
TEXT_CSS = """/* text boxes (texts/NAME.visual.js), placed by page-map.json */
.text-item { margin-top: 22px; }
.body .text > .text-item:first-child { margin-top: 0; }
.text-item.after { margin-top: 28px; }
[data-spot="sections"] > .answer-summary + .text-item, [data-spot="sections"] > .answer + .text-item { margin-top: 18px; }
.vis-note { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); gap: 22px 32px; align-items: start; }
@media screen and (max-width: 820px) { .vis-note { grid-template-columns: minmax(0, 1fr); } }
@media print { .text-item, .answer-summary { break-inside: avoid; } }"""
def plain_text(markup: str) -> str:
    s = re.sub(r"<(script|style)\b[\s\S]*?</\1>", " ", str(markup), flags=re.I)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


_TRAITS: dict = {}


def text_traits(rep, iid: str) -> dict:
    """What the library says of a text box: `sits: top` in its item.md (a summary: it takes the answer box's place when it is
    first on the page), and a chart.visual.js in its folder (a note drawn beside a chart)."""
    if iid not in _TRAITS:
        t = {"sits": "", "beside": False}
        try:
            folder = item_folder(find_library(rep, RUN_CHECKS.get("library")), iid)
            if folder is not None:
                t = {"sits": item_meta(folder).get("sits", ""), "beside": (folder / "chart.visual.js").is_file()}
        except (Stop, OSError):
            pass
        _TRAITS[iid] = t
    return _TRAITS[iid]


def fill_text_kinds(rep) -> None:
    """A map made before text_kinds: the first build writes the missing entries once, from the library item's meta, or, with no
    library, inferred (a text under `inside` is beside; the first under the masthead is the summary). One line says which."""
    have = rep.MAP.get("text_kinds") or {}
    miss = [n for n in rep.TEXTS if n not in have]
    if not miss:
        return
    lib = _library_quiet(rep)
    kinds, how = dict(have), ""
    for n in miss:
        kind = str(rep.TEXTS[n]).partition(" ")[0]
        iid = first_line_id(TEXTS_DIR / f"{n}.visual.js")
        folder = item_folder(lib, iid) if lib is not None and iid else None
        if folder is not None:
            how = "from the design library"
            k = "summary" if item_meta(folder).get("sits") == "top" and kind == "masthead" else                 "beside" if kind == "in" and (folder / "chart.visual.js").is_file() else "plain"
        else:
            how = how or "inferred without the library"
            first = not any(v == "summary" for v in kinds.values()) and n == next(
                (m for m, w in rep.TEXTS.items() if str(w).startswith("masthead")), None)
            k = "summary" if first else "beside" if kind == "in" else "plain"
        kinds[n] = k
    mp = copy.deepcopy(rep.MAP)
    mp["text_kinds"] = kinds
    write_map(mp)
    rep.MAP = mp
    print(f"note: wrote text_kinds for {', '.join(miss)} into {MAP_NAME} once ({how}); later builds read only the map", file=sys.stderr)


def load_texts(rep, warns: list) -> list:
    fill_text_kinds(rep)
    spec = rep.TEXTS   # page-map.json `sections` ("text: NAME") and `inside` (apply_map checked each file and place)
    out = []
    for name, where in spec.items():
        f = TEXTS_DIR / f"{name}.visual.js"
        kind, _, sid = str(where).strip().partition(" ")
        sid = sid.strip()
        text = f.read_text(encoding="utf-8")
        hd = vis_header(text)
        iid = item_id_of(hd)
        css_f = TEXTS_DIR / f"{name}.css"
        css = [css_f.read_text(encoding="utf-8")] if css_f.is_file() else []
        tk = (rep.MAP.get("text_kinds") or {}).get(name, "")   # from the map; the library is not read
        summary = kind == "masthead" and tk == "summary"
        beside = kind == "in" and tk == "beside"
        if summary and any(t["summary"] for t in out):
            raise Stop(f"texts/{name}.visual.js is a second summary under the masthead; a page has one answer. Take one out of {MAP_NAME}")
        if beside and any(t["beside"] and t["section"] == sid for t in out):
            raise Stop(f"{sid} already has a note beside its chart; texts/{name}.visual.js would be a second. Take one out of {MAP_NAME}")
        out.append({"name": name, "where": "masthead" if kind == "masthead" else kind, "section": sid, "id": iid,
                    "file": f"texts/{name}.visual.js", "text": text, "header": hd, "css": css, "js": [],
                    "summary": summary, "beside": beside})
    if TEXTS_DIR.is_dir():
        for f in sorted(TEXTS_DIR.glob("*.visual.js")):
            n = f.name[:-len(".visual.js")]
            if n not in spec:
                warns.append(f"texts/{f.name} is not on the page: add \"text: {n}\" to {MAP_NAME} sections (or \"{n}\": "
                             "\"<section id>\" to inside), or delete it")
    return out


ROW_CSS = """/* rows (page-map.json: a nested list in `sections`): a row's entries side by side; stacked in a narrow window and in print */
.row { display: grid; grid-template-columns: var(--row-cols, 1fr); gap: 0 var(--section-gap); align-items: stretch; padding-top: calc(var(--section-gap) * .8); }
.row > * { min-width: 0; }
.row > .sec { border-top: 0; margin-top: 0; padding-top: 0; }
.row > .text-item { margin-top: 0; grid-row: span 3; }
.row > .sec { display: grid; grid-row: span 3; grid-template-rows: subgrid; grid-template-columns: minmax(0, 1fr); row-gap: 0; }
.row > .sec > * { grid-column: 1; }
.row > .sec > .sec-head { grid-row: 1; }
.row > .sec > .sec-controls { grid-row: 2; }
.row > .sec > .sec-content { grid-row: 3; display: flex; flex-direction: column; min-width: 0; }
.row > .sec > .sec-content > .body { flex: 1; }
.row > .sec > .sec-content > .body > .visual { display: flex; flex-direction: column; }
.row > .sec > .sec-content > .body > .visual > * { flex: 1; }
.row[data-row-count="1"] { grid-template-columns: minmax(0, 1fr); }
.sec + .row, .row + .sec, .row + .row { border-top: 1px solid var(--rule); margin-top: calc(var(--section-gap) * .8); }
.row .sec-head { grid-template-columns: 40px minmax(0, 1fr); }
.row:not([data-row-count="1"]) .body.lay-side, .row:not([data-row-count="1"]) .body.lay-flip { grid-template-columns: minmax(0, 1fr); grid-template-areas: "text" "visual"; }
/* an entry hidden by a control (hidden; the display rules above would keep it on screen) or a tab (data-tab-hidden) takes no
   space: the entries left share the row equally, and a row with nothing left goes (not when every tab is shown) */
.row > [hidden], .row > .sec > [hidden] { display: none; }
@media screen { html:not(.is-export):not(.all-tabs) .row:not(:has(> :not([hidden]):not([data-tab-hidden]))) { display: none; } }
@media screen and (min-width: 821px) { .row:has(> [hidden]), html:not(.is-export):not(.all-tabs) .row:has(> [data-tab-hidden]) { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); } }
@media screen and (max-width: 820px) { .row { grid-template-columns: minmax(0, 1fr); gap: var(--section-gap) 0; } }
@media print { .row { grid-template-columns: minmax(0, 1fr); gap: 14px 0; } .row > * { break-inside: avoid; } }"""


def layout_html(rep, texts: list, cells: dict, text_cell, item_css: list) -> list:
    """The sections and texts in page order as html blocks: a plain entry is full width, a row is <div class="row" data-row="N"
    data-row-count="K" style="--row-cols: 2fr 1fr"> holding its entries left to right (each with data-section="<id>")."""
    by_name = {t["name"]: t for t in texts}
    out, n_rows = [], 0
    for kind, v in rep.LAYOUT:
        if kind == "one":
            t = by_name.get(entry_text(v) or "")
            if t is None:
                out.append(cells[v])
            elif t["where"] != "masthead":
                out.append(text_cell(t, "text-item after"))
            continue
        n_rows += 1
        cols, inner = [], []
        for name, share in v:
            t = by_name.get(entry_text(name) or "")
            inner.append(cells[name] if t is None else text_cell(t, "text-item"))
            cols.append(f"{share}fr")
        out.append(f'<div class="row" data-row="{n_rows}" data-row-count="{len(v)}" style="--row-cols: {" ".join(cols)}">'
                   + "".join(inner) + "</div>")
    if n_rows and ROW_CSS not in item_css:
        item_css.append(ROW_CSS)
    return out


def text_box_html(t: dict, runner, warns: list, said: list, dev=None) -> str:
    """A text box: its script and the rows it names, in a box the page's runtime draws, inside <div data-item id="NAME">
    (the id a control's const shows names). Its words go to the wording check."""
    for m in NOTE_TOKEN.finditer(t["text"]):
        note_words(m.group(1), t["file"])
    v = {"file": t["file"], "text": t["text"] if dev else note_script(t["text"], t["file"]), "header": t["header"]}
    files = visual_rows(t["header"], None, t["file"], runner)
    checks = visual_checks(v, files, runner.rep)
    t["checks"] = checks
    warns += [c if c.startswith("texts/") else f"{t['file']}: {c}" for c in checks]
    body = "\n".join(re.sub(r"\r\n?", "\n", t["text"]).split("\n")[t["header"]["lines"]:])
    words = plain_text(" ".join(s["text"] for s in strings_of(body)))
    if words:
        said.append((t["file"], words))
    if "WORD:" in body:
        checks.append("still sample wording: write each sentence that starts WORD: and delete WORD:")
        warns.append(f"{t['file']}: {checks[-1]}")
    drawn = {**v, "text": dev.text_script(t, runner)} if dev else v   # dev mode: its pieces of words editable by clicking
    box = (f'<div data-item="{html.escape(t["id"] or "own-text")}" id="{html.escape(t["name"], quote=True)}" class="text-box">\n'
           f'{visual_box(drawn, files)}\n</div>')
    return dev.text_box(t, box) if dev else box


def visual_formats(sec: dict) -> list:
    """The number formats a section's visual names (its format consts)."""
    return [f for f in (((sec.get("visual") or {}).get("header") or {}).get("formats") or {}).values() if isinstance(f, str)]


def _metric_format(key: str, v, fmts: list) -> str:
    if re.search(r"share|rate|pct|percent|ratio", key):
        return ".0%" if abs(v) <= 1.5 else ",.1f"
    if re.search(r"groups|rows|count|top_n|number", key):
        return ","
    if any(str(f).startswith("$") for f in fmts):
        return "$short"
    if abs(v) >= 1000:
        return "short"
    return "," if float(v).is_integer() else ",.1f"


def figure_metrics(rep, runner, first: str | None = None) -> list:
    """(placeholder, value shown) for every numeric metric of the sections, a named section's first."""
    order = ([first] if first else []) + [s for s in rep.SECTION_IDS if s != first]
    out, later = [], []
    for sid in order:
        sec = rep.SECTIONS[rep.SECTION_IDS.index(sid)]
        try:
            res = runner.run(sec["analytic"])
        except Stop:
            continue
        fmts = visual_formats(sec)
        for k, v in res["metrics"].items():
            v = scalar(v)
            if isinstance(v, bool) or not isinstance(v, (int, float)) or (isinstance(v, float) and math.isnan(v)):
                continue
            spec = _metric_format(k, v, fmts)
            ph = f"{{{sec['analytic']}.{k}:{spec}}}"
            (later if re.search(r"groups|rows|top_n", k) else out).append((ph, fmt_value(v, spec)))
    return out + later


def _example_core(sec: dict, res: dict) -> str:
    m = res.get("metrics") or {}
    fmts = visual_formats(sec)
    num = lambda k: isinstance(scalar(m.get(k)), (int, float)) and not isinstance(scalar(m.get(k)), bool)  # noqa: E731
    f = lambda k: _metric_format(k, scalar(m[k]), fmts)  # noqa: E731
    if "largest_label" in m and num("largest"):
        return f"{{largest_label}} is the largest, at {{largest:{f('largest')}}}"
    if "latest_label" in m and num("latest"):
        return f"{{latest_label}} ended at {{latest:{f('latest')}}}"
    k = next((k for k in m if num(k)), None)
    return f"<what the visual shows> at {{{k}:{f(k)}}}" if k else "<what the visual shows>, with a metric from the calculation's m"


def example_line(sec: dict, res: dict) -> str:
    return f"**<Lead-in>:** {_example_core(sec, res)}."


def thin_title(where: str, title: str, sec: dict, res: dict) -> str:
    return (f'thin section: {where} TITLE "{title}" reads as a label, not a finding: it carries no figure and nothing from '
            f'the data. Say what the visual shows, with its figure, e.g. TITLE = "{_example_core(sec, res)}"')


def data_word(title: str, res: dict) -> bool:
    """The title carries a value from the section's data (a group's name, a month) or a metric's words."""
    norm = lambda s: " " + re.sub(r"[^\w%$.]+", " ", str(s).lower()).strip() + " "  # noqa: E731
    t = norm(title)
    vals = {scalar(v) for v in (res.get("metrics") or {}).values()}
    vals = {v for v in vals if isinstance(v, str)}
    for df in (res.get("tables") or {}).values():
        for c in getattr(df, "columns", []):
            if str(df[c].dtype) in ("object", "string", "category", "str"):
                vals.update(str(x) for x in list(df[c].dropna().unique())[:500])
    return any(len(norm(v).strip()) >= 2 and norm(v) in t for v in vals)


# The wording every report, deck and dashboard check warns on: the design library's support/wording.json, or this copy
# of it when no library is found. Phrases and patterns are case-insensitive regular expressions (a dot is any character).
WORDING = {
    "long_dashes": ["—", "–"],
    "phrases": ["notably", "key insight", "underscores", "highlights that", "it is worth noting", "it's worth noting",
                "robust", "leverage", "crucial", "delve", "in conclusion", "game.changer", "deep dive", "seamless"],
    "patterns": [{"name": "not X but Y",
                  "pattern": r"\b(is|are|was|were|it'?s)\s+not\s+(just|only|merely|simply)\b[^.]{0,80}\b(but|it'?s)\b"}],
    "needs_evidence": ["significant", "significantly"],
    "unfilled": [r"\{[a-z0-9_.|:$-]+\}", r"\bundefined\b", r"\bNaN\b", r"\bWORD:"],
}


def load_wording(rep) -> dict:
    d = None
    try:
        f = find_library(rep) / "support" / "wording.json"
        if f.is_file():
            d = json.loads(f.read_text(encoding="utf-8"))
    except (Stop, OSError, ValueError):
        d = None
    d = d if isinstance(d, dict) else WORDING
    fix = lambda s: str(s).replace("\b", r"\b")   # a JSON "\b" is a backspace; the list means a word edge  # noqa: E731
    return {"long_dashes": [str(x) for x in d.get("long_dashes") or []],
            "phrases": [fix(x) for x in d.get("phrases") or []],
            "patterns": [(str(x.get("name") or x.get("pattern")), fix(x.get("pattern") or "")) for x in d.get("patterns") or []
                         if isinstance(x, dict) and x.get("pattern")],
            "needs_evidence": [fix(x) for x in d.get("needs_evidence") or []],
            "unfilled": [fix(x) for x in d.get("unfilled") or []]}


def _snip(t: str, i: int) -> str:
    a = max(0, i - 35)
    return ("..." if a else "") + t[a:a + 90] + ("..." if a + 90 < len(t) else "")


def wording_check(rep, said: list) -> list:
    """Warnings for the words a reader sees, after figures are filled: long dashes, listed phrases and patterns, unfilled
    placeholders. Words that need evidence come back as ("supported", line) pairs. WORD: lines have their own check."""
    w = load_wording(rep)

    def rx(p, edge=False):
        try:
            return re.compile(rf"(?<!\w){p}(?!\w)" if edge else p, re.I)
        except re.error:
            return None
    phrases = [(p, rx(p, True)) for p in w["phrases"]]
    pats = [(n, rx(p)) for n, p in w["patterns"]]
    unfilled = [rx(p) for p in w["unfilled"] if "WORD" not in p]
    evidence = [rx(p, True) for p in w["needs_evidence"]]
    out, seen, read = [], set(), set()
    for where, text in said:
        t = re.sub(r"\s+", " ", html.unescape(str(text or "")).replace("**", "")).strip()
        if not t or t in read:   # the same words shown twice (ANSWER's headline in a summary): named once, where written
            continue
        read.add(t)
        hits = [(f'a long dash ("{d}")', t.find(d)) for d in w["long_dashes"] if d and d in t]
        hits += [(f'the phrase "{p}"', m.start()) for p, r in phrases if r and (m := r.search(t))]
        hits += [(f'"{n}"', m.start()) for n, r in pats if r and (m := r.search(t))]
        hits += [(f'unfilled "{m.group(0)}"', m.start()) for r in unfilled if r and (m := r.search(t))]
        for what, i in hits:
            line = f'wording: {where}: {what} in "{_snip(t, i)}"'
            if line not in seen:
                seen.add(line)
                out.append(line)
        for r in evidence:
            m = r.search(t) if r else None
            if m:
                out.append(("supported", f'{where}: "{m.group(0)}" in "{_snip(t, m.start())}". Say what shows it (a test, '
                                         "a range, a comparison) or use a plainer word"))
    return out


def add_text(rep, runner, rest, a) -> int:
    """add-text NAME --use LY-nn [--under-masthead | --in SECTION | --after SECTION] [--file SRC] --slot figure=COL ...:
    a summary or note copied from its library folder (text.visual.js, text.css) into texts/NAME.*, its header naming one row of
    figures. With no place given, `sits: top` in the item's item.md puts it first on the page; else it closes the last section."""
    use = ("use: python run.py add-text NAME --use LY-14 [--under-masthead | --in SECTION | --after SECTION] [--file SRC] "
           "--slot figure=METRIC ...")
    if len(rest) != 1 or not re.fullmatch(r"[a-z][a-z0-9_-]*", rest[0]):
        raise Stop(f"{use} (NAME: lower case letters, digits, - or _)")
    name = rest[0]
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", a.use or ""):
        raise Stop(f"{use} (summaries and notes: the library's support/index/layout.md)")
    if sum(bool(x) for x in (a.under_masthead, a.in_section, a.after)) > 1:
        raise Stop("give one of --under-masthead, --in SECTION or --after SECTION")
    spec = dict(rep.TEXTS)
    if name in spec or (TEXTS_DIR / f"{name}.visual.js").exists():
        raise Stop(f"a text named '{name}' is already there ({MAP_NAME}, texts/{name}.visual.js). Pick another NAME")
    lib = find_library(rep, a.library)
    iid = a.use.upper()
    folder, meta = piece_item(lib, iid, "layout")
    files = piece_files(folder)
    if "text.visual.js" not in files:
        raise Stop(f"{iid} ({meta.get('name')}) is not a summary or note: it has no text.visual.js. Text boxes: the library's "
                   "support/index/layout.md (LY-10 to LY-15)")
    top = meta.get("sits") == "top"
    beside = "chart.visual.js" in files
    sid = _section_of(rep, a.in_section or a.after) if (a.in_section or a.after) else ""
    if sid:
        where = f"in {sid}" if a.in_section else f"after {sid}"
    elif a.under_masthead or top or not rep.SECTION_IDS:
        where = "masthead"
    else:
        where = f"after {rep.SECTION_IDS[-1]}"
        print(f"info: no place given and {iid} does not sit at the top: it closes the last section ({rep.SECTION_IDS[-1]}); "
              "move its line in page-map.json")
    if beside:
        if not a.in_section:
            raise Stop(f"{iid} sits beside a chart, and a report's charts belong to its sections: add it with --in <section>")
        sec = rep.SECTIONS[rep.SECTION_IDS.index(sid)]
        if not sec.get("visual"):
            raise Stop(f"{sid} has no visual (sections/{sid}.visual.js) for {iid} to sit beside. Pick a section with one, "
                       "or another text box")
    if top and where == "masthead":
        for n2, w2 in spec.items():
            f2 = TEXTS_DIR / f"{n2}.visual.js"
            if w2 == "masthead" and f2.is_file() and text_traits(rep, first_line_id(f2))["sits"] == "top":
                raise Stop(f"texts/{n2}.visual.js is the page's summary already; a page has one answer. Pick another place "
                           "(--in or --after a section) or delete that one first")
    src = a.file or (f"{sid}::metrics" if sid else (f"{rep.SECTION_IDS[0]}::metrics" if rep.SECTION_IDS else ""))
    if not src:
        raise Stop("no section yet, and a text box reads its figures from one: add a section first, or give --file data/<file>.csv")
    rows = source_rows(src, None, "--file", runner)
    script, info = fill_visual(files["text.visual.js"].read_text(encoding="utf-8"), src, _cols(a), rows)
    script = script.rstrip("\n") + "\n"
    TEXTS_DIR.mkdir(exist_ok=True)
    (TEXTS_DIR / f"{name}.visual.js").write_text(script, encoding="utf-8")
    if "text.css" in files and files["text.css"].read_text(encoding="utf-8").strip():
        (TEXTS_DIR / f"{name}.css").write_text(files["text.css"].read_text(encoding="utf-8"), encoding="utf-8")
    new_map = copy.deepcopy(rep.MAP)
    map_add_text(new_map, name, where, "summary" if top and where == "masthead" else "beside" if beside and where.startswith("in ") else "plain")
    write_map(new_map)
    said_where = ("under the masthead, in place of the answer box" if top and where == "masthead"
                  else "under the masthead" if where == "masthead"
                  else f"in section {sid}" + (", beside its visual" if beside else ", in its text column")
                  if a.in_section else f"after section {sid}, full width")
    print(f"Added texts/{name}.visual.js ({iid} {meta.get('name')}), {said_where}. Its header (edit freely):")
    hd = vis_header(script)
    for ln in script.split("\n")[:hd["lines"]]:
        if ln.strip():
            print(f"  {ln}")
    print(f"  It reads {src}: " + ", ".join(f"{k}={json.dumps(v, ensure_ascii=False)}" for k, v in (rows[0] if rows else {}).items())[:300])
    for m in info:
        print(m)
    for ck in vis_lint(script, {src: rows}, {"words": sample_words(rep), "samples": sample_texts(rep, iid)}, hd):
        print(f"check: texts/{name}.visual.js: {ck}")
    print("  Its sentences are the library's sample wording: write your own in the script, figures as ${...} from the "
          "header's columns (h.first, h.format). A claim the figures do not show stays off the page.")
    if beside:
        print(f"note: {iid}'s sample chart is not copied: the note sits beside the section's own visual")
    print("Next: python run.py report")
    return 0


# ------------------------------------------------------------------ list and add-section

MONTH_RE = re.compile(r"^\d{4}-\d{2}$")
DATE_RE = re.compile(r"^(\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{4})")
MONEY_RE = re.compile(r"paid|amount|cost|price|spend|revenue|charge|premium|dollar", re.I)
WHERE_RE = re.compile(r"^\s*([^<>=]+?)\s*(>=|<=|=)\s*(.+?)\s*$")
WHERE_WORDS = {"=": "is", ">=": "is at least", "<=": "is at most"}


def where_text(wheres) -> str:
    return " and ".join(f"{pretty(c).lower()} {WHERE_WORDS[op]} {v}" for c, op, v, _ in wheres)


def py_lit(v) -> str:
    """A value as a Python literal, on one line."""
    if isinstance(v, dict):
        return "{" + ", ".join(f"{json.dumps(str(k), ensure_ascii=False)}: {py_lit(x)}" for k, x in v.items()) + "}"
    if isinstance(v, (list, tuple)):
        return "[" + ", ".join(py_lit(x) for x in v) + "]"
    if v is True or v is False or v is None:
        return repr(v)
    return json.dumps(v, ensure_ascii=False)


def py_block(s: str, raw: bool = False) -> str:
    s = s.strip("\n")
    if raw and '"""' not in s and not s.endswith("\\"):
        return 'r"""\n' + s + '\n"""'
    return '"""\n' + s.replace("\\", "\\\\").replace('"""', '\\"\\"\\"') + '\n"""'


def time_kind(s) -> str:
    """'date', 'month' or '' for a column."""
    import pandas as pd
    if pd.api.types.is_datetime64_any_dtype(s):
        return "date"
    if not (s.dtype == object or pd.api.types.is_string_dtype(s)):
        return ""
    v = s.dropna().astype(str).head(200)
    if not len(v):
        return ""
    return "month" if v.str.match(MONTH_RE).all() else ("date" if v.str.match(DATE_RE).all() else "")


def describe_column(name, s) -> str:
    import pandas as pd
    kind, v = time_kind(s), s.dropna()
    if kind:
        d = pd.to_datetime(v, errors="coerce").dropna()
        f = "%Y-%m-%d" if kind == "date" else "%Y-%m"
        info = f"{d.min():{f}} to {d.max():{f}}" if len(d) else "no dates"
    elif pd.api.types.is_bool_dtype(s):
        kind, info = "yes/no", f"{int(v.sum()):,} yes"
    elif pd.api.types.is_numeric_dtype(s):
        kind = "number"
        info = f"{fmt_value(v.min(), 'short')} to {fmt_value(v.max(), 'short')}" if len(v) else "empty"
    else:
        kind, n = "text", v.nunique()
        eg = [str(x) for x in v.drop_duplicates().head(3)]
        info = f"all different, e.g. {eg[0]}" if n == len(v) and n > 20 else \
            f"{n:,} values: {', '.join(eg)}" + (" ..." if n > 3 else "")
    return f"    {str(name):<18} {kind:<7} {info}"


def _analytic_code(name, src, keys, nums, agg, by, timed, wheres, stubs, sig, period="month",
                   top=None, kinds=None, derived=None) -> tuple[str, str, list, str]:
    """-> (code, table name, metric names, value format)."""
    per, out = {"month": ("M", "%b %Y"), "quarter": ("Q", "%Y Q%q"), "year": ("Y", "%Y")}[period]
    first = nums[0] if nums else None
    tname = ("by_" + re.sub(r"[^a-z0-9_]", "_", keys[0].lower())) if keys else "totals"
    what = {"sum": f"total {pretty(first or '').lower()}", "count": f"the number of {pretty(src).lower()}",
            "mean": f"the average {pretty(first or '').lower()}"}[agg]
    q = (f"What does each {pretty(keys[0]).lower()} show" if keys and not first else
         f"How does {what} vary by {pretty(keys[0]).lower()}" if keys else f"What is {what}") \
        + (f", split by {pretty(by).lower()}" if by else "") + (f", where {where_text(wheres)}?" if wheres else "?")
    L = [f"def {name}(src, params):", f'    """Added by add-section: {sig}. Edit freely."""',
         "    import pandas as pd", f'    df = src("{src}")']
    for c, op, v, numeric in wheres:
        op = "==" if op == "=" else op
        L.append(f'    df = df[df["{c}"] {op} {v!r}]' if numeric else
                 f'    df = df[df["{c}"].astype(str) {op} {json.dumps(str(v))}]')
    for c in keys:
        if timed.get(c):
            L += [f'    df["{c}"] = pd.to_datetime(df["{c}"], errors="coerce").dt.to_period("{per}")   # by {period}',
                  f'    df = df.dropna(subset=["{c}"])']
    how = "count" if agg == "count" else agg
    if keys and by:
        L += [f'    t = df.groupby({keys + [by]!r})["{first}"].{how}().unstack(fill_value=0)',
              "    t = t[t.sum().sort_values(ascending=False).index]",
              "    if t.shape[1] > 6:   # the five largest groups, the rest summed",
              '        t = pd.concat([t.iloc[:, :5], t.iloc[:, 5:].sum(axis=1).rename("All other")], axis=1)',
              "    t.columns = [str(c) for c in t.columns]", "    t = t.reset_index()"]
    elif keys:
        L.append(f"    t = df.groupby({keys!r}, as_index=False)[{nums!r}].{how}()" if nums else
                 f"    t = df[{keys!r}].drop_duplicates()")
        if first and not any(timed.get(c) for c in keys):
            L.append(f'    t = t.sort_values("{first}", ascending=False)')
            if top:
                L += [f'    whole = t["{first}"].sum()', f"    t = t.head({top})   # the {top} largest"]
    elif nums:
        L.append(f"    t = df[{nums!r}].{how}().to_frame().T")
    else:
        L.append("    t = pd.DataFrame(index=range(3))   # MANUAL: placeholder rows until the slots name real columns")
    for c in keys:
        if timed.get(c):
            L += [f'    t = t.sort_values("{c}")', f'    t["{c}"] = t["{c}"].dt.strftime("{out}")']
    for c in stubs:
        if (kinds or {}).get(c) == "text":
            L.append(f'    t["{c}"] = [f"Placeholder {{i + 1}}" for i in range(len(t))]   # MANUAL: placeholder - make this column')
        else:
            L.append(f'    t["{c}"] = 1   # MANUAL: placeholder - make this column')
    L += list(derived or [])
    L.append("    t = t.reset_index(drop=True)")
    names = ["rows"]
    if first:
        L.append((f'    vals = t.drop(columns={keys!r}).{"mean" if agg == "mean" else "sum"}(axis=1)') if by
                 else f'    vals = t["{first}"]')
        names = ["overall" if agg == "mean" else "total"]
        if keys:
            L.append(f'    labels = t["{keys[0]}"].astype(str)')
            names += ["largest", "largest_label", "smallest", "smallest_label", "groups"] \
                + (["latest", "latest_label"] if timed.get(keys[0]) else []) + (["top_group", "top_group_total"] if by else [])
    topped = bool(top and first and keys and not by and not any(timed.get(c) for c in keys))
    if topped:
        names += ["share_of_all", "top_n"]
    L.append(f"    m = dict.fromkeys({names!r})   # empty input: every metric stays None")
    if topped:
        L.append(f'    m["top_n"] = {top}')
    if wheres:
        names.append("where")
        L.append(f'    m["where"] = {json.dumps(where_text(wheres))}   # the filter, in words')
    L.append("    if len(t):")
    if not first:
        L.append("        m['rows'] = len(t)")
    else:
        L.append(f'        m["overall"] = df["{first}"].mean()' if agg == "mean" else '        m["total"] = vals.sum()')
        if keys:
            L.append("        m.update(largest=vals.max(), largest_label=labels[vals.idxmax()], smallest=vals.min(),")
            L.append("                 smallest_label=labels[vals.idxmin()], groups=len(t))")
            if timed.get(keys[0]):
                L.append("        m.update(latest=vals.iloc[-1], latest_label=labels.iloc[-1])")
            if topped:
                L.append("        m[\"share_of_all\"] = vals.sum() / whole if whole else None   # the top rows' share")
            if by:
                L.append(f"        g = t.drop(columns={keys!r}).iloc[-1]   # averages: the latest row, never summed"
                         if agg == "mean" else f"        g = t.drop(columns={keys!r}).sum()")
                L.append("        m.update(top_group=g.idxmax(), top_group_total=g.max())")
    L.append('    # another figure: add a key to m, e.g. m["share"] = ..., then use it in the text as {share}')
    notes = " ".join(([f"{period.title()}s come from {pretty(c).lower()}." for c in keys if timed.get(c) == "date"])
                     + ([f"Only {pretty(src).lower()} where {where_text(wheres)}."] if wheres else []))
    L += ["    return {", f'        "question": {json.dumps(q)},   # reword: the question this section answers', f'        "tables": {{"{tname}": t}},',
          '        "metrics": m,', f'        "notes": {json.dumps(notes)},', "    }"]
    money = bool(first and MONEY_RE.search(first)) and agg != "count"
    f = "$short" if money else ("," if agg == "count" else (",.1f" if agg == "mean" else ",.0f"))
    return "\n".join(L) + "\n", tname, names, f


def _parse_wheres(df, given, src) -> list:
    import pandas as pd
    wheres, rows = [], df
    for w in given or []:
        mt = WHERE_RE.match(w)
        if not mt or mt.group(1) not in df.columns:
            raise Stop(f"--where {w}: use col=value, col>=value or col<=value with a column of '{src}': "
                       f"{', '.join(map(str, df.columns))}")
        c, op, v = mt.groups()
        num = pd.api.types.is_numeric_dtype(df[c])
        if num:
            try:
                v = int(v) if re.fullmatch(r"-?\d+", v) else float(v)
            except ValueError:
                raise Stop(f"--where {w}: '{c}' holds numbers, so the value must be a number")
        col = rows[c] if num else rows[c].astype(str)
        keep = {"=": col == v, ">=": col >= v, "<=": col <= v}[op]
        if not keep.any():
            vals = sorted(map(str, rows[c].dropna().unique()))
            raise Stop(f"--where {w} matches no rows. '{c}' has: {', '.join(vals[:15])}"
                       + (f" ... ({len(vals)} values)" if len(vals) > 15 else ""))
        rows = rows[keep]
        wheres.append((c, op, v, num))
    return wheres


def _default_text_col(df) -> str:
    import pandas as pd
    text = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c]) and not time_kind(df[c])]
    text.sort(key=lambda c: (df[c].nunique() < 2, df[c].nunique()))     # few groups first
    return str((text or list(df.columns))[0])


OWN_CHART = """// own: your own chart. Edit freely: return an ECharts option (echarts.apache.org/en/option.html), colours as "var(--blue)".
// data: label (text, one); value (number, one or more)
const file   = "__TABLE__";
const label  = "__COL__";
const value  = ["rows"];
const format = ",";

export default (rows, h) => ({
  grid:   { left: 8, right: 56, top: 30, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format) } },
  series: value.map(c => ({
    type: "bar", name: h.title(c),
    label: { show: true, position: "top", formatter: h.fmt(format) },
    data: rows.map(r => r[c]),
  })),
});
"""
OWN_HTML = """// own: your own table or cards. Edit freely: return h.html`...` with the library's kit classes (lib-panel, lib-cards,
// lib-card, lib-lab, lib-big, lib-table ...).
// data: label (text, one); value (number, one)
const file   = "__TABLE__";
const label  = "__COL__";
const value  = "rows";
const format = ",";

export default (rows, h) => h.html`
<div class="lib-panel">
<h2>Heading: what this shows</h2>
<div class="lib-cards">${rows.map(r => h.html`
  <div class="lib-card"><div class="lib-lab">${r[label]}</div><div class="lib-big">${h.format(r[value], format)}</div></div>`)}
</div>
</div>`;
"""


def _own_section(name, src, kind, df, sid, bullets) -> tuple:
    """-> (the section file, its visual)."""
    col = _default_text_col(df)
    tname = "by_" + re.sub(r"[^a-z0-9_]", "_", col.lower())
    L = [f'"""Section {sid}: one block of the report: its calculation and words. Its visual: {sid}.visual.js."""', "",
         f'DESCRIPTION = "Your own {kind}: rows by {pretty(col).lower()} (reword)"', "", "",
         f"def {name}(src, params):", '    """Your own section: make the table your visual needs."""',
         "    import pandas as pd", f'    df = src("{src}")',
         f'    t = df.groupby("{col}", as_index=False).size().rename(columns={{"size": "rows"}})',
         '    t = t.sort_values("rows", ascending=False).reset_index(drop=True)',
         '    m = {"total": int(t["rows"].sum()) if len(t) else None}',
         f'    return {{"question": "How many rows fall in each {pretty(col).lower()}?", "tables": {{"{tname}": t}},',
         '            "metrics": m, "notes": ""}', "", "",
         f'TITLE = "{pretty(col)}: {{total:,}} rows in all"   # reword: the finding, as a sentence',
         f'LABEL = "{pretty(name)}"   # its name in the nav (a few words)',
         *(['BULLETS = [   # reword each; keep the {placeholders}', '    "**Total:** {total:,} rows.",', "]"]
           if bullets else []),
         f'LAYOUT = "{"side" if kind == "chart" else "below"}"   # side, flip (visual left), above or below the text',
         'BASIS = "What is counted, the period and the basis"   # the line under the visual']
    if kind == "html":
        L.append("CSS = " + py_block(f'[data-item="own-{name}"] .lib-big {{ font-size: 36px; }}', raw=True))
    vis = (OWN_CHART if kind == "chart" else OWN_HTML).replace("__TABLE__", tname).replace("__COL__", col)
    return "\n".join(L) + "\n", vis


def add_section(rep, runner, rest, a) -> int:
    """add-section NAME --use ID ...: a library item's visual script into sections/sN_NAME.visual.js, with the calculation
    and words in sections/sN_NAME.py; or --own chart|html."""
    use = "use: python run.py add-section NAME --use CT-34 --source SRC --slot label=COL --slot value=COL"
    if len(rest) != 1 or not NAME_RE.match(rest[0]):
        raise Stop(f"{use} (NAME in lower_snake_case)")
    name = rest[0]
    if name in runner.analytics:
        raise Stop(f"a section named '{name}' already exists ({runner.analytics[name][1]}). Pick another NAME")
    a._spot_slots = {}
    if getattr(a, "layout", None):
        raise Stop("--layout is gone: add the visual (add-section NAME --use ID) and a text box (add-text --use LY-10..LY-15)")
    retired_stop(a.use)
    if False:
        lay = a.layout.upper()
        if a.own:
            raise Stop("--layout takes a library visual (--use, or the layout's own chart), not --own")
        keep = []
        for s in a.slot or []:
            k = str(s).partition("=")[0].strip()
            (a._spot_slots.__setitem__(k, str(s).partition("=")[2].strip()) if re.match(r"chart-\d+\.", k) else keep.append(s))
        a.slot = keep
        folder, meta = piece_item(find_library(rep, a.library), lay, "layout")
        boxes = dict(x.strip().split("=", 1) for x in meta.get("boxes", "").split(";") if "=" in x)   # boxes: chart=CT-44; chart-2=TB-09
        if "layout.html" not in piece_files(folder) or not boxes:
            raise Stop(f"{lay} ({meta.get('name')}) has no layout.html with chart boxes, so a section cannot take it "
                       "(a summary or note is a text box: python run.py add-text)")
        a._layout = (folder, meta, boxes)
        if not a.use:
            a.use = boxes.get("chart") or next(iter(boxes.values()))
            print(f"info: --use {a.use}: the {lay} chart box's own item")
    if bool(a.use) == bool(a.own):
        raise Stop(f"give --use <library id> or --own chart|html. {use}")
    if a.own and a.own not in ("chart", "html"):
        raise Stop("--own is chart or html")
    if a.agg not in (None, "sum", "count", "mean"):
        raise Stop("--agg is sum, count or mean. Anything else: edit the new file's calculation")
    if not a.source and rep.SOURCES and (a.own or len(rep.SOURCES) == 1):
        a.source = next(iter(rep.SOURCES))               # the only source, or a blank section's first one
    if not a.source:
        raise Stop(f"--source is needed. Sources: {', '.join(rep.SOURCES) or 'none (add one to SOURCES in report.py)'}")
    if not 0 <= a.bullets <= 3:
        raise Stop("--bullets is 0 to 3")
    after = None   # --after: a section (file id, name or number) it goes after, with the texts closing that one; 0: first
    if a.after is not None:
        after = "0" if str(a.after) == "0" else _section_of(rep, str(a.after))
    df = runner.src(a.source)
    used = [int(m.group(1)) for p in SECTIONS_DIR.glob("s*.py") if (m := SECTION_FILE_RE.match(p.stem))]
    sid = f"s{max(used, default=0) + 1}_{name}"
    said = []
    if a.own:
        text, vis = _own_section(name, a.source, a.own, df, sid, a.bullets)
        head = f"a blank {a.own} section to make your own"
    else:
        text, vis, head, said = _library_section(rep, runner, name, sid, df, a)
    more = {}
    if getattr(a, "layout", None):
        text, more, said2 = layout_section(rep, runner, sid, text, a)
        said += said2
        head += f", framed by {a.layout.upper()}"
    sfile, vfile, rfile = SECTIONS_DIR / f"{sid}.py", SECTIONS_DIR / f"{sid}.visual.js", ROOT / MAP_NAME
    old_r = rfile.read_text(encoding="utf-8")
    new_map = copy.deepcopy(rep.MAP)
    map_add_section(new_map, sid, after)
    SECTIONS_DIR.mkdir(exist_ok=True)
    sfile.write_text(text, encoding="utf-8")
    vfile.write_text(vis, encoding="utf-8")
    for fn, body in more.items():
        (SECTIONS_DIR / fn).write_text(body, encoding="utf-8")
    write_map(new_map)
    chk = subprocess.run([sys.executable, str(ROOT / "run.py"), "_check", name], capture_output=True,
                         text=True, encoding="utf-8", cwd=ROOT)
    if chk.returncode != 0 or "STOP" in chk.stdout:
        sfile.unlink()
        vfile.unlink()
        for fn in more:
            (SECTIONS_DIR / fn).unlink()
        rfile.write_text(old_r, encoding="utf-8")
        print(chk.stdout + chk.stderr[-2000:])
        raise Stop("the new section did not build (above), so nothing was changed")
    print(f"Added sections/{sid}.py and sections/{sid}.visual.js, {head}, as section {[e for e in flatten_sections(new_map['sections']) if entry_text(e) is None].index(sid) + 1} of {len(rep.SECTIONS) + 1}.")
    print(placed_line(new_map["sections"], sid))
    for label, _ in unlisted_by_controls(rep, list(rep.SECTION_IDS)):   # the map's controls before this section was added
        print(f'controls: the "{label}" control: {sid} is in none of its options, so it will show under every option. '
              f"Add it under `controls` in {MAP_NAME} to the options it belongs with.")
    rep.MAP, rep.SECTION_IDS = new_map, list(rep.SECTION_IDS) + [sid]
    record_card_fits(rep)
    hd = vis_header(vis)
    print(f"The visual, sections/{sid}.visual.js (edit freely; its header names the rows and columns it reads):")
    for ln in vis.split("\n")[:hd["lines"]]:
        if ln.strip():
            print(f"  {ln}")
    print(f"Words to write, sections/{sid}.py:")
    in_bullets = False
    for i, line in enumerate(text.splitlines(), 1):
        s = line.strip()
        show = s.startswith(("TITLE", "BASIS", "DESCRIPTION")) or "MANUAL" in s
        if s.startswith("BULLETS"):
            in_bullets, show = True, False
        elif in_bullets:
            in_bullets = s != "]"
            show = in_bullets
        if show:
            print(f"  {i:>3}  {s[:110]}" + (" ..." if len(s) > 110 else ""))
    for ln in said:
        print(ln)
    for ln in chk.stdout.splitlines():
        if ln.strip().startswith("check:"):
            print(ln)
    print("Then: python run.py report, and python run.py shot to look at it.")
    return 0


PERIODS = {"month": ("M", "%b %Y"), "quarter": ("Q", "%Y Q%q"), "year": ("Y", "%Y")}


def parse_compare(df, given: str | None):
    """--compare COL=A,B -> (column, a, b, side expression, a label, b label), or None.
    A date column compares months (2026-04), quarters (2026-Q2) or years (2026); any other column, values."""
    import pandas as pd
    if not given:
        return None
    col, eq, vals = given.partition("=")
    parts = [v.strip() for v in vals.split(",") if v.strip()]
    if not eq or col not in df.columns or len(parts) != 2:
        raise Stop(f"--compare {given}: use --compare COL=A,B with a column of the source: {', '.join(map(str, df.columns))}")
    a, b = parts
    if time_kind(df[col]):
        if re.fullmatch(r"\d{4}-\d{2}", a) and re.fullmatch(r"\d{4}-\d{2}", b):
            per, lab = "M", lambda v: pd.Period(v, "M").strftime("%b %Y")
        elif re.fullmatch(r"\d{4}-?Q[1-4]", a, re.I) and re.fullmatch(r"\d{4}-?Q[1-4]", b, re.I):
            a, b = (re.sub(r"-?q", "Q", v, flags=re.I) for v in (a, b))
            per, lab = "Q", lambda v: v.replace("Q", " Q")
        elif re.fullmatch(r"\d{4}", a) and re.fullmatch(r"\d{4}", b):
            per, lab = "Y", str
        else:
            raise Stop(f"--compare {given}: {col} is a date; compare months (2026-04), quarters (2026-Q2) or years (2026)")
        expr = f'pd.to_datetime(df["{col}"], errors="coerce").dt.to_period("{per}").astype(str)'
        return col, a, b, expr, lab(a), lab(b)
    have = set(df[col].astype(str))
    for v in (a, b):
        if v not in have:
            raise Stop(f"--compare {given}: no rows where {col} is {v}. It has: {', '.join(sorted(have)[:12])}")
    return col, a, b, f'df["{col}"].astype(str)', a, b


def _head(name, src, sig, wheres, cmp=None) -> list:
    L = [f"def {name}(src, params):", f'    """Added by add-section: {sig}. Edit freely."""',
         "    import pandas as pd", f'    df = src("{src}")']
    for c, op, v, numeric in wheres:
        op = "==" if op == "=" else op
        L.append(f'    df = df[df["{c}"] {op} {v!r}]' if numeric else
                 f'    df = df[df["{c}"].astype(str) {op} {json.dumps(str(v))}]')
    if cmp:
        L += [f"    a, b = {cmp[1]!r}, {cmp[2]!r}   # the two compared ({pretty(cmp[0]).lower()})",
              f"    df[\"_side\"] = {cmp[3]}", '    df = df[df["_side"].isin([a, b])]']
    return L


def _tail(L, tname, q, notes) -> str:
    L += ['    # another figure: add a key to m, e.g. m["share"] = ..., then use it in the text as {share}',
          "    return {", f'        "question": {json.dumps(q)},   # reword: the question this section answers', f'        "tables": {{"{tname}": t}},',
          '        "metrics": m,', f'        "notes": {json.dumps(notes)},', "    }"]
    return "\n".join(L) + "\n"


def _value_format(col, agg) -> str:
    money = bool(col and MONEY_RE.search(col)) and agg != "count"
    return "$short" if money else ("," if agg == "count" else (",.1f" if agg == "mean" else ",.0f"))


def _bridge_code(name, src, step, meas, cmp, wheres, top, sig):
    """CT-06 shape: one row per bar; totals at both ends, each step's size in rise, fall or key (the biggest rise)."""
    L = _head(name, src, sig, wheres, cmp)
    L += [f'    g = df.pivot_table(index="{step}", columns="_side", values="{meas}", aggfunc="sum", fill_value=0)',
          "    g = g.reindex(columns=[a, b], fill_value=0)",
          "    start, end = g[a].sum(), g[b].sum()",
          "    d = g[b] - g[a]",
          "    d = d[d != 0]",
          "    d = d.reindex(d.abs().sort_values(ascending=False).index)"]
    if top:
        L += [f"    if len(d) > {top}:   # the {top} biggest movers, the rest together",
              f'        d = pd.concat([d.iloc[:{top}], pd.Series({{"All other": d.iloc[{top}:].sum()}})])']
    L += ["    key = d.idxmax() if len(d) and d.max() > 0 and d.abs().idxmax() == d.idxmax() else None   # stands out",
          f'    rows, run = [{{"step": {json.dumps(cmp[4])}, "base": 0, "total": start}}], start',
          "    for step, x in d.items():   # base: the running total before a rise, after a fall",
          '        rows.append({"step": str(step), "base": run if x >= 0 else run + x,',
          '                     ("key" if step == key else "rise" if x >= 0 else "fall"): abs(x)})',
          "        run += x",
          f'    rows.append({{"step": {json.dumps(cmp[5])}, "base": 0, "total": end}})',
          '    t = pd.DataFrame(rows, columns=["step", "base", "total", "rise", "fall", "key"])',
          "    tops = t[[\"base\", \"total\", \"rise\", \"fall\", \"key\"]].fillna(0).sum(axis=1)",
          "    low = min([start, end] + t[\"base\"].iloc[1:-1].tolist()) if len(t) > 2 else 0",
          "    p = 10 ** max(len(str(int(abs(low)))) - 2, 0)",
          "    t[\"floor\"] = 0 if low < 0.6 * tops.max() else low * 0.95 // p * p   # where the value axis starts",
          '    m = dict.fromkeys(["start", "end", "change", "change_pct", "top_step", "top_change", "a_label", "b_label"])',
          f'    m.update(a_label={json.dumps(cmp[4])}, b_label={json.dumps(cmp[5])})',
          "    if len(d):",
          "        m.update(start=start, end=end, change=end - start, change_pct=(end / start - 1) if start else None,",
          "                 top_step=d.abs().idxmax(), top_change=d[d.abs().idxmax()])"]
    q = f"Which {pretty(step).lower()} moved {pretty(meas).lower()} between {cmp[4]} and {cmp[5]}?"
    return _tail(L, "bridge", q, ""), "bridge"


def single_row(note: list) -> bool:
    """The item's data line asks for one row: a number and a text, each 'one', no slot taking many."""
    nums = [s for s in note if s["kind"] == "number"]
    return (bool(note) and not any(s["count"] in ("one or more", "any") for s in note)
            and len(nums) == 1 and nums[0]["count"] == "one"
            and any(s["kind"] == "text" and s["count"] == "one" for s in note))


ITEM_KINDS = {"HC": "hero card", "CT": "chart", "TB": "table", "AN": "animation"}


def one_row_item(item_id: str, c: dict, note: list) -> tuple[bool, str]:
    """Whether add-section writes one row (a hero card whose data line is one label and one figure: one row, one card) or one
    row per label value (charts, tables, animations: grouped). A data line's "one" is one column per slot, not one row, so
    it never decides alone. -> (one row, why it is unclear: grouped rows and a MANUAL line; "" when clear)."""
    kind, said = c.get("type"), ITEM_KINDS.get(item_id[:2].upper())
    if kind != said:
        return False, f"{item_id} is listed as a {kind or 'thing of no type'} but its id says {said or 'neither'}"
    if kind == "hero card":
        return single_row(note), ""
    if any(s["kind"] == "number" for s in note) and not any(s["kind"] == "text" and s["count"] == "one" for s in note):
        return False, f"{item_id} has no label slot to group by"
    return False, ""


CARD_HINTS = {"change": "this period against the one before, as text, e.g. \"Up 5%\"",
              "status": "good, bad or neutral for the change",
              "note": "one line under the figure",
              "unit": "this card's number format, or leave empty"}


def _card_code(name, src, meas, agg, label, wheres, manual_slots, sig, recipe_text):
    """One card: the label, the total of the value column; slots a column cannot fill are MANUAL lines."""
    col = meas or "value"
    L = [f"def {name}(src, params):", f'    """Added by add-section: {sig}. One row: one card. Edit freely."""',
         "    import pandas as pd", f'    df = src("{src}")']
    for c, op, v, numeric in wheres:
        op = "==" if op == "=" else op
        L.append(f'    df = df[df["{c}"] {op} {v!r}]' if numeric else
                 f'    df = df[df["{c}"].astype(str) {op} {json.dumps(str(v))}]')
    L.append((f'    value = len(df)' if agg == "count" else f'    value = df["{meas}"].{"mean" if agg == "mean" else "sum"}()') if meas
             else "    value = 0   # MANUAL: value - the figure this card shows")
    L.append(f'    t = pd.DataFrame({{"label": [{json.dumps(label)}], "{col}": [value]}})')
    for s in manual_slots:
        hint = recipe_text.get(s) or CARD_HINTS.get(s) or "write the words"
        L.append(f'    t["{s}"] = ""   # MANUAL: {s} - {hint}')
    L.append('    m = {"total": value}')
    what = {"sum": f"total {pretty(col).lower()}", "count": f"the number of {pretty(src).lower()}",
            "mean": f"the average {pretty(col).lower()}"}[agg]
    return _tail(L, "card", f"What is {what}?" + (f" (where {where_text(wheres)})" if wheres else ""), ""), "card"


def _figures_code(name, src, meas, agg, cmp, wheres, with_note, sig):
    """Hero cards: the two compared figures and the change."""
    L = _head(name, src, sig, wheres, cmp)
    L += [f'    s = df.groupby("_side")["{meas}"].{agg}().reindex([a, b], fill_value=0)',
          "    chg = s[b] - s[a]",
          f'    t = pd.DataFrame({{"label": [{json.dumps(cmp[4])}, {json.dumps(cmp[5])}, "Change"], "{meas}": [s[a], s[b], chg]}})']
    if with_note:
        L.append(f'    t["note"] = ["", "", f"{{chg / s[a]:+.0%}} on {cmp[4]}" if s[a] else ""]')
    L += ['    m = {"a_value": s[a], "b_value": s[b], "change": chg, "change_pct": (chg / s[a]) if s[a] else None,',
          f'         "a_label": {json.dumps(cmp[4])}, "b_label": {json.dumps(cmp[5])}}}']
    q = f"How did {pretty(meas).lower()} change from {cmp[4]} to {cmp[5]}?"
    return _tail(L, "figures", q, ""), "figures"


def _pivot_code(name, src, keys, meas, agg, cmp, wheres, timed, period, top, sig):
    """One column per compared value (A, B), one row per group."""
    L = _head(name, src, sig, wheres, cmp)
    per, out = PERIODS[period]
    for c in keys:
        if timed.get(c):
            L.append(f'    df["{c}"] = pd.to_datetime(df["{c}"], errors="coerce").dt.to_period("{per}")')
    L += [f'    t = df.pivot_table(index={keys!r}, columns="_side", values="{meas}", aggfunc="{agg}", fill_value=0)',
          "    t = t.reindex(columns=[a, b], fill_value=0)",
          f"    t.columns = [{json.dumps(cmp[4])}, {json.dumps(cmp[5])}]",
          "    t = t.reset_index()"]
    if any(timed.get(c) for c in keys):
        L += [f'    t = t.sort_values("{keys[0]}")', f'    t["{keys[0]}"] = t["{keys[0]}"].dt.strftime("{out}")']
    else:
        L.append(f'    t = t.sort_values({json.dumps(cmp[5])}, ascending=False)')
        if top:
            L.append(f"    t = t.head({top})   # the {top} largest")
    L += ["    t = t.reset_index(drop=True)",
          f'    chg = t[{json.dumps(cmp[5])}] - t[{json.dumps(cmp[4])}]',
          '    m = dict.fromkeys(["total_a", "total_b", "change", "change_pct", "top_label", "top_change"])',
          "    if len(t):",
          f'        ta, tb = t[{json.dumps(cmp[4])}].sum(), t[{json.dumps(cmp[5])}].sum()',
          "        m.update(total_a=ta, total_b=tb, change=tb - ta, change_pct=(tb / ta - 1) if ta else None,",
          f'                 top_label=t["{keys[0]}"][chg.abs().idxmax()], top_change=chg[chg.abs().idxmax()])']
    q = f"How did {pretty(meas).lower()} by {pretty(keys[0]).lower()} change from {cmp[4]} to {cmp[5]}?"
    return _tail(L, "by_" + re.sub(r"[^a-z0-9_]", "_", keys[0].lower()), q, ""), \
        "by_" + re.sub(r"[^a-z0-9_]", "_", keys[0].lower())


def _library_section(rep, runner, name, sid, df, a):
    import pandas as pd
    item_id = a.use.upper()
    retired_stop(item_id)
    lib = find_library(rep, a.library)
    c = json.loads(node_item(lib, item_id, "--json"))[0]
    if c["type"] not in ("chart", "table", "hero card", "animation"):
        raise Stop(f"{item_id} is a {c['type']}; add-section takes a chart (CT), table (TB), hero card (HC) "
                   "or animation (AN)")
    fits = str(c.get("fits") or "")
    if c["type"] == "animation" and (fits.startswith("none") or "report" not in [x.strip() for x in fits.split(",")]):
        raise Stop(f"{item_id} does not fit a report ({c.get('fits')}). Use a chart instead")
    if c.get("script") is None:
        raise Stop(f"{item_id} has no visual script in the library yet, so a report cannot take it. Pick an item that has one "
                   "(node support/item.js <id> prints a script: line), or draw your own: add-section NAME --own chart|html")
    for mp in c.get("maps") or []:       # a map it draws (support/maps/<name>.js): copied once into maps/, inlined at build
        src, dst = lib / "support" / "maps" / f"{mp}.js", ROOT / "maps" / f"{mp}.js"
        if src.is_file() and not dst.exists():
            dst.parent.mkdir(exist_ok=True)
            shutil.copyfile(src, dst)
            lic = src.with_name(f"{mp}-LICENSE.txt")
            if lic.is_file():
                shutil.copyfile(lic, dst.with_name(lic.name))
            print(f"copied its map into maps/{mp}.js (the page carries it once)")
    note = c.get("data") or []
    slot_names_ = {s["name"] for s in note}
    req, manual = {}, []                 # manual: (slot, column, kind, what to do) left on placeholder data
    for s in a.slot or []:
        k, eq, v = s.partition("=")
        if not eq or not k:
            print(f"note: --slot {s} ignored (use --slot NAME=COLUMN)")
            continue
        if k.strip() not in slot_names_:
            print(f"note: {item_id} has no slot '{k.strip()}'; ignored (its slots: {', '.join(sorted(slot_names_)) or 'none'})")
            continue
        req[k.strip()] = [x.strip() for x in v.split(",") if x.strip()]
    kinds = {s["name"]: s["kind"] for s in note}
    one_row, unclear = one_row_item(item_id, c, note)
    one_row = one_row and not a.by
    for k, cols in req.items():
        if one_row and kinds.get(k) == "text":
            continue   # a column slot names columns of the source; a figure may be a number or a metric
        for col in cols:
            if kinds.get(k) != "figure" and col not in df.columns:
                raise Stop(f'column "{col}" is not in {a.source} (its columns: {", ".join(map(str, df.columns))})')
    period = (a.period or "month").lower()
    if period not in PERIODS:
        print(f"note: --period {a.period} ignored (month, quarter or year); grouping by month")
        period = "month"
    top = a.top
    agg = a.agg or "sum"
    wheres = _parse_wheres(df, a.where, a.source)
    try:
        cmp = parse_compare(df, a.compare)
    except Stop as e:
        print(f"note: --compare ignored: {e}")
        cmp = None
    for s in note:                       # a number slot given a text column cannot be summed: placeholder instead
        if s["kind"] != "text" and agg != "count":
            for col in list(req.get(s["name"]) or []):
                if col in df.columns and not pd.api.types.is_numeric_dtype(df[col]):
                    req[s["name"]] = [x if x != col else f"{col}_number" for x in req[s["name"]]]
                    manual.append((s["name"], f"{col}_number", "number",
                                   f"'{col}' is text, not numbers: make a number column here, or use --agg count"))
    nums_in = [col for s in note if s["kind"] != "text" for col in req.get(s["name"]) or [] if col in df.columns]
    texts_in = [col for s in note if s["kind"] == "text" for col in req.get(s["name"]) or [] if col in df.columns]
    shape = "plain"
    if cmp:
        if {"step", "base", "total", "rise", "fall"} <= slot_names_ and not any(s["kind"] == "figure" for s in note):
            shape = "bridge"
        elif c["type"] == "hero card" and slot_names_ <= {"label", "value", "note", "status"}:
            shape = "figures"
        elif any(s["count"] in ("one or more", "any") and s["kind"] == "number" for s in note) and texts_in:
            shape = "pivot"
        else:
            print(f"note: --compare ignored: it does not fit {item_id} ({c['dataLine']})")
            cmp = None
        if cmp and not nums_in:
            print(f"note: --compare ignored: no slot names the number to compare "
                  f"(e.g. --slot {'total' if shape == 'bridge' else 'value'}=AMOUNT)")
            cmp, shape = None, "plain"
        if shape == "bridge" and not texts_in:
            print("note: --compare ignored: a waterfall needs its steps (--slot step=COLUMN)")
            cmp, shape = None, "plain"
        if not cmp:
            shape = "plain"
    if shape == "plain" and one_row:
        shape = "card"
    sig = f"{a.source} | {item_id} | " + " | ".join(f"{k}={','.join(v)}" for k, v in req.items()) \
        + (f" | {agg}" if nums_in else "") + (f" | by {a.by}" if a.by else "") + (f" | {period}s" if a.period else "") \
        + (f" | top {top}" if top else "") + (f" | compare {a.compare}" if cmp else "") \
        + (f" | where {where_text(wheres)}" if wheres else "")
    stubs, literal, many, timed, keys = [], {}, [], {}, []
    meas = nums_in[0] if nums_in else None
    f = _value_format(meas, agg)
    if shape == "bridge":
        step = texts_in[0]
        code, tname = _bridge_code(name, a.source, step, meas, cmp, wheres, top, sig)
        slots = {k: k for k in ("step", "base", "total", "rise", "fall", "key") if k in slot_names_}
        slots["floor"] = "floor"
        labels = {"step": pretty(step), "total": pretty(meas)}
        fmts = {k: f for k in ("base", "total", "rise", "fall", "key")}
        keys = ["step"]
        title = f"{pretty(meas)} went from {{start:{f}}} in {{a_label}} to {{end:{f}}} in {{b_label}}; {{top_step}} moved most"
        pool = [f"**Biggest mover:** {{top_step}}, {{top_change:+{f}}}.",
                f"**Overall:** {{change:+{f}}}, or {{change_pct:+.0%}}."]
    elif shape == "card":
        valcol = (req.get("value") or [None])[0]
        if valcol is None or valcol not in df.columns or not pd.api.types.is_numeric_dtype(df[valcol]):
            if valcol:
                print(f"note: value={valcol} is not a column of '{a.source}'; the value is a MANUAL line")
            valcol = next((x for x in df.columns if pd.api.types.is_numeric_dtype(df[x]) and not pd.api.types.is_bool_dtype(df[x])
                           and MONEY_RE.search(str(x))), None) if valcol is None else None
        meas = valcol
        given = (req.get("label") or [""])[0]
        label = a.label or (given if given and given not in df.columns else pretty(meas or "value"))
        if given in df.columns:
            print(f"note: label={given} is a column; a card's label is words: use --label \"...\" (typed: {label})")
        msl = [s["name"] for s in note if s["name"] not in ("label", "value")
               and (s["count"] == "one" or req.get(s["name"]))]
        for s in msl:
            if req.get(s) and req[s][0] in df.columns:
                print(f"note: {s}={req[s][0]} ignored: {s} is words, written in the section's .py")
        hints = {k: v["text"] for k, v in recipe_rules(c.get("recipe") or "", note).items() if k in msl}
        code, tname = _card_code(name, a.source, meas, agg, label, wheres, msl, sig, hints)
        f = _value_format(meas, agg)
        slots = {"label": "label", "value": meas or "value", **{s: s for s in msl}}
        labels, fmts = {meas or "value": pretty(meas or "value")}, {meas or "value": f}
        keys, many = [], []
        for s in msl:
            manual.append((s, s, "text", hints.get(s) or CARD_HINTS.get(s) or "write the words"))
        if not meas:
            manual.append(("value", "value", "number", "the figure this card shows"))
        title = f"{pretty(meas or 'value')}: {{total:{f}}}"
        pool = []
    elif shape == "figures":
        code, tname = _figures_code(name, a.source, meas, agg, cmp, wheres, "note" in slot_names_, sig)
        slots = {"label": "label", "value": meas}
        if "note" in slot_names_:
            slots["note"] = "note"
        labels, fmts = {meas: pretty(meas)}, {meas: f}
        title = f"{pretty(meas)} {{change:+{f}}} from {{a_label}} to {{b_label}}"
        pool = [f"**{{b_label}}:** {{b_value:{f}}}, against {{a_value:{f}}} in {{a_label}} ({{change_pct:+.0%}})."]
    elif shape == "pivot":
        keys = list(dict.fromkeys(texts_in))
        timed = {k: time_kind(df[k]) for k in keys}
        code, tname = _pivot_code(name, a.source, keys, meas, agg, cmp, wheres, timed, period, top, sig)
        many = [s["name"] for s in note if s["count"] in ("one or more", "any") and s["kind"] == "number"][0]
        slots = {s["name"]: req[s["name"]][0] for s in note if s["kind"] == "text" and req.get(s["name"])}
        slots[many] = [cmp[4], cmp[5]]
        labels = {k: pretty(k) for k in keys}
        fmts = {cmp[4]: f, cmp[5]: f}
        title = f"{pretty(meas)} by {pretty(keys[0]).lower()}: {{top_label}} moved most, {{top_change:+{f}}}"
        pool = [f"**{{top_label}}:** {{top_change:+{f}}} from {{a_label}} to {{b_label}}.".replace(
                    "{a_label}", cmp[4]).replace("{b_label}", cmp[5]),
                f"**All groups:** {{total_a:{f}}} to {{total_b:{f}}} ({{change_pct:+.0%}})."]
    else:
        if a.by:
            many = [s["name"] for s in note if s["count"] in ("one or more", "any") and s["kind"] == "number"]
            if a.by not in df.columns:
                print(f"note: --by {a.by} ignored: '{a.source}' has no such column")
                a.by = None
            elif not many or len(req.get(many[0]) or []) != 1:
                print("note: --by ignored: it needs a slot taking one or more number columns, given one column")
                a.by = None
        recipe = c.get("recipe") or ""
        rules = recipe_rules(recipe, note)
        auto_slots = {}
        for slot, r in rules.items():   # worked out from the columns given, in the recipe's order
            if r["auto"] and all((req.get(d) and req[d][0] in df.columns) or d in auto_slots for d in r["auto"][1]):
                if req.get(slot):
                    print(f"note: {slot} is worked out for you ({r['text']}); --slot {slot}={','.join(req[slot])} ignored")
                auto_slots[slot] = r
                req.pop(slot, None)
            elif r["derived"] and req.get(slot):
                print(f"note: {slot} should be {r['text']}: make sure '{req[slot][0]}' is that")
        for s in note:
            if s["name"] in auto_slots:
                continue
            if s["count"] in ("one", "one or more") and not req.get(s["name"]):
                r = rules.get(s["name"]) or {}
                if r.get("derived") and s["kind"] != "figure":
                    req[s["name"]] = [s["name"]]
                    manual.append((s["name"], s["name"], s["kind"], f"work it out: {r['text']}"))
                    continue
                if s["kind"] == "figure":
                    literal[s["name"]] = "(to fill)"
                    manual.append((s["name"], None, "figure", "give a number, a column or a metric name in SLOTS"))
                else:
                    req[s["name"]] = [s["name"]]
                    manual.append((s["name"], s["name"], s["kind"], "make this column in the calculation"
                                   + (" (see the recipe line near the top)" if recipe else "")))
            elif s["count"] in ("optional", "any") and not req.get(s["name"]):
                print(f"info: optional slot '{s['name']}' left out")
        nums, kinds_ = [], {}
        for s in note:
            for col in req.get(s["name"]) or []:
                if col in df.columns:
                    (keys if s["kind"] == "text" else nums).append(col)
                elif s["kind"] == "figure":
                    literal[s["name"]] = float(col) if re.fullmatch(r"-?\d+(\.\d+)?", col) else col
                else:
                    stubs.append(col)
                    kinds_[col] = s["kind"]
                    if not any(m[1] == col for m in manual):
                        manual.append((s["name"], col, s["kind"], f"'{col}' is not in '{a.source}': make it in the "
                                       "calculation" + (" (see the recipe line near the top)" if recipe else "")))
        keys, nums, stubs = list(dict.fromkeys(keys)), list(dict.fromkeys(nums)), list(dict.fromkeys(stubs))
        numeric_stubs = {x for x in stubs if kinds_.get(x) == "number"}
        col_of = {sl: cols[0] for sl, cols in req.items() if cols}
        derived_lines = []
        for slot, r in auto_slots.items():
            target = slot.replace("-", "_") if slot.replace("-", "_") not in df.columns else slot.replace("-", "_") + "_calc"
            line = derive_code(slot, r["auto"], col_of, target)
            if line:
                derived_lines.append(f"{line}   # worked out (recipe): {r['text']}")
            else:                          # the recipe could not be turned into code: placeholder data instead
                stubs.append(target)
                kinds_[target] = "number"
                manual.append((slot, target, "number", f"work it out: {r['text']}"))
            col_of[slot] = target
            req[slot] = [target]
            numeric_stubs.add(target)
        for slot, v in list(literal.items()):   # a figure given as a number: a column of the table, read by the visual
            if isinstance(v, float):
                target = slot.replace("-", "_") if slot.replace("-", "_") not in df.columns else slot.replace("-", "_") + "_figure"
                derived_lines.append(f'    t["{target}"] = {v:g}   # the {slot} figure (--slot {slot}=...), on every row')
                req[slot] = [target]
                del literal[slot]
        if not note:   # an item whose data lives in its own script: nothing to fill
            shape = "static"
        timed = {k: time_kind(df[k]) for k in keys}
    if shape == "static":
        code = (f'def {name}(src, params):\n    """Added by add-section: {sig}. {item_id} keeps its data in its own '
                f'script (SCRIPT below): change it there."""\n    df = src("{a.source}")\n'
                f'    return {{"question": "What does this show?", "tables": {{}}, "metrics": {{"rows": len(df)}}, "notes": ""}}\n')
        tname, slots, labels, fmts, title, pool = None, {}, {}, {}, f"{c['name']} (reword)", ["**Point:** reword."]
    elif shape == "plain":
        code, tname, _, f = _analytic_code(name, a.source, keys, nums, agg, a.by, timed, wheres, stubs, sig, period, top,
                                           kinds_, derived_lines)
        slots = {k: (v[0] if len(v) == 1 else v) for k, v in req.items() if k not in literal}
        slots.update(literal)
        if a.by:
            slots[many[0]] = "*"
        fmts = {"*": f} if a.by else {col: f for col in nums + [x for x in stubs if x in numeric_stubs]}
        fmts.update({req[sl][0]: f for sl in auto_slots if req.get(sl)})   # worked-out columns share the measure's format
        fmts.update({v: f for v in literal.values() if isinstance(v, str)})   # a figure named by a metric
        per_word = {"month": "Month", "quarter": "Quarter", "year": "Year"}[period]
        labels = {col: (f"{per_word} of {pretty(col).lower()}" if timed.get(col) == "date" else pretty(col))
                  for col in keys + ([] if a.by else nums) + stubs}
        first = nums[0] if nums else None
        ylab = pretty(first) if first and agg != "mean" else (f"Average {pretty(first).lower()}" if first else "Rows")
        xlab = labels.get(keys[0], "").lower() if keys else ""
        if keys and first:
            title = f"{ylab} by {xlab}: highest {{largest:{f}}}, in {{largest_label}}"
            pool = [f"**Highest:** {{largest_label}}, {{largest:{f}}}.",
                    ((f"**Highest {pretty(a.by).lower()}, latest {per_word.lower() if timed.get(keys[0]) else 'row'}:** "
                      f"{{top_group}}, {{top_group_total:{f}}}." if agg == "mean" else
                      f"**Largest {pretty(a.by).lower()}:** {{top_group}}, {{top_group_total:{f}}} in total.") if a.by else
                     f"**Latest:** {{latest_label}}, {{latest:{f}}}." if timed.get(keys[0]) else
                     "**Top {top_n}:** {share_of_all:.0%} of the total." if top else
                     f"**Lowest:** {{smallest_label}}, {{smallest:{f}}}."),
                    f"**{'Average' if agg == 'mean' else 'Total'}:** {{{'overall' if agg == 'mean' else 'total'}:{f}}}"
                    f" over {{groups}} {per_word.lower() + 's' if timed.get(keys[0]) else 'groups'}."]
        elif first:
            title, pool = f"{ylab}: {{total:{f}}}", [f"**Total:** {{total:{f}}}."]
        elif keys:
            title, pool = f"{pretty(keys[0])}: {{rows}} rows", ["**Rows:** {rows}."]
        else:
            title, pool = "Placeholder: fill the slots, then reword this title", ["**Point:** reword."]
    if unclear and shape != "card":   # grouped by default; the line says what to check
        cl = code.splitlines()
        cl.insert(2, f"    # MANUAL: rows - {unclear}: this gives one row per label value; check that is what {item_id} draws")
        code = "\n".join(cl) + "\n"
    ns: dict = {}
    exec(code, ns)
    try:
        out = ns[name](runner.src, runner.all_params())
    except Exception as e:
        raise Stop(f"the calculation for the new section failed: {e}")
    import pandas as pd
    t = out["tables"][tname] if tname else pd.DataFrame()
    a._table = (tname, frame_rows(t, tname) if tname else [])   # for a layout's second box (add-section --layout)
    cols = {}
    for k, v in slots.items():   # the visual's columns: a slot given "*" (--by) takes every column but the keys
        if k in literal:
            continue
        vs = [x for x in map(str, t.columns) if x not in keys] if v == "*" else (list(v) if isinstance(v, (list, tuple)) else [v])
        cols[k] = [str(x) for x in vs]
    import tempfile
    with tempfile.TemporaryDirectory(prefix="report-add-") as tmp:
        data = Path(tmp) / "rows.json"
        data.write_text(json.dumps(frame_rows(t, tname or "the table") if tname else [], ensure_ascii=False), encoding="utf-8")
        args = ["script", item_id, "--file", tname or "rows", "--data", str(data), "--json"]
        for k, v in cols.items():
            if v:
                args += ["--col", f"{k}={','.join(v)}"]
        spec = new_spec(f) if meas or shape == "bridge" else None
        if spec:
            for slot in ["value"] + ([s["name"] for s in note if s["kind"] == "number"] if shape == "bridge" else []):
                args += ["--format", f"{slot}={spec}"]
        made = json.loads(node_item(lib, *args))
    vis = made["script"].rstrip("\n") + "\n"
    said = [f"MANUAL: {m} (sections/{sid}.visual.js)" for m in made.get("manual") or []]
    said += [f"info: {m}" for m in made.get("info") or []] + [f"note: {m}" for m in made.get("notes") or []]
    q = lambda s: json.dumps(s, ensure_ascii=False)  # noqa: E731
    what = {"bridge": f"{pretty(meas)} from {cmp[4]} to {cmp[5]}" if cmp else "",
            "figures": f"{pretty(meas or '')}, {cmp[4]} against {cmp[5]}" if cmp else "",
            "pivot": f"{pretty(meas or '')} by {pretty(keys[0]).lower() if keys else ''}, {cmp[4]} against {cmp[5]}" if cmp else ""}
    desc = a.desc or (what.get(shape) or title.split(":")[0]) + f", {item_id} {c['name']}"
    kind = c["type"]
    layout = "below" if kind == "table" else "above" if kind in ("hero card", "animation") or any(timed.values()) else "side"
    L = [f'"""Section {sid}: one block of the report: its calculation and words. Its visual: {sid}.visual.js."""', "",
         f"DESCRIPTION = {q(desc)}", "", "", code.rstrip("\n"), "", "",
         f"TITLE = {q(title)}   # reword: the finding, as a sentence",
         f"LABEL = {q(pretty(name))}   # its name in the nav (a few words)"]
    if a.bullets and pool:
        L += ["BULLETS = [   # reword each: what the figure means; keep the {placeholders}"]
        L += [f"    {q(b)}," for b in pool[:a.bullets]] + ["]"]
    L += [f'LAYOUT = "{layout}"   # side, flip (visual left), above or below the text',
          f"BASIS = {q(c.get('basis') or '')}   # the line under the visual: what data, what period, what was left out"]
    if c.get("key"):
        L.append("KEY = " + py_block(c["key"]) + "   # the legend, written by hand")
    if c.get("css"):
        L.append("CSS = " + py_block(c["css"], raw=True) + f"   # {item_id}'s own styles")
    if c.get("js"):
        L.append("SCRIPT = " + py_block(c["js"], raw=True) + f"   # {item_id}'s own script (a button, its motion)")
    lines = ("\n".join(L) + "\n").splitlines()
    for slot, col, kind, todo in manual:   # the placeholder's own line says what to write there
        lines = [re.sub(r"# MANUAL: placeholder - make this column.*$", f"# MANUAL: {slot} - {todo}", ln)
                 if col and ln.lstrip().startswith(f't["{col}"]') else ln for ln in lines]
    text = "\n".join(lines) + "\n"
    for slot, col, kind, todo in manual:   # each placeholder, with the line to edit
        at = next((i for i, ln in enumerate(lines, 1) if col and ln.lstrip().startswith(f't["{col}"]')), 0)
        if at:
            said.append(f"MANUAL: {slot} not filled - edit sections/{sid}.py:{at}: {todo}")
    at = next((i for i, ln in enumerate(lines, 1) if ln.lstrip().startswith("# MANUAL: rows - ")), 0)
    if at:
        said.append(f"MANUAL: rows - edit sections/{sid}.py:{at}: {unclear}; check one row per label value is what it draws")
    return text, vis, f"{item_id} {c['name']}", said


def new_spec(old) -> str | None:
    """An old number format ("$short", ",.0f", ".0%", "$,.2f") in the visual scripts' grammar ("$short", ",", ".0%", "$cents")."""
    s = str(old or "").strip()
    if not s:
        return None
    if spec_ok(s):
        return s
    plus = s.startswith("+")
    core = s.lstrip("+")
    cur = core.startswith("$")
    core = core.lstrip("$").replace("abs", "")
    if "short" in core:
        out = "$short" if cur else "short"
    elif core.endswith("%"):
        d = re.search(r"\.(\d)", core)
        out = f".{d.group(1) if d else 0}%"
    elif cur:
        d = re.search(r"\.(\d+)f", core)
        out = "$cents" if d and int(d.group(1)) >= 2 else "$,"
    else:
        out = ","
    return ("+" if plus else "") + out


# ------------------------------------------------------------------ recipes: columns an item needs worked out first
# An item's recipe line names, slot by slot, how a column is made ("low: the smaller of start and end; gap: the
# difference between them"). The phrasings below are worked out by add-section itself; any other slot the recipe
# describes as a calculation is marked "work this out first" and gets placeholder data and a MANUAL line.

DERIVED_WORDS = re.compile(r"%|\bminus\b|difference|\bsum\b|running|cumulative|smaller|larger|position|as text|"
                           r"combined|indexed|in words|width|\bshare\b|=", re.I)


def recipe_rules(recipe: str, note: list) -> dict:
    """slot -> {"text": the recipe's words, "auto": (how, [slots]) or None, "derived": bool}."""
    names = {s["name"]: s for s in note}
    norm = lambda w: re.sub(r"\s+", "-", w.strip().lower())  # noqa: E731
    out, prev = {}, None
    for clause in re.split(r";\s*", recipe or ""):
        m = re.match(r"^\s*([A-Za-z][A-Za-z0-9 -]*?)\s*(:|=)\s*(.+)$", clause)
        if not m or norm(m.group(1)) not in names:
            continue
        slot, op, body = norm(m.group(1)), m.group(2), m.group(3).strip().rstrip(".")
        auto = None
        mm = re.match(r"^the (smaller|larger) of ([A-Za-z -]+?) and ([A-Za-z -]+?)$", body, re.I)
        if mm and norm(mm.group(2)) in names and norm(mm.group(3)) in names:
            auto = ("min" if mm.group(1).lower() == "smaller" else "max", [norm(mm.group(2)), norm(mm.group(3))])
        elif re.match(r"^the difference between them", body, re.I) and prev and prev[1] and len(prev[1]) == 2:
            auto = ("absdiff", list(prev[1]))
        elif re.match(r"^its (cumulative sum|running total)", body, re.I) and prev:
            auto = ("cumsum", [prev[0]])
        elif re.match(r"^the running total as a % of the grand total", body, re.I):
            main = next((n for n, s in names.items() if s["kind"] == "number" and n != slot), None)
            auto = ("cumshare", [main]) if main else None
        elif op == "=" and names[slot]["kind"] == "number":
            words = sorted(names, key=len, reverse=True)
            expr, deps = body, []
            for w in words:
                pat = r"(?<![\w-])" + re.escape(w).replace(r"\-", r"[\s-]") + r"(?![\w-])"
                if re.search(pat, expr, re.I):
                    deps.append(w)
                    expr = re.sub(pat, "{" + w + "}", expr, flags=re.I)
            expr = expr.replace("×", "*").replace("÷", "/").replace("−", "-")
            # only slot names, numbers and arithmetic: any other word (a name that is not a slot) means no code
            if deps and re.fullmatch(r"[\s0-9.()+*/-]*", re.sub(r"\{[a-z0-9-]+\}", "", expr)) \
                    and all(names[d]["kind"] == "number" for d in deps):
                auto = ("expr", deps, expr)
        derived = bool(auto or op == "=" or DERIVED_WORDS.search(body)) and names[slot]["kind"] != "figure"
        out[slot] = {"text": body, "auto": auto, "derived": derived}
        prev = (slot, auto[1] if auto else None)
    return out


def derive_code(slot: str, auto: tuple, col_of: dict, target: str) -> str | None:
    """The calculation line that works out a slot's column, or None when a column it needs is missing."""
    how, deps = auto[0], auto[1]
    cols = [col_of.get(d) for d in deps]
    if not all(cols):
        return None
    c = [json.dumps(x) for x in cols]
    expr = {"min": f"t[[{c[0]}, {c[1]}]].min(axis=1)" if len(c) == 2 else None,
            "max": f"t[[{c[0]}, {c[1]}]].max(axis=1)" if len(c) == 2 else None,
            "absdiff": f"(t[{c[0]}] - t[{c[1]}]).abs()" if len(c) == 2 else None,
            "cumsum": f"t[{c[0]}].cumsum()",
            "cumshare": f"t[{c[0]}].cumsum() / t[{c[0]}].sum() * 100"}.get(how)
    if how == "expr":
        expr = auto[2]
        for d, col in zip(deps, cols):
            expr = expr.replace("{" + d + "}", f"t[{json.dumps(col)}]")
    if not expr:
        return None
    line = f"    t[{json.dumps(target)}] = {expr}"
    try:                                   # never write a line that will not run
        compile(line.strip(), "<recipe>", "exec")
    except SyntaxError:
        return None
    return line


def show_item(rep, runner, rest, a) -> int:
    """show ID: an item's parts (never its code), the source columns that fit each, and an add-section to copy."""
    import contextlib
    import io
    import pandas as pd
    if len(rest) != 1:
        raise Stop("use: python run.py show CT-34 (ids: the design library's support/index/charts.md, tables.md, ...)")
    item_id = rest[0].upper()
    retired_stop(item_id)
    c = json.loads(node_item(find_library(rep, a.library), item_id, "--json"))[0]
    purpose = " ".join(str(c.get("purpose") or "").split())
    out = [f"{item_id} {c['name']} ({c['type']})", f"  {purpose[:150] + ' ...' if len(purpose) > 150 else purpose}"]
    if c["type"] == "animation":
        out.append(f"  moves: {c.get('attaches') or '-'}; fits: {c.get('fits') or '-'}")
        if str(c.get("fits") or "").startswith("none") or "report" not in str(c.get("fits") or ""):
            out.append("  not for a report: add a chart instead")
    note = c.get("data") or []
    need = {"one": "required, one column", "one or more": "required, one or more columns",
            "optional": "optional, one column", "any": "optional, any number of columns"}
    kind_word = {"text": "labels", "number": "numbers", "figure": "one value"}
    out.append("Parts:" if note else "Parts: none (its data is in its own script)")
    rules = recipe_rules(c.get("recipe") or "", note)
    for sl in note:
        r = rules.get(sl["name"]) or {}
        mark = "  worked out for you" if r.get("auto") else ("  work this out first" if r.get("derived") else "")
        out.append(f"  {sl['name']:<14} {kind_word.get(sl['kind'], sl['kind']):<9} {need.get(sl['count'], sl['count'])}{mark}")
    if c.get("recipe"):
        r = " ".join(c["recipe"].split())
        out.append(f"Recipe: {r[:300] + ' ...' if len(r) > 300 else r}")
    src = next((n for n in rep.SOURCES if n not in _live(rep)), None)
    if not note or src is None:
        out.append("No source to read here." if src is None and note else "")
        print("\n".join(x for x in out if x))
        return 0
    with contextlib.redirect_stderr(io.StringIO()):
        df = runner.src(src)
    text = [x for x in df.columns if not pd.api.types.is_numeric_dtype(df[x])]
    dates = [x for x in text if time_kind(df[x])]
    groups = sorted([x for x in text if x not in dates and 1 < df[x].nunique() <= 50], key=lambda x: df[x].nunique())
    numbers = [x for x in df.columns if pd.api.types.is_numeric_dtype(df[x]) and not pd.api.types.is_bool_dtype(df[x])]
    money = sorted(numbers, key=lambda x: not MONEY_RE.search(str(x)))
    out.append(f"Columns of '{src}' that fit:")
    picks, used = {}, set()
    one_row = one_row_item(item_id, c, note)[0]
    for sl in note:
        r = rules.get(sl["name"]) or {}
        if r.get("auto"):
            out.append(f"  {sl['name']:<14} worked out from {' and '.join(r['auto'][1])}: {r['text']}")
            continue
        if r.get("derived"):
            out.append(f"  {sl['name']:<14} work this out first - {r['text']} (a MANUAL line will say where)")
            continue
        if one_row and sl["name"] == "label":
            out.append(f"  {sl['name']:<14} typed: --label \"...\" (default: the value column's title)")
            continue
        if one_row and sl["kind"] == "text":
            out.append(f"  {sl['name']:<14} worked out in the section's .py (a MANUAL line says what to write)")
            continue
        if sl["kind"] == "text":
            fit = (dates + groups) if re.search(r"month|period|quarter|year|date|age", sl["name"]) else (groups + dates)
        elif sl["kind"] == "number":
            fit = money
        else:
            fit = ["a number", "a metric name", *money[:2]]
        out.append(f"  {sl['name']:<14} {', '.join(map(str, fit[:6])) or '(none: it gets placeholder data)'}")
        if sl["count"] in ("one", "one or more") and sl["kind"] != "figure":
            pick = next((x for x in fit if x not in used), fit[0] if fit else None)
            if pick:
                picks[sl["name"]] = pick
                used.add(pick)
    bridge = {"step", "base", "total", "rise", "fall"} <= {sl["name"] for sl in note}
    cmd = f"python run.py add-section NAME --use {item_id} --source {src}"
    extra = ""
    if bridge and dates:
        months = sorted(pd.to_datetime(df[dates[0]], errors="coerce").dropna().dt.to_period("M").astype(str).unique())
        picks = {k: v for k, v in picks.items() if k in ("step", "total")}
        if len(months) >= 2:
            extra = f" --compare {dates[0]}={months[-2]},{months[-1]}"
    if one_row:
        picks = {k: v for k, v in picks.items() if k == next((s["name"] for s in note if s["kind"] == "number"), "")}
        extra = ' --label "Total"'
    cmd += "".join(f" --slot {k}={v}" for k, v in picks.items()) + extra
    shaped = [x for x in picks.values() if x in dates]
    out.append("Add it (NAME: a short lower_snake_case name):")
    out.append(f"  {cmd}")
    tips = []
    if shaped:
        tips.append(f"{shaped[0]} is a date: grouped by month (--period quarter|year)")
    if any(x in groups and df[x].nunique() > 12 for x in picks.values()):
        tips.append("many groups: --top 10 keeps the largest")
    if bridge and not extra:
        tips.append("--compare COL=A,B builds the waterfall's columns")
    if c.get("recipe") and not bridge and any(r["derived"] and not r["auto"] for r in rules.values()):
        tips.append("slots marked 'work this out first' get placeholder data and a MANUAL line saying where to work them out")
    out += [f"  ({t})" for t in tips]
    print("\n".join(out))
    return 0


def check_section(rep, runner, name) -> int:
    """_check NAME: fill the texts and the visual of the sections that show NAME."""
    warns, filler = [], Filler(runner)
    for i, sec in enumerate(rep.SECTIONS, 1):
        if not isinstance(sec, dict) or sec.get("analytic") != name:
            continue
        res, where = runner.run(name), f"sections/{sec['file']}"
        filler.own, filler.own_name = res["metrics"], f"analytic '{name}'"
        print(f"  section {i}: {filler.fill(sec.get('title') or '', where + ' title', warns)}")
        for j, b in enumerate(sec.get("bullets") or []):
            print(f"    - {filler.fill(b, f'{where} bullet {j + 1}', warns).replace('**', '')}")
        visual_html(sec, res, filler, where, warns)
    for w in warns:
        print(check_line(w))
    return 0


def check_line(w: str) -> str:
    """A build line: a visual's warning (too many series or points) is information, shown as warning:, never a check."""
    m = re.match(r"^(.*?: )?warning: (.*)$", w, re.S)
    return f"  warning: {(m.group(1) or '')}{m.group(2)}" if m else f"  check: {w}"


def _short(items, n=8) -> str:
    items = list(items)
    return ", ".join(map(str, items[:n])) + (f" (+{len(items) - n} more)" if len(items) > n else "") or "none"


def _live(rep) -> list:
    """Sources that need a live query (no file, no kept copy)."""
    return [n for n, s in rep.SOURCES.items() if (callable(s) or str(s).lower().endswith(".sql"))
            and not (n in rep.KEEP and (KEEP_DIR / f"{n}.parquet").exists())]


def _analytic_line(runner, name, live) -> str:
    """One line: the analytic's tables with their columns, and its metric names."""
    import contextlib
    import io
    if live:
        return f"     {name}(): not run here (a source is a live query); `python run.py {name}` shows it"
    try:
        with contextlib.redirect_stderr(io.StringIO()):
            r = runner.run(name)
    except Stop as e:
        return f"     {name}(): fails: {e}"
    tabs = "; ".join(f"table {t} [{_short(df.columns, 10)}]" for t, df in r["tables"].items()) or "no tables"
    return f"     {name}(): {tabs}; metrics {_short(r['metrics'], 10)}"


def inventory(rep, runner) -> int:
    """list: the registry. One line per section in order, then sources with their columns."""
    import contextlib
    import io
    page = ROOT / f"{ROOT.name}.html"
    built = dt.datetime.fromtimestamp(page.stat().st_mtime).strftime("%Y-%m-%d %H:%M") if page.exists() else "not built"
    basis = str(rep.ANSWER.get("basis") or "(not written)")
    out = [f"{rep.TITLE}  ({page.name}: {built})",
           "basis: " + (basis[:140] + " ..." if len(basis) > 140 else basis),
           f"DEFAULTS (sections/_shared.py): {_short(f'{k}={v}' for k, v in runner.all_params().items() if k not in rep.PARAMS)}"
           f" | PARAMS: {_short(f'{k}={v}' for k, v in rep.PARAMS.items())}"]
    ids = {k: (first_line_id(ROOT / str(rep.MAP.get(k) or "")) or "(none)") for k in ("theme", "frame", "masthead")}
    ctl = getattr(rep, "CONTROLS", None) or {}
    txt = getattr(rep, "TEXTS", None) or {}
    for k in ctl if isinstance(ctl, dict) else []:   # what each control shows (its const shows)
        jf = CONTROLS_DIR / f"{k}.js"
        sh = const_value(jf.read_text(encoding="utf-8"), "shows")[0] if jf.is_file() else None
        if isinstance(sh, dict) and any(sh.values()):
            out.append(f"control {k} shows: " + "; ".join(f"{v}={','.join(t)}" for v, t in sh.items()))
    for ln in getattr(rep, "CONTROL_LINES", []):   # one line per control: kind, label, place, options -> targets
        opts = ln["settings"].get("options")
        what = ("; ".join(f"{o} -> {', '.join(t) or 'nothing'}" for o, t in opts.items()) if opts else
                ", ".join(f"{k} {', '.join(v) if isinstance(v, list) else v}" for k, v in ln["settings"].items()))
        out.append(f"control {ln['kind']} \"{ln['label']}\" in {ln['place']}: {what}")
    if ctl:
        out.append("controls in the older form: " + ", ".join(ctl) + "  (python run.py convert-controls)")
    out += [f"page: theme {ids['theme']}, shell {ids['frame']}, masthead {ids['masthead']}"
            + (f"; fonts {first_line_id(ROOT / rep.MAP['fonts']) or rep.MAP['fonts']}" if rep.MAP.get("fonts") else "")
            + (f"; card frame {first_line_id(ROOT / rep.MAP['card_frame']) or rep.MAP['card_frame']}" if rep.MAP.get("card_frame") else "")
            + "".join(f"; card frame in {k}: {first_line_id(ROOT / v) or v}" for k, v in (rep.MAP.get("card_frames") or {}).items())
            + (f"; controls (older form): {', '.join(f'{k} ({v})' for k, v in ctl.items())}" if isinstance(ctl, dict) and ctl else "")
            + (f"; texts: {', '.join(f'{k} ({v})' for k, v in txt.items())}" if isinstance(txt, dict) and txt else ""), ""]
    for k, (n, st) in (getattr(rep, "MOTIONS", None) or {}).items():
        out.append(f"motion {n} on {k}" + (f" {st}" if st else ""))
    if rep.MAP.get("nav") or rep.MAP.get("tabs"):
        out.append(f"nav: {first_line_id(ROOT / str(rep.MAP.get('nav') or '')) or rep.MAP.get('nav') or '(none)'}"
                   f" (sits: {rep.MAP.get('nav_sits') or 'top'})")
        for t in rep.MAP.get("tabs") or []:
            out.append(f"tab {t.get('label')}: {', '.join(str(x) for x in t.get('sections') or [])}")
    if getattr(rep, "LIBRARY", None):
        out.append("note: report.py has a LIBRARY line; it is ignored and can be deleted (a report holds no path to the library)")
    live = _live(rep)
    out.append(f"Sections ({len(rep.SECTIONS)}), in order"
               + ("" if live else "; tables and metrics come from running each analytic once") + ":")
    for i, s in enumerate(rep.SECTIONS, 1):
        title = str(s.get("title") or "(no title)")
        hd = (s.get("visual") or {}).get("header")
        kind = (item_id_of(hd) or "own") if hd else ("old" if old_form(s) else "text")
        desc = str(s.get("description") or "(no description)")
        label = f"S{SECTION_FILE_RE.match(s['file'][:-3]).group(1)} · {s['analytic'].replace('_', '-')}"
        out.append(f"  {i}. {s['file']:<28} {label:<26} {kind:<6} {title[:50] + '...' if len(title) > 50 else title}  | {desc}")
        out.append(_analytic_line(runner, s["analytic"], live))
    for sid in rep.UNUSED:
        out.append(f"  -  {sid}.py (not in {MAP_NAME})")
        out.append(_analytic_line(runner, SECTION_FILE_RE.match(sid).group(2), live))
    loose = [f"texts/{f.name}" for f in sorted(TEXTS_DIR.glob("*.visual.js")) if f.name[:-len(".visual.js")] not in rep.TEXTS]         if TEXTS_DIR.is_dir() else []
    loose += [f"controls/{f.name}" for f in sorted(list(CONTROLS_DIR.glob("*.html")) + list(CONTROLS_DIR.glob("*.js"))) if f.name.count(".") == 1 and f.stem not in rep.CONTROLS and f.stem not in {l["kind"] for l in rep.CONTROL_LINES} and not (f.suffix == ".js" and f.with_suffix(".html").is_file())] if CONTROLS_DIR.is_dir() else []
    if loose:
        out.append(f"Files {MAP_NAME} does not list: {', '.join(loose)}")
    if not live:   # the dev labels of texts and controls come from their order on the built page
        try:
            RUN_CHECKS["on"] = False   # the labels only: no scripts run in Node
            with contextlib.redirect_stderr(io.StringIO()):
                dev = Dev(rep)
                build(rep, runner, dev)
            extra = [(l, f) for l, f in dev.pieces if not l.startswith("S")]
            if extra:
                out.append("Texts and controls (dev labels, in page order; S section, T text, F control, A answer):")
                out += [f"  {l:<26} {f}" for l, f in extra]
        except Exception as e:   # list still answers when the page cannot be built
            out.append(f"Texts and controls: dev labels not shown, the build stops: {str(e).strip().splitlines()[-1] if str(e).strip() else type(e).__name__}")
    out.append("Sources:")
    for n in rep.SOURCES:
        if n in live:
            out.append(f"  {n}: live query, not read here")
            continue
        try:
            with contextlib.redirect_stderr(io.StringIO()):
                df = runner.src(n)
        except Stop as e:
            out.append(f"  {n}: {e}")
            continue
        out.append(f"  {n}: {runner.src.used[n]['from']}, {len(df):,} rows")
        out += [describe_column(c, df[c]) for c in df.columns[:15]]
        if len(df.columns) > 15:
            out.append(f"    ... {len(df.columns) - 15} more columns")
    out.append("\nSee an item's parts and a ready command: python run.py show CT-34")
    print("\n".join(out))
    return 0


# ------------------------------------------------------------------ swap: another library item in a section's or text's box

def set_py_value(path: Path, var: str, value, comment: str = "", after: str | None = None):
    """A section file's top-level VAR = ... replaced (None: deleted), or added after the line assigning `after` (else at the
    end). Strings that span lines are written as triple-quoted raw blocks."""
    import ast
    src = path.read_text(encoding="utf-8")
    lines = src.split("\n")
    tree = ast.parse(src)
    node = next((n for n in tree.body if isinstance(n, ast.Assign) and len(n.targets) == 1
                 and getattr(n.targets[0], "id", "") == var), None)
    lit = None
    if value is not None:
        lit = f"{var} = " + (py_block(value, raw=True) if isinstance(value, str) and "\n" in value
                             else json.dumps(value, ensure_ascii=False)) + (f"   # {comment}" if comment else "")
    if node is not None:
        lines[node.lineno - 1:node.end_lineno] = [lit] if lit is not None else []
    elif lit is not None:
        at = next((n.end_lineno for n in tree.body if isinstance(n, ast.Assign) and len(n.targets) == 1
                   and getattr(n.targets[0], "id", "") == after), None) if after else None
        if at is None:
            lines = lines[:len(lines) - (1 if lines and not lines[-1] else 0)] + [lit, ""]
        else:
            lines[at:at] = [lit]
    path.write_text("\n".join(lines), encoding="utf-8")


def swap(rep, runner, rest, a) -> int:
    """swap ID ITEM [--spot chart-2] [--slot SLOT=COL ...]: the visual of a section (ID: its file id, name or number) or of
    a text box (ID: its name) replaced by another library item, through item.js script ITEM --from <old>. Its sources and
    every slot the new item shares are kept; it asks only for the new item's other slots. The old script is kept in
    <name>.visual.old.txt."""
    use = "use: python run.py swap <section id | text name> <library id> [--spot chart-2] [--slot SLOT=COLUMN ...]"
    if len(rest) != 2 or not re.fullmatch(r"[A-Z]{2}-\d{2,}", rest[1].upper()):
        raise Stop(use)
    target, iid = rest[0], rest[1].upper()
    retired_stop(iid)
    texts = getattr(rep, "TEXTS", None) or {}
    spot = (a.spot or "chart").strip()
    if not re.fullmatch(r"chart(-\d+)?", spot):
        raise Stop(f"--spot is chart (the section's visual) or chart-2, chart-3 (its second, third box), not {spot}")
    if target in texts:
        if spot != "chart":
            raise Stop("a text box has one box: leave out --spot")
        vfile, res, sec = TEXTS_DIR / f"{target}.visual.js", None, None
    else:
        sid = _section_of(rep, target)
        sec = rep.ALL_SECTIONS[sid]
        n = spot.partition("-")[2]
        vfile = SECTIONS_DIR / (f"{sid}.visual.js" if not n else f"{sid}.visual-{n}.js")
        res = runner.run(sec["analytic"])
    if not vfile.is_file():
        raise Stop(f"{vfile.relative_to(ROOT).as_posix()} is not there: nothing to swap. A new visual: python run.py add-section "
                   "(or add-text)")
    ofile = vfile.with_name(vfile.name[:-3] + ".old.txt")
    if ofile.exists():
        raise Stop(f"{ofile.relative_to(ROOT).as_posix()} is there from before: redo any hand edits from it, delete it, then swap")
    rel = vfile.relative_to(ROOT).as_posix()
    old = vfile.read_text(encoding="utf-8")
    hd = vis_header(old)
    if not hd["file"]:
        raise Stop(f"{rel}: its header names no rows (const file), so there is nothing to keep")
    rows = source_rows(hd["file"], res, rel, runner)
    lib = find_library(rep, a.library)
    if sec is None:   # a text box: the new text box's folder; every const the two scripts share is carried over
        folder, meta = piece_item(lib, iid, "layout")
        tfiles = piece_files(folder)
        if "text.visual.js" not in tfiles:
            raise Stop(f"{iid} ({meta.get('name')}) is not a text box: it has no text.visual.js")
        new_text, info = fill_visual(tfiles["text.visual.js"].read_text(encoding="utf-8"), hd["file"], _cols(a), rows)
        for cname, cval in re.findall(r"^const\s+(\w+)\s*=\s*(.*?);[ \t]*(?://.*)?$", old, re.M):
            if cname not in _cols(a) and not cname.endswith("format") or cname.endswith("_file"):
                new_text, _ = set_const(new_text, cname, cval)
        c = {"name": meta.get("name"), "css": tfiles["text.css"].read_text(encoding="utf-8") if "text.css" in tfiles else "",
             "js": None, "key": None}
        made = {"script": new_text, "manual": [], "info": info, "notes": []}
    else:
        c = json.loads(node_item(lib, iid, "--json"))[0]
        if c.get("script") is None and not c.get("visuals"):
            raise Stop(f"{iid} has no visual script in the library yet, so it cannot take this box's place")
        made = script_from_library(lib, iid, hd["file"], rows, _cols(a), extra=["--from", str(vfile)])
    new = made["script"].rstrip("\n") + "\n"
    ofile.write_text(old, encoding="utf-8")
    vfile.write_text(new, encoding="utf-8")
    was = item_id_of(hd) or "own"
    lay = str(sec.get("layout") or "") if sec is not None and sec.get("frame") else ""   # a library layout round the section
    if sec is not None and spot == "chart":   # the section file: the item's own styles and script, and its description
        sfile = SECTIONS_DIR / sec["file"]
        css = (c.get("css") or "").strip()
        js = (c.get("js") or "").strip()
        lfolder = item_folder(lib, lay) if lay else None
        if lfolder is not None:   # keep the layout's own styles and script beside the new item's
            lf = piece_files(lfolder)
            css = (css + "\n" + (lf["layout.css"].read_text(encoding="utf-8").strip() if "layout.css" in lf else "")).strip()
            js = (js + "\n" + (lf["layout.js"].read_text(encoding="utf-8").strip() if "layout.js" in lf else "")).strip()
        elif lay:
            print(f"note: {lay}'s styles could not be read from the library; add them back to CSS and SCRIPT by hand")
        set_py_value(sfile, "CSS", css or None, f"{iid}'s own styles" + (f" and {lay}'s" if lay else ""), after="BASIS")
        set_py_value(sfile, "SCRIPT", js or None, f"{iid}'s own script" + (f" and {lay}'s" if lay else ""), after="BASIS")
        desc = str(sec.get("description") or "")
        if was != "own" and was in desc:
            set_py_value(sfile, "DESCRIPTION", re.sub(rf"{re.escape(was)}( [a-z0-9-]+)?", f"{iid} {c['name']}", desc, count=1))
    elif sec is None:
        css_f = TEXTS_DIR / f"{target}.css"
        if (c.get("css") or "").strip():
            css_f.write_text(f"/* {iid} {c['name']}'s own styles, copied from the design library. Edit freely. */\n"
                             + c["css"].strip() + "\n", encoding="utf-8")
        elif css_f.exists():
            css_f.unlink()
    print(f"Swapped {rel}: {was} -> {iid} {c['name']}. It still reads {', '.join(vis_header(new)['files'])}; the old script is "
          f"in {ofile.relative_to(ROOT).as_posix()} (redo any hand edits, then delete it). Its header:")
    nh = vis_header(new)
    for ln in new.split("\n")[:nh["lines"]]:
        if ln.strip():
            print(f"  {ln}")
    for m in made.get("manual") or []:
        print(f"MANUAL: {m} ({rel})")
    for m in made.get("info") or []:
        print(f"info: {m}")
    for m in made.get("notes") or []:
        print(f"note: {m}")
    if sec is not None and c.get("key"):
        print(f"note: {iid} has a legend in the library; the section's KEY is unchanged (edit it by hand if it no longer fits)")
    print("Next: python run.py report")
    return 0


def layout_section(rep, runner, sid: str, text: str, a) -> tuple:
    """add-section --layout LY-nn: (the section file with LAYOUT and the layout's CSS and SCRIPT, the other files
    {filename: text}, lines to print). The layout's layout.html becomes sections/sN_<name>.frame.html with its {{chart}},
    {{chart-2}} and {{bullets}} places; the section's visual fills {{chart}}, a second box is sN_<name>.visual-2.js, written
    from the library visual the layout's `boxes:` line names for it."""
    lib = find_library(rep, a.library)
    lay = a.layout.upper()
    folder, meta, boxes = a._layout
    files = piece_files(folder)
    tname, rows = getattr(a, "_table", (None, None))
    said, more = [], {}
    for spot, bid in boxes.items():
        m = re.fullmatch(r"chart-(\d+)", spot)
        if not m:
            continue
        cols = {k.split(".", 1)[1]: v for k, v in (a._spot_slots or {}).items() if k.split(".", 1)[0] == spot}
        try:
            made = script_from_library(lib, bid, tname or "rows", rows, cols)
        except Stop as e:
            said.append(f"note: the {spot} box could not be written ({e}); add it later: python run.py swap {sid} <id> --spot {spot}")
            continue
        more[f"{sid}.visual-{m.group(1)}.js"] = made["script"].rstrip("\n") + "\n"
        said += [f"MANUAL: {q} (sections/{sid}.visual-{m.group(1)}.js)" for q in made.get("manual") or []]
        said += [f"info: {q}" for q in made.get("info") or []]
    more[f"{sid}.frame.html"] = files["layout.html"].read_text(encoding="utf-8")
    text = re.sub(r'(?m)^LAYOUT = .*$', f'LAYOUT = "{lay}"   # a library layout: its markup is {sid}.frame.html', text, count=1)
    for var, fname, note in (("CSS", "layout.css", "the item's and the layout's own styles"),
                             ("SCRIPT", "layout.js", "the item's and the layout's own scripts")):
        if fname not in files or not files[fname].read_text(encoding="utf-8").strip():
            continue
        import ast
        extra = files[fname].read_text(encoding="utf-8").strip()
        tree = ast.parse(text)
        node = next((n for n in tree.body if isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") == var), None)
        if node is not None:
            lines = text.split("\n")
            extra = str(ast.literal_eval(node.value)).strip() + "\n" + extra
            lines[node.lineno - 1:node.end_lineno] = []
            text = "\n".join(lines)
        text = text.rstrip("\n") + "\n" + f"{var} = " + py_block(extra, raw=True) + f"   # {note}\n"
    return text, more, said


# ------------------------------------------------------------------ convert: old-form sections into visual scripts
# A section written before visual scripts held its visual in Python: USE, DATA, SLOTS, NAMES, FORMAT and a CHART dict or
# an HTML string. `python run.py convert` writes each one's sections/sN_<name>.visual.js: the library's own script when
# its item has one (re-added with the section's recorded wiring), else a script written from the CHART dict, else a stub
# with a MANUAL line. The replaced lines go to sN_<name>.visual.old.txt, which no build reads.

CONVERT_DROP = ("USE", "DATA", "SLOTS", "NAMES", "FORMAT", "CHART", "HTML", "SCRIPTS")
CONVERT_COMMENT = re.compile(r"^#\s*(Wiring: the visual's slots|[A-Z]{2}-\d+ takes:|recipe:|[A-Z]{2}-\d+ \S+, copied from the "
                             r"design library|The drawing: its rows refill|Your own chart:|SLOTS column goes|Your own HTML:|"
                             r"puts a SLOTS column|Classes: the library's kit)")
AXIS_TYPES = ("category", "value", "time", "log")
JS_IDENT = re.compile(r"^[A-Za-z_$][\w$]*$")


class JS(str):
    """Code, written into a visual script as it is."""


def js_text(v, ind: int = 0) -> str:
    """A Python value as JavaScript: objects and lists on one line when short, else one entry a line."""
    pad, inner = "  " * ind, "  " * (ind + 1)
    if isinstance(v, JS):
        return str(v)
    if v is None or v is True or v is False:
        return {None: "null", True: "true", False: "false"}[v]
    if isinstance(v, (int, float)):
        return json.dumps(v)
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, (list, tuple)):
        parts = [js_text(x, ind + 1) for x in v]
        one = "[" + ", ".join(parts) + "]"
        return one if len(one) + len(pad) <= 110 and "\n" not in one else "[\n" + "".join(f"{inner}{p},\n" for p in parts) + pad + "]"
    if isinstance(v, dict):
        parts = [f"{k if JS_IDENT.match(str(k)) else json.dumps(str(k))}: {js_text(x, ind + 1)}" for k, x in v.items()]
        one = "{ " + ", ".join(parts) + " }" if parts else "{}"
        return one if len(one) + len(pad) <= 110 and "\n" not in one else "{\n" + "".join(f"{inner}{p},\n" for p in parts) + pad + "}"
    return json.dumps(str(v), ensure_ascii=False)


def js_title(c) -> str:
    """The runtime's h.title: paid_amount -> Paid amount, measure_a -> Measure A."""
    s = re.sub(r"\s+", " ", re.sub(r"[_-]+", " ", str(c))).strip()
    s = re.sub(r"(^|\s)([a-z])(?=\s|$)", lambda m: m.group(1) + m.group(2).upper(), s)
    return s[:1].upper() + s[1:]


def _marks(o) -> list:
    out = []

    def go(x, parent, key):
        if isinstance(x, list):
            for i, v in enumerate(x):
                go(v, x, i)
        elif isinstance(x, dict):
            if isinstance(x.get("slot"), str):
                out.append((x, parent, key))
            for k in list(x):
                go(x[k], x, k)
    go(o, None, None)
    return out


def _parts(spec: str) -> list:
    return [s.strip().lstrip("=") for s in str(spec).split(":")[0].split(",")]


class Unconvertible(Exception):
    """A CHART this writer does not turn into a script (a map series, records, per-point colour columns)."""


def chart_script(chart: dict, smap: dict, names: dict, fmts: dict, note: list, head: str, table: str) -> tuple:
    """An old CHART dict, its slots wired to columns, as a visual script. -> (text, manual lines)."""
    o = copy.deepcopy(chart)
    marks = _marks(o)
    kinds = {s["name"]: s for s in note if "name" in s}
    order = list(kinds) + [k for k in smap if k not in kinds]
    order += [p for m in marks for p in _parts(m[0]["slot"]) if p not in order]
    many = {k: (kinds[k]["count"] in ("one or more", "any")) if k in kinds else len(smap.get(k) or []) > 1 for k in order}
    consts, manual, comments = {}, [], {}
    for k in order:
        cols = smap.get(k) or []
        lit = [c for c in cols if not isinstance(c, str)]
        cols = [c for c in cols if isinstance(c, str)]
        name = k.replace("-", "_")
        if lit:
            comments[name] = f"MANUAL: {k}: was {lit[0]:g} in SLOTS; add a column holding it to the table and name it here"
            manual.append(comments[name])
        consts[name] = cols if many[k] else (cols[0] if cols else None)
        if not cols and k in kinds and kinds[k]["count"] in ("one", "one or more") and name not in comments:
            comments[name] = f"MANUAL: {k}: give a {'number' if kinds[k]['kind'] == 'number' else 'text'} column of {table}"
            manual.append(comments[name])
    fconst = {}
    for k in order:
        cols = [c for c in smap.get(k) or [] if isinstance(c, str)]
        spec = next((new_spec(fmts.get(c) or fmts.get("*")) for c in cols if fmts.get(c) or fmts.get("*")), None)
        if spec:
            fconst[k] = "format" if k == "value" else f"{k.replace('-', '_')}_format"
            consts[fconst[k]] = spec
    own_names = {c: w for c, w in (names or {}).items() if isinstance(w, str) and w != js_title(c)}
    k_ = lambda s: s.replace("-", "_")  # noqa: E731
    one = lambda s: k_(s) if not many.get(s) else f"{k_(s)}[0]"  # noqa: E731
    title = (lambda ce: f"names[{ce}] || h.title({ce})") if own_names else (lambda ce: f"h.title({ce})")
    plain_tpl = re.compile(r"^\$?\{(c|value)(:(short|comma))?\}[%KMB]?$")

    def fmt_label(x, slot):
        for lk in ("label", "endLabel"):
            lb = x.get(lk)
            if isinstance(lb, dict) and slot in fconst and (not lb.get("formatter") or (
                    isinstance(lb.get("formatter"), str) and plain_tpl.match(lb["formatter"]))):
                lb["formatter"] = JS(f"h.fmt({fconst[slot]})")

    def data_of(x, ce):
        styled = [(i, {a: b for a, b in d.items() if a != "value"}) for i, d in enumerate(x.get("data") or [])
                  if isinstance(d, dict) and "value" in d and set(d) - {"value"}]
        for _, st in styled:
            if isinstance(st.get("label"), dict):
                st["label"].pop("formatter", None)
        if not styled:
            return JS(f"rows.map(r => r[{ce}])")
        pick = " : ".join(f"i === {i} ? {js_text(dict(value=JS(f'r[{ce}]'), **st))}" for i, st in styled)
        return JS(f"rows.map((r, i) => {pick} : r[{ce}])")

    def remove(m):
        if isinstance(m[1], list):
            m[1][:] = [x for x in m[1] if x is not m[0]]

    def put(m, value):
        m[1][m[2] if isinstance(m[1], dict) else next(i for i, x in enumerate(m[1]) if x is m[0])] = value

    # value axes: the format of the first series drawn on them
    for key in ("xAxis", "yAxis"):
        axes = o.get(key) if isinstance(o.get(key), list) else [o.get(key)]
        for j, ax in enumerate(axes):
            if not isinstance(ax, dict) or (ax.get("type") or ("value" if key == "yAxis" else "category")) != "value":
                continue
            own = (ax.get("axisLabel") or {}).get("formatter")
            if own and not (isinstance(own, str) and plain_tpl.match(own)):
                continue
            for x, _, _ in marks:
                ps = _parts(x["slot"])
                if str(x.get("type") or "") in AXIS_TYPES or ":" in x["slot"] or int(x.get(key + "Index") or 0) != j:
                    continue
                s = (ps[0] if key == "xAxis" else ps[-1]) if len(ps) > 1 else ps[0]
                if s in fconst:
                    ax["axisLabel"] = {**(ax.get("axisLabel") or {}), "formatter": JS(f"h.fmt({fconst[s]})")}
                    break
    groups = {}
    for m in marks:
        x = m[0]
        if len(_parts(x["slot"])) == 1 and ":" not in x["slot"] and not x["slot"].startswith("=") \
                and str(x.get("type") or "") not in AXIS_TYPES:
            groups.setdefault(_parts(x["slot"])[0], []).append(m)
    for m in reversed(marks):
        x, spec = m[0], m[0].pop("slot")
        ps = _parts(spec)
        if x.get("type") == "map" or "columns" in x or "color_column" in x or "label_column" in x:
            raise Unconvertible(spec)
        if ":" in spec:                                   # a figure: one property takes the first value of a column
            prop, k = spec.split(":", 1)[1], k_(ps[0])
            x[prop] = JS(f"h.first(rows, {one(ps[0])})")
            if str(x.get("type") or "") in AXIS_TYPES or not isinstance(m[1], (list, dict)):
                continue
            put(m, JS(f"...({k} == null ? [] : [{js_text(x)}])") if isinstance(m[1], list)
                else JS(f"{k} == null ? undefined : {js_text(x)}"))
            continue
        if len(ps) > 1:                                   # "x,y": rows of [x, y]; a row with an empty cell left out
            if any(consts.get(k_(p)) in (None, []) for p in ps):
                remove(m)
                continue
            ces = ", ".join(one(p) for p in ps)
            x["data"] = JS(f"rows.filter(r => [{ces}].every(c => r[c] != null)).map(r => [{', '.join(f'r[{one(p)}]' for p in ps)}])")
            fmt_label(x, ps[-1])
            continue
        s = ps[0]
        if str(x.get("type") or "") in AXIS_TYPES:       # an axis takes the slot's first column
            if consts.get(k_(s)) not in (None, []):
                x["data"] = JS(f"h.unique(rows, {one(s)})" if x.get("type") == "category" else f"rows.map(r => r[{one(s)}])")
            continue
        if spec.startswith("="):                          # a follower (a lollipop's dot): the slot's first column
            if consts.get(k_(s)) in (None, []):
                remove(m)
                continue
            x["data"] = data_of(x, one(s))
            fmt_label(x, s)
            continue
        ms = groups.get(s, [])
        idx = next(i for i, g in enumerate(ms) if g[0] is x)
        mixed = len({str(g[0].get("type")) for g in ms}) > 1
        if consts.get(k_(s)) in (None, []):
            remove(m)
            continue
        fmt_label(x, s)
        if not many.get(s) or mixed or not isinstance(m[1], list):
            if idx and not mixed:                         # one column for several marks of one type: the first takes it
                remove(m)
                continue
            x["data"] = data_of(x, one(s))
            if not x.get("name"):
                x["name"] = JS(title(one(s)))
            continue
        last, k = idx == len(ms) - 1, k_(s)
        if not x.get("name"):
            x["name"] = JS(title("c" if last else f"{k}[{idx}]"))
        if last:
            x["data"] = data_of(x, "c")
            body = js_text(x, 2)
            put(m, JS(f"...{k}{f'.slice({idx})' if idx else ''}.map(c => ({body}))"))
        else:
            x["data"] = data_of(x, f"{k}[{idx}]")
            put(m, JS(f"...({k}.length > {idx} ? [{js_text(x, 2)}] : [])"))
    for ax in (o.get("yAxis") if isinstance(o.get("yAxis"), list) else [o.get("yAxis")]):   # room for a named value axis
        if isinstance(ax, dict) and ax.get("name") and ax.get("show") is not False and (ax.get("nameLocation") or "end") == "end":
            g = o.get("grid")
            if isinstance(g, dict) and isinstance(g.get("top"), (int, float)) and g["top"] < 36:
                g["top"] = 36
    names_c = ["file"] + list(consts)
    w = max(len(n) for n in names_c)
    lines = [head] + ([f"// data: {'; '.join(s['name'] + ' (' + s['kind'] + ', ' + s['count'] + ')' for s in note if 'name' in s)}"]
                      if note and all("name" in s for s in note) else [])
    lines.append(f"const {'file'.ljust(w)} = {json.dumps(table)};")
    for n, v in consts.items():
        lines.append(f"const {n.ljust(w)} = {json.dumps(v, ensure_ascii=False)};" + (f"   // {comments[n]}" if n in comments else ""))
    lines.append("")
    if own_names:
        lines.append(f"const names = {js_text(own_names)};   // the words a reader sees for a column")
        lines.append("")
    lines.append(f"export default (rows, h) => ({js_text(o)});")
    return "\n".join(lines) + "\n", manual


def stub_script(head: str, table: str, stem: str) -> str:
    return (f"{head}\n// MANUAL: write this visual again: its old form is in {stem}.visual.old.txt. Return an ECharts option, a "
            "draw function (el) => { ... } or h.html`...`\n"
            f"const file = {json.dumps(table)};\n\n"
            "export default (rows, h) => h.html`<p class=\"lib-note\">This visual is still to be written again.</p>`;\n")


def _old_lines(text: str, names) -> tuple:
    """(the section file without those top-level assignments and the old wiring comments, the lines taken out, where the
    first one was)."""
    import ast
    tree = ast.parse(text)
    lines = text.split("\n")
    drop = set()
    for st in tree.body:
        if isinstance(st, ast.Assign) and len(st.targets) == 1 and isinstance(st.targets[0], ast.Name) and st.targets[0].id in names:
            drop.update(range(st.lineno - 1, st.end_lineno))
    drop.update(i for i, ln in enumerate(lines) if CONVERT_COMMENT.match(ln))
    first = min(drop) if drop else len(lines)
    kept = [ln for i, ln in enumerate(lines) if i not in drop]
    return kept, [lines[i] for i in sorted(drop)], first - sum(1 for i in drop if i < first)


PH_RE = re.compile(r"\{([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)(?::([^{}]*))?\}")


def js_template(s: str) -> str:
    """Text as the literal part of a JS template string."""
    return s.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")


def figures_script(markup: str, head: str, base: str, rep, runner) -> tuple:
    """(a visual script returning markup as h.html, MANUAL lines): each {section.metric:format} placeholder in it becomes a
    column const (base, base_2, ...; their formats format, base_2_format, ...) of that section's "<section id>::metrics"
    (the first section read is const file, each other one a <name>_file), read with h.first and h.format."""
    srcs, slots, consts, note, manual = [], {}, [], [], []
    names = {SECTION_FILE_RE.match(s).group(2): s for s in list(getattr(rep, "ALL_SECTIONS", {}) or rep.SECTION_IDS)}

    def expr(m):
        field, spec = m.group(1), m.group(2) or ""
        if "." not in field:
            manual.append(f"{m.group(0)} names no section: write it as a figure from the header")
            return js_template(m.group(0))
        sec, key = field.split(".", 1)
        if sec == "params":
            v = runner.all_params().get(key)
            manual.append(f"{m.group(0)} was a threshold from PARAMS, now typed as {fmt_value(v, spec)}: give it a column or keep it")
            return js_template(fmt_value(v, spec))
        sid = names.get(sec) or (sec if sec in names.values() else None)
        if not sid:
            manual.append(f"{m.group(0)}: no section {sec}: write it as a figure from the header")
            return js_template(m.group(0))
        name = SECTION_FILE_RE.match(sid).group(2)
        src = f"{sid}::metrics"
        if src not in [s for _, s in srcs]:
            srcs.append(("file" if not srcs else f"{name}_file", src))
        cname = next(c for c, s in srcs if s == src)
        try:
            v = runner.run(name)["metrics"].get(key)
        except Stop:
            v = None
        numeric = isinstance(v, (int, float)) and not isinstance(v, bool)
        k = (src, key, spec if numeric else "")
        if k not in slots:
            slot = base if not slots else f"{base}_{len(slots) + 1}"
            slots[k] = slot
            fmt = (new_spec(spec) if spec else ",") if numeric else None
            if fmt and fmt.lstrip("+") in ("short", "$short"):   # the old words had no decimal from 10 up (719K, not 719.4K)
                a = abs(float(v))
                a = next((a / s for s in (1e9, 1e6, 1e3) if a >= s), a)
                fmt += ".0" if a >= 10 else ""
            consts.append((slot, key, fmt))
            note.append(f"{slot} ({'number' if numeric else 'text'}, figure)")
        slot = slots[k]
        fmt = next(f for s_, _, f in consts if s_ == slot)
        rows = "rows" if cname == "file" else f"files[{cname}]"
        fname = "format" if slot == base else f"{slot}_format"
        return "${" + (f"h.format(h.first({rows}, {slot}), {fname})" if fmt else f"h.first({rows}, {slot})") + "}"

    out, last = [], 0
    for m in PH_RE.finditer(markup):
        out.append(js_template(markup[last:m.start()]))
        out.append(expr(m))
        last = m.end()
    out.append(js_template(markup[last:]))
    if not srcs:
        srcs.append(("file", f"{rep.SECTION_IDS[0]}::metrics" if rep.SECTION_IDS else "data/figures.csv"))
    pairs = [(c, s) for c, s in srcs]
    for slot, key, fmt in consts:
        pairs.append((slot, key))
        if fmt:
            pairs.append(("format" if slot == base else f"{slot}_format", fmt))
    w = max(len(c) for c, _ in pairs)
    lines = [head] + ([f"// data: {'; '.join(note)}"] if note else [])
    lines += [f"// MANUAL: {x}" for x in manual]
    lines += [f"const {c.ljust(w)} = {json.dumps(v, ensure_ascii=False)};" for c, v in pairs]
    body = "".join(out).strip("\n")
    return "\n".join(lines) + "\n\nexport default (rows, h, files) => h.html`\n" + body + "`;\n", manual


def _drop_assignments(path: Path, names, comment_words=()) -> list:
    """Top-level assignments of those names taken out of a .py file (with the comment lines right above the first one that
    hold any of comment_words); returns the names taken out."""
    import ast
    src = path.read_text(encoding="utf-8")
    lines, drop, gone, starts = src.split("\n"), set(), [], []
    for st in ast.parse(src).body:
        if isinstance(st, ast.Assign) and len(st.targets) == 1 and getattr(st.targets[0], "id", "") in names:
            drop.update(range(st.lineno - 1, st.end_lineno))
            gone.append(st.targets[0].id)
            starts.append(st.lineno - 1)
    for s0 in starts if comment_words else []:   # the comment block right above any of them, when it speaks of them
        i, block = s0 - 1, []
        while i >= 0 and lines[i].lstrip().startswith("#"):
            block.append(i)
            i -= 1
        if any(any(w in lines[k].lower() for w in comment_words) for k in block):
            drop.update(block)
    out = []
    for i, ln in enumerate(lines):   # a run of lines taken out leaves one blank line where it was, not two
        if i in drop or (not ln.strip() and out and not out[-1].strip() and (i - 1) in drop):
            continue
        out.append(ln)
    path.write_text("\n".join(out), encoding="utf-8")
    return gone


def convert_masthead(rep, runner) -> int:
    """report.py's masthead settings (TITLE, DESCRIPTION, PREPARED_BY, DATE, PERIOD, LOGO) typed into page.html's masthead
    spots, then deleted from report.py. A placeholder in PERIOD becomes the period box, masthead.visual.js."""
    olds = getattr(rep, "OLD_MASTHEAD", None) or []
    if not olds:
        return 0
    page = _page()
    m = MASTHEAD_RE.search(page)
    if not m:
        print("note: page.html has no masthead block (it predates mastheads): report.py's masthead settings are left as they are")
        return 0
    vals = getattr(rep, "OLD_VALUES", {}) or {}
    filler = Filler(runner)
    today = dt.date.today()
    put, said = {}, []
    put["title"] = html.escape(str(vals.get("TITLE") or rep.TITLE))
    desc = vals.get("DESCRIPTION", None)
    if desc is None:
        desc = "" if _same(str(vals.get("TITLE") or rep.TITLE), rep.QUESTION) else rep.QUESTION
    desc = str(desc or "").strip()
    if PH_RE.search(desc):
        desc = filler.fill(desc, "report.py DESCRIPTION", [], check=False)
        said.append("MANUAL: page.html masthead description: its figures were placeholders and are now typed; give them a "
                    "box or keep them as words")
    put["description"] = rich(desc) if desc else ""
    put["prepared-by"] = html.escape(str(vals.get("PREPARED_BY") or "").strip())
    d = vals.get("DATE", None)
    put["date"] = html.escape(f"{today.day} {today:%B %Y}" if d is None else str(d).strip())
    period = str(vals.get("PERIOD") or "").strip()
    if PH_RE.search(period):
        mk = re.search(r'data-masthead="([^"]+)"', m.group(2))
        head = (f"// {m.group(1)} {mk.group(1) if mk else 'masthead'}, copied from the design library (converted from its old "
                "form). Edit freely.")
        script, manual = figures_script(html.escape(period, quote=False), head, "value", rep, runner)
        script = script.replace("h.html`\n", "h.html`", 1)
        (ROOT / MASTHEAD_FILE).write_text(script, encoding="utf-8")
        put["period"] = f'<span data-visual-file="{MASTHEAD_FILE}"></span>'
        said.append(f"period: its placeholders became the period box, {MASTHEAD_FILE}")
        said += [f"MANUAL: {x} ({MASTHEAD_FILE})" for x in manual]
    else:
        put["period"] = html.escape(period)
    put["logo"] = logo_markup(vals.get("LOGO", ""))
    tree, seen = h_parse(m.group(2)), set()

    def fill(n, _):
        s = h_attr(n, "data-spot")
        if s in put:
            n["children"] = [put[s]] if put[s] else []
            seen.add(s)
            return False
    h_walk(tree, fill)
    for spot, key in FIELDS.items():
        if spot not in seen and put.get(spot):
            said.append(f"note: {key} has no spot in masthead {m.group(1)}: dropped ({put[spot][:60]})")
    page = page[:m.start(2)] + h_serialize(tree) + page[m.end(2):]
    OLD_PAGE_FILE.write_text(page, encoding="utf-8")
    gone = _drop_assignments(ROOT / "report.py", set(MASTHEAD_SETTINGS), ("page top", "masthead", "closes up", "placeholders"))
    print(f"page.html: the masthead's words typed into its block from report.py {', '.join(gone)}; those settings are deleted "
          "(edit the words in page.html)")
    for ln in said:
        print(f"  {ln}")
    return 1


SETTINGS_CSS = r"""/* Page settings and the report's own look: change them freely, then python run.py report. Only the theme's tokens are used,
   so a theme change restyles it. */
  /* Page settings: change these freely, then python run.py report. */
  :root {
    --section-gap: 40px;     /* space between sections */
    --text-share: 5fr;       /* side by side: width of the text ... */
    --visual-share: 7fr;     /* ... and of the visual */
    --page-width: 1120px;
    --chart-height: 340px;   /* every chart; one section: HEIGHT = 420 in its file */
  }

  /* The report's own look. Uses only the theme's tokens, so a theme change restyles it. */
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; background: var(--paper); color: var(--ink); font: 15px/1.55 var(--body-font);
         font-variant-numeric: lining-nums; }
  a { color: var(--blue); text-decoration: none; }
  a:hover { text-decoration: underline; }
  code { font-size: .92em; background: var(--wash); border: 1px solid var(--rule); border-radius: 3px; padding: 0 4px; }
  .label { font-size: 11.5px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: var(--blue); }
  h1, h2, h3 { font-family: var(--heading-font); }

  /* the frame: how the report sits in the shell and under the masthead (by the shell's kind, so any shell fits) */
  [data-shell] { background: var(--paper); }
  [data-shell="readout"] .sh-col { width: min(calc(var(--page-width) - 80px), calc(100% - 80px)); }
  [data-shell="readout"] > [data-spot="masthead"] [data-masthead] {
    padding-left: max(40px, calc((100% - var(--page-width)) / 2 + 40px));
    padding-right: max(40px, calc((100% - var(--page-width)) / 2 + 40px)); }
  [data-spot="sections"] > .sec + .sec { margin-top: calc(var(--section-gap) * .8); }
  [data-spot="sections"] > .answer { margin-bottom: 8px; }
  [data-shell="tabs"] [data-spot="sections"] > section { margin-top: 0; padding-top: 4px; border-top: 0; }
  html.is-export [data-shell="tabs"] [data-spot="sections"] > section[data-tab-hidden]:not([hidden]),
  html.all-tabs [data-shell="tabs"] [data-spot="sections"] > section[data-tab-hidden]:not([hidden]) { display: block; }
  html.is-export [data-shell="tabs"] [data-spot="sections"] > section + section,
  html.all-tabs [data-shell="tabs"] [data-spot="sections"] > section + section { margin-top: 40px; padding-top: 32px; border-top: 1px solid var(--rule); }
  [data-spot="footer"] > .foot-body { flex: 1 1 100%; }

  /* the masthead's period box (masthead.visual.js) sits in its line of text */
  [data-masthead] [data-visual], [data-masthead] [data-visual] > .visual-out { display: inline; }

  /* controls: under the masthead sit in the shell's own band (.sh-controls); at the top of a section, here */
  .sec-controls { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 14px 32px; margin: 0 0 22px; }

  /* the answer */
  .answer { background: var(--paper); border: 1px solid var(--rule); border-left: 5px solid var(--blue);
            border-radius: var(--radius); padding: 22px 28px 22px 26px; }
  .answer .headline { font-size: 22px; line-height: 1.35; font-weight: 600; color: var(--navy); margin: 6px 0; max-width: 40em; }
  .answer .basis { font-size: 13px; color: var(--muted); margin: 0; max-width: 60em; }
  .answer .bullets { margin-top: 16px; font-size: 15.5px; max-width: 56em; }

  /* figures in the answer: one row, equal width */
  .kpis { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(150px, 250px); gap: 0; }
  .answer .kpis { margin-top: 20px; padding-top: 18px; border-top: 1px solid var(--rule); }
  .kpi { border-left: 3px solid var(--rule); padding: 2px 16px 2px 14px; }
  .kpi:first-child { border-left-color: var(--blue); }
  .kpi-value { font-size: 30px; line-height: 1.1; font-weight: 700; color: var(--navy); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .kpi-label { font-size: 13px; color: var(--ink); margin-top: 4px; font-weight: 600; }
  .kpi-note { font-size: 12.5px; color: var(--muted); margin-top: 1px; }
  .sec .sec-content > .kpis { margin: 4px 0 22px; }

  /* bullets */
  .bullets { list-style: none; margin: 0; padding: 0; max-width: 46em; }
  .bullets li { position: relative; padding-left: 20px; margin: 0 0 10px; }
  .bullets li:last-child { margin-bottom: 0; }
  .bullets li::before { content: ""; position: absolute; left: 2px; top: .62em; width: 7px; height: 7px; background: var(--blue); }
  .bullets strong { color: var(--navy); }
  .bullets.cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 24px; max-width: none; }
  .bullets.cols li { padding: 12px 0 0; margin: 0; border-top: 2px solid var(--navy); }
  .bullets.cols li::before { display: none; }

  /* contents */
  .contents { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px 32px;
              padding: 20px 0 22px; border-bottom: 1px solid var(--rule); font-size: 14px; line-height: 1.4; }
  .contents .label { grid-column: 1 / -1; color: var(--muted); }
  .contents a { color: var(--ink); display: grid; grid-template-columns: 30px minmax(0, 1fr); }
  .contents .num { color: var(--blue); font-weight: 700; }

  /* sections: LAYOUT in a section file is side, flip, above or below */
  .sec { padding: var(--section-gap) 0 8px; }
  .sec + .sec { border-top: 1px solid var(--rule); margin-top: calc(var(--section-gap) * .8); }
  .sec-head { display: grid; grid-template-columns: 52px minmax(0, 1fr); align-items: start; margin-bottom: 20px; }
  .sec-head .num { font-size: 26px; line-height: 1.1; font-weight: 300; color: var(--blue); font-variant-numeric: tabular-nums; }
  h2 { font-size: 22px; line-height: 1.3; margin: 0; color: var(--navy); font-weight: var(--heading-weight); max-width: 38em; }
  .body { display: grid; gap: 22px 40px; align-items: start; }
  .body .text { grid-area: text; min-width: 0; padding-top: 6px; font-size: 15.5px; }
  .body .visual { grid-area: visual; min-width: 0; }
  .lay-side { grid-template-columns: minmax(0, var(--text-share)) minmax(0, var(--visual-share)); grid-template-areas: "text visual"; }
  .lay-flip { grid-template-columns: minmax(0, var(--visual-share)) minmax(0, var(--text-share)); grid-template-areas: "visual text"; }
  .lay-above { grid-template-areas: "visual" "text"; }
  .lay-below { grid-template-areas: "text" "visual"; }
  .lay-one { grid-template-columns: minmax(0, 1fr); }
  .body.lay-one > .text, .body.lay-one > .visual { grid-area: auto; }
  .chart-error { color: var(--muted); font-style: italic; padding: 24px 0; }
  .export { font-size: 13px; color: var(--muted); margin: 14px 0 0; }

  /* footer */
  footer h3 { font-size: 11.5px; letter-spacing: .09em; text-transform: uppercase; color: var(--navy); margin: 0 0 14px; }
  footer h4 { font-size: 12.5px; color: var(--ink); margin: 0 0 4px; }
  footer ul { margin: 0 0 14px; padding-left: 18px; }
  footer li { margin: 2px 0; }
  footer p { margin: 0 0 12px; }
  .foot-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr); gap: 36px; }
  .foot-line { border-top: 1px solid var(--rule); padding-top: 12px; margin-top: 4px; }

  @media screen and (max-width: 640px) {
    [data-shell="readout"] .sh-col { width: calc(100% - 32px); }
    [data-shell="readout"] > [data-spot="masthead"] [data-masthead] { padding-left: 16px; padding-right: 16px; }
  }
  @media screen and (max-width: 820px) {
    .lay-side, .lay-flip { grid-template-columns: minmax(0, 1fr); grid-template-areas: "text" "visual"; }
    .foot-grid { grid-template-columns: 1fr; gap: 22px; }
    .kpis { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 14px; }
    .sec-head { grid-template-columns: 40px minmax(0, 1fr); }
  }
  @media print {
    @page { margin: 14mm 12mm; }
    body { font-size: 10.5pt; }
    [data-shell="readout"] .sh-col { width: auto; margin-left: 14px; margin-right: 14px; }
    [data-shell="readout"] > [data-spot="masthead"] [data-masthead] { padding-left: 14px; padding-right: 14px; }
    .contents { display: none; }
    .sec { padding-top: 22px; }
    .sec-head, h2 { break-after: avoid; }
    .body, .answer, .kpis, .sec-controls, [data-item] { break-inside: avoid; }
    footer { break-inside: avoid; }
  }
"""


# ------------------------------------------------------------------ convert: the old page.html, controls and frames
# An old-form report keeps its page in one file, page.html (theme tokens, masthead and frame blocks with the masthead's words
# typed in, the page settings), its controls as one controls/NAME.html holding a data-shows list, and a section's layout markup
# as FRAME in its .py. `python run.py convert` splits them into the new form; page.html is kept as page.html.old.txt.

OLD_PAGE_FILE = ROOT / "page.html"
MASTHEAD_RE = re.compile(r"<!-- masthead (MH-\d+) -->\n([\s\S]*?)\n?<!-- /masthead -->")
FRAME_RE = re.compile(r"<!-- frame (SH-\d+) -->")
FIELDS = {"title": "TITLE", "description": "DESCRIPTION", "prepared-by": "PREPARED_BY", "date": "DATE",
          "period": "PERIOD", "logo": "LOGO"}
OLD_SHOWS_RE = re.compile(r'<script type="application/json" data-shows>([\s\S]*?)</script>')


def _page() -> str:
    if not OLD_PAGE_FILE.exists():
        raise Stop("page.html is missing")
    return OLD_PAGE_FILE.read_text(encoding="utf-8")


def masthead_spot_text(spot: str) -> str:
    """The words typed in one spot of the old page.html's masthead block ("" when none)."""
    try:
        m = MASTHEAD_RE.search(OLD_PAGE_FILE.read_text(encoding="utf-8"))
    except OSError:
        return ""
    if not m:
        return ""
    found = []
    h_walk(h_parse(m.group(2)), lambda n, _: (found.append(n), False)[1] if h_attr(n, "data-spot") == spot and not found else None)
    return plain_text(h_serialize(found[0])) if found else ""


def page_title(fallback: str = "") -> str:
    """The title typed in the old page.html's masthead (a report with no page-map.json yet)."""
    return masthead_spot_text("title") or fallback


def old_shows_of(markup: str):
    """An old control's data-shows list (a dict), or None when it has none."""
    m = OLD_SHOWS_RE.search(markup)
    if not m:
        return None
    try:
        d = json.loads(m.group(1).strip() or "{}")
    except ValueError:
        return {}
    return d if isinstance(d, dict) else {}


def old_report_forms(rep) -> list:
    """The old-form pieces outside the section visuals, each named: page.html, controls with a data-shows block, texts/*.html,
    report.py's SECTIONS, CONTROLS, TEXTS and masthead settings, WHEN in a section, data-when in a visual script. A build stops
    on them and names convert."""
    out = []
    if OLD_PAGE_FILE.is_file():
        out.append(f"page.html (now page/ files and the map's theme, frame and masthead lines)")
    if getattr(rep, "OLD_NAMES", None):
        out.append(f"report.py {', '.join(rep.OLD_NAMES)} (now in {MAP_NAME})")
    if getattr(rep, "OLD_MASTHEAD", None):
        out.append(f"report.py {', '.join(rep.OLD_MASTHEAD)} (the masthead's words are in {MAP_NAME})")
    if CONTROLS_DIR.is_dir():
        for f in sorted(CONTROLS_DIR.glob("*.html")):
            if OLD_SHOWS_RE.search(f.read_text(encoding="utf-8")) or not f.with_suffix(".js").is_file():
                out.append(f"controls/{f.name} (its list and script are now controls/{f.stem}.js)")
    if TEXTS_DIR.is_dir():
        out += [f"texts/{f.name}" for f in sorted(TEXTS_DIR.glob("*.html"))]
    for stem, sec in (getattr(rep, "ALL_SECTIONS", None) or {}).items():
        if "when" in sec:
            out.append(f"sections/{stem}.py WHEN")
    for f in sorted(list(SECTIONS_DIR.glob("*.visual*.js")) + (list(TEXTS_DIR.glob("*.visual.js")) if TEXTS_DIR.is_dir() else [])):
        if WHEN_ATTR_RE.search(f.read_text(encoding="utf-8")):
            out.append(f"{f.parent.name}/{f.name} data-when")
    return out


def convert_page(rep, a) -> int:
    """page.html split into page/: its theme tokens (and font) into theme.css, settings.css from the skill's template with the
    page's own settings put in, the frame and the masthead copied from the library folders its markers name, masthead.visual.js
    moved in; the map's theme, frame and masthead lines written; page.html kept as page.html.old.txt."""
    if not OLD_PAGE_FILE.is_file():
        return 0
    page = _page()
    lib = find_library(rep, a.library)
    said = []
    tok = re.search(r'<style id="tokens"([^>]*)>([\s\S]*?)</style>', page)
    tid = re.search(r'data-theme="([^"]+)"', tok.group(1)).group(1) if tok and 'data-theme="' in tok.group(1) else ""
    PAGE_DIR.mkdir(exist_ok=True)
    if tok:
        head = f"/* {tid} theme, converted from page.html. Edit freely. */\n" if tid else "/* theme, converted from page.html. Edit freely. */\n"
        (PAGE_DIR / "theme.css").write_text(head + tok.group(2).strip() + "\n", encoding="utf-8")
        fonts = re.search(r'<style id="theme-fonts">([\s\S]*?)</style>', page)
        if fonts:
            (PAGE_DIR / "theme-fonts.css").write_text("/* theme font, converted from page.html. */\n" + fonts.group(1).strip() + "\n", encoding="utf-8")
        for lic in sorted(ROOT.glob("*.txt")):   # a font licence that travelled beside the report
            if "licen" in lic.read_text(encoding="utf-8", errors="ignore")[:400].lower() or "OFL" in lic.name:
                shutil.move(str(lic), str(PAGE_DIR / lic.name))
                said.append(f"{lic.name} moved into page/")
        said.append("page/theme.css" + (" and theme-fonts.css" if fonts else ""))
    else:
        print("note: page.html has no theme tokens block: copy a theme: python run.py theme TH-01")
    # settings.css: the skill's template, with the page's own spacing and width settings
    mine = {k: v.strip() for k, v in re.findall(r"(--(?:section-gap|text-share|visual-share|page-width|chart-height))\s*:\s*([^;]+);",
                                                (re.search(r'<style id="page-settings">([\s\S]*?)</style>', page) or [0, ""])[1])}
    tpl = SETTINGS_CSS
    for k, v in mine.items():
        tpl = re.sub(rf"({re.escape(k)}\s*:\s*)[^;]+;", lambda m, v=v: m.group(1) + v + ";", tpl, count=1)
    (PAGE_DIR / "settings.css").write_text(tpl, encoding="utf-8")
    said.append("page/settings.css")
    sh = FRAME_RE.search(page)
    mh = MASTHEAD_RE.search(page)
    lines = {}
    for kind, found, default, folder_type, names, key in (
            ("shell", sh, "SH-01", "shell", {"frame.html": "frame.html", "frame.css": "frame.css", "frame.js": "frame.js"}, "frame"),
            ("masthead", mh, "MH-03", "masthead", {"masthead.html": "masthead.html", "masthead.css": "masthead.css"}, "masthead")):
        iid = found.group(1) if found else default
        if not found:
            print(f"note: page.html has no {kind} marker: {default} used")
        folder, meta = piece_item(lib, iid, folder_type)
        install_piece(folder, names, said)
        lines[key] = f"page/{key}.html"
    box = ROOT / MASTHEAD_FILE
    if box.is_file():
        put_page_file(PAGE_DIR / MASTHEAD_BOX, box.read_text(encoding="utf-8"))
        box.unlink()
        said.append(f"page/{MASTHEAD_BOX} (moved from beside run.py)")
    elif mh and masthead_spot_text("period") and rep.SECTION_IDS:   # typed period words: kept as a box that returns them
        typed = masthead_spot_text("period").replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")
        (PAGE_DIR / MASTHEAD_BOX).write_text(
            "// own: the period words typed in the old page.html, converted. Edit freely.\n"
            f'const file   = "{rep.SECTION_IDS[0]}::metrics";\n\nexport default (rows, h) => h.html`{typed}`;\n', encoding="utf-8")
        said.append(f"page/{MASTHEAD_BOX}")
        print(f"MANUAL: page/{MASTHEAD_BOX} returns the period words typed in page.html ({masthead_spot_text('period')[:60]}): "
              "make it read the data: python run.py masthead <id> --file <source> --col value=<column>")
    m = copy.deepcopy(rep.MAP) if rep.MAP is not None else read_map()
    if tok:
        m["theme"] = "page/theme.css"
    m["frame"], m["masthead"] = lines["frame"], lines["masthead"]
    write_map(m)
    rep.MAP = m
    OLD_PAGE_FILE.replace(ROOT / "page.html.old.txt")
    print(f"page.html: split into {', '.join(said)}; the map's theme, frame and masthead lines are written. The old file is "
          "page.html.old.txt (the masthead's and frame's own edits are in it: redo them in the new copies, then delete it)")
    return 1


def convert_controls(rep, shows_by_control: dict, a) -> int:
    """Each controls/NAME.html with a data-shows list (or no .js) into controls/NAME.html (its markup, with its options),
    NAME.css and NAME.js (the library control's script, its name, shows and rows set at the top)."""
    if not CONTROLS_DIR.is_dir():
        return 0
    done = 0
    for f in sorted(CONTROLS_DIR.glob("*.html")):
        text = f.read_text(encoding="utf-8")
        listed = old_shows_of(text)
        if listed is None and f.with_suffix(".js").is_file() and f.stem not in shows_by_control:
            continue
        shows = dict(shows_by_control.get(f.stem) or listed or {})
        rows = list(shows.pop("rows", []) or [])
        iid = (re.search(r'data-item="([A-Z]{2}-\d{2,})"', text) or re.search(r"a copy of ([A-Z]{2}-\d{2,})", text) or [0, ""])[1]
        if not iid:
            print(f"MANUAL: controls/{f.name}: no library id found in it, so its script cannot be copied: python run.py add-control")
            continue
        folder, meta = piece_item(find_library(rep, a.library), iid, "control")
        files = piece_files(folder)
        tree = h_parse(text)
        root = next((n for n in _all(tree) if h_attr(n, "data-control") is not None), None)
        if root is None:
            print(f"MANUAL: controls/{f.name}: no element marked data-control")
            continue
        markup = h_serialize(root)
        markup = OLD_SHOWS_RE.sub("", markup).replace("\n\n", "\n").strip()
        old = f.with_name(f.name + ".old.txt")
        old.write_text(text, encoding="utf-8")
        head = f"<!-- {iid} {meta.get('name')}, copied from the design library. Edit freely. -->\n"
        f.write_text(head + markup + "\n", encoding="utf-8")
        _, lib_css, js = split_one_file(files["control.js"].read_text(encoding="utf-8"))
        for const, val in (("name", json.dumps(f.stem)), ("shows", json.dumps(shows, ensure_ascii=False)), ("rows", json.dumps(rows))):
            js, _ = set_const(js, const, val)
        f.with_suffix(".js").write_text(js, encoding="utf-8")
        if lib_css or "control.css" in files:
            f.with_suffix(".css").write_text(f"/* {iid} {meta.get('name')}, copied from the design library. Edit freely. */\n" + lib_css
                                             if lib_css else files["control.css"].read_text(encoding="utf-8"), encoding="utf-8")
        done += 1
        print(f"controls/{f.name}: split into {f.name} (its markup and options), {f.stem}.css and {f.stem}.js ({iid}'s script, "
              f"shows {json.dumps(shows, ensure_ascii=False)}); the old file is {old.name}")
    return done


def convert_frames(rep) -> int:
    """Each section's FRAME (the layout's markup in its .py) into sections/sN_<name>.frame.html with {{chart}} places, FRAME deleted."""
    done = 0
    for stem, sec in (getattr(rep, "ALL_SECTIONS", None) or {}).items():
        old = sec.get("frame_old")
        if not isinstance(old, str) or not old.strip():
            continue
        tree = h_parse(old)

        def swap_boxes(n):
            kids = []
            for k in n["children"]:
                if is_el(k):
                    spot = h_attr(k, "data-spot") or ""
                    if re.fullmatch(r"chart(-\d+)?", spot):
                        kids.append("{{" + spot + "}}")
                        continue
                    if h_attr(k, "data-visual-file") is not None:   # a note's box: the text belongs to the map now
                        continue
                    swap_boxes(k)
                kids.append(k)
            n["children"] = kids
        swap_boxes(tree)
        lay = str(sec.get("layout") or "")
        text = h_serialize(tree).strip()
        (SECTIONS_DIR / f"{stem}.frame.html").write_text(f"<!-- {lay} frame, converted from the section's FRAME. Edit freely. -->\n{text}\n", encoding="utf-8")
        set_py_value(SECTIONS_DIR / f"{stem}.py", "FRAME", None)
        done += 1
        print(f"sections/{stem}.py: FRAME moved into sections/{stem}.frame.html ({lay}); its boxes are {{{{chart}}}} places")
    return done


def convert_map(rep) -> int:
    """page-map.json written from report.py's SECTIONS, CONTROLS and TEXTS and the words typed in page.html's masthead (title,
    description, prepared by, date, logo; they are blanked there, the map fills them at every build); then the three names
    leave report.py. A map already there keeps its own values: only what it lacks is added."""
    if rep.MAP is not None and not rep.OLD_NAMES and not rep.OLD_MASTHEAD:
        return 0
    words, page, m = {}, "", None
    if (ROOT / "page.html").is_file():
        page = _page()
        m = MASTHEAD_RE.search(page)
    tree = h_parse(m.group(2)) if m else None
    if tree is not None:
        def read(n, _):
            spot = h_attr(n, "data-spot")
            key = next((k for k, v in MAP_SPOT.items() if v == spot), None)
            if key and not h_attr(n, "data-visual-file"):
                inner = "".join(h_serialize(c) if isinstance(c, dict) else str(c) for c in n["children"]).strip()
                if key == "logo":
                    img = re.fullmatch(r'<img\b[^>]*?\bsrc="([^"]*)"[^>]*>', inner)
                    words[key] = (html.unescape(img.group(1)) if img and not img.group(1).startswith("data:") else inner)
                else:
                    words[key] = plain_text(inner)
                n["children"] = []
                return False
        h_walk(tree, read)
    entries = [str(s) for s in rep.SECTION_IDS] if rep.MAP is None else list(rep.MAP["sections"])
    controls = dict(getattr(rep, "CONTROLS", None) or {}) if rep.MAP is None else (dict(rep.MAP["controls"]) if isinstance(rep.MAP["controls"], dict) else {})
    inside = {} if rep.MAP is None else dict(rep.MAP["inside"])
    if rep.MAP is None:
        old_texts = getattr(rep, "TEXTS", None) or {}
        top = []
        for name, where in old_texts.items():
            kind, _, sid = str(where).strip().partition(" ")
            if kind == "masthead":
                top.append(f"text: {name}")
            elif kind == "after" and sid in entries:
                entries.insert(text_run_end(entries, entries.index(sid)), f"text: {name}")
            elif kind == "in" and sid in entries:
                inside[name] = sid
            else:
                raise Stop(f'report.py TEXTS: "{name}": "{where}" is not a place. Use "masthead", "in <section id>" or '
                           f'"after <section id>"')
        entries = top + entries
    new = dict(rep.MAP) if rep.MAP is not None else {}
    for k in MAP_WORDS:
        if not str(new.get(k) or "").strip():
            new[k] = words.get(k, "")
    new.update({"controls": controls, "sections": entries, "inside": inside})
    write_map(new)
    gone = _drop_assignments(ROOT / "report.py", set(OLD_NAMES), ("order of the sections", "reader inputs", "summaries and notes"))
    print(f"{MAP_NAME}: written ({len([e for e in entries if entry_text(e) is None])} sections, "
          f"{len([e for e in entries if entry_text(e) is not None]) + len(inside)} texts, {len(controls)} controls; masthead words: "
          f"{', '.join(k for k in MAP_WORDS if new.get(k)) or 'none'})"
          + (f"; report.py {', '.join(gone)} taken out" if gone else ""))
    return 1


def convert_when(rep, shows_out: dict) -> int:
    """Every section's WHEN and every data-when in a visual script folded into the controls' data-shows lists, then the
    marks deleted. A row's data-when-NAME becomes its data-value plus a "rows" entry."""
    files = {f.stem: f for f in sorted(CONTROLS_DIR.glob("*.html"))} if CONTROLS_DIR.is_dir() else {}
    shows = {}
    for n, f in files.items():
        shows[n] = dict(old_shows_of(f.read_text(encoding="utf-8")) or {})
    changed, done = set(), 0
    for stem, sec in rep.ALL_SECTIONS.items():
        if "when" not in sec:
            continue
        for part in [p.strip() for p in str(sec.get("when") or "").split(";") if p.strip()]:
            name, eq, vals = part.partition("=")
            name = name.strip()
            if name not in shows:
                print(f"  MANUAL: sections/{stem}.py WHEN names the control {name}, which is not in controls/: list {stem} "
                      "in that control's data-shows when you add it")
                continue
            if not eq:
                print(f"  MANUAL: sections/{stem}.py WHEN \"{part}\" (a search, range or date control) shows a whole section "
                      f"by its text or data-value; data-shows matches table rows only: list it under \"rows\" in "
                      f"controls/{name}.html if it holds a table")
                continue
            for v in [x.strip() for x in vals.split("|") if x.strip()]:
                lst = shows[name].setdefault(v, [])
                if stem not in lst:
                    lst.append(stem)
            changed.add(name)
        set_py_value(SECTIONS_DIR / sec["file"], "WHEN", None)
        done += 1
        print(f"sections/{stem}.py: WHEN \"{sec.get('when')}\" moved into the controls' data-shows; deleted")
    vis = sorted(SECTIONS_DIR.glob("*.visual*.js")) + (sorted(TEXTS_DIR.glob("*.visual.js")) if TEXTS_DIR.is_dir() else [])
    for f in vis:
        t = f.read_text(encoding="utf-8")
        if not WHEN_ATTR_RE.search(t):
            continue
        owner = re.sub(r"\.visual(-\d+)?\.js$", "", f.name)
        rel = f"{f.parent.name}/{f.name}"

        def rowmark(mm):
            name = mm.group(1)
            if name in shows:
                lst = shows[name].setdefault("rows", [])
                if owner not in lst:
                    lst.append(owner)
                changed.add(name)
            else:
                print(f"  MANUAL: {rel}: data-when-{name} names a control not in controls/")
            return f' data-value="{mm.group(2)}"'
        t2 = re.sub(r'\sdata-when-([\w-]+)="([^"]*)"', rowmark, t)
        for mm in re.finditer(r'\sdata-when="([^"]*)"', t2):
            print(f"  MANUAL: {rel} line {t2[:mm.start()].count(chr(10)) + 1}: data-when=\"{mm.group(1)}\" on a part of the "
                  "visual is deleted; a control shows and hides whole sections and texts (data-shows) and table rows (rows)")
        t2 = re.sub(r'\sdata-when="[^"]*"', "", t2)
        f.write_text(t2, encoding="utf-8")
        done += 1
        print(f"{rel}: its data-when marks folded into the controls' data-shows; deleted")
    for name in sorted(changed):   # convert_controls writes these lists into each control's .js
        shows_out[name] = shows[name]
        done += 1
    return done


def convert_texts(rep, runner) -> int:
    """Every texts/NAME.html into texts/NAME.visual.js: its sentences as the script's h.html, each placeholder a figure const
    of its section's metrics; its styles into texts/NAME.css; the old file kept as texts/NAME.visual.old.txt."""
    if not TEXTS_DIR.is_dir():
        return 0
    done = 0
    for f in sorted(TEXTS_DIR.glob("*.html")):
        name = f.stem
        vfile, ofile = TEXTS_DIR / f"{name}.visual.js", TEXTS_DIR / f"{name}.visual.old.txt"
        if vfile.exists():
            print(f"texts/{f.name}: texts/{vfile.name} is there already; delete texts/{f.name} by hand")
            continue
        raw = f.read_text(encoding="utf-8")
        said = re.search(r"a copy of ([A-Z]{2}-\d+) ([a-z0-9-]+)", raw)
        tree = h_parse(raw)
        kids = tree["children"]
        css = [k["raw"].strip() for k in kids if is_el(k) and k["tag"] == "style" and k["raw"].strip()]
        nodes = [k for k in kids if not (is_el(k) and k["tag"] in ("style", "script")) and not (isinstance(k, dict) and "comment" in k)]
        root = next((k for k in nodes if is_el(k) and h_attr(k, "data-item")), None)
        iid = h_attr(root, "data-item") if root else (said.group(1) if said else "")
        iname = said.group(2) if said and said.group(1) == iid else "text"
        inner = ("".join(h_serialize(c) for c in root["children"]) if root else "".join(h_serialize(k) for k in nodes)).strip("\n")
        if re.search(r'data-spot="chart(-\d+)?"', inner):   # a note that held its section's chart: it now sits beside it
            t2 = h_parse(inner)

            def dropc(n, _):
                n["children"] = [k for k in n["children"] if not (is_el(k) and re.fullmatch(r"chart(-\d+)?", h_attr(k, "data-spot") or ""))]
            h_walk(t2, dropc)
            inner = h_serialize(t2).strip("\n")
        ans = rep.ANSWER
        inner = inner.replace("{answer.headline}", str(ans.get("headline") or "")).replace("{answer.basis}", str(ans.get("basis") or ""))
        head = (f"// {iid} {iname}, copied from the design library (converted from its old form). Edit freely." if iid
                else "// own (converted from its old form)")
        script, manual = figures_script(inner, head, "figure", rep, runner)
        vfile.write_text(script, encoding="utf-8")
        if css:
            (TEXTS_DIR / f"{name}.css").write_text(f"/* {iid} {iname}'s own styles. Edit freely. */\n" + "\n".join(css) + "\n",
                                                   encoding="utf-8")
        ofile.write_text(f"<!-- texts/{f.name} before conversion ({dt.date.today().isoformat()}). No build reads this file: "
                         f"redo any hand edits in {vfile.name}, then delete it. -->\n" + raw, encoding="utf-8")
        f.unlink()
        done += 1
        print(f"texts/{f.name}: wrote texts/{vfile.name} (its words kept, each placeholder a figure from its section's "
              f"metrics){'; its styles in texts/' + name + '.css' if css else ''}; the old file is in texts/{ofile.name}")
        for x in manual:
            print(f"  MANUAL: {x} (texts/{vfile.name})")
        if "WORD:" in inner:
            print(f"  MANUAL: texts/{vfile.name}: sentences still starting WORD: are sample wording: write them")
    return done


def convert(rep, runner, a) -> int:
    """convert: every old-form section into a .visual.js (the replaced lines kept in .visual.old.txt), report.py's masthead
    settings and SECTIONS, CONTROLS, TEXTS into page-map.json, WHEN and data-when into the controls' lists, texts/*.html into
    .visual.js, page.html into page/ files, each control into .html, .css and .js, each FRAME into a .frame.html."""
    import tempfile
    note = copy_runtime(rep)   # the shared files: this report's own copies, from the library once
    if note:
        print(note)
    try:
        lib = find_library(rep, a.library)
    except Stop:
        lib = None
    node = shutil.which("node")
    if not node or lib is None:
        print("note: " + ("Node.js is not on the path" if not node else "the design library is not found")
              + ": every visual is written from its old CHART (or as a stub), none re-added from the library")
    done = 0
    for stem, sec in rep.ALL_SECTIONS.items():
        where, old = f"sections/{stem}.py", old_form(sec)
        if not old:
            continue
        vfile, ofile = SECTIONS_DIR / f"{stem}.visual.js", SECTIONS_DIR / f"{stem}.visual.old.txt"
        if vfile.exists():
            print(f"{where}: {vfile.name} is there already; delete its old lines ({', '.join(old)}) by hand")
            continue
        res = runner.run(sec["analytic"])
        table = sec.get("data") or (next(iter(res["tables"])) if len(res["tables"]) == 1 else None)
        df = table_of(res, table, where) if (table or res["tables"]) else None
        cols = [str(c) for c in df.columns] if df is not None else []
        slots = sec.get("slots") or {}
        used = {c for v in slots.values() for c in (v if isinstance(v, (list, tuple)) else [v]) if isinstance(c, str) and c != "*"}
        smap = {}
        for k, v in slots.items():
            out = []
            for c in (v if isinstance(v, (list, tuple)) else [v]):
                out += [x for x in cols if x not in used] if c == "*" else [c]
            smap[str(k)] = out
        uid, uname = (str(sec.get("use") or "").split(" ") + [""])[:2]
        uid = uid if re.fullmatch(r"[A-Z]{2}-\d{2,}", uid) else ""
        text = (SECTIONS_DIR / f"{stem}.py").read_text(encoding="utf-8")
        mline = re.search(r"^#\s*[A-Z]{2}-\d+ takes: (.+)$", text, re.M)
        note = parse_note(mline.group(1)) if mline else []
        script, how, said, c = None, "", [], {}
        if uid and lib is not None and node:
            c = json.loads(node_item(lib, uid, "--json"))[0]
            note = c.get("data") or note
            if c.get("script") is not None and df is not None:
                with tempfile.TemporaryDirectory(prefix="report-convert-") as tmp:
                    data = Path(tmp) / "rows.json"
                    data.write_text(json.dumps(frame_rows(df, table), ensure_ascii=False), encoding="utf-8")
                    args = ["script", uid, "--file", table, "--data", str(data), "--json"]
                    for k, v in smap.items():
                        v = [x for x in v if isinstance(x, str)]
                        if v:
                            args += ["--col", f"{k}={','.join(v)}"]
                        spec = next((new_spec((sec.get("format") or {}).get(x)) for x in v if (sec.get("format") or {}).get(x)), None)
                        if spec:
                            args += ["--format", f"{k}={spec}"]
                    try:
                        made = json.loads(node_item(lib, *args))
                        script, how = made["script"], f"re-added from the library ({uid})"
                        said = [f"MANUAL: {m}" for m in made.get("manual") or []] + [f"info: {m}" for m in made.get("info") or []]
                    except Stop as e:
                        said = [f"note: {uid} could not be re-added ({e}); written from its old form instead"]
        head = (f"// {uid} {uname or 'item'}, copied from the design library (converted from its old form). Edit freely."
                if uid else "// own (converted from its old form)")
        if script is None and isinstance(sec.get("chart"), dict) and sec.get("html") is None and df is not None:
            try:
                script, said2 = chart_script(sec["chart"], smap, sec.get("names") or {}, sec.get("format") or {}, note, head, table)
                how, said = "written from its old CHART", said + [f"MANUAL: {m}" for m in said2]
            except Unconvertible as e:
                said.append(f"note: its CHART has a part this command does not write ({e}); a stub instead")
        if script is None:
            script, how = stub_script(head, table or "rows", stem), "a stub to write again (MANUAL)"
        keep = set(CONVERT_DROP) | ({"CSS", "SCRIPT"} if how.startswith("re-added") or how.startswith("a stub") else set())
        kept, gone, at = _old_lines(text, keep)
        adds = []
        if how.startswith("re-added"):
            adds += ["CSS = " + py_block(c["css"], raw=True)] if c.get("css") else []
            adds += ["SCRIPT = " + py_block(c["js"], raw=True) + f"   # {uid}'s own script"] if c.get("js") else []
            if c.get("key") and "KEY" not in [ln.split("=")[0].strip() for ln in kept if "=" in ln]:
                adds.append("KEY = " + py_block(c["key"]))
        kept[at:at] = [f"# The visual: {stem}.visual.js ({how}). Its header names the table and columns it reads."]
        body = re.sub(r"\n{4,}", "\n\n\n", "\n".join(kept).rstrip("\n")) + "\n" + ("\n".join(adds) + "\n" if adds else "")
        vfile.write_text(script.rstrip("\n") + "\n", encoding="utf-8")
        ofile.write_text(f"# The visual of {where} before conversion ({dt.date.today().isoformat()}), {how}. No build reads "
                         f"this file: redo any hand edits in {vfile.name}, then delete it.\n\n" + "\n".join(gone) + "\n",
                         encoding="utf-8")
        (SECTIONS_DIR / f"{stem}.py").write_text(body, encoding="utf-8")
        done += 1
        print(f"{where}: wrote sections/{vfile.name} ({how}); the old lines are in sections/{ofile.name}")
        for ln in said:
            print(f"  {ln}")
    shows = {}
    more = convert_masthead(rep, runner) + convert_when(rep, shows) + convert_texts(rep, runner) + convert_map(rep)
    more += convert_page(rep, a) + convert_controls(rep, shows, a) + convert_frames(rep)
    print(f"Converted {done} section{'s' if done != 1 else ''}" + (f" and {more} other piece{'s' if more != 1 else ''}" if more else "")
          + "." + (" Next: python run.py report, then python run.py shot." if done or more else ""))
    return 0


# ------------------------------------------------------------------ dev mode
# `python run.py dev`: the report with a label on every piece, marks on its words and click-to-edit text, served on 127.0.0.1
# from memory. `python run.py shot --dev` pictures the same page. The normal build (`python run.py report`) never calls
# anything below with a Dev, so its page holds no dev label, mark, style or script.

DEV_SENTENCE_END = re.compile(r"[.!?]+[\"')\]]*(?=\s+[\"'(\[*]*[A-Z0-9$\u2022])")   # \u2022: a figure; the next sentence starts
DEV_NOT_END = {"e.g", "i.e", "vs", "approx", "est", "incl", "excl", "no", "nos", "mr", "mrs", "ms", "dr", "st", "u.s", "u.k", "jan",
               "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec"}   # a dot after these ends no sentence
DEV_SENT_RE = re.compile(FIG_O + r"(.*?)" + FIG_S + r"(.*?)" + FIG_C + "|" + TYP_O + r"(.*?)" + TYP_C, re.S)
DEV_UNIT_SPOT = re.compile(r"(headline|text|figure)(-\d+)?")
DEV_TOKEN_T, DEV_TOKEN_F = ("", ""), ("", "")
DEV_MAX_BULLETS = 3
DEV_NOTE_PIECE = "notes"   # the piece a note's check is kept under (commentary.json), wherever the note is shown
DEV_KEPT = "Your typed words are still in the box: copy them before you reload."


def html_is_unit(tag: str, spot: str) -> bool:
    """A piece of a text file that dev mode marks and edits: a list item, a headline, a text or a lone figure spot."""
    return tag == "li" or bool(DEV_UNIT_SPOT.fullmatch(spot or ""))


def dev_nodes(s: str) -> list:
    """A marked text with **bold** as a list of text and <strong> nodes."""
    out, pos = [], 0
    for m in re.finditer(r"\*\*(.+?)\*\*", s):
        g = m.group(1)
        if g.count(FIG_O) != g.count(FIG_C) or g.count(TYP_O) != g.count(TYP_C):   # ** inside a figure's value: left as it is
            continue
        if m.start() > pos:
            out.append(s[pos:m.start()])
        out.append({"tag": "strong", "attrs": [["data-dv-md", None]], "children": [m.group(1)]})
        pos = m.end()
    if pos < len(s):
        out.append(s[pos:])
    return out


DEV_NOTE_ENC = re.compile(NOTE_O + r"C[a-j]+" + NOTE_C)   # a note's place in a marked text (py_unit): no part of a sentence


def _dev_events(children, ev: list):
    for c in children:
        if isinstance(c, str):
            for q, part in enumerate(DEV_NOTE_ENC.split(c) if NOTE_O in c else [c]):
                if q:   # a note between two parts: drawn by note_span with its own tick
                    ev.append(("raw", DEV_NOTE_ENC.findall(c)[q - 1]))
                pos = 0
                for m in DEV_SENT_RE.finditer(part):
                    if m.start() > pos:
                        ev.append(("txt", part[pos:m.start()]))
                    ev.append(("fig", m.group(1), m.group(2)) if m.group(1) is not None else ("typ", m.group(3)))
                    pos = m.end()
                if pos < len(part):
                    ev.append(("txt", part[pos:]))
        elif is_el(c):
            if "raw" in c or c["tag"] in ("script", "style"):
                ev.append(("raw", h_serialize(c)))
                continue
            ev.append(("open", c))
            _dev_events(c["children"], ev)
            ev.append(("close", c))
        elif isinstance(c, dict) and "comment" in c:
            ev.append(("raw", c["comment"]))


def dev_ends(vis: str, m) -> bool:
    """Does this stop end a sentence? Not the dot of an abbreviation (e.g., vs., Sep.) or of an initial."""
    if not m.group(0).startswith("."):
        return True
    w = re.search(r"[A-Za-z.]*$", vis[:m.start()]).group(0).strip(".")
    return not (w.lower() in DEV_NOT_END or len(w) == 1)


def dev_render(children, prefix: str, sink=None) -> str:
    """The unit's words as HTML with the marks: a calculated figure is a chip carrying its placeholder, a typed number a typed
    mark, a sentence with no calculated figure a written mark and one with a calculated figure a formula mark (decided per
    sentence). Each sentence that can be checked (written, or holding a typed figure) carries data-dv-s and data-dv-fp, the
    fingerprint of its words (a calculated figure as its placeholder); sink(list) gets those fingerprints."""
    ev: list = []
    _dev_events(children, ev)
    vis, cuts, sid, with_fig, with_typ, fps = dev_plan(ev)
    if sink is not None:
        sink([fps[i] for i in sorted(fps) if i not in with_fig or i in with_typ])
    cutset, started = set(cuts), set()
    ck = lambda i: f' data-dv-s="{prefix}-{i}" data-dv-fp="{fps[i]}"' if i in fps and (i not in with_fig or i in with_typ) else ""  # noqa: E731
    esc = lambda s: html.escape(s, quote=False)  # noqa: E731
    out, pos = [], 0
    for e in ev:
        k = e[0]
        if k == "open":
            n = e[1]
            out.append("<" + n["tag"] + "".join(f" {a}" if v is None else f' {a}="{v}"' for a, v in n["attrs"]) + ">")
        elif k == "close":
            if not VOID_RE.match(e[1]["tag"]):
                out.append(f"</{e[1]['tag']}>")
        elif k == "raw":
            out.append(e[1])
        elif k == "fig":
            raw = e[1]
            metric, _, spec = raw[1:-1].partition(":")
            i = sid(pos)
            started.add(i)
            out.append(f'<span class="dv-fig" contenteditable="false"{ck(i)} data-ph="{html.escape(raw)}" '
                       f'data-dv-tip="{html.escape(metric.split("!")[0])} · format {html.escape(spec) if spec else "none"}">{esc(e[2])}</span>')
            pos += 1
        elif k == "typ":
            i = sid(pos)
            started.add(i)
            out.append(f'<span class="dv-typed"{ck(i)} data-dv-tip="typed figure: not filled from data">{esc(e[1])}</span>')
            pos += 1
        else:
            s = e[1]
            bounds = [0] + [c - pos for c in cuts if pos < c < pos + len(s)] + [len(s)]
            for a, b in zip(bounds, bounds[1:]):
                seg, i = s[a:b], sid(pos + a)
                if not seg.strip():
                    out.append(esc(seg))
                    continue
                # the span runs from the sentence's first word to its last: spaces inside the sentence stay inside the mark
                last = pos + b in cutset or pos + b == len(vis)
                lead = re.match(r"\s*", seg).group(0) if i not in started else ""
                trail = re.search(r"\s*$", seg).group(0) if last else ""
                started.add(i)
                kind = "dv-w" if i not in with_fig else "dv-f"
                out.append(f'{esc(lead)}<span class="dv-s {kind}"{ck(i)}>{esc(seg[len(lead):len(seg) - len(trail)])}</span>{esc(trail)}')
            pos += len(s)
    return "".join(out)


def dev_plan(ev: list) -> tuple:
    """Where a unit's sentences start and end, decided from its events (txt, fig, typ, open, close): -> (vis, cuts, sid,
    with_fig, with_typ, fps). vis is the words with each figure as one character; sid(position) is the sentence number;
    fps the fingerprint of each sentence's words (a calculated figure as its placeholder, e[1] of its event)."""
    import bisect
    import hashlib
    vis = "".join(e[1] if e[0] == "txt" else "•" for e in ev if e[0] in ("txt", "fig", "typ"))
    bold_ends, p0 = set(), 0   # a bold lead-in is part of the sentence after it: no cut where a bold run ends
    for e in ev:
        if e[0] == "txt":
            p0 += len(e[1])
        elif e[0] in ("fig", "typ"):
            p0 += 1
        elif e[0] == "close" and e[1]["tag"] in ("strong", "b"):
            bold_ends.add(p0)
    cuts = sorted({m.end() for m in DEV_SENTENCE_END.finditer(vis) if m.end() < len(vis) and dev_ends(vis, m)} - bold_ends)
    sid = lambda p: bisect.bisect_right(cuts, p)  # noqa: E731
    with_fig, with_typ, words, pos = set(), set(), {}, 0
    for e in ev:
        if e[0] == "txt":
            for a, b in zip([0] + [c - pos for c in cuts if pos < c < pos + len(e[1])], [c - pos for c in cuts if pos < c < pos + len(e[1])] + [len(e[1])]):
                words.setdefault(sid(pos + a), []).append(e[1][a:b])
            pos += len(e[1])
        elif e[0] in ("fig", "typ"):
            if e[0] == "fig":
                with_fig.add(sid(pos))
            else:
                with_typ.add(sid(pos))
            words.setdefault(sid(pos), []).append(e[1] if e[0] == "fig" else e[1])
            pos += 1
    fps = {i: hashlib.sha1(re.sub(r"\s+", " ", "".join(w)).strip().encode("utf-8")).hexdigest()[:12] for i, w in words.items()}
    return vis, cuts, sid, with_fig, with_typ, fps


def dev_unit_attrs(uid, part, mode, ok, text_hint=""):
    if ok:
        return f' data-dv-id="{uid}" data-dv-part="{part}" data-dv-mode="{mode}" data-dv-tip="{part} · click to edit"'
    return f' data-dv-part="{part}" data-dv-tip="{part} · made by code: not editable here, ask for the change by label {part}"'


class Dev:
    """Everything dev mode adds to one build: labels, the source card of each piece, and the table of text a save may change."""

    def __init__(self, rep):
        import hashlib
        import secrets
        self.rep, self.units, self.lists, self.n = rep, {}, {}, 0
        self.vis_figs: list = []                     # the ${...} of every text box's words, by chip number
        self.cards, self.pieces, self.figs, self.outer_figs = {}, [], [], []
        self.files: dict = {}
        self.hashes: dict = {}
        self._list_ok: dict = {}
        self._hashlib = hashlib
        self.build_id = secrets.token_hex(8)
        self.cur_label, self.outer_label = "", ""   # the piece whose words are being marked (for dev-checked.json)
        self.sents: list = []                        # (piece label, fingerprint) of every sentence that can be checked
        self.sent_set: dict = {}                     # piece file -> fingerprints of its sentences that can be checked
        self.piece_file: dict = {}                   # piece label -> its file (dev-checked.json is kept per file)
        self.part_files: dict = {}                   # a part with a file of its own (S5.chart: its .visual.js)
        self.note_fps: set = set()                   # the notes shown, by fingerprint of id and words (note_span)
        self.built = now()
        self.page = ""
        self.tt = ""
        self.ordinal = 0
        # the project folder (the nearest one up from the report folder with a CLAUDE.md): file paths are given as it sees them
        self.proj = next((p for p in [ROOT.parent] + list(ROOT.parent.parents) if (p / "CLAUDE.md").is_file()), None)

    # ---- files read once per build
    def read(self, file: str):
        import ast
        if file not in self.files:
            try:
                b = (ROOT / file).read_bytes()
            except OSError:
                b = b""
            self.hashes[file] = self._hashlib.sha256(b).hexdigest()
            tree = None
            if file.endswith(".py"):
                try:
                    tree = ast.parse(b)
                except (SyntaxError, ValueError):
                    tree = None
            self.files[file] = (b, tree)
        return self.files[file]

    def py_find(self, file, var, key=None, index=None):
        import ast
        b, tree = self.read(file)
        if tree is None:
            return None
        stores = [n for n in ast.walk(tree) if isinstance(n, ast.Name) and n.id == var and isinstance(n.ctx, ast.Store)]
        val = None
        for st in tree.body:
            if isinstance(st, ast.Assign) and len(st.targets) == 1 and isinstance(st.targets[0], ast.Name) and st.targets[0].id == var:
                val = st.value
        if val is None or len(stores) != 1:
            return None
        if key is not None:
            if not isinstance(val, ast.Dict):
                return None
            hit = [v for k, v in zip(val.keys, val.values) if isinstance(k, ast.Constant) and k.value == key]
            val = hit[-1] if len(hit) == 1 else None
            if val is None:
                return None
        if index is not None:
            if not isinstance(val, ast.List) or index >= len(val.elts):
                return None
            val = val.elts[index]
        return val

    def _is_str(self, node, raw=None):
        import ast
        return isinstance(node, ast.Constant) and isinstance(node.value, str) and (raw is None or node.value == raw)

    # ---- labels and cards
    def slabel(self, sec) -> str:
        return "S" + re.match(r"s(\d+)_", sec["file"]).group(1)

    def start_piece(self, sec):
        self.figs = []
        self.cur_label = f"{self.slabel(sec)} · {sec['analytic'].replace('_', '-')}"

    def _note_figs(self, marked):
        for m in DEV_SENT_RE.finditer(marked or ""):
            if m.group(1) is not None and (m.group(1), m.group(2)) not in self.figs:
                self.figs.append((m.group(1), m.group(2)))

    def _fig_lines(self) -> str:
        out = []
        for raw, val in self.figs:
            metric, _, spec = raw[1:-1].partition(":")
            out.append(f"{metric.split('!')[0]} · {spec or 'no format'} · now {val}")
        return "\n".join(out)

    def card(self, head, details) -> dict:
        """A piece's source card: head (Data) on hover; details (File, Library item, Period, Source line, Figures, Built)
        behind "Details" on the pinned card."""
        details = list(details) + [("Built", self.built)]
        return {"head": [(k, v) for k, v in head if v], "details": [(k, v) for k, v in details if v]}

    def _sink(self):
        return lambda fps: self.sents.extend((self.cur_label, f) for f in fps)

    def pill(self, label: str, card: list) -> str:
        self.cards[label] = card
        return f'<span class="dv-pill" data-dv-label="{html.escape(label)}">{html.escape(label)}</span>'

    def _src_line(self, name) -> str:
        spec = self.rep.SOURCES.get(name)
        if callable(spec):
            return f"{name}: a function in report.py (no file)"
        kept = KEEP_DIR / f"{name}.parquet"
        p = kept if name in self.rep.KEEP and kept.exists() else Path(os.path.normpath(ROOT / str(spec)))
        when = dt.datetime.fromtimestamp(p.stat().st_mtime).strftime("%Y-%m-%d") if p.exists() else "not found"
        return f"{p.name} ({when})"

    def section_pill(self, sec, res, rep, filler, where) -> str:
        label = f"{self.slabel(sec)} · {sec['analytic'].replace('_', '-')}"
        v = sec.get("visual") or {}
        hd = v.get("header") or {}
        rows = [("File", where), ("Visual", v.get("file") or ""), ("Library item", hd.get("from") or "")]
        data = [self._src_line(n) for n in res.get("reads", [])]
        tbl = ", ".join(f for f in hd.get("files") or [] if f in res["tables"])
        head = [("Data", ", ".join(data) + (f", table {tbl}" if data and tbl else ""))]
        rows.append(("Period", f"page/{MASTHEAD_BOX}" if (PAGE_DIR / MASTHEAD_BOX).is_file() else ""))
        try:
            rows.append(("Source line", plain_text(filler.fill(sec["basis"], "BASIS", [], check=False)) if sec.get("basis") else ""))
        except Stop:
            pass
        rows.append(("Figures", self._fig_lines()))
        if v:
            rows.append(("Checks", "; ".join(sec.get("checks") or []) or "none"))
            kind = VIS_KINDS.get(item_id_of(hd)[:2], "chart" if is_chart_script(v["text"], hd) else "visual")
            self.part_files[f"{self.slabel(sec)}.{kind}"] = v["file"]
        card = self.card(head, rows)
        self.pieces.append((label, where))
        return self.pill(label, card)

    def answer_pill(self) -> str:
        """The label of the answer box (A · answer) with its source card."""
        card = self.card([], [("File", "report.py"), ("Figures", self._fig_lines())])
        self.figs = []
        self.pieces.append(("A · answer", "report.py"))
        return self.pill("A · answer", card)

    def text_marks(self, joined, fmap, figs, u, allowed, label) -> list:
        """The marks of one piece of a text box (editable or not: marks never make it editable), as (file offset, text to insert) in page order: each sentence
        marked as in dev_render (light green when it holds a ${...} figure, red when written, a typed number stronger
        red), each ${...} a locked chip; sentences that can be checked carry data-dv-s and data-dv-fp, and their
        fingerprints (a ${...} counting as its code) go to the piece's label for dev-checked.json."""
        i0, i1 = u["inner_start"], u["inner_end"]
        at_fig = {v[0]: k for k, v in figs.items() if i0 <= v[0] < i1}
        ev, j = [], i0
        while j < i1:
            if j in at_fig:
                k = at_fig[j]
                ev.append(("fig", self.vis_figs[k], k, figs[k][1], figs[k][2]))
                j += len(FIG_O + str(k) + FIG_S)   # the chip's token in joined (as text_script writes it)
                continue
            m = TAG_RE.match(joined, j)
            if m:
                tag = (m.group(2) or "").lower()
                if m.group(0).startswith("<!--") or not tag:
                    ev.append(("raw", m.group(0)))
                elif m.group(1):
                    ev.append(("close", {"tag": tag}))
                else:
                    ev.append(("open", {"tag": tag}))
                j = m.end()
                continue
            nxt = [p for p in at_fig if p > j] + [i1]
            t2 = joined.find("<", j + 1, i1)
            end = min(nxt + ([t2] if t2 != -1 else []))
            run = joined[j:end]
            ents = [(e.start(), e.end()) for e in re.finditer(r"&#?\w+;", run)]
            notes = [(e.start(), e.end()) for e in NOTE_TOKEN.finditer(run)]   # drawn by note_span, with its own tick
            stops = sorted([(a, b, "note") for a, b in notes] + [(n.start(), n.end(), n.group(0)) for n in NUM_RE.finditer(run)
                           if not allowed(n.group(0)) and not any(a < n.end() and n.start() < b for a, b in ents + notes)])
            p0 = 0
            for s0, s1, what in stops:   # a note's place, or a typed number (not a year or a PARAMS value, not in an entity)
                if what == "note":
                    if s0 > p0:
                        ev.append(("txt", run[p0:s0], fmap[j + p0]))
                    ev.append(("raw", run[s0:s1]))
                    p0 = s1
                    continue
                n_start, n_text = s0, what
                if n_start > p0:
                    ev.append(("txt", run[p0:n_start], fmap[j + p0]))
                ev.append(("typ", n_text, fmap[j + n_start]))
                p0 = s1
            if p0 < len(run):
                ev.append(("txt", run[p0:], fmap[j + p0]))
            j = end
        vis, cuts, sid, with_fig, with_typ, fps = dev_plan(ev)
        self.sents.extend((label, fps[i]) for i in sorted(fps) if i not in with_fig or i in with_typ)
        self.n += 1
        prefix = f"u{self.n}"
        ck = lambda i: f' data-dv-s="{prefix}-{i}" data-dv-fp="{fps[i]}"' if i in fps and (i not in with_fig or i in with_typ) else ""  # noqa: E731
        cutset, started, out, pos = set(cuts), set(), [], 0
        for e in ev:
            if e[0] == "fig":
                i = sid(pos)
                started.add(i)
                out.append((e[3], f'<span class="dv-fig" contenteditable="false"{ck(i)} data-ph="{FIG_O}{e[2]}{FIG_S}" '
                                  f'data-dv-tip="a figure from the header: locked">'))
                out.append((e[4], "</span>"))
                pos += 1
            elif e[0] == "typ":
                i = sid(pos)
                started.add(i)
                out.append((e[2], f'<span class="dv-typed"{ck(i)} data-dv-tip="typed figure: not filled from data">'))
                out.append((e[2] + len(e[1]), "</span>"))
                pos += 1
            elif e[0] == "txt":
                s, f0 = e[1], e[2]
                bounds = [0] + [c - pos for c in cuts if pos < c < pos + len(s)] + [len(s)]
                for a, b in zip(bounds, bounds[1:]):
                    seg, i = s[a:b], sid(pos + a)
                    if not seg.strip():
                        continue
                    last = pos + b in cutset or pos + b == len(vis)
                    lead = len(re.match(r"\s*", seg).group(0)) if i not in started else 0
                    trail = len(re.search(r"\s*$", seg).group(0)) if last else 0
                    started.add(i)
                    kind = "dv-w" if i not in with_fig else "dv-f"
                    out.append((f0 + a + lead, f'<span class="dv-s {kind}"{ck(i)}>'))
                    out.append((f0 + b - trail, "</span>"))
                pos += len(s)
        return out

    def text_script(self, t, runner=None) -> str:
        """A text box's script as dev mode draws it (the file is not changed): each piece of its words (a list item, a
        headline or text spot) carries data-dv-id and is edited by clicking; each ${...} in it is a locked figure chip, and its
        sentences are marked and can be checked (text_marks). A save writes the piece's words back into the script's
        template, its ${...} parts as they were (dev_apply, kind "vis")."""
        text, file = t["text"], t["file"]
        self.read(file)
        tt = f"{DEV_TOKEN_T[0]}{t['name']}{DEV_TOKEN_T[1]}"
        piece = f"{tt} · {t['name'].replace('_', '-')}"   # its label, as text_box names it
        allowed = Filler(runner)._allowed if runner is not None else (lambda s: bool(re.fullmatch(r"(19|20)\d\d", s)))
        pieces = [p for p in strings_of(text, empty=True) if "tpl" in p]
        tpls: dict = {}
        for p in pieces:
            tpls.setdefault(p["tpl"], []).append(p)
        exprs = [(a["end"], b["start"]) for ps in tpls.values() for a, b in zip(ps, ps[1:])]
        edits, n_li = [], 0   # (offset, text to insert), applied from the end
        for ps in tpls.values():
            if any(e0 < ps[0]["start"] < e1 for e0, e1 in exprs):   # a template inside another's ${...}: part of a figure
                continue
            joined, fmap, figs = "", [], {}
            for i, p in enumerate(ps):
                joined += text[p["start"]:p["end"]]
                fmap += list(range(p["start"], p["end"]))
                if i + 1 < len(ps):
                    k = len(self.vis_figs)
                    self.vis_figs.append(text[p["end"]:ps[i + 1]["start"]])
                    tok = f"{k}"
                    figs[k] = (len(joined), p["end"], ps[i + 1]["start"])
                    joined += tok
                    fmap += [p["end"]] * len(tok)
            fmap.append(ps[-1]["end"])
            for u in html_units(joined):
                if "close_end" not in u:
                    continue
                if u["tag"] == "li":
                    n_li += 1
                inner = joined[u["inner_start"]:u["inner_end"]]
                mine = {k: v for k, v in figs.items() if u["inner_start"] <= v[0] < u["inner_end"]}
                in_tag = any(inner[:v[0] - u["inner_start"]].count("<") > inner[:v[0] - u["inner_start"]].count(">") for v in mine.values())
                spot = re.search(r'data-spot="([^"]*)"', joined[u["open_start"]:u["inner_start"]])
                label = spot.group(1) if spot else (f"bullet-{n_li}" if u["tag"] == "li" else u["tag"])
                part = f"{tt}.{label}"
                a, b = fmap[u["inner_start"]], fmap[u["inner_end"]]
                ok = not in_tag and "`" not in text[a:b] and not NOTE_TOKEN.search(text[a:b]) and not re.search(r"<(script|style)\b", inner, re.I)
                self.n += 1
                uid = f"u{self.n}"
                if ok:
                    self.units[uid] = {"kind": "vis", "file": file, "start": a, "end": b, "orig": text[a:b],
                                       "figs": {k: self.vis_figs[k] for k in mine}}
                if not re.search(r"<(script|style)\b", inner, re.I):   # written words get a tick even where not editable
                    edits += self.text_marks(joined, fmap, figs, u, allowed, piece)
                at = fmap[u["inner_start"] - 1]   # the > of its open tag
                edits.append((at, js_template(dev_unit_attrs(uid, part, "vis", ok))))
        for at, _, s in sorted(((at, i, s) for i, (at, s) in enumerate(edits)), reverse=True):   # same place: later first
            text = text[:at] + s + text[at:]
        return NOTE_TOKEN.sub(lambda m: js_template(self.note_span(m.group(1), f"{tt}.note")), text)

    def note_span(self, cid: str, part: str) -> str:
        """A note as dev mode shows it: marked as written text with its own tick, hover `C1: <source>`, a click edits
        commentary.json. Its check is kept in dev-checked.json under commentary.json, by a fingerprint of its id and exact
        words (reworded: unchecked again); a note shown in two places is one check."""
        n = NOTES[cid]
        self.n += 1
        uid = f"u{self.n}"
        self.units[uid] = {"kind": "note", "file": NOTES_NAME, "id": cid, "orig": n["commentary"]}
        fp = self._hashlib.sha1(f"{cid}\n{n['commentary']}".encode("utf-8")).hexdigest()[:12]
        self.note_fps.add(fp)
        return (f'<span class="dv-s dv-w" data-note="{cid}" data-dv-s="{uid}-n" data-dv-fp="{fp}" data-dv-piece="{DEV_NOTE_PIECE}" '
                f'data-dv-id="{uid}" data-dv-part="{part}-{cid}" data-dv-mode="py" '
                f'data-dv-tip="{html.escape(cid + ": " + n["source"])}">{html.escape(n["commentary"], quote=False)}</span>')

    def text_box(self, t, inner: str) -> str:
        """A text box (texts/NAME.visual.js): its label and card; its pieces of words are edited by clicking (text_script)."""
        label = f"{DEV_TOKEN_T[0]}{t['name']}{DEV_TOKEN_T[1]} · {t['name'].replace('_', '-')}"
        file = t["file"]
        card = self.card([("Data", ", ".join(t["header"].get("files") or []))],
                         [("File", file), ("Library item", t.get("id") or ""), ("Checks", "; ".join(t.get("checks") or []))])
        self.pieces.append((label, file))
        return f'<div class="dv-host" data-dv-host>{self.pill(label, card)}{inner}</div>'

    def control_html(self, c) -> str:
        label = f"{DEV_TOKEN_F[0]}{c['name']}{DEV_TOKEN_F[1]} · {c['name'].replace('_', '-')}"
        file = c.get("file") or f"controls/{c['name']}.html"
        self.pieces.append((label, file))
        kind = re.search(r'data-control="([^"]+)"', c["html"])
        vals = len(re.findall(r"\sdata-value=", c["html"]))
        card = [("File", file), ("Name", c["name"]), ("Library item", c.get("id") or ""),
                ("Type", kind.group(1) if kind else ""), ("Values", str(vals) if vals else ""), ("Built", self.built)]
        return f'<div class="dv-host" data-dv-host>{self.pill(label, [(k, v) for k, v in card if v])}{c["html"]}</div>'

    # ---- a masthead word kept in page-map.json
    def map_unit(self, key: str, raw: str) -> str:
        """The attributes that make one masthead word (title, description, prepared by, date) click-to-edit."""
        self.read(MAP_NAME)
        self.n += 1
        uid = f"u{self.n}"
        self.units[uid] = {"kind": "map", "file": MAP_NAME, "key": key, "orig": raw}
        return dev_unit_attrs(uid, f"masthead.{key.replace('_', '-')}", "py", True)

    # ---- text written in a .py file
    def list_check(self, ref, bullets):
        node = self.py_find(ref["file"], ref["var"], ref["key"])
        import ast
        ok = (bullets is not None and isinstance(node, ast.List) and len(node.elts) == len(bullets)
              and all(self._is_str(e, str(b)) for e, b in zip(node.elts, bullets)))
        self._list_ok[(ref["file"], ref["var"], ref["key"])] = ok

    def py_unit(self, filler, raw: str, ref, index, part):
        """(attributes, inner HTML) of one title, headline or bullet written in a .py file."""
        enc = lambda m: NOTE_O + "C" + "".join(chr(97 + int(d)) for d in m.group(1)) + NOTE_C   # noqa: E731  (no digits for the figure marker)
        marked = filler.fill_marked(NOTE_TOKEN.sub(lambda m: enc(re.match(r"C(\d+)", m.group(1))), raw), part)
        self._note_figs(marked)
        node = self.py_find(ref["file"], ref["var"], ref["key"], index)
        ok = self._is_str(node, raw)
        if index is not None:
            ok = ok and self._list_ok.get((ref["file"], ref["var"], ref["key"]), False)
        ok = ok and marked is not None   # a figure that cannot be shown as a chip would be saved as typed words
        self.n += 1
        uid = f"u{self.n}"
        if ok:
            self.units[uid] = {"kind": "py", "file": ref["file"], "var": ref["var"], "key": ref["key"], "index": index, "orig": raw}
        if marked is not None:
            inner = dev_render(dev_nodes(marked), uid, self._sink())
            inner = re.sub(NOTE_O + "C([a-j]+)" + NOTE_C,
                           lambda m: self.note_span("C" + "".join(str(ord(c) - 97) for c in m.group(1)), part), inner)
        else:
            inner = "".join(self.note_span(q, part) if k % 2 else rich(filler.fill(q, part, [], check=False))
                            for k, q in enumerate(NOTE_TOKEN.split(raw)))
        return dev_unit_attrs(uid, part, "py", ok), inner

    def list_attrs(self, ref, unit_attrs: list) -> str:
        part = f"{ref['part']}.bullets"
        ids = [m.group(1) for a in unit_attrs for m in [re.search(r'data-dv-id="(u\d+)"', a)] if m]
        if len(ids) != len(unit_attrs) or not ids:
            return f' data-dv-part="{part}"'
        self.n += 1
        lid = f"l{self.n}"
        self.lists[lid] = {"kind": "py", "file": ref["file"], "var": ref["var"], "key": ref["key"], "ids": ids}
        return (f' data-dv-list="{lid}" data-dv-part="{part}" data-dv-mode="py" data-dv-max="{ref.get("max") or 0}"'
                f' data-dv-tip="{part} · click a bullet to edit"')

    # ---- the finished page
    def finish(self, page: str) -> str:
        toks = {}
        for kind, (o, c) in (("T", DEV_TOKEN_T), ("F", DEV_TOKEN_F)):
            names = list(dict.fromkeys(re.findall(re.escape(o) + r"(.*?)" + re.escape(c), page)))
            for i, name in enumerate(names, 1):
                toks[o + name + c] = f"{kind}{i}"
        cards = json.dumps(self.cards, ensure_ascii=False).replace("</", "<\\/")
        base = ROOT.name   # the file as the project sees it; without a project, from the report folder's parent
        if self.proj is not None:
            base = Path(os.path.relpath(ROOT, self.proj)).as_posix()
            base = "" if base == "." else base
        refs = json.dumps({"report": ROOT.name, "files": {l: (base + "/" if base else "") + f for l, f in self.pieces},
                           "parts": {k: (base + "/" if base else "") + f for k, f in self.part_files.items()}}, ensure_ascii=False).replace("</", "<\\/")
        dev_js = (f'<script>window.__DV = {{token: "__DVTOKEN__", build: "{self.build_id}", checked: __DVCHECKED__}};</script>\n'
                  f'<script type="application/json" id="dv-cards">{cards}</script>\n'
                  f'<script type="application/json" id="dv-refs">{refs}</script>\n<script>\n{DEV_JS}</script>\n')
        page = page.replace("</head>", f'<style id="dev-style">\n{DEV_CSS}</style>\n</head>', 1)
        i = page.rfind("</body>")
        page = page[:i] + dev_js + page[i:] if i >= 0 else page + dev_js
        for t, v in toks.items():
            page = page.replace(t, v)
        self.pieces = [(self._untok(l, toks), f) for l, f in self.pieces]
        self.piece_file = dict(self.pieces)
        for l, f in self.sents:
            file = self.piece_file.get(self._untok(l, toks))
            if file:
                self.sent_set.setdefault(file, set()).add(f)
        if self.note_fps:   # notes: one check per note wherever it is shown, kept under commentary.json
            self.piece_file[DEV_NOTE_PIECE] = NOTES_NAME
            self.sent_set.setdefault(NOTES_NAME, set()).update(self.note_fps)
        return page

    @staticmethod
    def _untok(s, toks):
        for t, v in toks.items():
            s = s.replace(t, v)
        return s


def html_units(text: str) -> list:
    """The text pieces of a texts/NAME.html file that dev mode edits, in order, each with where its words start and end:
    [{tag, open_start, inner_start, inner_end, close_end, parent}]. The same pieces render_text marks."""
    units, stack, pos = [], [], 0
    while True:
        m = TAG_RE.search(text, pos)
        if not m:
            break
        pos = m.end()
        if m.group(0).startswith("<!--"):
            continue
        tag = m.group(2).lower()
        if m.group(1):
            names = [e["tag"] for e in stack]
            if tag in names:
                j = len(names) - 1 - names[::-1].index(tag)
                e = stack[j]
                e["inner_end"], e["close_end"] = m.start(), m.end()
                del stack[j:]
            continue
        raw = m.group(3)
        selfclose = bool(re.search(r"/\s*$", raw))
        node = {"tag": tag, "attrs": _attrs(re.sub(r"/\s*$", "", raw))}
        if tag in ("script", "style"):
            end = text.lower().find(f"</{tag}", pos)
            pos = len(text) if end == -1 else text.find(">", end) + 1
            continue
        if VOID_RE.match(tag) or selfclose:
            continue
        spot = h_attr(node, "data-spot") or ""
        inside = any(e.get("unit") or e.get("chart") for e in stack)
        entry = {"tag": tag, "open_start": m.start(), "inner_start": m.end(), "unit": False,
                 "chart": bool(re.fullmatch(r"chart(-\d+)?", spot)), "parent": stack[-1]["open_start"] if stack else -1}
        if not inside and not entry["chart"] and html_is_unit(tag, spot):
            entry["unit"] = True
            units.append(entry)
        stack.append(entry)
    return units   # a piece never closed has no close_end: it keeps its place in the count and is not editable


# ---- writing a saved text back into its file

def py_string(s: str) -> str:
    return json.dumps(s, ensure_ascii=False)


def _py_spans(b: bytes, node):
    starts, off = [], 0
    for ln in b.splitlines(keepends=True):
        starts.append(off)
        off += len(ln)
    bom = 3 if b.startswith(b"\xef\xbb\xbf") else 0   # the parser's columns on line 1 do not count a BOM
    return (starts[node.lineno - 1] + node.col_offset + (bom if node.lineno == 1 else 0),
            starts[node.end_lineno - 1] + node.end_col_offset + (bom if node.end_lineno == 1 else 0))


def _py_item_span(b: bytes, node):
    """A list item's span with any brackets round it: ("a" "b") is one item, and edits next to it go outside them."""
    s, e = _py_spans(b, node)
    while True:
        ms, me = re.search(rb"\(\s*$", b[:s]), re.match(rb"\s*\)", b[e:])
        if not (ms and me):
            return s, e
        s, e = ms.start(), e + me.end()


def py_edit_text(b: bytes, node, text: str) -> bytes:
    """One string assignment: only the string's own characters change."""
    s, e = _py_spans(b, node)
    return b[:s] + py_string(text).encode("utf-8") + b[e:]


def py_edit_list(b: bytes, lst, items: list) -> bytes:
    """items: the final bullets in order, (original index or None, text). Unchanged bullets, comments and spacing stay as
    written; a changed bullet is replaced, an emptied one's line is removed, a new one gets a line like its neighbour's."""
    elts = lst.elts
    old = [e.value for e in elts]
    kept = [i for i, _ in items if i is not None]
    if kept != sorted(kept) or len(set(kept)) != len(kept):
        raise Stop("the bullets were reordered; nothing saved")
    nl = b"\r\n" if b"\r\n" in b else b"\n"
    spans = [_py_item_span(b, e) for e in elts]
    ls, le = _py_spans(b, lst)
    if not kept:
        lit = "[" + ", ".join(py_string(t) for _, t in items) + "]"
        return b[:ls] + lit.encode("utf-8") + b[le:]

    def line_of(s, e):
        a = b.rfind(b"\n", 0, s) + 1
        z = b.find(b"\n", e)
        z = len(b) if z == -1 else z + 1
        return a, z

    def own_lines(i):
        s, e = spans[i]
        a, z = line_of(s, e)
        return (not b[a:s].strip()) and re.fullmatch(rb"[ \t]*,?[ \t]*(#[^\r\n]*)?\r?\n?", b[e:z]) is not None

    edits, cuts = [], []
    for i in range(len(elts)):
        s, e = spans[i]
        if i not in kept:
            if own_lines(i):
                a, z = line_of(s, e)
                cuts.append([a, z])
            else:
                m = re.match(rb"[ \t]*,[ \t]*", b[e:])
                if m:
                    cuts.append([s, e + m.end()])
                else:
                    pm = re.search(rb",[ \t]*$", b[:s])
                    cuts.append([pm.start() if pm else s, e])
    merged = []   # two removed bullets side by side can claim the same comma: one cut over both
    for c in sorted(cuts):
        if merged and c[0] <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], c[1])
        else:
            merged.append(c)
    edits += [(a, z, b"") for a, z in merged]
    for idx, (i, text) in enumerate(items):
        if i is not None:
            if text != old[i]:
                edits.append((spans[i][0], spans[i][1], py_string(text).encode("utf-8")))
            continue
        prev = next((j for j, _ in reversed(items[:idx]) if j is not None), None)
        lit = py_string(text).encode("utf-8")
        if prev is None:
            nxt = next(j for j, _ in items[idx:] if j is not None)
            s, e = spans[nxt]
            if own_lines(nxt):
                a, _ = line_of(s, e)
                indent = re.match(rb"[ \t]*", b[a:s]).group(0)
                edits.append((a, a, indent + lit + b"," + nl))
            else:
                edits.append((s, s, lit + b", "))
            continue
        s, e = spans[prev]
        if own_lines(prev):
            a, z = line_of(s, e)
            indent = re.match(rb"[ \t]*", b[a:s]).group(0)
            if not re.match(rb"[ \t]*,", b[e:z]):
                edits.append((e, e, b","))
            edits.append((z, z, indent + lit + b"," + nl))
        else:
            edits.append((e, e, b", " + lit))
    for s, e, rep_ in sorted(edits, key=lambda x: (x[0], x[1]), reverse=True):
        b = b[:s] + rep_ + b[e:]
    return b


def html_edit(text: str, units: list, ords: list, new: list, tag: str) -> str:
    """Replace the words of one text piece (new: its new inner HTML), or rewrite a bullet list: ords are the pieces still
    there in order (None for a new bullet), new their HTML. Everything else in the file stays as written."""
    if len(ords) == 1 and ords[0] is not None and len(new) == 1 and tag != "list":
        u = units[ords[0]]
        return text[:u["inner_start"]] + new[0] + text[u["inner_end"]:]
    group = [u for u in units if u["tag"] == "li" and u["parent"] == units[next(o for o in ords if o is not None)]["parent"]] \
        if any(o is not None for o in ords) else []
    if not group or any("close_end" not in u for u in group):
        raise Stop("this list cannot be rewritten here; ask for the change by label")
    for a, z in zip(group, group[1:]):
        if text[a["close_end"]:z["open_start"]].strip():
            raise Stop("this list has other content between its bullets; ask for the change by label")
    sep = text[group[0]["close_end"]:group[1]["open_start"]] if len(group) > 1 else "\n"
    parts = []
    for o, inner in zip(ords, new):
        if o is None:
            parts.append(f"<li>{inner}</li>")
        else:
            u = units[o]
            parts.append(text[u["open_start"]:u["inner_start"]] + inner + text[u["inner_end"]:u["close_end"]])
    return text[:group[0]["open_start"]] + sep.join(parts) + text[group[-1]["close_end"]:]


def dev_check_text(new: str, allowed: set):
    """A saved text must read as a template, and may only hold placeholders that were in the text before."""
    try:
        found = {("{" + f + ("!" + c if c else "") + (":" + sp if sp else "") + "}") for _, f, sp, c in string.Formatter().parse(new) if f}
    except ValueError as e:
        raise Stop(f"the text has a stray brace ({e}); nothing saved")
    extra = found - allowed
    if extra:
        raise Stop(f"the text holds a figure that was not in it before ({', '.join(sorted(extra))}); changing a figure is not a "
                   "dev edit: ask for it by label")


def _placeholders(s: str) -> set:
    try:
        return {("{" + f + ("!" + c if c else "") + (":" + sp if sp else "") + "}") for _, f, sp, c in string.Formatter().parse(s) if f}
    except ValueError:
        return set()


DEV_FIG_TOKEN = re.compile("(\\d+)")


def dev_apply_vis(dev: "Dev", u: dict, new: str) -> tuple:
    """A saved piece of a text box's words: written into its script's template between the same places, each figure chip
    back as the ${...} it was. A figure not in the piece before, or one given twice, is refused."""
    file = u["file"]
    if not new.strip():
        raise Stop("an empty text is not saved")
    if "<script" in new.lower() or "<style" in new.lower():
        raise Stop("scripts and styles are not text")
    cur = (ROOT / file).read_bytes()
    if dev._hashlib.sha256(cur).hexdigest() != dev.hashes.get(file):
        raise Stop(f"{file} changed on disk since this page was built: reload it, then edit again. " + DEV_KEPT)
    text = cur.decode("utf-8")
    crlf = "\r\n" in text   # the build read it with its line ends as \n: the places are in that text
    text = text.replace("\r\n", "\n")
    if text[u["start"]:u["end"]] != u["orig"]:
        raise Stop("the file no longer matches this page: reload it")
    new = new.replace("{{", "{").replace("}}", "}").replace("\r\n", "\n")
    new = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", new)
    ks = [int(k) for k in DEV_FIG_TOKEN.findall(new)]
    if any(k not in u["figs"] for k in ks) or len(ks) != len(set(ks)) or re.search("[]", DEV_FIG_TOKEN.sub("", new)):
        raise Stop("the text holds a figure that was not in it before, or one twice; changing a figure is not a dev edit: "
                   "ask for it by label")
    out, pos = [], 0
    for m in DEV_FIG_TOKEN.finditer(new):
        out += [js_template(new[pos:m.start()]), u["figs"][int(m.group(1))]]
        pos = m.end()
    out.append(js_template(new[pos:]))
    done = text[:u["start"]] + "".join(out) + text[u["end"]:]
    ticks = lambda s: s.count("`") - s.count("\\`")  # noqa: E731
    if vis_header(done)["problems"] != vis_header(text)["problems"] or ticks(done) != ticks(text):
        raise Stop("the text could not be written back safely; nothing saved")
    return file, (done.replace("\n", "\r\n") if crlf else done).encode("utf-8")


def dev_apply_map(dev: "Dev", u: dict, new: str) -> tuple:
    """A saved masthead word: written into page-map.json under its key, as plain words (nothing else in the file moves)."""
    new = " ".join(new.replace("{{", "{").replace("}}", "}").split())
    if not new:
        raise Stop("an empty text is not saved: to close the spot up, empty it in page-map.json")
    cur = (ROOT / MAP_NAME).read_bytes()
    if dev._hashlib.sha256(cur).hexdigest() != dev.hashes.get(MAP_NAME):
        raise Stop(f"{MAP_NAME} changed on disk since this page was built: reload it, then edit again. " + DEV_KEPT)
    m = read_map()
    if m is None or m.get(u["key"]) != u["orig"]:
        raise Stop("the file no longer matches this page: reload it")
    m[u["key"]] = new
    return MAP_NAME, map_text(m).encode("utf-8")


def dev_apply_note(dev: "Dev", u: dict, new: str) -> tuple:
    """A saved note: its words in commentary.json (nothing else in the file moves)."""
    new = " ".join(new.replace("{{", "{").replace("}}", "}").replace("**", "").split())
    if not new:
        raise Stop("an empty text is not saved")
    cur = (ROOT / NOTES_NAME).read_bytes()
    if dev._hashlib.sha256(cur).hexdigest() != dev.hashes.get(NOTES_NAME):
        raise Stop(f"{NOTES_NAME} changed on disk since this page was built: reload it, then edit again. " + DEV_KEPT)
    data = json.loads(cur.decode("utf-8"))
    hit = [e for e in data if isinstance(e, dict) and e.get("id") == u["id"] and e.get("commentary") == u["orig"]]
    if len(hit) != 1:
        raise Stop("the file no longer matches this page: reload it")
    hit[0]["commentary"] = new
    return NOTES_NAME, (json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


def dev_apply(dev: "Dev", p: dict) -> tuple:
    """A save from the page: -> (file, new bytes). Checks the page is the build the server holds and the file is as it was."""
    import ast
    if p.get("build") != dev.build_id:
        raise Stop("this page is out of date: reload it, then edit again. " + DEV_KEPT)
    if (dev.units.get(p.get("id")) or {}).get("kind") == "note":
        return dev_apply_note(dev, dev.units[p["id"]], str(p.get("text") or ""))
    if (dev.units.get(p.get("id")) or {}).get("kind") == "map":
        return dev_apply_map(dev, dev.units[p["id"]], str(p.get("text") or ""))
    if (dev.units.get(p.get("id")) or {}).get("kind") == "vis":
        return dev_apply_vis(dev, dev.units[p["id"]], str(p.get("text") or ""))
    if "list" in p:
        lst = dev.lists.get(p["list"])
        if not lst:
            raise Stop("this list is not editable")
        infos = [dev.units[i] for i in lst["ids"]]
        file = lst["file"]
        items = [(i.get("id"), str(i.get("text") or "")) for i in p.get("items") or []]
    else:
        info = dev.units.get(p.get("id"))
        if not info:
            raise Stop("this text is not editable")
        infos, lst, file = [info], None, info["file"]
        items = [(p["id"], str(p.get("text") or ""))]
    for _, t in items:
        if not t.strip():
            raise Stop("an empty text is not saved")
        if "<script" in t.lower() or "<style" in t.lower():
            raise Stop("scripts and styles are not text")
    path = ROOT / file
    cur = path.read_bytes()
    if dev._hashlib.sha256(cur).hexdigest() != dev.hashes.get(file):
        raise Stop(f"{file} changed on disk since this page was built: reload it, then edit again. " + DEV_KEPT)
    allowed = set()
    for i in infos:
        allowed |= _placeholders(i["orig"]) if i["kind"] == "py" else set()
    if infos[0]["kind"] == "html":
        text = cur.decode("utf-8")
        for _, t in items:   # a figure placeholder may only come from this file's own text
            dev_check_text(t, _placeholders(text))
        units = html_units(text)
        if lst is None:
            u = infos[0]
            if units[u["ordinal"]]["tag"] != u["tag"]:
                raise Stop("the file no longer matches this page: reload it")
            return file, html_edit(text, units, [u["ordinal"]], [items[0][1]], u["tag"]).encode("utf-8")
        ords = [dev.units[i]["ordinal"] if i else None for i, _ in items]
        return file, html_edit(text, units, ords, [t for _, t in items], "list").encode("utf-8")
    for _, t in items:
        dev_check_text(t, allowed)
    had = {m for i in infos for m in NOTE_TOKEN.findall(str(i["orig"]))}
    for _, t in items:   # a note's place is written back as its token; its words only ever go to commentary.json
        if set(NOTE_TOKEN.findall(t)) - had or any(n["commentary"] in t for n in NOTES.values() if len(n["commentary"]) > 12):
            raise Stop("a note is changed by clicking it, not inside a bullet: its place is kept; nothing saved")
    ref = infos[0]
    tree = ast.parse(cur)
    probe = Dev.__new__(Dev)
    probe.files = {file: (cur, tree)}
    node = Dev.py_find(probe, file, ref["var"], ref["key"])
    if lst is None:
        node = Dev.py_find(probe, file, ref["var"], ref["key"], ref["index"])
        if not (isinstance(node, ast.Constant) and node.value == ref["orig"]):
            raise Stop("the file no longer matches this page: reload it")
        new = py_edit_text(cur, node, items[0][1])
        want = [items[0][1]]
    else:
        if not isinstance(node, ast.List):
            raise Stop("the file no longer matches this page: reload it")
        idx = {u: dev.units[u]["index"] for u in lst["ids"]}
        final = [(idx.get(i) if i else None, t) for i, t in items]
        orig_n = len(lst["ids"])
        if len(final) > max(DEV_MAX_BULLETS, orig_n):
            raise Stop(f"past the limit of {DEV_MAX_BULLETS} bullets: nothing saved")
        new = py_edit_list(cur, node, final)
        want = [t for _, t in final]
    try:
        tree2 = ast.parse(new)
        probe.files = {file: (new, tree2)}
        chk = Dev.py_find(probe, file, ref["var"], ref["key"])
        got = [chk.value] if lst is None and ref["index"] is None else (
            [chk.elts[ref["index"]].value] if lst is None else [e.value for e in chk.elts])
    except (SyntaxError, ValueError, AttributeError, IndexError):
        got = None
    if got != want:
        raise Stop("the text could not be written back safely; nothing saved")
    return file, new


# ---- the server

def dev_page_text(token: str = "") -> tuple:
    """Build the report in dev mode, in memory. -> (Dev, warnings)."""
    sys.modules.pop("_shared", None)
    rep = load_report()
    runner = Runner(rep, load_sections(rep), False)
    dev = Dev(rep)
    _, warns = build(rep, runner, dev)
    return dev, warns


DEV_CHECKED = "dev-checked.json"   # the one file dev mode writes in the report folder:
# {piece file: {"checked": [sentence fingerprints]}}; a bare list (the earlier shape) and an entry that still carries a
# "findings" field are read as they are: the field is ignored


def dev_checked_read(strict: bool = False) -> dict:
    """The checked sentences kept by dev mode, per piece file: {file: {"checked": [...]}}; {} when there is no file. A file not as written here is {}, or, strict (before a write),
    a Stop, so a file damaged by hand or by a merge is never overwritten. Only dev mode reads it."""
    try:
        text = (ROOT / DEV_CHECKED).read_text(encoding="utf-8")
    except FileNotFoundError:
        return {}
    except (OSError, ValueError) as e:
        if strict:
            raise Stop(f"{DEV_CHECKED} cannot be read ({type(e).__name__}): nothing saved")
        return {}
    try:
        d = json.loads(text) if text.strip() else {}
    except ValueError:
        d = None

    def entry(v):
        if isinstance(v, list):
            return {"checked": [f for f in v if isinstance(f, str)]}
        if isinstance(v, dict) and isinstance(v.get("checked"), list):
            return {"checked": [f for f in v["checked"] if isinstance(f, str)]}
        return None
    out = {k: entry(v) for k, v in d.items()} if isinstance(d, dict) else None
    if out is None or not all(isinstance(k, str) and v is not None for k, v in out.items()):
        if strict:
            raise Stop(f"{DEV_CHECKED} is not as dev mode writes it (damaged by hand or by a merge?): fix it or delete it, "
                       "then reload. Nothing saved")
        return {}
    return out


def dev_checked_live(dev: "Dev", file: str, e: dict | None) -> list:
    """The checks of one entry that hold."""
    return e["checked"] if e else []


def dev_checked_page(dev: "Dev") -> str:
    """The checked sentences as the page reads them, per piece label: JSON, safe inside a <script>."""
    cur = dev_checked_read()
    out = {label: dev_checked_live(dev, file, cur.get(file)) for label, file in dev.piece_file.items() if file in cur}
    return json.dumps({k: v for k, v in out.items() if v}, ensure_ascii=False).replace("</", "<\\/")


def dev_checked_write(dev: "Dev", cur: dict) -> dict:
    """Write dev-checked.json: entries for sentences no longer on a piece of this build dropped (a piece not in this build keeps
    its entries). -> the checks that hold per piece label, for the page."""
    on_page = set(dev.piece_file.values())
    kept = {}
    for k, e in sorted(cur.items()):
        fps = sorted({f for f in e["checked"] if k not in on_page or f in dev.sent_set.get(k, set())})
        if fps:
            kept[k] = {"checked": fps}
    text = json.dumps(kept, indent=2, ensure_ascii=False) + "\n"
    try:
        same = (ROOT / DEV_CHECKED).read_text(encoding="utf-8") == text
    except (OSError, ValueError):
        same = False
    if not same:
        (ROOT / DEV_CHECKED).write_text(text, encoding="utf-8")
    now_ = dev_checked_read()
    return {label: v for label, f in dev.piece_file.items() for v in [dev_checked_live(dev, f, now_.get(f))] if v}


def dev_checked_set(dev: "Dev", piece, fp, on) -> dict:
    """Mark one sentence of a piece (by its label) checked or not and write dev-checked.json, kept per piece file so a text
    renumbered (T1 to T2) keeps its checks. -> the checks that hold per piece label, for the page."""
    if not (isinstance(piece, str) and isinstance(fp, str) and isinstance(on, bool)):
        raise Stop("not a check request")
    file = dev.piece_file.get(piece)
    if on and (not file or fp not in dev.sent_set.get(file, set())):
        raise Stop("this sentence is not on the current build: reload the page")
    cur = dev_checked_read(strict=True)
    if file:
        live = dev_checked_live(dev, file, cur.get(file))
        cur[file] = {"checked": [f for f in live if f != fp] + ([fp] if on else [])}
    return dev_checked_write(dev, cur)


def dev_checked_prune(dev: "Dev"):
    """After a saved edit: drop the checks of sentences no longer on the page, so retyping old words does not bring a check
    back. Nothing is written when there is no file, or it is not as dev mode writes it."""
    try:
        cur = dev_checked_read(strict=True)
    except Stop:
        return
    if cur:
        dev_checked_write(dev, cur)


def dev_signature(dev=None) -> tuple:
    """When and how big each file the page is built from is: the report's own files and the data files it reads."""
    files = [ROOT / "report.py", ROOT / MAP_NAME] + [p for d in ("page", "sections", "texts", "controls") for p in sorted((ROOT / d).glob("*"))
                                                           if p.is_file()]
    if dev is not None:
        files += [ROOT / str(v) for v in dev.rep.SOURCES.values() if isinstance(v, (str, Path))]
    out = []
    for p in files:
        try:
            st = p.stat()
            out.append((str(p), st.st_mtime_ns, st.st_size))
        except OSError:
            out.append((str(p), None, None))
    return tuple(out)


def dev_about(warning: str, payload: dict, dev: "Dev") -> bool:
    """Is this build warning about the text that was just saved (its file, and its kind of text)?"""
    infos = [dev.units[i] for i in (dev.lists[payload["list"]]["ids"] if "list" in payload else [payload.get("id")]) if i in dev.units]
    for i in infos:
        if i["kind"] == "map":   # a masthead word: no build warning is about it
            continue
        if i["kind"] == "html":   # warnings name a text's piece: "texts/NAME.html headline: ...", "... bullet 2: ..."
            if f"{i['file']} {i.get('label', '')}" in warning or ("list" in payload and f"{i['file']} bullet" in warning):
                return True
        elif i["file"] == "report.py":
            if "ANSWER" in warning and ("headline" if i["key"] == "headline" else "bullet") in warning:
                return True
        elif i["file"] in warning and ("TITLE" if i["var"] == "TITLE" else "bullet") in warning:
            return True
    return False


def dev_serve(port: int = 0) -> int:
    import http.server
    import secrets
    import threading
    token = secrets.token_hex(16)
    state = {"dev": None, "warns": [], "err": "", "sig": None}
    lock = threading.Lock()

    def rebuild():
        first = state["dev"] is None
        state["sig"] = dev_signature(state["dev"])
        try:
            state["dev"], state["warns"] = dev_page_text()
            state["err"] = ""
            if first:   # the data files are known once the report has been read
                state["sig"] = dev_signature(state["dev"])
        except Stop as e:
            state["err"] = str(e)
        except Exception:   # a traceback in a section file: show it in the page, keep serving
            state["err"] = traceback.format_exc()

    class Handler(http.server.BaseHTTPRequestHandler):
        server_version = "ReportDev"

        def log_message(self, *a):
            pass

        def _ok_host(self) -> bool:
            return self.headers.get("Host", "") in (f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}")

        def _send(self, code, body: bytes, ctype="text/html; charset=utf-8"):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Frame-Options", "DENY")   # no other page can frame it and steer clicks into it
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if not self._ok_host():
                return self._send(403, b"forbidden", "text/plain")
            path = self.path.split("?")[0]
            if path == "/favicon.ico":
                return self._send(204, b"", "image/x-icon")
            if path == "/":
                with lock:
                    if state["dev"] is None or state["sig"] != dev_signature(state["dev"]):
                        rebuild()
                    if state["err"]:
                        msg = html.escape(state["err"])
                        return self._send(200, f"<pre style='font:14px monospace;padding:20px'>STOP: {msg}\n\nFix the file and reload.</pre>".encode())
                    chk = dev_checked_page(state["dev"])
                    return self._send(200, state["dev"].page.replace("__DVTOKEN__", token).replace("__DVCHECKED__", chk).encode("utf-8"))
            f = (ROOT / path.lstrip("/")).resolve()   # files the page links to (a logo, a map): read-only, inside the folder
            ok_ext = f.suffix.lower() in (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".csv", ".js", ".css", ".ico", ".json")
            if ROOT in f.parents and f.is_file() and ok_ext and f.name not in ("report.py", DEV_CHECKED):
                import mimetypes
                return self._send(200, f.read_bytes(), mimetypes.guess_type(f.name)[0] or "application/octet-stream")
            self._send(404, b"not found", "text/plain")

        def do_POST(self):
            if not self._ok_host() or self.path not in ("/save", "/check") or self.headers.get("X-Dev-Token") != token \
                    or self.headers.get("Origin", f"http://127.0.0.1:{self.server.server_port}") not in (
                        f"http://127.0.0.1:{self.server.server_port}", f"http://localhost:{self.server.server_port}"):
                return self._send(403, b'{"ok": false, "error": "not allowed"}', "application/json")
            try:
                n = int(self.headers.get("Content-Length", "0"))
                if n > 200_000:
                    raise Stop("too large")
                p = json.loads(self.rfile.read(n).decode("utf-8"))
            except (ValueError, Stop) as e:
                return self._send(400, json.dumps({"ok": False, "error": f"bad request: {e}"}).encode(), "application/json")
            if self.path == "/check":
                with lock:
                    try:
                        if state["dev"] is None:
                            raise Stop("no build yet: reload the page")
                        out = {"ok": True, "checked": dev_checked_set(state["dev"], p.get("piece"), p.get("fp"), p.get("on"))}
                    except Stop as e:
                        out = {"ok": False, "error": str(e)}
                    except (OSError, AttributeError) as e:
                        out = {"ok": False, "error": f"not saved: {type(e).__name__}: {e}"}
                return self._send(200 if out["ok"] else 400, json.dumps(out).encode(), "application/json")
            with lock:
                try:
                    if state["dev"] is None:
                        raise Stop("no build yet: reload the page")
                    state["dev_prev"] = state["dev"]
                    file, new = dev_apply(state["dev"], p)
                    path = ROOT / file
                    old = path.read_bytes()
                    if new == old:
                        out = {"ok": True, "changed": False, "warnings": []}
                    else:
                        path.write_bytes(new)
                        rebuild()
                        if state["err"]:
                            path.write_bytes(old)
                            err = state["err"]
                            rebuild()
                            raise Stop(f"the build failed after this edit, so it was not kept: {err.splitlines()[-1] if err else ''}")
                        try:
                            dev_checked_prune(state["dev"])
                        except OSError:
                            pass
                        warns = [w if isinstance(w, str) else w[1] for w in state["warns"]]
                        out = {"ok": True, "changed": True, "warnings": [w for w in warns if dev_about(w, p, state["dev_prev"])]}
                except Stop as e:
                    out = {"ok": False, "error": str(e)}
                except Exception as e:   # a malformed request or an unexpected error: the page still gets an answer
                    out = {"ok": False, "error": f"not saved: {type(e).__name__}: {e}"}
            self._send(200 if out["ok"] else 400, json.dumps(out).encode(), "application/json")

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    with lock:
        rebuild()
    for w in state["warns"]:
        print(check_line(w) if isinstance(w, str) else f"  check: {w[1]}")
    if state["err"]:
        print(f"STOP: {state['err']}\n(serving anyway: fix the file and reload the page)")
    host = f"http://127.0.0.1:{srv.server_port}/"
    print(f"Dev mode: {host}   (Ctrl+C to stop; the only dev file written here is {DEV_CHECKED}, when text is marked checked)", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    srv.server_close()
    return 0


DEV_CSS = r"""
[data-dv-host] { position: relative; }
.dv-pill { position: absolute; top: 2px; right: 2px; z-index: 60; font: 10px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  background: #1f2937; color: #e5e7eb; padding: 2px 6px; border-radius: 3px; cursor: pointer; white-space: nowrap;
  user-select: none; letter-spacing: 0; text-transform: none; font-weight: 400; }
.dv-pill.dv-copied { background: #166534; }
.dv-pill.dv-nocopy, #dv-card .dv-part.dv-nocopy { background: #991b1b; }
.dv-fig { background: rgba(22, 163, 74, 0.30); }
.dv-s.dv-f { background: rgba(22, 163, 74, 0.12); }
.dv-s.dv-w { background: rgba(220, 38, 38, 0.13); }
.dv-typed { background: rgba(220, 38, 38, 0.30); }
.dv-s.dv-w.dv-c { background: rgba(245, 158, 11, 0.20); }
.dv-typed.dv-c { background: rgba(245, 158, 11, 0.40); }
#dv-tick { position: fixed; z-index: 9100; display: none; width: 18px; height: 18px; padding: 0; border-radius: 3px; border: 1px solid #1f2937;
  background: #fff; color: #1f2937; font: 700 12px/16px system-ui, sans-serif; text-align: center; cursor: pointer; }
#dv-tick.dv-on { background: #f59e0b; border-color: #b45309; color: #fff; }
html.dv-off .dv-pill { display: none; }
html.dv-off .dv-s.dv-w, html.dv-off .dv-typed, html.dv-off .dv-s.dv-f, html.dv-off .dv-fig { background: none; }
html.dv-off #dv-tick { display: none !important; }
[data-dv-id]:not(.dv-editing):hover { outline: 1px dashed rgba(37, 99, 235, .5); outline-offset: 2px; cursor: text; }
.dv-editing { outline: 2px solid #2563eb !important; outline-offset: 3px; cursor: text; }
.dv-editing [contenteditable="true"] { outline: none; }
.dv-editing .dv-fig { background: #e5e7eb; border-radius: 3px; padding: 0 3px; cursor: not-allowed; }
.dv-flash { outline: 3px solid #f59e0b !important; outline-offset: 3px; }
.dv-bar { display: flex; gap: 8px; align-items: center; margin: 8px 0 4px; font: 12px/1.3 system-ui, sans-serif; color: #374151; }
.dv-bar button { font: 600 12px system-ui, sans-serif; padding: 4px 12px; border-radius: 4px; border: 1px solid #1f2937; cursor: pointer; }
.dv-bar .dv-save { background: #1f2937; color: #fff; }
.dv-bar .dv-cancel { background: #fff; color: #1f2937; }
.dv-bar .dv-msg { color: #b91c1c; }
#dv-corner { position: fixed; right: 12px; bottom: 12px; z-index: 9000; display: flex; gap: 10px; align-items: center;
  font: 12px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: #1f2937; color: #e5e7eb; padding: 7px 10px;
  border-radius: 6px; box-shadow: 0 2px 8px rgba(0, 0, 0, .3); }
#dv-corner a, #dv-corner button { color: #e5e7eb; text-decoration: none; cursor: pointer; background: none; border: 0; font: inherit; padding: 0; }
#dv-corner a:hover, #dv-corner button:hover { text-decoration: underline; }
#dv-corner .dv-w-n { background: rgba(220, 38, 38, .55); padding: 2px 6px; border-radius: 3px; }
#dv-corner .dv-t-n { background: rgba(220, 38, 38, .85); padding: 2px 6px; border-radius: 3px; }
#dv-corner .dv-done { background: rgba(22, 163, 74, .80); color: #fff; cursor: default; }
#dv-corner .dv-done:hover, #dv-corner .dv-n0:hover { text-decoration: none; }
#dv-corner .dv-n0 { padding: 2px 6px; cursor: default; }
#dv-tip { position: fixed; z-index: 9500; pointer-events: none; display: none; max-width: 320px; font: 11px/1.35 ui-monospace, Menlo, Consolas, monospace;
  background: #111827; color: #f3f4f6; padding: 4px 8px; border-radius: 4px; }
#dv-card { position: fixed; z-index: 9600; display: none; width: 440px; max-width: calc(100vw - 24px); font: 12px/1.4 ui-monospace, Menlo, Consolas, monospace;
  background: #111827; color: #f3f4f6; padding: 10px 12px; border-radius: 6px; box-shadow: 0 4px 16px rgba(0, 0, 0, .4); pointer-events: none;
  user-select: text; }
#dv-card.dv-pinned { pointer-events: auto; outline: 1px solid #60a5fa; max-height: calc(100vh - 16px); overflow: auto; }
#dv-card .dv-details { margin-top: 6px; }
#dv-card .dv-details summary { cursor: pointer; color: #9ca3af; }
#dv-card .dv-parts { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0 8px; }
#dv-card .dv-part { font: 11px ui-monospace, Menlo, Consolas, monospace; background: #374151; color: #e5e7eb; border: 1px solid #6b7280; border-radius: 3px; padding: 1px 6px; cursor: pointer; }
#dv-card .dv-part:hover { background: #4b5563; }
#dv-card .dv-part.dv-copied { background: #166534; }
#dv-card .dv-ct { font-weight: 700; margin-bottom: 6px; color: #fff; }
#dv-card .dv-cr { display: flex; gap: 8px; margin: 3px 0; }
#dv-card .dv-ck { flex: 0 0 auto; color: #9ca3af; }
#dv-card .dv-cv { flex: 1; white-space: pre-wrap; overflow-wrap: anywhere; }
#dv-toast { position: fixed; left: 12px; bottom: 12px; z-index: 9400; max-width: 520px; font: 12px/1.4 system-ui, sans-serif; background: #111827; color: #f3f4f6;
  padding: 8px 12px; border-radius: 6px; display: none; cursor: pointer; }
#dv-toast .dv-warn { color: #fbbf24; margin-top: 4px; }
"""
DEV_JS = r"""
(function () {
  var DV = window.__DV || {}, R = document.documentElement, CARDS = {};
  try { CARDS = JSON.parse(document.getElementById('dv-cards').textContent); } catch (e) {}
  var REFS = { report: '', files: {} };
  try { REFS = JSON.parse(document.getElementById('dv-refs').textContent); } catch (e) {}
  // what a click copies: "S5.chart · paid-by-month, report <name>, file <path>" (a label alone: "S5 · paid-by-month, ...")
  function refLine(label, part) {
    var tail = label.indexOf(' \u00b7 ') >= 0 ? label.slice(label.indexOf(' \u00b7 ')) : '';
    return (part ? part + tail : label) + ', report ' + REFS.report + ', file ' + ((part && (REFS.parts || {})[part]) || REFS.files[label] || '');
  }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // corner: switch and counts
  var corner = mk('div'); corner.id = 'dv-corner';
  var sw = mk('button'); var nw = mk('a'); var nt = mk('a'); nw.href = '#'; nt.href = '#';
  corner.appendChild(sw); corner.appendChild(nw); corner.appendChild(nt); document.body.appendChild(corner);
  function marksOn() { return !R.classList.contains('dv-off'); }
  function paintSwitch() { sw.textContent = 'Dev marks: ' + (marksOn() ? 'on' : 'off'); }
  sw.onclick = function () {
    R.classList.toggle('dv-off'); try { localStorage.setItem('dv-off', marksOn() ? '' : '1'); } catch (e) {} paintSwitch(); hideCard(true); hideTick();
  };
  try { if (localStorage.getItem('dv-off')) R.classList.add('dv-off'); } catch (e) {}
  paintSwitch();
  // checked sentences: {piece label: [fingerprints]}, kept in dev-checked.json by the dev server
  var CHK = DV.checked || {};
  function pieceOf(e) {
    if (e.hasAttribute('data-dv-piece')) return e.getAttribute('data-dv-piece');   // a note: kept under commentary.json
    var h = e.closest('[data-dv-host]'), p = h && h.querySelector('.dv-pill');
    return p ? p.getAttribute('data-dv-label') : '';
  }
  function isChecked(e) { var l = CHK[pieceOf(e)]; return !!l && l.indexOf(e.getAttribute('data-dv-fp')) >= 0; }
  function paintChecked() {
    qa('[data-dv-fp]').forEach(function (e) { e.classList.toggle('dv-c', isChecked(e)); });
  }
  function writtenFirsts(all) {
    var seen = {}, out = [];
    qa('.dv-s.dv-w').forEach(function (e) {
      var k = e.hasAttribute('data-note') ? 'note:' + e.getAttribute('data-note') : e.getAttribute('data-dv-s');   // a note shown twice counts once
      if (!seen[k]) { seen[k] = 1; if (all || !e.classList.contains('dv-c')) out.push(e); }
    });
    return out;
  }
  function typedList(all) { return qa('.dv-typed').filter(function (e) { return all || !e.classList.contains('dv-c'); }); }
  function paintCounts() {
    var w = writtenFirsts(true).length, t = typedList(true).length, wl = writtenFirsts().length, tl = typedList().length;
    // green once there is at least one and every one is checked; a click on a green count does nothing (nothing left to visit)
    // a count of 0 is neutral: the corner's plain text, no red or green
    nw.textContent = w + ' written (' + (w - wl) + ' checked)'; nw.className = !w ? 'dv-n0' : !wl ? 'dv-w-n dv-done' : 'dv-w-n';
    nt.textContent = t + ' typed (' + (t - tl) + ' checked)'; nt.className = !t ? 'dv-n0' : !tl ? 'dv-t-n dv-done' : 'dv-t-n';
  }
  paintChecked();
  var last = { w: -1, t: -1 };
  function jump(kind) {
    var list = (kind === 'w' ? writtenFirsts() : typedList()).filter(function (e) { return e.getClientRects().length; });   // not in a hidden tab or section
    if (!list.length) return;
    if (!marksOn()) { R.classList.remove('dv-off'); try { localStorage.setItem('dv-off', ''); } catch (e) {} paintSwitch(); }
    last[kind] = (last[kind] + 1) % list.length;
    var e = list[last[kind]]; e.scrollIntoView({ block: 'center', behavior: 'smooth' });
    e.classList.add('dv-flash'); setTimeout(function () { e.classList.remove('dv-flash'); }, 1200);
  }
  nw.onclick = function (ev) { ev.preventDefault(); jump('w'); };
  nt.onclick = function (ev) { ev.preventDefault(); jump('t'); };
  paintCounts();
  // a text box is drawn by the page's runtime, maybe after this script ran (and again when a control redraws it): its checks
  // and the counts are painted when its marks appear
  var repaint = null, MARKS = '[data-dv-fp], .dv-s, .dv-typed';
  new MutationObserver(function (recs) {
    var hit = recs.some(function (r) { return Array.prototype.some.call(r.addedNodes, function (n) { return n.nodeType === 1 && (n.matches(MARKS) || !!n.querySelector(MARKS)); }); });
    if (hit && !cur) { clearTimeout(repaint); repaint = setTimeout(function () { paintChecked(); paintCounts(); }, 50); }
  }).observe(document.body, { childList: true, subtree: true });

  // part names and figure notes on hover
  var tip = mk('div'); tip.id = 'dv-tip'; document.body.appendChild(tip);
  // the source card
  var card = mk('div'); card.id = 'dv-card'; document.body.appendChild(card);
  var pinned = null;
  function cardRow(k, v) {
    var row = mk('div', 'dv-cr'); row.appendChild(mk('div', 'dv-ck', k + ':')); var cv = mk('div', 'dv-cv'); if (v != null) cv.textContent = v; row.appendChild(cv); return row;
  }
  // a section, text or answer box: {head: Data, details}; a control's card is a plain list of rows
  function fillCard(label, parts) {
    var c = CARDS[label] || [], full = !Array.isArray(c);
    card.textContent = '';
    card.appendChild(mk('div', 'dv-ct', label));
    if (!full) { if (parts) partButtons(label); c.forEach(function (r) { card.appendChild(cardRow(r[0], r[1])); }); return; }
    (c.head || []).forEach(function (r) { card.appendChild(cardRow(r[0], r[1])); });
    if (!parts) return;
    partButtons(label);
    if ((c.details || []).length) {
      var d = mk('details', 'dv-details'); d.appendChild(mk('summary', null, 'Details'));
      c.details.forEach(function (r) { d.appendChild(cardRow(r[0], r[1])); });
      d.addEventListener('toggle', fitCard); card.appendChild(d);
    }
  }
  function fitCard() {   // a pinned card that grew (Details opened) moves up to stay on screen
    var r = card.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) card.style.top = Math.max(8, innerHeight - 8 - r.height) + 'px';
  }
  function partButtons(label) {   // the piece's parts as buttons, each copying the reference line for that part
    var host = (qa('.dv-pill').filter(function (p) { return p.getAttribute('data-dv-label') === label; })[0] || {}).parentNode, seen = {}, row = mk('div', 'dv-parts');
    qa('[data-dv-part]', host).forEach(function (e) {
      var n = e.getAttribute('data-dv-part');
      if (e.closest('[data-dv-host]') !== host || seen[n]) return;
      seen[n] = 1;
      var b = mk('button', 'dv-part', n.indexOf(label.split(' ')[0] + '.') === 0 ? n.slice(label.split(' ')[0].length + 1) : n); b.type = 'button'; b.title = 'Copy ' + n;
      b.onclick = function () { copyText(refLine(label, n), b); };
      row.appendChild(b);
    });
    if (row.childNodes.length) card.appendChild(row);
  }
  function placeCard(x, y) {
    var w = card.offsetWidth, h = card.offsetHeight;
    var l = x + 14, t = y + 14;
    if (l + w > innerWidth - 8) l = Math.max(8, x - w - 14);
    if (t + h > innerHeight - 8) t = Math.max(8, y - h - 14);
    card.style.left = l + 'px'; card.style.top = t + 'px';
  }
  function showCard(label, x, y) { fillCard(label); card.style.display = 'block'; placeCard(x, y); }
  function hideCard(force) {
    if (pinned && !force) return;
    pinned = null; card.classList.remove('dv-pinned'); card.style.display = 'none';
    qa('.dv-pill.dv-on').forEach(function (p) { p.classList.remove('dv-on'); });   // the label of the pinned card loses its mark
  }
  function copyText(t, pill) {
    function done(copied) {
      if (!pill) return;
      if (pill.dvText == null) { pill.dvText = pill.textContent; pill.style.minWidth = pill.offsetWidth + 'px'; }   // same size: a second click lands on it, not on the text under it
      clearTimeout(pill.dvTimer); pill.classList.add(copied ? 'dv-copied' : 'dv-nocopy'); pill.textContent = copied ? 'copied' : 'not copied';
      pill.dvTimer = setTimeout(function () {
        pill.classList.remove('dv-copied', 'dv-nocopy'); pill.textContent = pill.dvText; pill.style.minWidth = ''; pill.dvText = null;
      }, copied ? 700 : 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { done(true); }, fallback); } else fallback();
    function fallback() {
      var ta = mk('textarea'), copied = false; ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      try { copied = document.execCommand('copy'); } catch (e) {} ta.remove(); done(copied);
    }
  }
  function toastErr(msg) {
    var old = document.getElementById('dv-toast'); if (old) old.remove();
    var t = mk('div'); t.id = 'dv-toast'; t.appendChild(mk('div', 'dv-warn', msg)); t.onclick = function () { t.remove(); }; document.body.appendChild(t); t.style.display = 'block';
  }
  // the tick: one floating button, moved to the end of the sentence under the mouse (it never takes room on the page)
  var tick = mk('button', null, '\u2713'); tick.id = 'dv-tick'; tick.type = 'button'; document.body.appendChild(tick);
  var tickKey = null, tickOff = null;
  function keepTick() { clearTimeout(tickOff); tickOff = null; }
  function hideTick() { keepTick(); tick.style.display = 'none'; tickKey = null; }
  function showTick(el) {
    var k = el.getAttribute('data-dv-s'), g = qa('[data-dv-s="' + k + '"]'), rs = g[g.length - 1].getClientRects();
    if (!rs.length) { hideTick(); return; }
    var r = rs[rs.length - 1];
    keepTick(); tickKey = k; tick.classList.toggle('dv-on', isChecked(el)); tick.title = isChecked(el) ? 'Checked: click to uncheck' : 'Mark as checked';
    // it overlaps the sentence's last 2px, so the mouse goes from the words onto it without crossing a gap
    tick.style.display = 'block'; tick.style.left = Math.min(r.right - 2, innerWidth - 22) + 'px'; tick.style.top = (r.top + r.height / 2 - 9) + 'px';
  }
  function toggleCheck() {
    var el = tickKey && qa('[data-dv-s="' + tickKey + '"]')[0]; if (!el) return;
    var on = !isChecked(el);
    fetch('/check', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dev-Token': DV.token },
                      body: JSON.stringify({ piece: pieceOf(el), fp: el.getAttribute('data-dv-fp'), on: on }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j.ok) { toastErr(j.error || 'Not saved.'); return; }
        CHK = j.checked || {}; paintChecked(); paintCounts(); showTick(el);
      })
      .catch(function (e) { toastErr('Not saved: ' + e); });
  }
  tick.onmousedown = function (e) { e.preventDefault(); };
  window.addEventListener('scroll', hideTick, true); window.addEventListener('resize', hideTick);
  document.addEventListener('mousemove', function (e) {
    if (e.target === tick) keepTick();
    else {
      var sn = e.target.closest && e.target.closest('[data-dv-s]');
      if (sn && marksOn() && !cur) { if (tickKey !== sn.getAttribute('data-dv-s')) showTick(sn); else keepTick(); }
      else if (tickKey && marksOn() && !cur) { if (!tickOff) tickOff = setTimeout(hideTick, 250); }   // a short grace on the way to the tick
      else hideTick();
    }
    var pill = e.target.closest && e.target.closest('.dv-pill');
    if (pill && marksOn()) {
      tip.style.display = 'none';
      if (!pinned) { var lb = pill.getAttribute('data-dv-label'); if (card.style.display !== 'block' || card.getAttribute('data-l') !== lb) { card.setAttribute('data-l', lb); showCard(lb, e.clientX, e.clientY); } else placeCard(e.clientX, e.clientY); }
      return;
    }
    if (!pinned && card.style.display === 'block' && !(e.target.closest && e.target.closest('#dv-card'))) hideCard();
    var t = marksOn() && e.target.closest && e.target.closest('[data-dv-tip], [data-dv-part]');   // the innermost named part
    if (!t || cur) { tip.style.display = 'none'; return; }
    tip.textContent = t.getAttribute('data-dv-tip') || t.getAttribute('data-dv-part'); tip.style.display = 'block';
    tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (e.clientY + 16) + 'px';
  });

  // editing
  var cur = null;
  function esc(s, htmlMode) {
    s = s.replace(/ /g, ' ');
    if (htmlMode) s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return s.replace(/\{/g, '{{').replace(/\}/g, '}}');
  }
  function ser(node, mode) {
    var out = '', hm = mode === 'html' || mode === 'vis';   // vis: a text box's words, written back into its script as HTML
    Array.prototype.forEach.call(node.childNodes, function (c) {
      if (c.nodeType === 3) { out += esc(c.nodeValue, hm); return; }
      if (c.nodeType !== 1) return;
      if (c.classList.contains('dv-fig')) { out += c.getAttribute('data-ph'); return; }
      if (c.hasAttribute('data-note') && mode === 'py' && node.closest('li')) { out += '[[' + c.getAttribute('data-note') + ']]'; return; }
      var tag = c.tagName.toLowerCase(), orig = c.hasAttribute('data-dv-o');
      var empty = /^(br|img|wbr|hr)$/.test(tag);
      if (empty && !(orig && hm)) return;
      var inner = empty ? '' : ser(c, mode);
      if (c.classList.contains('dv-s') || c.classList.contains('dv-typed')) { out += inner; return; }
      if (c.hasAttribute('data-dv-md') || ((tag === 'b' || tag === 'strong') && (mode === 'py' || !orig))) { out += inner.trim() ? '**' + inner + '**' : inner; return; }
      if (orig && hm) {
        var at = '';
        Array.prototype.forEach.call(c.attributes, function (a) {
          if (a.name.indexOf('data-dv') === 0 || a.name === 'contenteditable' || a.name === 'spellcheck') return;
          at += ' ' + a.name + '="' + a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"';
        });
        out += '<' + tag + at + '>' + (empty ? '' : inner + '</' + tag + '>'); return;
      }
      out += inner;
    });
    return out;
  }
  function modeOf(unit) { return unit.getAttribute('data-dv-mode') || 'py'; }
  function setEditable(e, on) { if (on) e.setAttribute('contenteditable', 'true'); else e.removeAttribute('contenteditable'); }
  function startEdit(target, x, y) {
    if (cur) return;
    var nt = target.closest('[data-note][data-dv-id]');   // a note is edited alone, wherever it stands
    var li = nt ? null : target.closest('li[data-dv-id]'), list = li && li.closest('[data-dv-list]');
    var unit = nt || list || target.closest('[data-dv-id]');
    if (!unit) return;
    var mode = unit.getAttribute('data-dv-mode') || (li && li.getAttribute('data-dv-mode')) || 'py';
    var lis = list ? qa(':scope > li', unit) : [unit];
    cur = { unit: unit, list: !!list, saved: unit.innerHTML, mode: mode, count: lis.length };
    unit.classList.add('dv-editing'); tip.style.display = 'none'; hideTick();
    lis.forEach(function (e) {
      qa('*', e).forEach(function (x) {
        if (!x.classList.contains('dv-s') && !x.classList.contains('dv-typed') && !x.classList.contains('dv-fig') && !x.hasAttribute('data-dv-md')) x.setAttribute('data-dv-o', '1');
        if (x.classList.contains('dv-fig') || x.hasAttribute('data-note')) x.setAttribute('contenteditable', 'false');
      });
      setEditable(e, true); e.spellcheck = false;
    });
    cur.base = snapshot();
    var bar = mk('div', 'dv-bar'), sv = mk('button', 'dv-save', 'Save'), cn = mk('button', 'dv-cancel', 'Cancel'), hint = mk('span', null, 'Ctrl+Enter saves, Esc cancels' + (list ? ', Enter adds a bullet' : ''));
    cur.msg = mk('span', 'dv-msg'); bar.appendChild(sv); bar.appendChild(cn); bar.appendChild(hint); bar.appendChild(cur.msg);
    sv.onmousedown = function (e) { e.preventDefault(); }; cn.onmousedown = function (e) { e.preventDefault(); };
    sv.onclick = save; cn.onclick = cancel;
    unit.parentNode.insertBefore(bar, unit.nextSibling); cur.bar = bar;
    (lis.indexOf(li) >= 0 ? li : lis[0]).focus();
    var r = x != null && document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;   // the caret where the click was
    if (r && unit.contains(r.startContainer)) { var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  }
  function items() {
    if (!cur.list) return [{ id: cur.unit.getAttribute('data-dv-id'), text: clean(ser(cur.unit, cur.mode).trim()) }];
    return qa(':scope > li', cur.unit).map(function (l) { return { id: l.getAttribute('data-dv-id') || null, text: clean(ser(l, cur.mode).trim()) }; });
  }
  function clean(t) { return t.replace(/\*\*\*\*/g, ''); }   // adjacent bold runs merge, an empty one goes: never ****
  function snapshot() { return JSON.stringify(items()); }
  function endEdit(restore) {
    var u = cur.unit;
    if (restore) u.innerHTML = cur.saved;
    qa('li', u).concat([u]).forEach(function (e) { setEditable(e, false); e.removeAttribute('spellcheck'); });
    qa('[data-dv-o]', u).forEach(function (x) { x.removeAttribute('data-dv-o'); });
    u.classList.remove('dv-editing'); cur.bar.remove(); cur = null; paintCounts();
  }
  function cancel() { if (cur) endEdit(true); }
  function save() {
    if (!cur) return;
    var its = items();
    if (snapshot() === cur.base) { endEdit(true); return; }
    var max = +cur.unit.getAttribute('data-dv-max') || 0, kept = its.filter(function (i) { return i.text; });
    if (cur.list && max && kept.length > max && kept.length > cur.count) { cur.msg.textContent = 'Past the limit of ' + max + ' bullets: nothing saved.'; return; }
    var body = { build: DV.build };
    if (cur.list) { body.list = cur.unit.getAttribute('data-dv-list'); body.items = kept; }
    else { body.id = its[0].id; body.text = its[0].text; if (!body.text) { cur.msg.textContent = 'The text is empty: nothing saved.'; return; } }
    cur.msg.textContent = 'Saving...'; cur.msg.style.color = '#374151';
    fetch('/save', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dev-Token': DV.token }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j.ok) { cur.msg.style.color = '#b91c1c'; cur.msg.textContent = j.error || 'Not saved.'; return; }
        var host = cur.unit.closest('[data-label][id]');   // its tab, in a tabbed page
        try { sessionStorage.setItem('dv-after', JSON.stringify({ y: window.scrollY, sec: host ? host.id : '', warns: j.warnings || [] })); } catch (e) {}
        location.reload();
      })
      .catch(function (e) { cur.msg.style.color = '#b91c1c'; cur.msg.textContent = 'Not saved: ' + e; });
  }
  document.addEventListener('keydown', function (e) {
    if (!cur) return;
    if (e.key === 'Escape') { e.preventDefault(); cancel(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { save(); return; }
      if (cur.list) {
        var li = e.target.closest('li'); if (!li) return;
        var n = mk('li'); n.className = li.className; n.setAttribute('contenteditable', 'true'); n.setAttribute('data-dv-new', '1');
        n.setAttribute('data-dv-mode', li.getAttribute('data-dv-mode') || 'py');
        li.parentNode.insertBefore(n, li.nextSibling); n.focus();
      }
      return;
    }
    if (e.key === 'Backspace' && cur.list) {
      var l = e.target.closest && e.target.closest('li');
      if (l && !l.textContent.trim() && !l.querySelector('.dv-fig') && qa(':scope > li', cur.unit).length > 1) {
        e.preventDefault(); var p = l.previousElementSibling || l.nextElementSibling; l.remove(); if (p) { p.focus(); var r = document.createRange(); r.selectNodeContents(p); r.collapse(false); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      }
    }
  }, true);
  // cut, copy and paste: a figure chip stays a chip when it is pasted back into the text it came from
  var clip = null;
  function editRange() {
    var s = getSelection();
    return cur && s.rangeCount && !s.isCollapsed && cur.unit.contains(s.getRangeAt(0).commonAncestorContainer) ? s.getRangeAt(0) : null;
  }
  function onCopy(e) {
    var r = editRange(); if (!r) return;
    var box = mk('div'); box.appendChild(r.cloneContents());
    var parts = [];
    (function walk(n) {
      Array.prototype.forEach.call(n.childNodes, function (c) {
        if (c.nodeType === 3) parts.push(c.nodeValue);
        else if (c.nodeType === 1 && c.classList.contains('dv-fig')) parts.push(c.cloneNode(true));
        else if (c.nodeType === 1) walk(c);
      });
    })(box);
    var text = box.textContent.replace(/\s+/g, ' ');
    clip = { unit: cur.unit, text: text, parts: parts };
    e.clipboardData.setData('text/plain', text); e.preventDefault();
    if (e.type === 'cut') { r.deleteContents(); }
  }
  document.addEventListener('copy', onCopy); document.addEventListener('cut', onCopy);
  document.addEventListener('paste', function (e) {
    if (!cur) return; e.preventDefault();
    var t = (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s+/g, ' ');
    var s = getSelection();
    if (clip && clip.unit === cur.unit && t === clip.text && s.rangeCount && cur.unit.contains(s.getRangeAt(0).startContainer)) {
      var r = s.getRangeAt(0), frag = document.createDocumentFragment(), last = null;
      r.deleteContents();
      clip.parts.forEach(function (p) { last = typeof p === 'string' ? document.createTextNode(p) : p.cloneNode(true); frag.appendChild(last); });
      r.insertNode(frag);
      if (last) { r.setStartAfter(last); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
      return;
    }
    document.execCommand('insertText', false, t);
  });
  document.addEventListener('input', function () { if (cur) { cur.msg.textContent = ''; } });
  document.addEventListener('click', function (e) {
    var pill = e.target.closest && e.target.closest('.dv-pill');
    if (pill) {
      var lb = pill.getAttribute('data-dv-label'); copyText(refLine(lb), pill);
      qa('.dv-pill.dv-on').forEach(function (p) { p.classList.remove('dv-on'); }); pill.classList.add('dv-on'); pinned = lb; fillCard(lb, true); card.style.display = 'block'; card.classList.add('dv-pinned'); card.setAttribute('data-l', lb); placeCard(e.clientX, e.clientY);
      e.stopPropagation(); return;
    }
    if (pinned && !(e.target.closest && e.target.closest('#dv-card'))) hideCard(true);
    if (e.target === tick) { e.preventDefault(); e.stopPropagation(); toggleCheck(); return; }
    if (cur || (e.target.closest && e.target.closest('#dv-corner, .dv-bar, #dv-toast'))) return;
    if (e.target.closest && e.target.closest('[data-dv-id]')) { e.preventDefault(); startEdit(e.target, e.clientX, e.clientY); }
  }, true);

  // after a save: same place, and the build's warnings about the text
  var st = null;
  try { st = JSON.parse(sessionStorage.getItem('dv-after') || 'null'); sessionStorage.removeItem('dv-after'); } catch (e) {}
  if (st) {
    var toast = mk('div'); toast.id = 'dv-toast'; toast.appendChild(mk('div', null, 'Saved, rebuilt.'));
    (st.warns || []).forEach(function (w) { toast.appendChild(mk('div', 'dv-warn', 'check: ' + w)); });
    toast.onclick = function () { toast.remove(); }; document.body.appendChild(toast); toast.style.display = 'block';
    if (!(st.warns || []).length) setTimeout(function () { toast.remove(); }, 4000);
    var sec = st.sec && document.getElementById(st.sec);   // a tabbed page opens the edited section's tab again
    if (sec) { try { history.replaceState(null, '', '#' + st.sec); } catch (e) {} }
    var back = function () { window.scrollTo(0, st.y || 0); };
    back(); window.addEventListener('load', function () {
      if (sec && !sec.getClientRects().length) {
        if (location.hash === '#' + st.sec) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#' + st.sec;
      }
      back(); setTimeout(back, 300);
    });
  }
})();
"""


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
BROWSER_GLOBS = ["/opt/pw-browsers/chromium-*/chrome-linux*/chrome", "~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome"]   # Playwright's Chromium
BROWSER_NAMES = ["google-chrome", "google-chrome-stable", "chrome", "chromium", "chromium-browser",
                 "msedge", "microsoft-edge", "microsoft-edge-stable"]
# Put first in a copy of the page that only the screenshot reads: console errors, uncaught errors and files that did not
# load (a script, a style sheet, an image, the chart library from the internet), written on <html> for --dump-dom.
PAGE_RECORDER = """<script>(function () {
  var r = document.documentElement;
  function add(k, s) { s = String(s).replace(/\\s+/g, ' ').slice(0, 240); var v = r.getAttribute(k) || '';
    if ((' | ' + v).indexOf(' | ' + s + ' | ') === -1) r.setAttribute(k, v + s + ' | '); }
  var ce = console.error;
  console.error = function () { try { add('data-shot-console', Array.prototype.map.call(arguments, function (a) {
    return a && a.message ? a.message : String(a); }).join(' ')); } catch (e) {} return ce.apply(console, arguments); };
  window.addEventListener('error', function (e) { var t = e.target;
    if (t && t !== window && (t.src || t.href)) add('data-shot-failed', t.src || t.href);
    else add('data-shot-console', e.message || 'error'); }, true);
  window.addEventListener('unhandledrejection', function (e) {
    add('data-shot-console', 'unhandled: ' + (e.reason && e.reason.message || e.reason)); });
})();</script>"""


def screenshot(rep, args: list, dev: bool = False, tab: str = "", picture: bool = True) -> int:
    """shot [OUT.png]: the built report as a PNG, via headless Chrome (then Edge, when a browser writes no picture);
    the page's console errors and failed requests are printed as check: lines. dev: the dev page (labels and marks), built in
    memory, instead of the report file. With `tabs` in the map: one picture per tab, the tab's name in the file name.
    Layout faults the page measured (data-faults) are check: lines too. picture=False (--no-picture): the same lines, no
    picture; each tab is still read on its own, so a tab hidden when the page opens is measured shown."""
    labels = [str(x.get("label")) for x in rep.MAP.get("tabs") or [] if isinstance(x, dict) and x.get("label")]
    if labels and not tab:
        import tempfile
        slug = lambda s: re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")  # noqa: E731
        base = args[0] if args else str(Path(tempfile.gettempdir()) / "report-shots" / f"{ROOT.name}{'_dev' if dev else ''}_shot.png")
        bp = Path(base)
        for lab in labels:
            code = screenshot(rep, [str(bp.with_name(f"{bp.stem}_{slug(lab)}{bp.suffix or '.png'}"))], dev, slug(lab), picture)
            if code:
                return code
        return 0
    import shutil
    import subprocess
    import tempfile
    page = ROOT / f"{ROOT.name}.html"
    dev_text = ""
    if dev:
        d = dev_page_text()[0]
        dev_text = d.page.replace("__DVTOKEN__", "").replace("__DVCHECKED__", dev_checked_page(d))
    elif not page.exists():
        raise Stop(f"{page.name} is not built yet. Run `python run.py report` first")
    found = []
    import glob
    more = [Path(g) for pat in BROWSER_GLOBS for g in sorted(glob.glob(os.path.expanduser(pat)))]
    for p in [Path(b).expanduser() for b in BROWSERS] + [Path(w) for w in (shutil.which(n) for n in BROWSER_NAMES) if w] + more:
        if p.is_file() and p.resolve() not in [f.resolve() for f in found]:
            found.append(p)
    if not found:
        raise Stop("no Chrome or Edge found (looked in the standard Windows, macOS and Linux install "
                   f"folders and on the path for {', '.join(BROWSER_NAMES)}). Open {page.name} by hand")
    given = args[0] if args else ""
    if sys.platform == "win32":
        given = re.sub(r"^/([a-zA-Z])/", r"\1:/", given)          # /c/... from Git Bash
    out = Path(given) if given else Path(tempfile.gettempdir()) / "report-shots" / f"{ROOT.name}{'_dev' if dev else ''}_shot.png"   # never kept with the report
    if picture:
        out.parent.mkdir(parents=True, exist_ok=True)
    out = out.resolve()
    work = Path(tempfile.mkdtemp(prefix="report-shot-"))
    # the copy that is read for height and errors: the report's own folder as its base, the recorder first in <head>
    probe = work / "probe.html"
    text = dev_text if dev else page.read_text(encoding="utf-8")
    probe.write_text(re.sub(r"<head[^>]*>", lambda m: f'{m.group(0)}\n<base href="{ROOT.as_uri()}/">\n{PAGE_RECORDER}', text, count=1),
                     encoding="utf-8")
    shown = page
    if dev:   # the dev page lives only here, in the temporary folder
        shown = work / "dev-view.html"
        shown.write_text(re.sub(r"<head[^>]*>", lambda m: f'{m.group(0)}\n<base href="{ROOT.as_uri()}/">', text, count=1), encoding="utf-8")
    tried, dom, used = [], "", None
    frag = f"?shot#tab={tab}" if tab else "#shot"
    try:
        for b in found:
            if picture:
                out.unlink(missing_ok=True)
            base = [str(b), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
                    f"--user-data-dir={work / ('profile-' + str(len(tried)))}", "--virtual-time-budget=8000"]
            if hasattr(os, "geteuid") and os.geteuid() == 0:   # Chromium refuses to start as root on Linux without this
                base.append("--no-sandbox")
            try:   # first the page's own height (the page writes it on <html>), then the picture at that height
                dom = subprocess.run(base + ["--window-size=1280,900", "--dump-dom", probe.as_uri() + frag],
                                     capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120).stdout or ""
                if not picture:   # --no-picture: the read page is all that is wanted
                    if dom.strip():
                        used = b
                        break
                    tried.append(f"{b.name}: gave back no page")
                    continue
                m = re.search(r'data-height="(\d+)"', dom)
                height = int(m.group(1)) + 4 if m else 750 + 600 * len(rep.SECTIONS)
                subprocess.run(base + [f"--window-size=1280,{min(height, 16000)}", f"--screenshot={out}",
                                       shown.as_uri() + frag], capture_output=True, timeout=120)   # every animation in its end state
            except (OSError, subprocess.TimeoutExpired) as e:
                tried.append(f"{b.name}: {e}")
                continue
            if out.exists():
                used = b
                break
            tried.append(f"{b.name}: ran but wrote no picture")
    finally:
        shutil.rmtree(work, ignore_errors=True)
    if not used and not picture:
        raise Stop(f"no browser gave back the page ({'; '.join(tried)}). Open {page.name} by hand")
    if not used:
        raise Stop(f"no browser wrote a screenshot to {out} ({'; '.join(tried)}). Open {page.name} by hand")
    if picture:
        print(f"Screenshot: {out}" + (f"  ({used.name}; {'; '.join(tried)})" if tried else ""))
    else:
        print(f"Page read, no picture: {page.name}" + (f" (tab {tab})" if tab else "")
              + (f"  ({used.name}; {'; '.join(tried)})" if tried else ""))
    attr = lambda k: [x.strip() for x in html.unescape((re.search(rf'{k}="([^"]*)"', dom) or [None, ""])[1]).split(" | ") if x.strip()]  # noqa: E731
    errors = list(dict.fromkeys(attr("data-errors") + attr("data-shot-console")))
    failed = attr("data-shot-failed")
    if not dom:
        print("  check: page errors: not read (the browser gave back no page)")
    elif not errors and not failed:
        print("  check: page errors: none")
    for e in errors:
        print(f"  check: page error: {e}")
    for f in failed:
        print(f"  check: failed request: {f}" + (" (no internet? the chart library loads from it)" if f.startswith("http") else ""))
    # the run checks the page's runtime wrote on each visual box (data-checks), named by the section's visual file; then
    # the layout faults the page measured on it (data-faults, LAYOUT_JS), counted the same way
    secs = [(m.start(), m.group(1)) for m in re.finditer(r'<section class="sec" id="([^"]+)"', dom)]
    shown_checks = 0
    for m in re.finditer(r'<(?:div|span)\b[^>]*\bdata-visual\b[^>]*>', dom):
        c = re.search(r'\sdata-checks="([^"]*)"', m.group(0))
        lay = re.search(r'\sdata-faults="([^"]*)"', m.group(0))
        if not c and not lay:
            continue
        own = re.search(r'\sdata-visual-file="([^"]+)"', m.group(0))
        text = re.search(r'<div data-item="[^"]*" id="([^"]+)" class="text-box">\s*$', dom[max(0, m.start() - 300):m.start()])
        sid = next((k for at, k in reversed(secs) if at < m.start()), "")
        who = (own.group(1) if own else f"texts/{text.group(1)}.visual.js" if text
               else f"sections/{sid}.visual.js" if sid in rep.SECTION_IDS else "a visual")
        for line in html.unescape(c.group(1)).split("\n") if c else []:
            if line.strip().startswith("warning: "):   # information: shown, never counted
                print(f"  warning: {who}: {line.strip()[9:]}")
            elif line.strip():
                shown_checks += 1
                print(f"  check: {who}: {line.strip()}")
        for line in html.unescape(lay.group(1)).split("\n") if lay else []:
            if line.strip():
                shown_checks += 1
                print(f"  check: {who}: {line.strip()}")
    if dom and not shown_checks:
        print("  check: run checks: none")
    return 0


def motion_cmd(rep, rest, a) -> int:
    """motion MO-nn [--on SECTION] [--set k=v]: copy a motion's motion.js to motion/<name>.js (once); --on adds its map line."""
    iid = rest[0] if len(rest) == 1 else ""
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", iid):
        raise Stop("give a library motion id: python run.py motion MO-01 (the library's support/index/ lists them)")
    folder, meta = piece_item(find_library(rep, a.library), iid, "motion")
    name = meta.get("name", "").strip()
    if not re.fullmatch(r"[a-z][a-z0-9-]*", name) or not (folder / "motion.js").is_file():
        raise Stop(f"{iid}: its item.md has no `name:` or the folder has no motion.js: tell the library's owner")
    dst = ROOT / "motion" / f"{name}.js"
    if dst.is_file():
        print(f"motion/{name}.js is already there: nothing changed.")
    else:
        dst.parent.mkdir(exist_ok=True)
        shutil.copyfile(folder / "motion.js", dst)
        print(f"Copied motion/{name}.js ({iid}).")
    if a.on:
        base = a.on.partition(".visual-")
        sid = _section_of(rep, base[0]) + (base[1] + base[2])
        st = {}
        for kv in a.set or []:
            k, eq, v = str(kv).partition("=")
            if not eq or not k.strip():
                raise Stop(f"--set {kv}: write key=value (for focus: on=West)")
            st[k.strip()] = v
        new_map = copy.deepcopy(rep.MAP)
        new_map.setdefault("motion", {})[sid] = {"kind": name, **st} if st else name
        write_map(new_map)
        print(f"Added {sid} to {MAP_NAME} motion.")
    else:
        print(f'A line for page-map.json `motion`: "<section id>": "{name}"' + (f' (settings: {meta["settings"]})' if meta.get("settings") else ""))
    return 0


def _then_note(rep, rc):
    """After an add from the library: the one line about older shared files."""
    if not rc:
        shared_older_note(rep)
    return rc


# Commands that build or run the report read nothing from the design library.
ONLINE = {"theme", "fonts", "card-frame", "masthead", "shell", "nav", "control", "add-control", "motion", "convert-controls", "add-text", "add-section", "swap", "show",
          "convert", "update-library"}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("what", nargs="*", help="nothing, analytic names, report, list, add-section, theme, shot or data")
    ap.add_argument("--refresh", action="store_true", help="pull sources listed in KEEP again")
    ap.add_argument("--json", action="store_true", help="with data: JSON instead of CSV")
    ap.add_argument("--out", help="with data: write to this file instead of printing")
    ap.add_argument("--rows", action="append", help="with NAME: table rows to print (a number); with add-control: a "
                                                    "section whose table rows it matches")
    for opt in ("--use", "--own", "--source", "--agg", "--by", "--desc", "--library"):
        ap.add_argument(opt, help="with add-section (--library also with theme)")
    ap.add_argument("--no-fonts", action="store_true", help="with theme: skip the theme's paired font set")
    ap.add_argument("--layout", help=argparse.SUPPRESS)
    ap.add_argument("--file", help="with add-text, masthead: the source its figures come from (s2_name::metrics, data/x.csv)")
    ap.add_argument("--col", action="append", help="with masthead: SLOT=COLUMN (also --slot)")
    ap.add_argument("--spot", help="with swap: the box to swap (chart, chart-2)")
    ap.add_argument("--shows", action="append", help="with add-control: targets a show-hide or toggle shows (a section, SECTION.body, a text)")
    ap.add_argument("--label", help="with add-control: the words the control shows for its label (default: its kind); with add-section on a card: the card's label")
    ap.add_argument("--start", help="with add-control: the line's start (an option's label; open or closed for show-hide)")
    ap.add_argument("--place", help="with add-control: masthead (default) or a section id")
    ap.add_argument("--option", action="append", help='with add-control: "Label=target,target" (repeat per option)')
    ap.add_argument("--on", help="with motion: the section (or SECTION.visual-2) to put the motion on")
    ap.add_argument("--set", action="append", help="with motion: key=value for the motion (on=West)")
    ap.add_argument("--again", action="store_true", help="with control: copy the kind's files again, over the ones there")
    ap.add_argument("--slot", action="append", help="with add-section: SLOT=COLUMN or SLOT=COL1,COL2")
    ap.add_argument("--where", action="append", help="with add-section: col=value, col>=value or col<=value")
    ap.add_argument("--bullets", type=int, default=2, help="with add-section: 0 to 3")
    ap.add_argument("--period", help="with add-section: month (default), quarter or year for a date column")
    ap.add_argument("--top", type=int, help="with add-section: keep the N largest groups")
    ap.add_argument("--compare", help="with add-section: COL=A,B, two periods or groups side by side")
    ap.add_argument("--after", help="with add-section: put it after that section (file id, name or number; 0: first; "
                                    "default last); with add-text: the section it closes")
    ap.add_argument("--dev", action="store_true", help="with shot: picture the dev page (labels and marks)")
    ap.add_argument("--no-picture", action="store_true", help="with shot: print the same lines, write no picture")
    ap.add_argument("--port", type=int, default=0, help="with dev: the port to serve on (default: a free one)")
    ap.add_argument("--in", dest="in_section", help="with add-text: the section it goes in (file id, name or number)")
    ap.add_argument("--under-masthead", action="store_true", help="with add-text: under the masthead (the default)")
    args = ap.parse_args(argv)
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    RUN_CHECKS["library"] = args.library
    global OFFLINE
    OFFLINE = (args.what[:1] or [""])[0] not in ONLINE
    try:
        rep = load_report()
        what = args.what
        if what != ["convert"]:
            need_map(rep)
        if what == ["update-library"]:
            return update_library(rep)
        if what[:1] == ["theme"]:
            return _then_note(rep, set_theme(rep, what[1] if len(what) > 1 else "", args.library, args.no_fonts))
        if what[:1] == ["fonts"]:
            return _then_note(rep, set_fonts(rep, what[1] if len(what) > 1 else "", args.library))
        if what[:1] == ["card-frame"]:
            return _then_note(rep, set_card_frame(rep, what[1] if len(what) > 1 else "", args.library, args.in_section))
        if what[:1] == ["masthead"]:
            return _then_note(rep, set_masthead(rep, what[1] if len(what) > 1 else "", args))
        if what[:1] == ["shell"]:
            return _then_note(rep, set_shell(rep, what[1] if len(what) > 1 else "", args.library))
        if what[:1] == ["nav"]:
            return _then_note(rep, set_nav(rep, what[1] if len(what) > 1 else "", args.library))
        if what[:1] == ["control"]:
            return _then_note(rep, control_cmd(rep, what[1:], args))
        if what[:1] == ["motion"]:
            return _then_note(rep, motion_cmd(rep, what[1:], args))
        if what[:1] == ["add-control"]:
            return _then_note(rep, add_control(rep, what[1:], args))
        if what == ["convert-controls"]:
            return convert_controls_cmd(rep, args)
        if what == ["dev"]:
            return dev_serve(args.port)
        runner = Runner(rep, load_sections(rep), args.refresh)
        if what == ["list"]:
            return inventory(rep, runner)
        if what[:1] == ["_check"] and len(what) == 2:
            return check_section(rep, runner, what[1])
        if what[:1] == ["add-section"]:
            return _then_note(rep, add_section(rep, runner, what[1:], args))
        if what == ["convert"]:
            return convert(rep, runner, args)
        if what[:1] == ["add-text"]:
            return _then_note(rep, add_text(rep, runner, what[1:], args))
        if what[:1] == ["swap"]:
            return swap(rep, runner, what[1:], args)
        if what[:1] == ["show"]:
            return show_item(rep, runner, what[1:], args)
        if what[:1] == ["shot"]:
            return screenshot(rep, what[1:], args.dev, picture=not args.no_picture)
        if what[:1] == ["data"]:
            return export_data(runner, what[1:], args.json, args.out)
        if what == ["report"]:
            out, warns = build(rep, runner)
            print(f"Report: {out}")
            for w in warns:   # a ("supported", ...) pair: a word that needs evidence, listed after the rest
                if not isinstance(w, tuple):
                    print(check_line(w))
            for w in warns:
                if isinstance(w, tuple):
                    print(f"  check this is supported: {w[1]}")
            return 0
        names = what or list(runner.analytics)
        nrows = int(args.rows[0]) if args.rows and str(args.rows[0]).isdigit() else 3
        for n in names:
            print_result(runner.run(n), nrows)
        print("\nNothing saved. The report is `python run.py report`.")
        return 0
    except Stop as e:
        print(f"STOP: {e}")
        return 2


if __name__ == "__main__":
    sys.exit(main())
