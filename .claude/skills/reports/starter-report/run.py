#!/usr/bin/env python3
"""Run and build this report. Do not edit. Do not read unless a command ended in a Python
traceback (not a STOP: line) whose last lines are in this file.

The report's form, as a dashboard's: load.py (TABLES, SETTINGS; prepare/<table>.py) names the data; calculations/<topic>.py
holds the tables (TABLES = {"<table>": function (db, filters)} returning {"rows", "figures"}); words/<topic>.json holds each
section's headline, note lines and basis; visuals/<topic>.visual.js holds each section's picture as a block starting at a line
// ==== <section id> ==== (pylib/blocks.py cuts it); page-map.json "draws" says which table each section draws (pylib/layout.py is the one place that knows where a section's parts are). Every command that needs data loads
the tables itself, into memory, each time it runs: nothing is saved between runs.

  python run.py status           (or list) each section's purpose, the table it draws and its figures beside the loaded
                                 table's totals; each topic's tables and the sections drawing each; files the map does not list
  python run.py                  run every section's table; print its figures and columns
  python run.py NAME [NAME ...]  run only those (a section id or its bare name) [--rows N]
  python run.py report           build <folder>.html; exit 1 when it lists anything to fix (check: lines; the page is still
                                 written), else 0
  python run.py check            the wiring checks (draws, tables, columns, figures, words, a section with no picture block:
                                 page-map.json "kind" {"<id>": "text"} marks one of words only), then the build's checks,
                                 nothing written: "N to fix" (exit 1) or "nothing to fix", then the warnings (never counted)
  python run.py convert-controls an older-form report's controls (one set of files each) into map lines
  python run.py shot [OUT.png]   screenshot the built report with Chrome (Edge if Chrome writes none); prints
                                 the page's script errors, failed requests and layout faults; --dev: the dev page;
                                 --no-picture: the same lines, no picture written. First a warning line when a file
                                 the page is made from changed after the last build (build again)
  python run.py dev              dev mode: serves the report on 127.0.0.1 with a label on every piece, marked words and
                                 click-to-edit text (a save writes only that text into its file)
  python run.py inputs [--json]  the input files the load reads (load.py TABLES, its settings and any --set filled in), each
                                 with its modified time; reads and writes nothing else (a deck reads it to tell a stale page)
  python run.py data NAME [TABLE] [--json] [--out FILE]
                                 a section's table (or TABLE: another table of the topic it draws; TABLE=metrics: its
                                 figures) as CSV or JSON; --out FILE.xlsx: a workbook
  --set name=value               a setting for the load (load.py SETTINGS), with any command; repeatable
  --library FOLDER               with convert-controls: the design library, when it is not found by itself

Nothing is written except the report, the CSV files of the sections page-map.json "export" lists, and a --out file.
"""
from __future__ import annotations

import argparse
import copy
import datetime as dt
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
    # the masthead's words are in page-map.json; these report.py settings are the oldest form (refused)
    r.OLD_MASTHEAD = [k for k in MASTHEAD_SETTINGS if hasattr(r, k)]
    r.OLD_VALUES = {k: getattr(r, k) for k in r.OLD_MASTHEAD}
    r.OLD_NAMES = [k for k in OLD_NAMES if hasattr(r, k)]   # SECTIONS, CONTROLS, TEXTS: now in page-map.json (refused)
    r.MAP = read_map()
    r.OLD_DATA = [k for k in ("SOURCES", "PARAMS", "KEEP", "run_query") if hasattr(r, k)]   # the older form's names: load.py, constants now
    r.ANSWER = getattr(r, "ANSWER", None) or {}
    if r.MAP is None:   # no page-map.json: the oldest form; need_map stops every command on it
        r.TITLE = page_title(str(getattr(r, "TITLE", "") or "").strip() or r.QUESTION)
        r.SECTION_IDS = [str(s) for s in (getattr(r, "SECTIONS", None) or [])]
    else:
        apply_map(r, r.MAP)
    return r


# ------------------------------------------------------------------ the page map (page-map.json)
# What is on the page and where: the masthead's words, the order of the sections and full-width texts, the texts inside a
# section, each control's place. Every command that places something writes it; nothing rewrites Python source.

MAP_NAME = "page-map.json"
OLD_NAMES = ("SECTIONS", "CONTROLS", "TEXTS")   # report.py names the map replaced
MAP_WORDS = ("title", "description", "prepared_by", "date", "logo")
MAP_ORDER = MAP_WORDS + ("version", "theme", "fonts", "fonts_from", "card_frame", "card_frames", "text_kinds", "frame", "masthead", "nav", "nav_sits", "controls", "sections", "purpose", "draws", "kind", "layout", "height", "export", "no_title", "tabs", "inside", "motion")
STARTER_WORD = re.compile(r"^\s*WORD:")   # the starter report's words still to write (its title, its question)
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
    if "version" in m and not (isinstance(m["version"], str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 _.-]*", m["version"])
                               and m["version"] != "shell"):
        raise Stop(f'{MAP_NAME}: "version" is the name of the words file in commentary/, in quotes: "2026-12" reads '
                   'commentary/2026-12.json (letters, digits, - _ . and spaces; not "shell"). No version line: commentary/commentary.json')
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
    if "purpose" in m and not (isinstance(m["purpose"], dict) and all(isinstance(v, str) for v in m["purpose"].values())):
        raise Stop(f'{MAP_NAME}: "purpose" is {{"<section id>": "One or two sentences on why the section is there."}}')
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
            near = sorted(p.name for p in (ROOT / "texts").glob("*.js")) if (ROOT / "texts").is_dir() else []
            raise Stop(f"{MAP_NAME} lists text {n}, but texts/{n}.visual.js is missing. Copy a text box there (the design "
                       f"library's items/layout/LY-..-<name>.visual.js, or LY-15's folder's text.visual.js, saved as texts/{n}.visual.js), or take {n} out of "
                       f"the map" + (f". texts/ has: {', '.join(near)}" if near else ""))
    old = m["controls"] if isinstance(m["controls"], dict) else {}
    for n, where in old.items():   # older form: one controls/<name>.html, .css, .js per control
        if not (ROOT / "controls" / f"{n}.html").is_file():
            raise Stop(f"{MAP_NAME} lists control {n}, but controls/{n}.html is missing. Take it out of the map, or put "
                       f"the control in again by hand: copy the design library's items/controls/CL-..-<kind>.js to "
                       f"controls/<kind>.js and give it a line in `controls`")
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
        if name != "count-up" and not (ROOT / "motion" / f"{name}.js").is_file():   # count-up: built into host-motion.js
            have_m = sorted(p.name for p in (ROOT / "motion").glob("*.js")) if (ROOT / "motion").is_dir() else []
            raise Stop(f"{MAP_NAME} motion: \"{key}\" uses {name}, but motion/{name}.js is missing. Copy it from the design "
                       f"library: items/motion/MO-..-{name}.js, saved as motion/{name}.js"
                       + (f" (motion/ has: {', '.join(have_m)})" if have_m else ""))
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
                       f"Copy it from the design library: items/controls/CL-..-{kind}.js, saved as controls/{kind}.js")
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


OLDEST = ("no tool in the toolkit converts that form any more (the earlier report tool that did is no longer kept): build the "
          "report again in today's form. Nothing was changed")


def need_map(rep):
    if rep.MAP is None:
        raise Stop(f"this report has no {MAP_NAME} (its sections, controls and texts are named in report.py): {OLDEST}")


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


SECTIONS_DIR = ROOT / "sections"   # the earlier forms' folder: a picture file per section is refused (layout.old_form)
VISUALS_DIR = ROOT / "visuals"
SECTION_FILE_RE = re.compile(r"^s(\d+)_([a-z][a-z0-9_]*)$")   # a section id that keeps an older file's sN_<name> stem
VISUAL_N_RE = re.compile(r"\.visual-(\d+)\.js$")


def layout_mod():
    """pylib/layout.py: the one place that knows where a section's parts are."""
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from pylib import layout
    return layout


def load_sections(rep) -> dict:
    """Each section the map lists, its parts found through pylib/layout.py: its words entry (words/<topic>.json), its
    picture (the block <id> in visuals/<topic>.visual.js, further boxes the blocks <id>.2 ...), a library layout round it
    (visuals/<id>.frame.html), and its layout, height and export (page-map.json). Sets rep.SECTIONS (dicts, in page order),
    rep.ALL_SECTIONS, rep.PICTURES (every block) and rep.PICTURE_FAULTS (the blocks' faults, each named once)."""
    L = layout_mod()
    pm, secs = rep.MAP, {}
    pics = L.pictures()
    rep.PICTURES, faults = pics, list(pics.faults)

    def picture(b, spot, n=None):
        text, fs = blocks_mod().resolve(b, pics)
        faults.extend(f for f in fs if f not in faults)
        if text is None:
            return None
        v = {"file": b.ref, "text": text, "header": vis_header(text), "spot": spot, "block": b, "same_as": b.same_as,
             "drawn_by": pics.users(b.id), "line0": b.first if b.same_as is None else 0}
        if n is not None:
            v["n"] = n
        return v

    for sid in rep.SECTION_IDS:
        topic = L.topic_of(pm, sid)
        try:
            w = L.words(pm, sid)
        except L.Problem as e:
            raise Stop(str(e))
        note = w.get("note")
        sec = {"sid": sid, "analytic": sid, "topic": topic, "words_file": L.words_rel(topic) if topic else "words/<topic>.json",
               "title": w.get("headline") or "", "bullets": note if isinstance(note, (list, str)) else [],
               "basis": w.get("basis") or "", "label": w.get("label") or "", "question": str(w.get("question") or "").strip(),
               "question_note": str(w.get("question_note") or "").strip(), "layout": L.layout(pm, sid),
               "height": L.height(pm, sid), "export": sid in L.exported(pm)}
        for k in ("kpis", "key"):   # words the reader sees: figure tiles above the section, a key under its picture
            if w.get(k):
                sec[k] = w[k]
        for k, f in (("css", L.css_rel(sid)), ("script", L.script_rel(sid))):   # page-wide style and script of the section
            if (ROOT / f).is_file():
                sec[k] = (ROOT / f).read_text(encoding="utf-8")
        fr = ROOT / L.frame_rel(sid)
        if fr.is_file():
            sec["frame"] = fr.read_text(encoding="utf-8")
        b = pics.find(L.block_id(sid))
        v = picture(b, "chart") if b is not None else None
        if v:
            sec["visual"] = v
        more = []
        for n, b2 in L.more_blocks(pics, sid):
            v2 = picture(b2, f"chart-{n}", n)
            if v2:
                more.append(v2)
        sec["visuals_more"] = more
        secs[sid] = sec
    rep.SECTIONS = [secs[s] for s in rep.SECTION_IDS]
    rep.UNUSED = [b for b in pics.blocks if pics.index.get(b.id) is b and L.section_of_block(b.id, secs) is None]
    rep.ALL_SECTIONS = secs
    for b in pics.blocks:   # a block that is not drawn still has its faults named (a broken reuse of an unused block)
        if pics.index.get(b.id) is b and L.section_of_block(b.id, secs) is None and b.same_as is not None:
            _, fs = blocks_mod().resolve(b, pics)
            faults.extend(f for f in fs if f not in faults)
    rep.PICTURE_FAULTS = faults
    return secs


def blocks_mod():
    """pylib/blocks.py: cuts a pictures file into its marked blocks (shared, byte for byte, with the dashboard starter)."""
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from pylib import blocks
    return blocks


def picture_line(v: dict) -> str:
    """A picture as status and the source card name it: visuals/<topic>.visual.js#<id>, with what it shares."""
    if v.get("same_as"):
        return f'{v["file"]} (same picture as {v["same_as"]})'
    if v.get("drawn_by"):
        return f'{v["file"]} (also drawn by {", ".join(v["drawn_by"])})'
    return v["file"]


def twice_id(fault: str) -> str:
    """The block id an "is written twice" fault names (its line starts visuals/<topic>.visual.js#<id>: ...)."""
    return fault.split(": ", 1)[0].split("#", 1)[-1]


def broken_picture(rep, sid: str) -> str:
    """status beside a section with no picture drawn: no block at all, or the block and why it cannot be drawn."""
    b = rep.PICTURES.find(sid) if getattr(rep, "PICTURES", None) else None
    if b is None:
        return f"none (no block {sid} in visuals/)"
    why = [f[len(b.ref) + 2:] for f in getattr(rep, "PICTURE_FAULTS", []) if f.startswith(b.ref + ": ")]
    return f"{b.ref}: not drawn: {why[0] if why else 'its block cannot be read (python run.py check names why)'}"


def no_block_line(rep, sid: str) -> str:
    """The fault for a section with no block of its id in visuals/ ('' when it has one, or when page-map.json "kind" names it
    "text": words only by design, the dashboard's rule). A block there that cannot be drawn is named by its own fault."""
    L = layout_mod()
    if getattr(rep, "PICTURES", None) is None or rep.PICTURES.find(L.block_id(sid)) is not None:
        return ""
    kinds = rep.MAP.get("kind") if isinstance(rep.MAP.get("kind"), dict) else {}
    if kinds.get(sid) == "text":
        return ""
    home = L.visuals_rel(L.topic_of(rep.MAP, sid) or "<topic>")
    return (f"{home}: no block {sid}, so the section has no picture: put its picture there under a line // ==== {sid} ==== "
            f"(a copy of a library chart, table or hero card, or your own); a section of words only by design: "
            f"\"kind\": {{\"{sid}\": \"text\"}} in {MAP_NAME}")


def at_file_lines(v: dict, line: str) -> str:
    """A check on a block, its "line N" turned into the line of the pictures file; a line a same-as block takes from the
    block it reuses is said as "in <reused id>, line N of <file>" (blocks.say_lines)."""
    return blocks_mod().say_lines(v["block"], line) if v.get("block") is not None else line


# ------------------------------------------------------------------ pieces put in by hand: notes, purposes, what a copy left behind
# A piece is copied in with an ordinary file copy and edited by hand (or written in the same shape). These read what the build
# needs from the files themselves, and name every hand step left undone: one line each, saying the file and what to do.

NOTE_JS = re.compile(r"^//\s*note:\s?(.*)$")


def vis_note(text: str) -> str:
    """A visual's note: its `// note:` lines among the header's comments (under line 1), joined; '' when none."""
    lines = re.sub(r"\r\n?", "\n", str(text or "")).split("\n")
    out = []
    for ln in lines[:vis_header(text)["lines"]]:
        m = NOTE_JS.match(ln.strip())
        if m and m.group(1).strip():
            out.append(m.group(1).strip())
    return " ".join(out)


def section_note(sec: dict) -> str:
    """The note of a section: its .py's, else its visuals'."""
    n = ""
    for v in ([sec["visual"]] if sec.get("visual") else []) + list(sec.get("visuals_more") or []):
        n = n or vis_note(v["text"])
    return n


# Blocks a library visual file carries for the library's own page, never for a report: a plain copy brings them. Each one left
# in is a problem naming the lines to delete; the checks read the script with them blanked (same lines), so each is named once.
LIB_ONLY = {
    "sample": "the library's made-up sample rows, not this report's data",
    "basisLine": "the library page's basis line (the section's BASIS says what the data is)",
    "keyHtml": "the key the library page shows under the chart (say what the marks mean in the section's BULLETS)",
    "wrapHtml": "the library page's heading and frame round the chart (the section has its own title)",
}


def export_blocks(text: str) -> list:
    """The script's `export const <name> = ...` blocks: [{name, from, to}] (1-based lines). A block ends on its own line, or on
    a line that is only `; ]; }; or ; (as the library writes them)."""
    lines, out, i = re.sub(r"\r\n?", "\n", str(text or "")).split("\n"), [], 0
    while i < len(lines):
        m = re.match(r"^export const (\w+)\s*=", lines[i])
        if m:
            j = i
            if not re.search(r";\s*$", lines[i]):
                j = i + 1
                while j < len(lines) and not re.match(r"^(`|\]|\})?;\s*$", lines[j]):
                    j += 1
            j = min(j, len(lines) - 1)
            out.append({"name": m.group(1), "from": i + 1, "to": j + 1})
            i = j
        i += 1
    return out


def lib_only_blocks(text: str) -> list:
    return [b for b in export_blocks(text) if b["name"] in LIB_ONLY]


def blank_lines(text: str, blocks: list) -> str:
    lines = re.sub(r"\r\n?", "\n", str(text or "")).split("\n")
    for b in blocks:
        for k in range(b["from"] - 1, b["to"]):
            lines[k] = ""
    return "\n".join(lines)


def lib_only_problems(text: str) -> list:
    return [f"library-only block \"{b['name']}\" (line {b['from']}): {LIB_ONLY[b['name']]}. Delete "
            + (f"line {b['from']}" if b["from"] == b["to"] else f"lines {b['from']} to {b['to']}")
            + f" (export const {b['name']} ...)" for b in lib_only_blocks(text)]


SAMPLE_FILE = ('const file is "sample", the library\'s own made-up rows: name this report\'s rows there ("rows", the table the '
               'section draws; "<topic>.<table>", "<topic>.<table>::figures" or a data file such as data/<file>.csv), '
               "then the columns and format under it")


def frames_of(text: str):
    """The card frames a hero card or table suits, from its own `// frames:` line (a library copy keeps it): a list of frame
    names, or None for any (no line, or "any")."""
    for ln in re.sub(r"\r\n?", "\n", str(text or "")).split("\n")[:vis_header(text)["lines"]]:
        m = re.match(r"^//\s*frames:\s*(.*)$", ln.strip())
        if m:
            v = m.group(1).strip()
            return None if not v or re.match(r"any\b", v, re.I) else [x.strip() for x in re.split(r"[;,]", v) if x.strip()]
    return None


def stray_files(rep) -> list:
    """Files in sections/, visuals/, texts/ and motion/ the build cannot read where they are, or reads nothing from, and
    picture blocks no section uses: each a line saying what to do. Unlisted section pictures and files are a warning (a
    dropped section keeps them); the rest are problems."""
    out = []
    if SECTIONS_DIR.is_dir():
        for p in sorted(SECTIONS_DIR.iterdir()):
            n = p.name
            if not p.is_file() or n.endswith(".old.txt"):
                continue
            if n == "_shared.py":
                out.append("sections/_shared.py is the older form: each of its DEFAULTS becomes a named constant in the topic file "
                           "that uses it (calculations/<topic>.py), returned as a figure when words show it; a helper two topics "
                           "share goes in calculations/_<name>.py (from calculations._<name> import ...); then delete it")
            else:
                out.append(f"sections/{n} is not read: this tool reads visuals/ (each section's picture a block in "
                           "visuals/<topic>.visual.js; its .css, .script.js and .frame.html beside them in visuals/); move it "
                           "there, or delete it")
    if VISUALS_DIR.is_dir():
        for p in sorted(VISUALS_DIR.iterdir()):
            n = p.name
            if not p.is_file() or n.endswith(".visual.js"):
                continue
            m = re.match(r"^([A-Za-z0-9][A-Za-z0-9_-]*)\.(frame\.html|css|script\.js)$", n)
            if not m:
                out.append(f"visuals/{n} is not read: visuals/ holds the pictures files, visuals/<topic>.visual.js (a block "
                           "per section), and a section's visuals/<section id>.css, .script.js and .frame.html; calculations go "
                           "in calculations/<topic>.py")
            elif m.group(1) not in rep.SECTION_IDS:
                out.append(f"visuals/{n}: warning: not on the page: add \"{m.group(1)}\" to sections in {MAP_NAME} with its "
                           f"\"draws\" line (and a purpose), or delete the file if the section was dropped")
    for b in getattr(rep, "UNUSED", None) or []:
        out.append(f"{b.ref}: warning: not on the page: add \"{b.id}\" to sections in {MAP_NAME} with its \"draws\" line "
                   "(and a purpose), or delete the block if the section was dropped")
    if TEXTS_DIR.is_dir():
        out += [f"texts/{p.name} is not read: a text box is named texts/<name>.visual.js, and placed by \"text: <name>\" in "
                f"{MAP_NAME} sections" for p in sorted(TEXTS_DIR.glob("*.js")) if not p.name.endswith(".visual.js")]
    mdir = ROOT / "motion"
    if mdir.is_dir():
        used = {v[0] for v in (getattr(rep, "MOTIONS", None) or {}).values()}
        for p in sorted(mdir.glob("*.js")):
            reg = re.search(r"__motions\[\s*[\"']([\w-]+)[\"']\s*\]\s*=", p.read_text(encoding="utf-8"))
            if reg and reg.group(1) != p.stem:
                out.append(f"motion/{p.name} holds the motion \"{reg.group(1)}\": name the file motion/{reg.group(1)}.js, "
                           f"and use \"{reg.group(1)}\" in {MAP_NAME} motion")
            elif p.stem not in used:
                out.append(f"motion/{p.name} is not used: add \"motion\": {{\"<section id>\": \"{p.stem}\"}} to {MAP_NAME}, "
                           "or delete the file")
    return out


def purpose_checks(rep) -> list:
    """The map's "purpose": { "<section id>": "why the section is there" }. list prints it; the page never shows it. A purpose
    naming a section `sections` does not list is a problem; a listed section with none is a warning."""
    p = rep.MAP.get("purpose") or {}
    out = [f"{MAP_NAME} purpose: \"{k}\" is not a section of `sections` ({', '.join(rep.SECTION_IDS) or 'none'}). Fix the name, "
           "or delete the line" for k in p if k not in rep.SECTION_IDS]
    out += [f"{MAP_NAME} purpose: warning: {sid} has no purpose: say why the section is there, in one or two sentences, as "
            f"\"purpose\": {{\"{sid}\": \"...\"}}" for sid in rep.SECTION_IDS if not str(p.get(sid) or "").strip()]
    return out


def page_piece_checks(rep) -> list:
    """Look files copied by hand and left half done: a font set or card frame in page/ the map does not name (a warning: it is
    not loaded), and a masthead's or frame's .css from another library item than its .html."""
    out, m = [], rep.MAP
    named = {str(m.get("fonts") or ""), str(m.get("card_frame") or "")} | set((m.get("card_frames") or {}).values())
    if (PAGE_DIR / "fonts.css").is_file() and "page/fonts.css" not in named:
        out.append(f"page/fonts.css: warning: not loaded: add \"fonts\": \"page/fonts.css\" to {MAP_NAME} (or delete the file to "
                   "keep the theme's fonts)")
    for p in sorted(PAGE_DIR.glob("card-frame*.css")) if PAGE_DIR.is_dir() else []:
        if f"page/{p.name}" not in named:
            out.append(f"page/{p.name}: warning: not used: add \"card_frame\": \"page/{p.name}\" to {MAP_NAME} (every card), or "
                       f"\"card_frames\": {{\"<section id>\": \"page/{p.name}\"}} (one section's)")
    theme = ROOT / str(m.get("theme") or "")
    tid = first_line_id(theme) if theme.is_file() else ""
    if tid:
        own = sorted(theme.parent.glob("*-fonts.css"))
        for p in own:   # a theme's own font left from an earlier theme
            if first_line_id(p) and first_line_id(p) != tid:
                out.append(f"page/{p.name} is {first_line_id(p)}'s font, but page/{theme.name} is {tid}: delete it (and its "
                           f"licence .txt), or copy {tid}'s own font file if it has one")
        lib = _library_quiet(rep)   # read when found: does this theme bring a font of its own?
        folder = item_folder(lib, tid) if lib is not None else None
        if folder is not None and any(folder.glob("*-fonts.css")) and not any(first_line_id(p) == tid for p in own):
            extra = ", ".join(p.name for p in sorted(folder.iterdir()) if p.name.endswith(("-fonts.css", ".txt")))
            out.append(f"page/{theme.name} is {tid}, which brings its own font: copy {extra} from the design library's "
                       f"items/themes/{folder.name}/ to page/")
    for key in ("masthead", "frame"):
        f = ROOT / str(m.get(key) or "")
        if not f.is_file() or f.suffix != ".html":
            continue
        a, css = first_line_id(f), f.with_suffix(".css")
        b = first_line_id(css) if css.is_file() else ""
        if a and b and a != b:
            out.append(f"{css.relative_to(ROOT).as_posix()} comes from {b}, but {f.relative_to(ROOT).as_posix()} from {a}: copy "
                       f"{a}'s {'masthead' if key == 'masthead' else 'frame'}.css from the design library over it")
        if key == "masthead" and "{{period}}" in f.read_text(encoding="utf-8") and not (PAGE_DIR / "masthead.visual.js").is_file():
            out.append(f"page/{f.name}: warning: its period place is empty (it closes up): to fill it from the data, copy "
                       f"{a or 'the masthead'}'s period.visual.js to page/masthead.visual.js and point its header at this "
                       "report's rows")
    return out


def _num(x: float) -> str:
    return f"{x:,.0f}" if float(x).is_integer() else f"{x:,.2f}"


def _close(a: float, b: float) -> bool:
    return abs(a - b) <= max(0.005, 1e-9 * max(abs(a), abs(b)))


def _subset_match(sdf, measure, tot: float) -> str:
    """'<column> is <value>' for the first text column (2 to 20 values) whose one value's rows give tot, else ''."""
    import pandas as pd
    for c in sdf.columns:
        s = sdf[c]
        if pd.api.types.is_numeric_dtype(s) or pd.api.types.is_bool_dtype(s):
            continue
        vals = list(s.dropna().unique())
        if not 2 <= len(vals) <= 20:
            continue
        for v in vals:
            if _close(measure(sdf[s == v]), tot):
                return f"{c} is {v}"
    return ""


def figures_lines(runner, res) -> list:
    """Goal: a section's figures agree with the loaded table under the table's own standing condition (its only=, through
    where, sum_by, count_by or frame), or the line says plainly what differs. Per table: its rows, and each number column's
    total beside the same total taken straight from the loaded table it read under that condition (no only=: all rows, or
    the rows of one value of a column, such as status is paid). Shown by status."""
    import pandas as pd
    from pylib.dash import only_words, where
    db = runner.db
    sources = list({(t, repr(sorted(o.items()))): (t, o) for t, o in res.get("wheres") or []}.values())         or [(n, {}) for n in res.get("reads") or []]
    found = []   # (table, only, its rows under that condition)
    for t, only in sources:
        try:
            cols = [r[0] for r in db.execute("SELECT column_name FROM information_schema.columns WHERE table_name = ? "
                                             "ORDER BY ordinal_position", [t]).fetchall()]
            w, p = where({}, cols, only)
            found.append((t, only, db.execute(f'SELECT * FROM "{t}" {w}', list(p)).df()))
        except Exception:   # noqa: BLE001 - a table it read that is gone: nothing to compare
            continue
    num = lambda s: pd.api.types.is_numeric_dtype(s) and not pd.api.types.is_bool_dtype(s)  # noqa: E731
    say = lambda t, only: t + (" where " + only_words(only) if only else "")  # noqa: E731
    out = []
    for name, df in res["tables"].items():
        parts = []
        for c in df.columns:
            if not num(df[c]):
                continue
            tot = float(df[c].sum())
            hit = next(((t, o, c2) for t, o, sdf in found
                        for c2, x in [*([(c, sdf[c].sum())] if c in sdf.columns and num(sdf[c]) else []),
                                      *[(k, sdf[k].sum()) for k in sdf.columns if num(sdf[k])], ("rows", len(sdf))]
                        if _close(tot, float(x))), None)
            same = [(t, o, sdf) for t, o, sdf in found if c in sdf.columns and num(sdf[c])]
            if hit:
                t, o, c2 = hit
                parts.append(f"{c} {_num(tot)} = {'row count' if c2 == 'rows' else 'sum of ' + c2} in {say(t, o)}")
            elif same and not same[0][1] and (sub := _subset_match(same[0][2], lambda d, c=c: float(d[c].sum()), tot)):
                t, o, sdf = same[0]   # no only=: the rows of one value of a column give it
                parts.append(f"{c} {_num(tot)} = {t} where {sub} (all rows: {_num(float(sdf[c].sum()))})")
            elif same:
                t, o, sdf = same[0]
                x = float(sdf[c].sum())
                parts.append(f"{c} {_num(tot)}, but the sum of {c} in {say(t, o)} is {_num(x)} (off by {_num(tot - x)}; a "
                             "condition the table adds by hand is not seen here: put it in only= and this compares like with like)")
            else:
                parts.append(f"{c} {_num(tot)} (matches no table total: fine for an average, a share or a peak)")
        out.append(f"{name}: {len(df):,} rows" + ("; " + "; ".join(parts) if parts else ""))
    return out


# ------------------------------------------------------------------ the data and the tables

SET_VALUES: list = []   # --set name=value: settings for the load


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


def load_module():
    p = ROOT / "load.py"
    if not p.is_file():
        raise Stop("load.py is missing: copy the reports skill's starter-report/load.py here and list the input files in its "
                   "TABLES")
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    try:
        return _load(p, "report_load")
    except SyntaxError as e:
        raise Stop(f"load.py line {e.lineno}: {e.msg} (a bracket, comma or quote is off)")


class Runner:
    """Runs the tables a page needs, once each per run, on the tables load.py loads into memory (loaded on first use)."""

    def __init__(self, rep, settings=()):
        self.rep, self.given = rep, list(settings)
        self._db, self.settings = None, {}
        self.loaded: dict = {}    # topic -> its calculations module (or the Problem reading it)
        self.by_ref: dict = {}    # "<topic>.<table>" -> result
        self.results: dict = {}   # section id -> result
        self.used: dict = {}      # loaded table -> rows, in the order the tables were first read

    @property
    def db(self):
        if self._db is None:
            import contextlib
            mod = load_module()
            try:
                self.settings = mod.settings_of(self.given)
                with contextlib.redirect_stdout(sys.stderr):   # its row counts: never on stdout (data --json)
                    self._db = mod.connect(self.settings)
            except SystemExit as e:
                raise Stop(f"load.py: {e}. Nothing was built")
        return self._db

    def run_ref(self, ref: str, why: str = "") -> dict:
        """The result of the table "<topic>.<table>": {"name", "ref", "topic", "where", "tables": {name: DataFrame},
        "metrics": figures, "reads"}."""
        import pandas as pd
        if ref in self.by_ref:
            return self.by_ref[ref]
        L = layout_mod()
        try:
            fn = L.table_fn(ref, self.loaded, why)
        except L.Problem as e:
            raise Stop(str(e))
        topic, name = L.split(ref)
        where = L.calc_rel(topic)
        db = self.db
        from pylib import dash
        print(f"  running {ref} ...", file=sys.stderr, flush=True)
        dash.TRACE = []
        try:
            out = fn(db, {})
        except Stop:
            raise
        except Exception as e:   # noqa: BLE001 - said in plain words
            raise Stop(f"{dash.plain_error(e, where)} (TABLES \"{name}\")")
        finally:
            seen, dash.TRACE = dash.TRACE or [], None
        if not isinstance(out, dict) or set(out) - {"rows", "figures"}:
            raise Stop(f'{where}: TABLES "{name}" must return {{"rows": [...], "figures": {{...}}}}')
        rows = out.get("rows")
        if isinstance(rows, pd.Series):
            rows = rows.reset_index()
        df = rows.reset_index(drop=True) if isinstance(rows, pd.DataFrame) else pd.DataFrame(list(rows or []))
        clean = {}
        for m, v in (out.get("figures") or {}).items():
            v = scalar(v)
            if isinstance(v, float) and math.isnan(v):
                v = None
            if not (v is None or isinstance(v, (int, float, str, bool))):
                raise Stop(f"{where}: TABLES \"{name}\" figure '{m}' must be one value, not {type(v).__name__}")
            clean[str(m)] = v
        reads = list(dict.fromkeys(x[1] for x in seen if x and x[0] == "table"))
        for n in reads:
            if n not in self.used:
                try:
                    self.used[n] = int(db.execute(f'SELECT count(*) FROM "{n}"').fetchone()[0])
                except Exception:   # noqa: BLE001 - a name it tried that is not a table
                    pass
        cols_of = {}   # each where() it made (where, sum_by, count_by, frame), matched to the loaded table it read by columns
        for n in reads:
            try:
                cols_of[n] = [r[0] for r in db.execute("SELECT column_name FROM information_schema.columns WHERE table_name = ? "
                                                       "ORDER BY ordinal_position", [n]).fetchall()]
            except Exception:   # noqa: BLE001 - not a loaded table
                pass
        wheres = [(t, dict(x[2])) for x in seen if x and x[0] == "where"
                  for t in [next((n for n, c in cols_of.items() if c == list(x[1])), None)] if t]
        res = {"name": name, "table": name, "ref": ref, "topic": topic, "where": where, "tables": {name: df},
               "metrics": clean, "reads": reads, "wheres": wheres, "question": "", "notes": ""}
        self.by_ref[ref] = res
        return res

    def section(self, given: str):
        """The section id a name gives (its full id, or its bare name), or a Stop naming the sections."""
        sid = layout_mod().find_section(self.rep.MAP, given)
        if sid is None:
            raise Stop(f"no section named '{given}'. Sections: {', '.join(layout_mod().section_ids(self.rep.MAP)) or 'none'}")
        return sid

    def run(self, given: str) -> dict:
        """A section's result: the table it draws (page-map.json "draws"), with its question from its words."""
        L = layout_mod()
        sid = self.section(given)
        if sid in self.results:
            return self.results[sid]
        try:
            _, ref = L.table(self.rep.MAP, sid, self.loaded)
        except L.Problem as e:
            raise Stop(str(e))
        base = self.run_ref(ref, f'page-map.json "draws" names for {sid}')
        try:
            w = L.words(self.rep.MAP, sid)
        except L.Problem as e:
            raise Stop(str(e))
        res = dict(base, name=L.bare(sid), sid=sid, question=str(w.get("question") or "").strip(),
                   notes=str(w.get("question_note") or "").strip())
        self.results[sid] = res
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


# ---- notes: commentary/<version>.json (or commentary/commentary.json with no version), human-written words shown where a
# bullet or sentence holds [[C1]]. The file is {"written_for": {...}, "items": [{"id": "C1", "commentary": "...", ...}]}.
# The tool only reads it (and, in dev mode, saves one item's words); it never creates, fills or copies one.
NOTES_DIR = "commentary"
NOTES_NAME = f"{NOTES_DIR}/commentary.json"   # set at the start of each build from the map's "version"
NOTES_FILE = False      # whether that file exists
NOTE_TOKEN = re.compile(r"\[\[(C\d+)\]\]")
NOTE_O, NOTE_C = "\ue005", "\ue006"   # marks a note's place in a filled bullet until rich() draws it
NOTES: dict = {}        # id -> {"commentary", "source"}, read at the start of each build
NOTES_USED: set = set()
NOTES_SHAPE = ('{"written_for": {"deliverable": "...", "version": "...", "identified_by": "..."}, '
               '"items": [{"id": "C1", "commentary": "...", "source": "..."}]}')


def notes_load(warns: list, version: str = ""):
    """The words file in use -> NOTES (absent file: no notes until a [[C1]] needs it). version: the map's "version", else
    commentary/commentary.json. A {..} in a note's words is a warning: notes are words only. written_for is never used to
    choose anything; it only gets a warning when its version differs from the file's name."""
    global NOTES_NAME, NOTES_FILE
    NOTES.clear()
    NOTES_USED.clear()
    NOTES_NAME = f"{NOTES_DIR}/{version or 'commentary'}.json"
    NOTES_FILE = False
    loose = [n for n in ("commentary.json", "commentary-shell.json") if (ROOT / n).exists()]
    if loose:
        moves = []
        if "commentary-shell.json" in loose:
            moves.append("move commentary-shell.json to commentary/shell.json")
        if "commentary.json" in loose:
            moves.append('move commentary.json to commentary/commentary.json (a report with no versions), or to '
                         'commentary/<version>.json and add "version": "<version>" to ' + MAP_NAME)
            moves.append(f'in that file, change the list into {NOTES_SHAPE}')
        raise Stop(f"{' and '.join(loose)} {'sit' if len(loose) > 1 else 'sits'} loose in this report folder: that is the old layout, and the tool does not read it. "
                   f"Move them by hand: make a folder named {NOTES_DIR} in this report folder; " + "; ".join(moves) +
                   "; then build again")
    f = ROOT / NOTES_NAME
    if not f.is_file():
        return
    NOTES_FILE = True
    try:
        data = json.loads(f.read_text(encoding="utf-8"))
    except ValueError as e:
        raise Stop(f"{NOTES_NAME} is not valid JSON ({e}). A comma, bracket or quote is off")
    if not (isinstance(data, dict) and isinstance(data.get("items"), list)):
        raise Stop(f"{NOTES_NAME} is one object with a list of items: {NOTES_SHAPE}")
    wf = data.get("written_for")
    if version:
        said = wf.get("version") if isinstance(wf, dict) else None
        if said != version:
            warns.append(f'{NOTES_NAME}: warning: written_for says version {said!r} but this file is the words for "{version}": '
                         "if the label is wrong, correct written_for.version; if the file is, rename it (the map's version "
                         "line picks the file by its name; the label is never used)")
    for e in data["items"]:
        if not (isinstance(e, dict) and re.fullmatch(r"C\d+", str(e.get("id", ""))) and isinstance(e.get("commentary"), str)):
            raise Stop(f'{NOTES_NAME}: each item is {{"id": "C1", "commentary": "...", "source": "..."}}')
        if e["id"] in NOTES:
            raise Stop(f"{NOTES_NAME}: {e['id']} is given twice")
        NOTES[e["id"]] = {"commentary": e["commentary"], "source": str(e.get("source") or "")}
        if re.search(r"\{[^{}]*\}", e["commentary"]):
            warns.append(f"{NOTES_NAME} {e['id']}: has a {{...}} placeholder; notes are words only: put the figure in a "
                         "{metric} sentence beside it")


def note_words(cid: str, where: str) -> str:
    if not NOTES_FILE:
        raise Stop(f"{where}: [[{cid}]] needs the words file {NOTES_NAME}, and it does not exist. Make it by hand or ask the "
                   f"commentary agent (nothing here makes it). It looks like this: {NOTES_SHAPE}. To read another file, set \"version\" in {MAP_NAME}")
    if cid not in NOTES:
        raise Stop(f"{where}: [[{cid}]] has no item in {NOTES_NAME}: add {{\"id\": \"{cid}\", \"commentary\": ..., \"source\": ...}} "
                   "to its items")
    NOTES_USED.add(cid)
    return NOTES[cid]["commentary"]


def note_plain(s: str) -> str:
    return re.sub(NOTE_O + r"(C\d+)" + NOTE_C, lambda m: NOTES[m.group(1)]["commentary"], s)


def note_script(text: str, where: str) -> str:
    """A text box's script with each [[C1]] as the note's words in a span (as the literal part of a template string)."""
    return NOTE_TOKEN.sub(lambda m: f'<span data-note="{m.group(1)}">'
                          + js_template(html.escape(note_words(m.group(1), where), quote=False)) + "</span>", text)


OLD_PH = re.compile(r"\{([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)(?::([^{}|]*))?\}")   # {name}, {name:spec}, {section.metric:spec}


def old_spelling(spec, value=None):
    """An older report's format -> (its new spelling, "") or (None, why there is none). The table is closed: anything it
    does not name has no equivalent. value (the figure now) decides the spelling of a placeholder with no format."""
    s = (spec or "").strip()
    whole = isinstance(value, int) and not isinstance(value, bool) or (isinstance(value, float) and value.is_integer())
    if not s:
        if value is None or isinstance(value, (str, bool)):
            return "name", ""
        if isinstance(value, int):
            return ("name", "") if 1900 <= value <= 2099 else ("int", "")
        if isinstance(value, float):
            return (",.0", "") if value.is_integer() and abs(value) >= 1000 else (",.2", "")
        return None, "its figure is not text or a number"
    m = re.fullmatch(r"(\+?)(\$?)short", s)
    if m:
        return f"{m.group(1)}{m.group(2)}brief", ""
    if re.fullmatch(r"\+?\.[0-3]%", s):
        return s, ""
    m = re.fullmatch(r"(\+?)(\$?),\.([0-3])f", s)
    if m:
        return f"{m.group(1)}{m.group(2)},.{m.group(3)}", ""
    if re.fullmatch(r"\+?\$?,", s):
        if value is None or whole:
            return s, ""
        return None, f"the figure has decimals ({value}), which the old {s} printed in full and no new format does"
    m = re.fullmatch(r"abs\.([0-3])%", s)
    if m:
        return f"pct:{m.group(1)}", ""
    if s == ",d":
        return "int", ""
    return None, f'no new format prints what the old "{s}" printed'


def old_placeholders(text: str, figures_of) -> list:
    """Each older-form placeholder in a sentence ({largest:$short}, {share:.1%}, {s1.metric:fmt}, {groups}), as one line
    naming its new spelling exactly, or saying plainly that it has none. figures_of(name) -> (value, new name) or None."""
    out = []
    for m in OLD_PH.finditer(str(text or "")):
        name, spec = m.group(1), m.group(2)
        got = figures_of(name)
        value, new_name = got if got else (None, name)
        fmt, why = old_spelling(spec, value)
        if fmt:
            out.append(f"{m.group(0)} is the older form: write it {{{new_name}|{fmt}}}")
        else:
            out.append(f"{m.group(0)} is the older form, and has no new spelling: {why}; choose a format from the list "
                       "(the reports skill's words page)")
    return out


class Filler:
    """Fills {figure|format} in words, as a dashboard does (pylib/fill.py): inside a section, the figures of the table it
    draws; in report.py ANSWER, {<topic>.<table>.<figure>|format}."""

    def __init__(self, runner: Runner):
        self.runner = runner
        self.own: dict = {}
        self.own_name = ""
        self.answer: dict = {}

    def value(self, metric: str, where: str):
        parts = metric.split(".")
        if len(parts) == 1:
            if self.own_name and metric in self.own:
                return self.own[metric]
            if self.own_name:
                raise Stop(f"{where}: {{{metric}|...}}: {self.own_name} returns no figure \"{metric}\" (its figures: "
                           f"{', '.join(self.own) or 'none'})")
            raise Stop(f"{where}: {{{metric}|...}}: name the table it comes from: {{<topic>.<table>.{metric}|format}}")
        if len(parts) != 3:
            raise Stop(f"{where}: {{{metric}|...}}: write {{<figure>|format}} in a section's words, "
                       "{<topic>.<table>.<figure>|format} in report.py ANSWER")
        ref = f"{parts[0]}.{parts[1]}"
        res = self.runner.run_ref(ref, f"{where} names it")
        if parts[2] not in res["metrics"]:
            raise Stop(f"{where}: {{{metric}|...}}: {ref} returns no figure \"{parts[2]}\" (its figures: "
                       f"{', '.join(res['metrics']) or 'none'})")
        return res["metrics"][parts[2]]

    def _old(self, text: str, where: str):
        def figures_of(name):
            try:
                return self.value(name, where), name
            except Stop:
                return None
        bad = old_placeholders(text, figures_of)
        if bad:
            raise Stop(f"{where}: {bad[0]}")

    def one(self, inner: str, where: str):
        """(raw, value shown) of one {figure|format}."""
        from pylib.fill import refs, format_one
        raw, inner, metric, fmt, arg = refs("{" + inner + "}")[0]
        v = self.value(metric, where)
        if not fmt:
            raise Stop(f"{where}: {raw} has no format: write {{{metric}|<format>}}")
        try:
            return format_one(v, fmt, arg)
        except KeyError:
            raise Stop(f"{where}: {raw}: unknown format \"{fmt}\"")
        except ValueError as e:
            raise Stop(f"{where}: {raw}: {e}")

    def format(self, text: str, where: str = "") -> str:
        from pylib.fill import REF_RE
        self._old(text, where)
        return REF_RE.sub(lambda m: self.one(m.group(1), where), str(text))

    def fill(self, text: str, where: str, warns: list, check: bool = True, notes: bool = False) -> str:
        """notes: a [[C1]] stays marked for rich() to draw as a span; otherwise it is the note's words."""
        text = str(text)
        if NOTE_TOKEN.search(text):
            parts = NOTE_TOKEN.split(text)
            return "".join((NOTE_O + p + NOTE_C if notes and note_words(p, where) is not None else note_words(p, where)) if k % 2
                           else self.fill(p, where, warns, check) for k, p in enumerate(parts))
        out = self.format(text, where)
        if check:
            bad = [t for t in NUM_RE.findall(re.sub(r"\{[^{}]*\}|&#?\w+;", " ", text)) if not self._allowed(t)]
            if bad:
                warns.append(f"{where}: typed {', '.join(bad)}. Pull results from a figure; a threshold is a named "
                             "constant in its topic's file, returned as a figure")
        return out

    def fill_marked(self, text: str, where: str):
        """Dev mode only: the same text as fill(), with each filled figure wrapped in marker characters that carry its
        placeholder (FIG_O raw FIG_S value FIG_C) and each typed number in TYP_O ... TYP_C. None when it cannot be marked."""
        from pylib.fill import REF_RE
        out, last, text = [], 0, str(text)
        mark = lambda lit: NUM_RE.sub(lambda m: m.group(0) if self._allowed(m.group(0)) else TYP_O + m.group(0) + TYP_C, lit)  # noqa: E731
        try:
            self._old(text, where)
            for m in REF_RE.finditer(text):
                out.append(mark(text[last:m.start()]))
                out.append(f"{FIG_O}{m.group(0)}{FIG_S}{self.one(m.group(1), where)}{FIG_C}")
                last = m.end()
            out.append(mark(text[last:]))
        except Stop:
            return None
        return "".join(out)

    def _allowed(self, token: str) -> bool:
        """Years 1900-2099."""
        return bool(re.fullmatch(r"(19|20)\d\d", token.replace("$", "").replace(",", "")))

    def refs(self, text: str) -> list:
        from pylib.fill import refs
        return [r[2] for r in refs(text)]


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


# ------------------------------------------------------------------ HTML pieces (mastheads, shells, controls, texts)

VOID_RE = re.compile(r"^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$", re.I)
TAG_RE = re.compile(r"<!--[\s\S]*?-->|<(/?)([a-zA-Z][\w-]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>")
ATTR_RE = re.compile(r"([^\s=]+)(?:\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s\"']+))?")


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
# Each section's visual is a block of visuals/<topic>.visual.js (the design-plus skill's references/writing-a-picture.md): a header naming its rows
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


VIS_TEXT_BAD = 'const {name}: words shown on the picture are a "string" or null (a name ending in _text is never a column)'


def vis_header(text) -> dict:
    """The header of a visual script: { file, from, data, recipe, loads, maps, manual, consts, files, columns, formats, texts,
    text_lines, lines, problems }, as host-runtime.js header() gives it (texts: the *_text consts, words, never columns)."""
    lines = re.sub(r"\r\n?", "\n", "" if text is None else str(text)).split("\n")
    out = {"file": None, "from": None, "data": None, "recipe": None, "loads": [], "maps": [], "manual": [], "consts": {},
           "files": [], "columns": {}, "formats": {}, "texts": {}, "text_lines": {}, "lines": len(lines), "problems": []}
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
        elif name.endswith("_text"):   # words shown on the picture (a series name, an axis name, a caption), never a column
            if v is not None and not isinstance(v, str):
                out["problems"].append(VIS_TEXT_BAD.format(name=name))
            out["texts"][name] = v
            out["text_lines"][name] = i + 1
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
    texts = hd.get("texts") or {}   # a *_text const's words are shown on the picture: checked like the body's strings
    strs = [{"text": v, "line": (hd.get("text_lines") or {}).get(k, 0)} for k, v in texts.items() if isinstance(v, str)] + strs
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


FILE_SOURCE = re.compile(r"[\\/]|\.(csv|json|parquet|xlsx|xls)$", re.I)


def source_rows(src: str, res, where: str, runner) -> list:
    """The rows of one source a picture or a text names: "rows" (the table its section draws), "<topic>.<table>" (that
    table's rows), "<topic>.<table>::figures" (its figures as one row), or a data file (a path)."""
    L = layout_mod()
    if src == "rows":
        if res is None:
            raise Stop(f'{where}: const file is "rows", the rows of a section\'s table, but this is not a section\'s picture: '
                       'name "<topic>.<table>", "<topic>.<table>::figures" or a data file')
        return frame_rows(res["tables"][res["table"]], res["ref"])
    if "::" in src:
        ref, _, tab = src.partition("::")
        if tab == "figures" and L.split(ref.strip()):
            return [{str(k): jsonable(v) for k, v in runner.run_ref(ref.strip(), f"{where} names it")["metrics"].items()}]
        raise Stop(f'{where}: "{src}" is the older form (a section and its table or metrics): name "<topic>.<table>" for a '
                   'table\'s rows, "<topic>.<table>::figures" for its figures')
    if FILE_SOURCE.search(src):
        return file_rows(src, where)
    if L.split(src):
        r = runner.run_ref(src, f"{where} names it")
        return frame_rows(r["tables"][r["table"]], src)
    raise Stop(f'{where}: the source "{src}" is not one a picture reads: "rows" (its section\'s table), "<topic>.<table>", '
               '"<topic>.<table>::figures" or a data file (data/<file>.csv)')


def visual_rows(hd: dict, res, where: str, runner=None) -> dict:
    """{source: rows} for every source the header names (source_rows). "sample" (a library copy's header not yet pointed at
    this report's rows) gives no rows; visual_checks names it."""
    return {src: ([] if src == "sample" else source_rows(src, res, where, runner)) for src in hd["files"]}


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
        try:   # read when the library is found (a build too: the words only check, never go on the page)
            f = _library_quiet(rep) / "support" / "wording.json"
            d = json.loads(f.read_text(encoding="utf-8"))
            words = [str(w) for w in d.get("sample") or []] or words
        except (Stop, OSError, ValueError, AttributeError, TypeError):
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
    more in its text (a text box's sample sentences, cut at each tag and each ${...}); and the words of its header's *_text
    consts (a series or axis name moved up out of the body), on the same terms."""
    hd = vis_header(script)
    body = "\n".join(script.split("\n")[hd["lines"]:])
    body = re.sub(r"export\s+const\s+css\s*=\s*`[^`]*`", " ", body)   # its styles hold no wording
    found = [t for t in (hd.get("texts") or {}).values() if isinstance(t, str)]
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
        try:   # read when the library is found (a build too: the words only check, never go on the page)
            lib = _library_quiet(rep)
            if lib is None:
                raise Stop("no library")
            folder = item_folder(lib, iid)
            one = next(iter(sorted((lib / "items").glob(f"*/{iid}-*.visual.js"))), None)
            boxes = sorted(folder.glob("*.visual.js")) if folder is not None else [one] if one is not None else []
            if boxes:   # each box file of the item (a folder's, or the one file): the strings of its sample rows, its script's words
                for p in boxes:
                    text = p.read_text(encoding="utf-8")
                    blocks = export_blocks(text)
                    for b in blocks:
                        if b["name"] == "sample":
                            block = "\n".join(text.split("\n")[b["from"] - 1:b["to"]])
                            _sample_rows({"rows": [{"v": x} for x in re.findall(r':\s*"([^"]*)"', block)]}, out)
                    _sample_script(blank_lines(text, blocks), out)   # the sample wording is in the drawing script only
            elif folder is None:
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
    """A section framed by a library layout (visuals/<id>.frame.html): its {{chart}}, {{chart-2}} ... places hold the
    section's visuals and {{bullets}} its bullets, filled in one pass. A box with no place in the frame stops the build."""
    places = PLACE_RE.findall(frame)
    fname = layout_mod().frame_rel(sec["sid"])
    for p in places:
        if p not in boxes and p != "bullets":
            raise Stop(f"{where}: {fname} has {{{{{p}}}}}, which the build does not fill (chart, chart-2 ... and bullets)")
    lost = [s for s in boxes if s != "bullets" and boxes[s] and s not in places]
    if lost:
        n = lost[0].split('-')[-1]
        v = next((x for x in sec.get("visuals_more") or [] if str(x.get("n")) == n), None)
        raise Stop(f"{where}: {fname} has no {{{{{lost[0]}}}}} place; add one, or delete the block "
                   + (v["file"] if v else f"{sec['sid']}.{n}"))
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
        t = filler.fill(b, f"{where} {'note line' if where.startswith('words/') else 'bullet'} {i + 1}", warns, notes=True)
        text.append(f"  - {note_plain(t).replace('**', '')}")
        if dev and ref:
            bpart = (f"{ref['part']}.note" + (f"-{i + 1}" if i else "")) if ref.get("kind") == "words" else f"{ref['part']}.bullet-{i + 1}"
            attrs, inner = dev.py_unit(filler, str(b), ref, i, bpart)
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
    blocks = lib_only_blocks(text)
    checks = lib_only_problems(text)
    if "sample" in hd["files"]:
        checks.append(SAMPLE_FILE)
    lint = blank_lines(text, blocks) if blocks else text   # each library-only block is named once, as itself
    checks += vis_lint(lint, files, {"words": sample_words(rep), "basis": basis, "samples": sample_texts(rep, item_id_of(hd))}, hd)
    ran = node_checks(lint, files) if "sample" not in hd["files"] else None
    checks += [c for c in (ran or []) if c not in checks]
    old = ROOT / (v["file"][:-3] + ".old.txt")   # texts/<name>.visual.js -> texts/<name>.visual.old.txt (a block has none)
    if "#" not in v["file"] and old.is_file():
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
            raise Stop(f'{MAP_NAME} names {name} as a card frame, but {name} is missing. Copy the design library\'s '
                       f'items/card-frames/CF-..-<name>.css to {name}, or delete the line')
        css = f.read_text(encoding="utf-8")
        m = FRAME_SEL.search(css) or re.match(r"/\*\s*[A-Z]{2}-\d+\s+([\w-]+)", css)
        if not m:
            raise Stop(f'{name}: no frame name (its rules start [data-card-frame="<name>"])')
        out[sid] = (name, m.group(1), css)
    return out


def card_frame_attr(rep, sec: dict, iid: str, warns: list) -> str:
    """data-frame-name for a section's visual box (the page's frame, or this section's own), else ''. The page script
    tags the top-level .lib-card boxes drawn inside it; a chart has none."""
    got = frame_files(rep)
    sid = sec["sid"]
    pick = got.get(sid) or got.get("")
    if not pick:
        return ""
    if (rep.MAP.get("card_frames") or {}).get(sid) == "standard":   # recorded when the card or the frame was added
        return ""
    fits = frames_of((sec.get("visual") or {}).get("text") or "")   # a copy's own `// frames:` line (none: any frame)
    if sid not in (rep.MAP.get("card_frames") or {}) and fits is not None and pick[1] not in fits:
        return ""   # this card does not suit the page's frame: the standard card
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
                v: dict | None = None, with_basis: bool = True, dev=None) -> str:
    """One visual of a section (its .visual.js, or v: a second box, .visual-2.js) and the rows of every source it names, in
    one box the page's runtime draws: <div data-item>...</div>, or '' for a section with no visual. Its checks go to warns
    and to sec["checks"]."""
    main = v is None
    v = sec.get("visual") if main else v
    if main:
        sec["checks"] = []
    if not v:
        return ""
    hd, vfile = v["header"], v["file"]
    rep = filler.runner.rep
    files = visual_rows(hd, res, vfile, filler.runner)
    basis = filler.fill(sec["basis"], f"{where} basis", warns) if (with_basis and sec.get("basis")) else ""
    if basis and said is not None:
        said.append((f"{where} basis", basis))
    iid = item_id_of(hd)
    checks = visual_checks(v, files, rep, basis)
    checks = [at_file_lines(v, c) for c in checks] if v.get("block") else checks   # a block's lines as the file's
    sec["checks"] = sec.get("checks", []) + checks
    warns += [c if c.startswith(("visuals/", "texts/")) else f"{vfile}: {c}" for c in checks]
    motion = str(sec.get("motion") or "") if main else ""
    if motion and motion != "count-up":
        raise Stop(f"{where}: MOTION is \"count-up\" (the section's big figures count up when they come into view)")
    chart = is_chart_script(v["text"], hd)
    mkey = (sec["sid"] if main else f"{sec['sid']}.visual-{v.get('n') or (sec.get('visuals_more') or []).index(v) + 2}")
    mapped = (getattr(rep, "MOTIONS", None) or {}).get(mkey)
    mset = ""
    if mapped:   # the map's `motion` line wins over the section's MOTION
        motion, mset = mapped
        if motion != "count-up":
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
            + (basis_html(sec, basis, bpart, filler, dev, dev_part) if basis else "") + "</div>")


def basis_html(sec, basis, bpart, filler, dev, dev_part) -> str:
    """The line under a section's picture; in dev mode its words entry's basis, click to edit."""
    if dev is None:
        return f'<p class="basis"{bpart}>{rich(basis)}</p>\n'
    attrs, inner = dev.words_unit(filler, str(sec.get("basis") or ""), sec, "basis", None, f"{dev_part}.basis")
    return f'<p class="basis"{attrs}>{inner}</p>\n'


def build(rep, runner: Runner, dev=None, write: bool = True):
    """The report page. dev: a Dev (dev mode): the page gets labels, marks and editing, is kept in dev.page and is
    never written; without it the page is written to <folder>.html exactly as before. write=False (check): every check,
    nothing written."""
    if STARTER_WORD.match(str(rep.MAP.get("title") or "")):
        raise Stop(f'{MAP_NAME}: "title" is still the starter\'s "WORD: ..." line: write the report\'s title there '
                   "(the finding or the question, as the reader should see it)")
    warns: list = []
    if STARTER_WORD.match(str(rep.QUESTION)):
        warns.append("report.py QUESTION still starts WORD:: write the question this report answers, in one sentence "
                     "(the brief; not shown on the page)")
    notes_load(warns, str(rep.MAP.get("version") or ""))
    if dev:
        dev.read(NOTES_NAME)
    filler = Filler(runner)

    # answer (a report with no sections yet builds as a shell, so it can be looked at)
    ans = dict(rep.ANSWER)
    bad = set(ans) - {"headline", "basis", "bullets", "kpis"}
    if bad:
        raise Stop(f"report.py ANSWER: unknown keys {sorted(bad)}; allowed: headline, basis, bullets, kpis")
    if not rep.SECTIONS:
        warns.append("no sections yet: copy a library chart, table or hero card into visuals/<topic>.visual.js as a block "
                     "under a line // ==== <id> ====, write its table "
                     "in calculations/<topic>.py and its words in words/<topic>.json, and list \"<id>\" in "
                     f"{MAP_NAME} sections with its \"draws\" line")
    old = old_report_forms(rep)   # texts/*.html, report.py masthead settings, WHEN or data-when: the oldest form
    if old:
        raise Stop(f"this report has old-form pieces ({'; '.join(old[:4])}{' ...' if len(old) > 4 else ''}). "
                   f"These are the oldest form: {OLDEST}")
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
    n_titled = 0   # numbers count only the sections that show a title
    for i, sec in enumerate(rep.SECTIONS, 1):
        res = runner.run(sec["sid"])
        where = f"{sec['words_file']} {sec['sid']}"
        filler.own, filler.own_name = res["metrics"], res["ref"]
        title = filler.fill(sec.get("title") or "", f"{where} headline", warns)
        if not title:
            raise Stop(f"{where}: needs a headline (the finding, as a sentence)")
        if dev:
            dev.start_piece(sec)
            h2_attrs, h2_inner = dev.words_unit(filler, str(sec.get("title") or ""), sec, "headline", None,
                                                f"{dev.slabel(sec)}.title")
        else:
            h2_attrs, h2_inner = "", rich(title)
        said.append((f"{where} headline", title))
        kpi = kpis_html(sec.get("kpis"), filler, where, warns, scratch, shown)
        layout = {"wide": "above"}.get(sec.get("layout"), sec.get("layout") or "side")
        framed = bool(str(sec.get("frame") or "").strip())   # a library layout round the visuals (its markup: the .frame.html)
        if not framed and layout not in LAYOUTS:
            raise Stop(f"{MAP_NAME} layout {sec['sid']}: \"{layout}\" is side (text, then the visual beside it), flip (visual "
                       f"left), above (visual above the text), below, or a library layout whose markup is in "
                       f"visuals/{sec['sid']}.frame.html (copy the layout's markup there by hand)")
        sid = rep.SECTION_IDS[i - 1]
        if sid in rep.NO_TITLE:
            num = ""
        else:
            n_titled += 1
            num = f"{n_titled:02d}"
        in_t = [t for t in texts if t["where"] == "in" and t["section"] == sid]
        holder = next((t for t in in_t if t["beside"]), None)   # a note beside the chart (LY-15)
        if holder or framed:
            layout = "above"
        vis = visual_html(sec, res, filler, where, warns, said, dev.slabel(sec) if dev else "", dev=dev)
        more = {v2["spot"]: visual_html(sec, res, filler, where, warns, said, dev.slabel(sec) if dev else "", v=v2,
                                        with_basis=False) for v2 in sec.get("visuals_more") or []}
        said_bul = []
        bul = bullets_html(sec.get("bullets"), filler, where, warns, said_bul, " cols" if layout == "above" else "", dev=dev,
                           ref={"kind": "words", "sec": sec, "field": "note", "part": dev.slabel(sec), "max": 3} if dev else None)
        said += [(f"{where} note line {k}", s.strip(" -")) for k, s in enumerate(said_bul, 1)]
        if not filler.refs(sec.get("title") or "") and not data_word(title, res):
            warns.append(thin_title(where, title, sec, res))
        hero = item_id_of((sec.get("visual") or {}).get("header") or {}).startswith("HC-")
        if vis and not bul and not in_t and not (hero and title):
            warns.append(f"thin section: {where} has a visual and no note lines. Add one to three saying what the "
                         f"reader should take from it, figures as placeholders: \"note\": [\"{example_line(sec, res)}\"]")
        if holder and not vis:
            raise Stop(f"texts/{holder['name']}.visual.js is a note beside a chart ({holder['id']}), and {where} has no "
                       f"picture (no block {sid} in visuals/). Give the section a picture, or move the note: page-map.json, "
                       f"\"text: {holder['name']}\" after {sid} in `sections`, out of `inside`")
        note = text_box_html(holder, runner, warns, said, dev) if holder else ""
        if framed:
            fname = layout_mod().frame_rel(sec['sid'])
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
        for t in [res["table"]] if sec.get("export") else []:
            fn = f"{ROOT.name}_{t}.csv"
            if not dev and write:
                res["tables"][t].to_csv(ROOT / fn, index=False)
            exported.append(fn)
            links.append(f'<a href="{html.escape(fn)}">{html.escape(fn)}</a> ({len(res["tables"][t]):,} rows)')
        exp = f'<p class="export">Full list, saved beside this report: {"; ".join(links)}</p>' if links else ""
        if not (bul or vis or kpi):
            raise Stop(f"{where}: add note lines, or a picture (the block // ==== {sec['sid']} ==== in "
                       f"{layout_mod().visuals_rel(sec['topic'] or '<topic>')})")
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
        if res["question"]:   # the footer's "What each section answers": the words entry's question and question_note
            m = (f"<li><b>{num}</b> " if num else "<li>") + html.escape(res["question"]) + (
                f" <i>{html.escape(res['notes'])}</i>" if res["notes"] else "")
            method.append(m + "</li>")
        if res["question"] and res["question"] in seen_q:
            warns.append(f"{where}: same question as {seen_q[res['question']]}: write each section's own")
        seen_q.setdefault(res["question"], where)
    filler.own, filler.own_name = {}, ""
    secs_html = layout_html(rep, texts, sec_cells, lambda t, cls: f'<div class="{cls}" data-section="{html.escape(t["name"], quote=True)}">'
                            f'{text_box_html(t, runner, warns, said, dev)}</div>', item_css)

    # footer
    srcs = "".join(f"<li><b>{html.escape(pretty(n))}</b>: {u:,} rows</li>"
                   for n, u in runner.used.items()) or "<li>none read</li>"
    footer = ('<div class="foot-body"><h3>How this was made</h3><div class="foot-grid">'
              f'<div><h4>Data</h4><ul>{srcs}</ul></div>'
              + (f'<div><h4>What each section answers</h4><ul>{"".join(method)}</ul></div>' if method else "") + '</div>'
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
    # maps the visuals draw (their // maps: line; maps/<name>.js, copied in with the visual): inlined once, before host-runtime
    for name in item_maps:
        if not (ROOT / "maps" / f"{name}.js").is_file():
            warns.append(f"a visual draws the map {name}; maps/{name}.js is not here: copy the design library's "
                         f"support/maps/{name}.js to maps/{name}.js")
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
    warns += stray_files(rep) + page_piece_checks(rep) + purpose_checks(rep)
    warns += [f"{sec['visual']['file']}: warning: no note: say what the piece is in two or three sentences, as "
              "\"// note: ...\" lines under the block's line 1" for sec in rep.SECTIONS if sec.get("visual") and not section_note(sec)]
    warns += [f for f in getattr(rep, "PICTURE_FAULTS", []) if f not in warns]
    warns += [w for w in (no_block_line(rep, s) for s in rep.SECTION_IDS) if w and w not in warns]
    top = [c["html"] for c in controls if c["where"] == "masthead"]
    item_js.append(PAGE_JS)
    nav_html = ""
    tabs = tab_entries(rep)
    if tabs:
        if "{{nav}}" not in frame:
            raise Stop(f'{MAP_NAME} has "tabs" but {parts["frame"].relative_to(ROOT).as_posix()} has no {{{{nav}}}} place. '
                       "Copy the frame that has it: the design library's items/shells/SH-01-readout/frame.html and frame.css to page/")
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
    if not write:
        return None, warns
    out = ROOT / f"{ROOT.name}.html"
    out.write_text(page, encoding="utf-8")
    return out, warns


def now() -> str:
    return dt.datetime.now().strftime("%Y-%m-%d %H:%M")


# ------------------------------------------------------------------ explore and main

def print_result(res: dict, rows: int = 3):
    import pandas as pd
    print(f"\n{res.get('sid', res['name'])}  ({res['ref']} in {res['where']})" + (f"\n  {res['question']}" if res["question"] else ""))
    print("  figures: " + (", ".join(f"{m}={(f'{v:,.0f}' if abs(v) >= 1000 else f'{v:.4g}') if isinstance(v, float) else v}"
                                     for m, v in res["metrics"].items()) or "none"))
    for t, df in res["tables"].items():
        print(f"  table {t} ({len(df):,} rows): {', '.join(map(str, df.columns))}")
        if rows:
            with pd.option_context("display.width", 160, "display.max_columns", 12):
                print("\n".join("    " + line for line in df.head(rows).to_string(index=False).splitlines()))
    if res["notes"]:
        print(f"  notes: {res['notes']}")


def export_data(runner: Runner, args: list, as_json: bool, out: str | None) -> int:
    """data SECTION [TABLE]: the section's table, another table of the topic it draws, or 'metrics' (its figures), as CSV or
    JSON, to stdout or --out. The section by its full id or its bare name. Nothing else saved.
    data <topic>.<table> [figures]: a table by its name (calculations/<topic>.py TABLES), its rows or its figures, in the same
    shapes (a deck's "draws" line reads it so)."""
    L = layout_mod()
    if not args or len(args) > 2:
        print("Sections and the tables they draw (python run.py data SECTION [TABLE] [--json] [--out FILE]):")
        print("\n".join(f"  {s} ({L.bare(s)}): {L.drawn(runner.rep.MAP, s) or 'no draws line'}" for s in L.section_ids(runner.rep.MAP)))
        raise Stop("use: python run.py data SECTION [TABLE] [--json] [--out FILE]")
    if "." in args[0] and L.find_section(runner.rep.MAP, args[0]) is None:   # data <topic>.<table> [figures]: a table by its name
        if len(args) == 2 and args[1] != "figures":
            raise Stop(f"use: python run.py data {args[0]} [figures] [--json] [--out FILE] (figures: the figures the table returns)")
        res = runner.run_ref(args[0], f"python run.py data {args[0]} names it")
        name = "metrics" if len(args) == 2 else None
    else:
        res = runner.run(args[0])
        name = args[1] if len(args) == 2 else None
    if name and name not in ("metrics", res["table"]):
        res = runner.run_ref(f"{res['topic']}.{name}", f"data {args[0]} {name} names it")
    tname = name if name and name != "metrics" else res["table"]
    if out and out.lower().endswith(".xlsx"):   # a real workbook: the table, or the figures
        try:
            import openpyxl  # noqa: F401
        except ImportError:
            raise Stop("an .xlsx file needs openpyxl: python -m pip install openpyxl (or use --out FILE.csv)")
        import pandas as pd
        sheets = {"metrics": pd.DataFrame([{"metric": k, "value": jsonable(v)} for k, v in res["metrics"].items()])} \
            if name == "metrics" else {tname: res["tables"][tname]}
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
        df = res["tables"][tname]
        body = df.to_json(orient="records", date_format="iso", indent=1) if as_json else df.to_csv(index=False)
    if out:
        Path(out).write_text(body, encoding="utf-8", newline="")
        print(f"Wrote {out}", file=sys.stderr)
    else:
        sys.stdout.write(body)
    return 0


# ------------------------------------------------------------------ the design library

def find_library(rep, given: str | None = None) -> Path:
    """The design library, looked up by convert-controls only (and to copy missing shared files): --library; design-library beside a .claude folder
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


# ------------------------------------------------------------------ helpers for the page's pieces

CONTROLS_DIR = ROOT / "controls"


MASTHEAD_SETTINGS = ("TITLE", "DESCRIPTION", "PREPARED_BY", "DATE", "PERIOD", "LOGO")   # the old form: now in page-map.json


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


# ------------------------------------------------------------------ the page's files and the library's piece folders
# page/ holds this report's own copies: theme.css (+ theme-fonts.css and a font licence), frame.html, .css and .js,
# masthead.html and .css, masthead.visual.js (the period box), settings.css. page-map.json names theme, frame and masthead.
# `theme`, `shell` and `masthead` copy a library folder's files into page/ (the one before kept as <file>.old.txt); the
# build fills the frame's and the masthead's {{places}}. A control is controls/<name>.html, .css and .js.

PAGE_DIR = ROOT / "page"
PIECE_SKIP = ("item.md", "sample.json")   # a folder item's files a tool leaves out: it copies the rest
PLACE_RE = re.compile(r"\{\{([A-Za-z][\w-]*)\}\}")
PAGE_FILE_KEYS = (("theme", "page/theme.css", "theme TH-01"), ("frame", "page/frame.html", "shell SH-01"),
                  ("masthead", "page/masthead.html", "masthead MH-03"))
PAGE_FROM = {"theme": "items/themes/TH-..-<name>.css (a theme with its own font: its folder's theme.css, theme-fonts.css and licence .txt)",
             "frame": "items/shells/SH-01-readout/frame.html and frame.css",
             "masthead": "items/mastheads/MH-..-<name>/masthead.html and masthead.css"}
# A one-file library item (items/<type folder>/<id>-<name>.css, .js or .visual.js): its type, and the name its file had in
# the item's folder before (what the tools read it as). Its top comment lines take the place of item.md.
ONE_FILE_TYPES = {"themes": ("theme", "theme.css"), "font-sets": ("font-set", "fonts.css"), "card-frames": ("card-frame", "frame.css"),
                  "effects": ("effect", "effect.css"), "motion": ("motion", "motion.js"), "controls": ("control", "control.js"),
                  "nav": ("nav", "nav.js"), "layout": ("layout", "text.visual.js")}


def item_folder(lib: Path, iid: str):
    """The library's folder for a folder item (slides, mastheads, shells, font themes, font sets with a licence, LY-15)."""
    hits = [p for p in sorted((lib / "items").glob(f"*/{iid}-*")) if p.is_dir()]
    return hits[0] if hits else None


def library_item(lib: Path, iid: str):
    """The library's folder or one file for an item, else None."""
    folder = item_folder(lib, iid)
    if folder is not None:
        return folder
    hits = [p for p in sorted((lib / "items").glob(f"*/{iid}-*")) if p.is_file() and re.search(r"\.(css|js)$", p.name)]
    return hits[0] if hits else None


def item_meta(item: Path) -> dict:
    """A folder item's item.md `key: value` lines; a one-file item's top comment lines (line 1 gives id and name, the
    folder its type)."""
    out = {}
    if item.is_dir():
        for ln in (item / "item.md").read_text(encoding="utf-8").splitlines():
            m = re.match(r"^(\w+):\s*(.*)$", ln)
            if m:
                out[m.group(1)] = m.group(2).strip()
        return out
    for i, ln in enumerate(item.read_text(encoding="utf-8").splitlines()):
        c = re.match(r"^// ?(.*)$", ln) or re.match(r"^/\* (.*) \*/\s*$", ln)
        if not c:
            break
        t = c.group(1).strip()
        if i == 0 and (m := re.match(r"^([A-Z]{2}-\d{2,}) (\S+), copied from the design library\b", t)):
            out["id"], out["name"] = m.group(1), m.group(2)
        elif (m := re.match(r"^(\w+):\s*(.*)$", t)) and m.group(1) not in out:
            out[m.group(1)] = m.group(2).strip()
    out["type"] = ONE_FILE_TYPES.get(item.parent.name, (item.parent.name,))[0]
    return out


def piece_item(lib: Path, iid: str, kind: str):
    """(folder or one file, its meta) of a library item of that type, else a STOP."""
    item = library_item(lib, iid)
    if item is None:
        raise Stop(f"{iid}: no item with that id in the design library (its support/index/ lists the ids)")
    meta = item_meta(item)
    if meta.get("type") != kind:
        raise Stop(f"{iid} is a {meta.get('type')}, not a {kind}")
    return item, meta


def piece_files(item: Path) -> dict:
    """The files a tool copies: every file of a folder item but item.md and sample.json; a one-file item's file, under the
    name it had in the item's folder (control.js, theme.css ...)."""
    if item.is_file():
        return {ONE_FILE_TYPES.get(item.parent.name, (None, item.name))[1]: item}
    return {p.name: p for p in sorted(item.iterdir()) if p.is_file() and p.name not in PIECE_SKIP}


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


def tab_entries(rep) -> list:
    """The map's tabs, checked: [(label, [page ids])]. A text entry ("text: name") is the text box's element id."""
    m = rep.MAP
    tabs = m.get("tabs") or []
    if not tabs:
        return []
    if not str(m.get("nav") or "").strip():
        raise Stop(f'{MAP_NAME} has "tabs" but no "nav" line: copy a nav (tabs across the top, or a rail down the side): '
                   """the design library's items/nav/NV-01-tabs.js (or NV-02-rail.js) to page/nav.js, and "nav": "page/nav.js\"""")
    if not (ROOT / str(m["nav"])).is_file():
        raise Stop(f'{MAP_NAME} names {m["nav"]} as the nav, but it is missing. Put it back, or copy one: '
                   "the design library's items/nav/NV-01-tabs.js to page/nav.js")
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
            raise Stop(f"page/{f.name} has a {{{{{p}}}}} place and page/{sf.name} is missing: copy the masthead's {p}.visual.js "
                       f"from its design library folder (items/mastheads/{first_line_id(f) or 'MH-..'}-<name>/) to page/{sf.name} "
                       "and point its header at this report's rows, or delete the place from the masthead")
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
            raise Stop(f'{MAP_NAME} has no "{key}" line: add "{key}": "{default}" (the file is a copy of the design library\'s '
                       f'{PAGE_FROM[key]}, in page/)')
        if not (ROOT / name).is_file():
            raise Stop(f'{MAP_NAME} names {name} as the {key}, but {name} is missing. Copy the design library\'s '
                       f'{PAGE_FROM[key]} to page/ (or put the file back)')
        out[key] = ROOT / name
    name = str(rep.MAP.get("fonts") or "")
    if name and not (ROOT / name).is_file():
        raise Stop(f'{MAP_NAME} names {name} as the fonts, but {name} is missing. Copy the design library\'s '
                   f'items/font-sets/FS-..-<name>.css (a set with a licence: its folder\'s fonts.css and licence .txt) to page/, or delete the "fonts" line')
    if not (PAGE_DIR / "settings.css").is_file():
        raise Stop("page/settings.css is missing: spacing, widths and the report's own look. Copy it from the reports skill's "
                   "starter-report/page/settings.css")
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
    """The library folder, or None; ignores the build's no-library rule (used only to copy missing shared files)."""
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
    return f"note: copied {', '.join(missing)} from the design library once; later builds use these copies (to refresh them, copy the library's support/ files of the same names over them)"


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
                jf = CONTROLS_DIR / f"{stem}.js"
                dc = re.search(r'data-control="([\w-]+)"', jf.read_text(encoding="utf-8")) if jf.is_file() else None
                if (stem == "control" or re.match(r"[A-Z]{2}-\d{2,}-", stem)) and dc:   # the library's file copied under its own name
                    warns.append(f"controls/{jf.name}: name the copy after its kind, controls/{dc.group(1)}.js, and add a line "
                                 f"{{\"kind\": \"{dc.group(1)}\", \"label\": \"...\", \"place\": \"masthead\", \"options\": {{...}}}} "
                                 f"to {MAP_NAME} controls")
                else:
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
                       "Add the three lines at its top")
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


def kind_of_item(rep, iid: str, library):
    """(kind, files, meta, item) of a library control: the kind word is the `kind:` line at the top of its file."""
    if not re.fullmatch(r"[A-Z]{2}-\d{2,}", iid or ""):
        raise Stop("give a library control id, e.g. CL-05 (the library's support/index/controls.md lists them)")
    folder, meta = piece_item(find_library(rep, library), iid, "control")
    kind, files = meta.get("kind", "").strip(), piece_files(folder)
    if not re.fullmatch(r"[a-z][a-z0-9-]*", kind):
        raise Stop(f"{iid}: its file has no `kind:` line at the top, so the kind's files cannot be named: tell the library's owner")
    if "control.js" not in files:
        raise Stop(f"{iid} has no control.js in the library")
    return kind, files, meta, folder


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
        item = library_item(lib, iid) if lib is not None and iid else None
        if item is not None:
            how = "from the design library"
            k = "summary" if item_meta(item).get("sits") == "top" and kind == "masthead" else                 "beside" if kind == "in" and item.is_dir() and (item / "chart.visual.js").is_file() else "plain"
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
    print(f"note: wrote text_kinds for {', '.join(miss)} into {MAP_NAME} once ({how}): "
          + ", ".join(f"{n} {kinds[n]}" for n in miss) + "; later builds read only the map. A kind is summary (takes the "
          "answer box's place), beside (a note beside its section's chart) or plain: change it there", file=sys.stderr)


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


# ------------------------------------------------------------------ list

MONTH_RE = re.compile(r"^\d{4}-\d{2}$")
DATE_RE = re.compile(r"^(\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{4})")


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


def wiring(rep, runner) -> list:
    """The dashboard's wiring checks, before the build's own: each section's "draws" line, its topic and table, the columns
    its picture names, the figures its words name, its words in the right topic's file; warnings for a table nothing draws
    and words with no section. Each line names the file and the fix."""
    import contextlib
    import io
    L = layout_mod()
    pm, out = rep.MAP, []
    for k in getattr(rep, "OLD_DATA", None) or []:
        out.append(f"report.py: {k} is the older form: list the input files in load.py TABLES (a .sql source becomes a "
                   "prepare/<table>.py script), a threshold is a named constant in its topic's calculations file, a period "
                   f"is a SETTINGS value in load.py; then delete {k}")
    word_files = {}
    for topic in sorted(set(L.word_topics()) | set(L.topics())):
        try:
            word_files[topic] = L.words_file(topic)
        except L.Problem as e:
            out.append(str(e))
            word_files[topic] = {}
    on_page = L.draws(pm)
    for sid in rep.SECTION_IDS:
        ref = L.drawn(pm, sid)
        if not ref:
            out.append(f'{MAP_NAME}: "draws" has no line for {sid}, so it has no table: add "{sid}": "<topic>.<table>"')
            continue
        try:
            L.table(pm, sid, runner.loaded)
        except L.Problem as e:
            out.append(str(e))
            continue
        topic = L.split(ref)[0]
        try:
            with contextlib.redirect_stderr(io.StringIO()):
                res = runner.run(sid)
        except Stop as e:
            out.append(str(e))
            continue
        entry = word_files.get(topic, {}).get(sid)
        if not isinstance(entry, dict):
            other = [t for t, w in word_files.items() if t != topic and isinstance(w.get(sid), dict)]
            out.append(f"{L.words_rel(other[0])}: the words of {sid} are in the wrong topic's file: {sid} draws {ref}, so "
                       f"move its entry to {L.words_rel(topic)}" if other else
                       f'{L.words_rel(topic)}: no words for {sid}: add "{sid}": {{"headline": "...", "note": ["..."], "basis": "..."}}')
        else:
            if not str(entry.get("headline") or "").strip():
                out.append(f"{L.words_rel(topic)} {sid}: no headline: write the finding, as a sentence")
            if len(L.note_lines(entry)) > 3:
                out.append(f"{L.words_rel(topic)} {sid}: {len(L.note_lines(entry))} note lines; three at most")
            for k in [k for k in entry if k not in L.WORD_KEYS + L.WORD_EXTRA]:
                home = OLD_HOMES.get(k.upper())
                out.append(f"{L.words_rel(topic)} {sid}: \"{k}\" is the older form's {k.upper()}: {home}" if home else
                           f"{L.words_rel(topic)} {sid}: warning: \"{k}\" is read by nothing (an entry holds "
                           f"{', '.join(L.WORD_KEYS + L.WORD_EXTRA)})")
            kp = entry.get("kpis")
            texts_k = []
            if kp is not None and not (isinstance(kp, list) and all(isinstance(x, list) and len(x) in (2, 3) for x in kp)):
                out.append(f'{L.words_rel(topic)} {sid}: "kpis" is a list of tiles ["Label", "{{figure|format}}", "optional note"]')
            elif kp:
                texts_k = [(f"kpi {i}", x) for i, k3 in enumerate(kp, 1) for x in k3[1:]]
            texts = [("headline", entry.get("headline"))] + [(f"note line {i}", x) for i, x in enumerate(L.note_lines(entry), 1)] \
                + [("basis", entry.get("basis"))] + texts_k
            out += placeholder_problems(texts, f"{L.words_rel(topic)} {sid}", res, runner)
        sec_ = rep.ALL_SECTIONS.get(sid) or {}
        for vb in ([sec_["visual"]] if sec_.get("visual") else []) + list(sec_.get("visuals_more") or []):
            home = L.visuals_rel(topic)
            if vb["block"].file != home:   # as words in another topic's file: named, the block moved by hand
                out.append(f"{vb['block'].file}: the picture of {sid} is in the wrong topic's file: {sid} draws {ref}, so "
                           f"move its block (// ==== {vb['block'].id} ==== and the lines under it) to {home}")
        if no_block_line(rep, sid):
            out.append(no_block_line(rep, sid))
        v = sec_.get("visual")
        if v:
            hd = v["header"]
            if hd.get("file") not in ("rows", "sample", None):
                out.append(f'{v["file"]}: const file is "{hd["file"]}": a section\'s picture reads the rows of the table it '
                           f'draws ({ref}): write const file = "rows";')
            elif hd.get("file") == "rows":
                df = res["tables"][res["table"]]
                have = [str(c) for c in df.columns]
                for slot, cols in hd["columns"].items():
                    for c in ([cols] if isinstance(cols, str) else cols or []):
                        if have and c not in have:
                            out.append(f'{v["file"]}: const {slot} names the column "{c}", which {L.calc_rel(topic)} '
                                       f'TABLES "{res["table"]}" does not return (its columns: {", ".join(have)}): name one '
                                       "of them, or add the column to the table")
    ans = rep.ANSWER or {}
    texts = [(k, ans.get(k)) for k in ("headline", "basis")] + [(f"bullet {i}", b) for i, b in enumerate(
        ans.get("bullets") if isinstance(ans.get("bullets"), list) else [], 1)]
    out += placeholder_problems(texts, "report.py ANSWER", None, runner)
    named = set(on_page.values())
    for topic in L.topics():
        try:
            names = L.tables_of(L.load_topic(topic), topic)
        except L.Problem:
            continue
        for n in names:
            if f"{topic}.{n}" not in named:
                out.append(f'{L.calc_rel(topic)}: warning: TABLES "{n}" is drawn by no section (a text box or ANSWER may '
                           "still read it)")
    out += [f for f in getattr(rep, "PICTURE_FAULTS", []) if f not in out]
    out += [x for x in stray_files(rep) if x.startswith("visuals/") and "#" in x.split(" ", 1)[0]]
    for topic, w in word_files.items():
        for sid in w:
            if L.drawn(pm, sid) is None or L.split(L.drawn(pm, sid) or "") is None or L.split(L.drawn(pm, sid))[0] != topic:
                out.append(f'{L.words_rel(topic)}: warning: "{sid}" is no section\'s words here (no "draws" line in '
                           f"{MAP_NAME} names {sid} with the topic {topic}): delete the entry, or fix the name")
    kept = []   # one line per fault: a topic file that fails is named once, not again by each sentence that reads it
    for ln in out:
        if not any(ln == k or ln.endswith(": " + k) for k in kept):
            kept.append(ln)
    return kept


OLD_HOMES = {   # each name an older section file held -> where it lives now (check names it on a leftover)
    "TITLE": 'its words entry\'s "headline" (words/<topic>.json)',
    "BULLETS": 'its words entry\'s "note" (a list, three lines at most)',
    "BASIS": 'its words entry\'s "basis"',
    "LABEL": 'its words entry\'s "label"',
    "KPIS": 'its words entry\'s "kpis": [["Label", "{figure|format}", "optional note"], ...]',
    "KEY": 'its words entry\'s "key" (the markup shown under its picture)',
    "QUESTION": 'its words entry\'s "question"',
    "NOTES": 'its words entry\'s "question_note"',
    "LAYOUT": 'page-map.json "layout": {"<section id>": "side"}',
    "HEIGHT": 'page-map.json "height": {"<section id>": 420}',
    "EXPORT": 'page-map.json "export": ["<section id>"] (the table it draws, saved as CSV)',
    "MOTION": 'page-map.json "motion": {"<section id>": "count-up"}',
    "DESCRIPTION": 'page-map.json "purpose": {"<section id>": "..."} (status prints it; the page never shows it)',
    "CSS": "visuals/<section id>.css (page-wide), or the picture's own export const css (its box only)",
    "SCRIPT": "visuals/<section id>.script.js (run once on the page)",
    "WHEN": "the even older form: the controls' options in page-map.json, which this tool does not convert",
}


def placeholder_problems(texts, where, res, runner) -> list:
    """Each {figure|format} in these sentences whose figure the table does not return, whose format is unknown, or that is
    written in the older form ({largest:$short}): one line each, naming the new spelling where there is one."""
    from pylib.fill import refs, format_ok
    out = []
    for label, text in texts:
        text = str(text or "")
        if not text:
            continue

        def figures_of(name):
            if res is not None and "." not in name:
                return (res["metrics"][name], name) if name in res["metrics"] else None
            parts = name.split(".")
            if len(parts) == 2 and res is None:   # ANSWER's older {section.metric}: the section's table now
                sid = layout_mod().find_section(runner.rep.MAP, parts[0])
                ref = layout_mod().drawn(runner.rep.MAP, sid) if sid else None
                try:
                    r = runner.run_ref(ref) if ref else None
                except Stop:
                    r = None
                return (r["metrics"][parts[1]], f"{ref}.{parts[1]}") if r and parts[1] in r["metrics"] else None
            return None
        old = old_placeholders(text, figures_of)
        out += [f"{where} {label}: {x}" for x in old]
        for raw, inner, metric, fmt, arg in refs(text):
            if "|" not in inner:
                continue   # the older form, named above
            if not fmt or not format_ok(fmt):
                out.append(f"{where} {label}: {raw}: " + (f'unknown format "{fmt}"' if fmt else "no format") +
                           " (the formats: pct, money, compact, brief, $brief, int, num, name, month, $short, .1%, \",\" ...)")
            parts = metric.split(".")
            if res is not None:
                if metric not in res["metrics"]:
                    out.append(f"{where} {label}: {raw} names the figure \"{metric}\", which {res['where']} TABLES "
                               f"\"{res['table']}\" does not return (its figures: {', '.join(res['metrics']) or 'none'}): "
                               "return it from the table, or name one of those")
            elif len(parts) != 3:
                out.append(f"{where} {label}: {raw}: name the table it comes from: {{<topic>.<table>.<figure>|format}}")
            else:
                try:
                    r = runner.run_ref(f"{parts[0]}.{parts[1]}", f"{where} {label} names it")
                except Stop as e:
                    out.append(f"{where} {label}: {raw}: {e}")
                    continue
                if parts[2] not in r["metrics"]:
                    out.append(f"{where} {label}: {raw} names the figure \"{parts[2]}\", which {r['where']} TABLES "
                               f"\"{r['table']}\" does not return (its figures: {', '.join(r['metrics']) or 'none'})")
    return out


def check_line(w: str) -> str:
    """A build line: a visual's warning (too many series or points) is information, shown as warning:, never a check."""
    m = re.match(r"^(.*?: )?warning: (.*)$", w, re.S)
    return f"  warning: {(m.group(1) or '')}{m.group(2)}" if m else f"  check: {w}"


def _short(items, n=8) -> str:
    items = list(items)
    return ", ".join(map(str, items[:n])) + (f" (+{len(items) - n} more)" if len(items) > n else "") or "none"


def _table_line(runner, ref) -> str:
    """One line: a table's columns and its figure names, or why it fails."""
    import contextlib
    import io
    try:
        with contextlib.redirect_stderr(io.StringIO()):
            r = runner.run_ref(ref)
    except Stop as e:
        return f"     {ref}: fails: {e}"
    df = r["tables"][r["table"]]
    return f"     {ref}: {len(df):,} rows [{_short(df.columns, 10)}]; figures {_short(r['metrics'], 10)}"


def inventory(rep, runner) -> int:
    """list: the registry. One line per section in order, then sources with their columns."""
    import contextlib
    import io
    page = ROOT / f"{ROOT.name}.html"
    built = dt.datetime.fromtimestamp(page.stat().st_mtime).strftime("%Y-%m-%d %H:%M") if page.exists() else "not built"
    basis = str(rep.ANSWER.get("basis") or "(not written)")
    lm = load_module()
    out = [f"{rep.TITLE}  ({page.name}: {built})",
           "basis: " + (basis[:140] + " ..." if len(basis) > 140 else basis),
           f"load.py: {_short(f'{k} <- {v}' for k, v in lm.TABLES.items())}; settings: "
           f"{_short(f'{k}={v}' for k, v in lm.settings_of(runner.given).items())}"]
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
    L = layout_mod()
    import contextlib
    import io
    out.append(f"Sections ({len(rep.SECTIONS)}), in order: purpose, the table it draws, its figures beside the loaded tables:")
    twice = [f for f in rep.PICTURES.faults if " is written twice: " in f]   # an id written twice: both places, as check says
    for i, s in enumerate(rep.SECTIONS, 1):
        title = str(s.get("title") or "(no headline)")
        hd = (s.get("visual") or {}).get("header")
        kind = (item_id_of(hd) or "own") if hd else "no picture"
        ref = L.drawn(rep.MAP, s["sid"]) or "(no draws line)"
        out.append(f"  {i}. {s['sid']:<26} draws {ref:<26} {kind:<6} {title[:50] + '...' if len(title) > 50 else title}")
        pu = str((rep.MAP.get("purpose") or {}).get(s["sid"]) or "").strip()
        out.append(f"     purpose: {pu or f'none yet (add it in {MAP_NAME} purpose)'}")
        vs = ([s["visual"]] if s.get("visual") else []) + list(s.get("visuals_more") or [])
        out += [f"     picture{'' if k == 0 else ' ' + str(x.get('n'))}: {picture_line(x)}" for k, x in enumerate(vs)] or [
            f"     picture: {broken_picture(rep, s['sid'])}"]
        out += [f"     fault: {f}" for f in twice if twice_id(f) == s["sid"] or twice_id(f).startswith(s["sid"] + ".")]
        try:
            with contextlib.redirect_stderr(io.StringIO()):
                r = runner.run(s["sid"])
            out.append(f"     figures: " + (", ".join(f"{k}={v}" for k, v in r["metrics"].items()) or "none"))
            out += [f"     rows: {x}" for x in figures_lines(runner, r)]
        except Stop as e:
            out.append(f"     fails: {e}")
    for b in rep.UNUSED:
        users = rep.PICTURES.users(b.id)
        out.append(f"  -  {b.ref} (not in {MAP_NAME} sections)" + (f" (same picture as {b.same_as})" if b.same_as else "")
                   + (f" (also drawn by {', '.join(users)})" if users else ""))
    sids = set(rep.SECTION_IDS)
    out += [f"  -  fault: {f}" for f in twice if twice_id(f) not in sids and twice_id(f).split(".")[0] not in sids]
    drawn_by = {}
    for sid, ref in L.draws(rep.MAP).items():
        drawn_by.setdefault(ref, []).append(sid)
    out.append("Topics and their tables (and the sections drawing each):")
    for topic in L.topics():
        try:
            names = list(L.tables_of(L.load_topic(topic), topic))
        except L.Problem as e:
            out.append(f"  {L.calc_rel(topic)}: {e}")
            continue
        out.append(f"  {L.calc_rel(topic)} (words: {L.words_rel(topic) if L.words_path(topic).is_file() else 'none'})")
        for n in names:
            ref = f"{topic}.{n}"
            out.append(_table_line(runner, ref) + f"; drawn by {', '.join(drawn_by.get(ref, [])) or 'no section'}")
    loose = [f"texts/{f.name}" for f in sorted(TEXTS_DIR.glob("*.visual.js")) if f.name[:-len(".visual.js")] not in rep.TEXTS]         if TEXTS_DIR.is_dir() else []
    loose += [f"controls/{f.name}" for f in sorted(list(CONTROLS_DIR.glob("*.html")) + list(CONTROLS_DIR.glob("*.js"))) if f.name.count(".") == 1 and f.stem not in rep.CONTROLS and f.stem not in {l["kind"] for l in rep.CONTROL_LINES} and not (f.suffix == ".js" and f.with_suffix(".html").is_file())] if CONTROLS_DIR.is_dir() else []
    if loose:
        out.append(f"Files {MAP_NAME} does not list: {', '.join(loose)}")
    stray = [x for x in stray_files(rep) if ": warning:" not in x]
    if stray:
        out.append("Files the build cannot read where they are:")
        out += [f"  {x}" for x in stray]
    if True:   # the dev labels of texts and controls come from their order on the built page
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
    out.append("Loaded tables:")
    try:
        db = runner.db
        for (n,) in db.execute("SELECT table_name FROM duckdb_tables() ORDER BY table_name").fetchall():
            df = db.execute(f'SELECT * FROM "{n}"').df()
            out.append(f"  {n}: {len(df):,} rows")
            out += [describe_column(c, df[c]) for c in df.columns[:15]]
            if len(df.columns) > 15:
                out.append(f"    ... {len(df.columns) - 15} more columns")
    except Stop as e:
        out.append(f"  {e}")
    out.append("\nA section is put in by hand: copy a library item's visual into visuals/<topic>.visual.js as a block under a "
               "line // ==== <id> ====, write its table in "
               "calculations/<topic>.py and its words in words/<topic>.json, list it in page-map.json sections with its "
               "\"draws\" line (the reports skill's references/add-a-section.md)")
    print("\n".join(out))
    return 0


# ------------------------------------------------------------------ Python values written as JavaScript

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


def js_template(s: str) -> str:
    """Text as the literal part of a JS template string."""
    return s.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")


# ------------------------------------------------------------------ the oldest form: recognised, never converted
# An oldest-form report keeps its page in one file, page.html (theme tokens, masthead and frame blocks with the masthead's
# words typed in, the page settings), its controls as one controls/NAME.html holding a data-shows list, and a section's layout
# markup as FRAME in its .py. A build stops on them (old_report_forms); no tool here converts them any more.

OLD_PAGE_FILE = ROOT / "page.html"
MASTHEAD_RE = re.compile(r"<!-- masthead (MH-\d+) -->\n([\s\S]*?)\n?<!-- /masthead -->")
OLD_SHOWS_RE = re.compile(r'<script type="application/json" data-shows>([\s\S]*?)</script>')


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


def old_report_forms(rep) -> list:
    """The old-form pieces outside the section visuals, each named: page.html, controls with a data-shows block, texts/*.html,
    report.py's SECTIONS, CONTROLS, TEXTS and masthead settings, WHEN in a section, data-when in a visual script. A build stops
    on them and says no tool converts them."""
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
    pics = getattr(rep, "PICTURES", None)
    out += [f"{b.ref} data-when" for b in (pics.blocks if pics else []) if WHEN_ATTR_RE.search(b.text)]
    for f in sorted(TEXTS_DIR.glob("*.visual.js")) if TEXTS_DIR.is_dir() else []:
        if WHEN_ATTR_RE.search(f.read_text(encoding="utf-8")):
            out.append(f"{f.parent.name}/{f.name} data-when")
    return out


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
            metric, spec = ph_parts(raw)
            i = sid(pos)
            started.add(i)
            out.append(f'<span class="dv-fig" contenteditable="false"{ck(i)} data-ph="{html.escape(raw)}" '
                       f'data-dv-tip="{html.escape(metric)} · format {html.escape(spec) if spec else "none"}">{esc(e[2])}</span>')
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
            words.setdefault(sid(pos), []).append(fp_token(e[1]) if e[0] == "fig" else e[1])
            pos += 1
    fp = lambda w: hashlib.sha1(re.sub(r"\s+", " ", "".join(w)).strip().encode("utf-8")).hexdigest()[:12]  # noqa: E731
    fps = {i: fp(w) for i, w in words.items()}
    for i, w in words.items():   # the older tool's fingerprints of a checkable sentence with a figure (its figures spelled the old way)
        if i not in with_typ:
            continue
        olds = [legacy_tokens(x) if PH_TOKEN.fullmatch(x) else [x] for x in w]
        if any(len(o) > 1 for o in olds):
            combos = [[]]
            for o in olds:
                combos = [c + [x] for c in combos for x in o][:5000]
            DEV_LEGACY.setdefault(fps[i], set()).update(fp(c) for c in combos)
    return vis, cuts, sid, with_fig, with_typ, fps


PH_TOKEN = re.compile(r"\{([^{}|:]+)\}")   # a figure as a fingerprint counts it: its name only
LEGACY_SPELL = re.compile(r"\{[^{}]*\}")
DEV_LEGACY: dict = {}   # new fingerprint -> the older tool's fingerprints of the same sentence (dev_checked_migrate)
DEV_CTX: dict = {}      # the page map of the build being marked
OLD_SPECS = {"$brief": ["$short"], "brief": ["short"], "+$brief": ["+$short"], "+brief": ["+short"], "int": ["", ",d"],
             "name": [""], ",.2": [",.2f", ""], ",.0": [",.0f", ""]}   # a new format -> the old spellings that printed it


def ph_parts(raw: str) -> tuple:
    """(figure, format) of a placeholder as a chip carries it: {name|format:arg}, or an older {name:spec}."""
    inner = raw[1:-1]
    if "|" in inner:
        a, _, b = inner.partition("|")
        return a.strip(), b.strip()
    a, _, b = inner.partition(":")
    return a.split("!")[0].strip(), b.strip()


def fp_token(raw: str) -> str:
    """A figure as a sentence's fingerprint counts it: {name}, whatever its format and however it is spelled."""
    if not raw.startswith("{") or not raw.endswith("}") or raw.startswith("${"):
        return raw   # a text box's ${...}: its code
    return "{" + ph_parts(raw)[0] + "}"


def legacy_tokens(tok: str) -> list:
    """The placeholders an older report could have written where a sentence now shows {name} (its fingerprint token):
    the old names (a table's figure in ANSWER was {<section>.<figure>}) times every old spelling of a format."""
    name = tok[1:-1]
    parts = name.split(".")
    names = [name]
    if len(parts) == 3:   # {topic.table.figure}: each section drawing that table, by its bare name and its id
        L = layout_mod()
        pm = DEV_CTX.get("pmap") or {}
        names = [f"{n}.{parts[2]}" for s, r in L.draws(pm).items() if r == f"{parts[0]}.{parts[1]}" for n in (L.bare(s), s)] or names
    specs = sorted({sp for v in OLD_SPECS.values() for sp in v} | {".0%", ".1%", ".2%", ".3%", "+.0%", "+.1%", "+.2%", "+.3%", ",",
                                                                  "$,", ",.1f", ",.3f", "$,.0f", "$,.1f", "$,.2f", "abs.0%", "abs.1%"})
    return [tok] + [("{" + n + "}") if not sp else ("{" + n + ":" + sp + "}") for n in names for sp in specs]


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
        DEV_LEGACY.clear()
        DEV_CTX["pmap"] = rep.MAP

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
        m = re.match(r"s(\d+)_", sec["sid"])
        return "S" + (m.group(1) if m else str(self.rep.SECTION_IDS.index(sec["sid"]) + 1))

    def start_piece(self, sec):
        self.figs = []
        self.cur_label = f"{self.slabel(sec)} · {layout_mod().bare(sec['sid']).replace('_', '-')}"

    def words_entry(self, sec):
        """The section's entry in its words file as this build read it ({} when it cannot be read)."""
        b, _ = self.read(sec["words_file"])
        try:
            data = json.loads(b.decode("utf-8").lstrip("\ufeff"))
        except ValueError:
            return {}
        e = data.get(sec["sid"]) if isinstance(data, dict) else None
        return e if isinstance(e, dict) else {}

    def words_unit(self, filler, raw: str, sec, field, index, part):
        """(attributes, inner HTML) of a section's headline, note line or basis, written in words/<topic>.json."""
        return self.py_unit(filler, raw, {"kind": "words", "sec": sec, "field": field}, index, part)

    def _note_figs(self, marked):
        for m in DEV_SENT_RE.finditer(marked or ""):
            if m.group(1) is not None and (m.group(1), m.group(2)) not in self.figs:
                self.figs.append((m.group(1), m.group(2)))

    def _fig_lines(self) -> str:
        out = []
        for raw, val in self.figs:
            metric, spec = ph_parts(raw)
            out.append(f"{metric} · {spec or 'no format'} · now {val}")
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
        """A loaded table as its source card names it: its input file and that file's date, or the prepare script."""
        try:
            lm = load_module()
            spec = lm.TABLES.get(name)
            spec = str(spec).format(**lm.SETTINGS) if spec else None
        except (Stop, KeyError):
            spec = None
        if not spec:
            return f"{name} (prepare/{name}.py)" if (ROOT / "prepare" / f"{name}.py").is_file() else name
        p = Path(os.path.normpath(ROOT / spec))
        when = dt.datetime.fromtimestamp(p.stat().st_mtime).strftime("%Y-%m-%d") if p.exists() else "not found"
        return f"{p.name} ({when})"

    def section_pill(self, sec, res, rep, filler, where) -> str:
        s = self.slabel(sec)
        label = f"{s} · {layout_mod().bare(sec['sid']).replace('_', '-')}"
        v = sec.get("visual") or {}
        hd = v.get("header") or {}
        wfile = sec["words_file"]
        item = (hd.get("from") or "") + (f', same as {v["same_as"]}' if v.get("same_as") and hd.get("from") else "")
        rows = [("Words", f"{wfile}, entry {sec['sid']}"), ("Visual", picture_line(v) if v else ""),
                ("Calculation", f'{res["where"]} TABLES "{res["table"]}"'), ("Library item", item)]
        data = [self._src_line(n) for n in res.get("reads", [])]
        head = [("Data", ", ".join(data) + f", table {res['ref']}")]
        rows.append(("Period", f"page/{MASTHEAD_BOX}" if (PAGE_DIR / MASTHEAD_BOX).is_file() else ""))
        try:
            rows.append(("Source line", plain_text(filler.fill(sec["basis"], "basis", [], check=False)) if sec.get("basis") else ""))
        except Stop:
            pass
        rows.append(("Figures", self._fig_lines()))
        for k in ("title", "basis", "notes", "note", "note-2", "note-3"):
            self.part_files[f"{s}.{k}"] = wfile
        self.part_files[f"{s}.data"] = res["where"]
        if v:
            rows.append(("Checks", "; ".join(sec.get("checks") or []) or "none"))
            kind = VIS_KINDS.get(item_id_of(hd)[:2], "chart" if is_chart_script(v["text"], hd) else "visual")
            self.part_files[f"{s}.{kind}"] = v["file"]
        card = self.card(head, rows)
        self.pieces.append((label, layout_mod().piece_key(sec["topic"], sec["sid"])))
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
        if ref.get("kind") == "words":
            n = self.words_entry(ref["sec"]).get("note")
            self._list_ok[("words", ref["sec"]["sid"])] = bullets is not None and isinstance(n, list) and n == [str(b) for b in bullets]
            return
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
        if ref.get("kind") == "words":
            sec, field = ref["sec"], ref["field"]
            entry = self.words_entry(sec)
            have = entry.get(field)
            if field == "note":
                lines = [have] if isinstance(have, str) else have if isinstance(have, list) else []
                ok = index is not None and index < len(lines) and lines[index] == raw
                ok = ok and (isinstance(have, str) or self._list_ok.get(("words", sec["sid"]), False))
            else:
                ok = (have or "") == raw and bool(raw)
            info = {"kind": "words", "file": sec["words_file"], "sid": sec["sid"], "field": field, "index": index, "orig": raw}
        else:
            node = self.py_find(ref["file"], ref["var"], ref["key"], index)
            ok = self._is_str(node, raw)
            if index is not None:
                ok = ok and self._list_ok.get((ref["file"], ref["var"], ref["key"]), False)
            info = {"kind": "py", "file": ref["file"], "var": ref["var"], "key": ref["key"], "index": index, "orig": raw}
        ok = ok and marked is not None   # a figure that cannot be shown as a chip would be saved as typed words
        self.n += 1
        uid = f"u{self.n}"
        if ok:
            self.units[uid] = info
        if marked is not None:
            inner = dev_render(dev_nodes(marked), uid, self._sink())
            inner = re.sub(NOTE_O + "C([a-j]+)" + NOTE_C,
                           lambda m: self.note_span("C" + "".join(str(ord(c) - 97) for c in m.group(1)), part), inner)
        else:
            inner = "".join(self.note_span(q, part) if k % 2 else rich(filler.fill(q, part, [], check=False))
                            for k, q in enumerate(NOTE_TOKEN.split(raw)))
        return dev_unit_attrs(uid, part, "py", ok), inner

    def list_attrs(self, ref, unit_attrs: list) -> str:
        words = ref.get("kind") == "words"
        part = f"{ref['part']}.notes" if words else f"{ref['part']}.bullets"
        ids = [m.group(1) for a in unit_attrs for m in [re.search(r'data-dv-id="(u\d+)"', a)] if m]
        if len(ids) != len(unit_attrs) or not ids:
            return f' data-dv-part="{part}"'
        self.n += 1
        lid = f"l{self.n}"
        self.lists[lid] = ({"kind": "words", "file": ref["sec"]["words_file"], "sid": ref["sec"]["sid"], "ids": ids} if words else
                           {"kind": "py", "file": ref["file"], "var": ref["var"], "key": ref["key"], "ids": ids})
        return (f' data-dv-list="{lid}" data-dv-part="{part}" data-dv-mode="py" data-dv-max="{ref.get("max") or 0}"'
                f' data-dv-tip="{part} · click a {"note line" if words else "bullet"} to edit"')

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
        if self.note_fps:   # notes: one check per note wherever it is shown, kept under the words file in use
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
    """A saved text may only hold placeholders ({figure|format}) that were in the text before, and no other braces."""
    if "{{" in new or "}}" in new:
        raise Stop("a typed { or } is not saved: braces hold figures only; nothing saved")
    extra = _placeholders(new) - allowed
    if extra or re.sub(r"\{[^{}]*\}", "", new).count("{") or re.sub(r"\{[^{}]*\}", "", new).count("}"):
        raise Stop(f"the text holds a figure that was not in it before ({', '.join(sorted(extra)) or 'a stray brace'}); changing a "
                   "figure is not a dev edit: ask for it by label")


def _placeholders(s: str) -> set:
    return set(re.findall(r"\{[^{}]*\}", str(s or "")))


def dev_apply_words(dev: "Dev", p: dict) -> tuple:
    """A saved headline, note line or basis (or the note lines as a list): only that value changes in its section's entry
    of words/<topic>.json (pylib/layout.py edit_words, edit_note_list); every other byte of the file stays."""
    L = layout_mod()
    if "list" in p:
        lst = dev.lists[p["list"]]
        infos = [dev.units[i] for i in lst["ids"]]
        items = [(i.get("id"), str(i.get("text") or "")) for i in p.get("items") or []]
    else:
        infos = [dev.units[p["id"]]]
        items = [(p["id"], str(p.get("text") or ""))]
    file = infos[0]["file"]
    for _, tx in items:
        if not tx.strip():
            raise Stop("an empty text is not saved")
        if "<script" in tx.lower() or "<style" in tx.lower():
            raise Stop("scripts and styles are not text")
    cur = (ROOT / file).read_bytes()
    if dev._hashlib.sha256(cur).hexdigest() != dev.hashes.get(file):
        raise Stop(f"{file} changed on disk since this page was built: reload it, then edit again. " + DEV_KEPT)
    allowed = set().union(*(_placeholders(i["orig"]) for i in infos))
    had = {m for i in infos for m in NOTE_TOKEN.findall(str(i["orig"]))}
    for _, tx in items:
        dev_check_text(tx, allowed)
        if set(NOTE_TOKEN.findall(tx)) - had or any(n["commentary"] in tx for n in NOTES.values() if len(n["commentary"]) > 12):
            raise Stop("a note is changed by clicking it, not inside a note line: its place is kept; nothing saved")
    raw = cur.decode("utf-8")
    if "list" in p:
        if len(items) > max(DEV_MAX_BULLETS, len(infos)):
            raise Stop(f"past the limit of {DEV_MAX_BULLETS} note lines: nothing saved")
        out, status, msg = L.edit_note_list(raw, file, lst["sid"], [tx for _, tx in items], [i["orig"] for i in infos])
    else:
        u = infos[0]
        out, status, msg = L.edit_words(raw, file, u["sid"], u["field"], u["index"], items[0][1], u["orig"])
    if out is None:
        raise Stop(msg if status != 409 else "the file no longer matches this page: reload it")
    return file, out.encode("utf-8")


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
    raw = cur.decode("utf-8")
    text = re.sub(r"\r\n?", "\n", raw)   # the build read it with its line ends as \n: the places are in that text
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
    # only the piece changes in the file itself: every other byte, each line's own ending included, stays
    a, b = raw_place(raw, u["start"]), raw_place(raw, u["end"])
    piece = "".join(out)
    if "\n" in piece:   # a new line typed in the piece takes the piece's own line end (else the one ending its line)
        seg, after = raw[a:b], re.search(r"\r\n|\r|\n", raw[b:])
        piece = piece.replace("\n", "\r\n" if "\r\n" in seg else "\n" if "\n" in seg else after.group(0) if after else "\n")
    written = raw[:a] + piece + raw[b:]
    if re.sub(r"\r\n?", "\n", written) != done:
        raise Stop("the text could not be written back safely; nothing saved")
    return file, written.encode("utf-8")


def raw_place(raw: str, i: int) -> int:
    """Place i of a text read with every line end as \\n, as the place in the file's own text (a \\r\\n there is two)."""
    j = 0
    for _ in range(i):
        j += 2 if raw.startswith("\r\n", j) else 1
    return j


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
    out = layout_mod().edit_value(cur.decode("utf-8"), (u["key"],), new)   # only that value; every other byte stays
    if out is None:
        raise Stop("the file no longer matches this page: reload it")
    return MAP_NAME, out.encode("utf-8")


def dev_apply_note(dev: "Dev", u: dict, new: str) -> tuple:
    """A saved note: its words in commentary.json (nothing else in the file moves)."""
    new = " ".join(new.replace("{{", "{").replace("}}", "}").replace("**", "").split())
    if not new:
        raise Stop("an empty text is not saved")
    cur = (ROOT / NOTES_NAME).read_bytes()
    if dev._hashlib.sha256(cur).hexdigest() != dev.hashes.get(NOTES_NAME):
        raise Stop(f"{NOTES_NAME} changed on disk since this page was built: reload it, then edit again. " + DEV_KEPT)
    data = json.loads(cur.decode("utf-8").lstrip("\ufeff"))   # written_for and every other item stay as they are
    hit = [k for k, e in enumerate(data["items"])
           if isinstance(e, dict) and e.get("id") == u["id"] and e.get("commentary") == u["orig"]]
    if len(hit) != 1:
        raise Stop("the file no longer matches this page: reload it")
    out = layout_mod().edit_value(cur.decode("utf-8"), ("items", hit[0], "commentary"), new)   # only that value changes
    if out is None:
        raise Stop("the file no longer matches this page: reload it")
    return NOTES_NAME, out.encode("utf-8")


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
    if (dev.units.get(p.get("id")) or {}).get("kind") == "words" or (dev.lists.get(p.get("list")) or {}).get("kind") == "words":
        return dev_apply_words(dev, p)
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
    said = layout_mod().old_form()
    if said:
        raise Stop(said)
    rep = load_report()
    load_sections(rep)
    runner = Runner(rep, SET_VALUES)
    dev = Dev(rep)
    _, warns = build(rep, runner, dev)
    moved = dev_checked_migrate(dev)
    if moved:
        print(moved, file=sys.stderr, flush=True)
    return dev, warns


def dev_checked_migrate(dev: "Dev") -> str:
    """Ticks kept by an older form of this report, carried to the same sentences now: a section's key sections/<id>.py
    becomes words/<topic>.json#<id>, a text box's texts/<name>.html becomes texts/<name>.visual.js, and a fingerprint taken
    with the figures spelled the old way ({largest:$short}, {paid_by_month.total}) becomes the sentence's fingerprint now
    (figures counted by name). A tick that matches no sentence stays where it was, under its old key: never dropped here.
    -> one line saying what moved, or ''."""
    try:
        cur = dev_checked_read(strict=True)
    except Stop:
        return ""
    if not cur:
        return ""
    L = layout_mod()
    keymap = {f"sections/{s['sid']}.py": L.piece_key(s["topic"], s["sid"]) for s in dev.rep.SECTIONS if s.get("topic")}
    keymap.update({f.replace(".visual.js", ".html"): f for f in dev.sent_set if f.startswith("texts/") and f.endswith(".visual.js")})
    out, moved, left = {}, 0, 0
    for k, e in cur.items():
        nk = keymap.get(k, k)
        live = dev.sent_set.get(nk, set())
        for f in e["checked"]:
            new = f if f in live else next((n for n in sorted(live) if f in DEV_LEGACY.get(n, ())), None)
            if new is None:
                out.setdefault(k, set()).add(f)
                left += nk != k
            else:
                out.setdefault(nk, set()).add(new)
                moved += (nk, new) != (k, f)
    if not moved:
        return ""
    text = json.dumps({k: {"checked": sorted(v)} for k, v in sorted(out.items())}, indent=2, ensure_ascii=False) + "\n"
    (ROOT / DEV_CHECKED).write_text(text, encoding="utf-8")
    return (f"{DEV_CHECKED}: {moved} tick(s) carried over from the older form" +
            (f"; {left} matched no sentence on the page and stay under their old file name" if left else ""))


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
    files = [ROOT / "report.py", ROOT / MAP_NAME, ROOT / "load.py"] + [
        p for d in ("page", "visuals", "texts", "controls", "words", "calculations", "prepare") for p in sorted((ROOT / d).glob("*"))
        if p.is_file()]
    if dev is not None:   # the input files load.py names
        try:
            lm = load_module()
            files += [ROOT / str(v).format(**lm.SETTINGS) for v in lm.TABLES.values()]
        except (Stop, KeyError):
            pass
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
        elif i["kind"] == "words":   # "words/paid.json s1_x headline: ...", "... note line 2: ...", "... basis: ..."
            if f"{i['file']} {i['sid']} {'note line' if i['field'] == 'note' else i['field']}" in warning:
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
    print(f"Dev mode: {host}   (Ctrl+C to stop; the only dev file written here is {DEV_CHECKED}, when text is marked checked or ticks are carried over from the older form)", flush=True)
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
    if (e.hasAttribute('data-dv-piece')) return e.getAttribute('data-dv-piece');   // a note: kept under the words file in use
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


PAGE_SOURCE_FILES = ("page-map.json", "report.py", "load.py", "host-runtime.js", "host.css", "host-motion.js", "echarts.min.js")
PAGE_SOURCE_DIRS = ("calculations", "words", "visuals", "texts", "controls", "page", "motion", "maps", "commentary", "prepare")


def page_sources() -> list:
    """Every file the built page is made from: the map, report.py, load.py and prepare/, each topic's calculations, words
    and pictures, the text boxes, controls, the page's look files (css included), motions, maps, the notes (not
    commentary/shell.json, which no build reads) and the data files load.py TABLES names."""
    files = [ROOT / n for n in PAGE_SOURCE_FILES]
    for d in PAGE_SOURCE_DIRS:
        if (ROOT / d).is_dir():
            files += [p for p in sorted((ROOT / d).rglob("*")) if p.is_file() and "__pycache__" not in p.parts
                      and p.relative_to(ROOT).as_posix() != f"{NOTES_DIR}/shell.json"]
    try:
        files += input_files(SET_VALUES)
    except Exception:   # noqa: BLE001 - a load.py that cannot be read: the build says why; only the folder's files are compared
        pass
    return [p for p in dict.fromkeys(files) if p.is_file()]


def input_files(given=()) -> list:
    """The data files load.py TABLES names, as the load reads them: each path with SETTINGS and any --set filled in, from
    this folder."""
    lm = load_module()
    st = dict(getattr(lm, "SETTINGS", {}) or {})
    st.update(dict(s.split("=", 1) for s in given if "=" in s))
    return [Path(os.path.normpath(ROOT / str(spec).format(**st))) for spec in (getattr(lm, "TABLES", {}) or {}).values()]


def inputs_cmd(given, as_json: bool) -> int:
    """inputs: each input file the load reads and when it was last changed. Loads nothing, writes nothing."""
    try:
        files = input_files(given)
    except KeyError as e:
        raise Stop(f"load.py: a path in TABLES uses {e}, which is not in SETTINGS or --set")
    when = lambda p: dt.datetime.fromtimestamp(p.stat().st_mtime).isoformat(timespec="seconds") if p.is_file() else None
    if as_json:
        print(json.dumps({"inputs": [{"file": str(p), "modified": when(p)} for p in files]}, indent=1))
        return 0
    print(f"{len(files)} input file{'s' if len(files) != 1 else ''} (load.py TABLES):" if files else "No input files: load.py TABLES lists none")
    for p in files:
        print(f"  {os.path.relpath(p, ROOT).replace(os.sep, '/')}  " + (f"changed {when(p).replace('T', ' ')}" if p.is_file() else "not there"))
    return 0


def stale_line(page: Path) -> str:
    """'' when the built page is as new as every file it is made from; else one plain line naming the newest file changed
    since the last build, and the fix. A warning only: the picture is still taken."""
    try:
        built = page.stat().st_mtime
    except OSError:
        return ""
    newer = [(p.stat().st_mtime, p) for p in page_sources() if p.stat().st_mtime > built]
    if not newer:
        return ""
    p = max(newer)[1]
    try:
        name = p.relative_to(ROOT).as_posix()
    except ValueError:
        name = os.path.relpath(p, ROOT).replace(os.sep, "/")
    return (f"warning: the page is older than {name}: build first (python run.py report); what follows is the page as "
            "last built")


def screenshot(rep, args: list, dev: bool = False, tab: str = "", picture: bool = True) -> int:
    """shot [OUT.png]: the built report as a PNG, via headless Chrome (then Edge, when a browser writes no picture);
    the page's console errors and failed requests are printed as check: lines. dev: the dev page (labels and marks), built in
    memory, instead of the report file. With `tabs` in the map: one picture per tab, the tab's name in the file name.
    Layout faults the page measured (data-faults) are check: lines too. picture=False (--no-picture): the same lines, no
    picture; each tab is still read on its own, so a tab hidden when the page opens is measured shown. First, when a file
    the page is made from changed after the last build: one warning line naming it (stale_line)."""
    if not dev and not tab:
        said = stale_line(ROOT / f"{ROOT.name}.html")
        if said:
            print(said)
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
    secs = [(m.start(), m.group(1)) for m in re.finditer(r'<section class="sec" id="([^"]+)"', dom)]
    boxes_at = list(re.finditer(r'<(?:div|span)\b[^>]*\bdata-visual\b[^>]*>', dom))

    def who_of(m):   # the picture a visual box draws, as messages name it: visuals/<topic>.visual.js#<id>
        own = re.search(r'\sdata-visual-file="([^"]+)"', m.group(0))
        text = re.search(r'<div data-item="[^"]*" id="([^"]+)" class="text-box">\s*$', dom[max(0, m.start() - 300):m.start()])
        sid = next((k for at, k in reversed(secs) if at < m.start()), "")
        nth = len(re.findall(r'<(?:div|span)\b[^>]*\bdata-visual\b', dom[next((at for at, k in reversed(secs) if at < m.start()), 0):m.start()]))
        boxes = ([((rep.ALL_SECTIONS.get(sid) or {}).get("visual") or {}).get("file")]
                 + [x["file"] for x in (rep.ALL_SECTIONS.get(sid) or {}).get("visuals_more") or []]) if sid in rep.SECTION_IDS else []
        return (own.group(1) if own else f"texts/{text.group(1)}.visual.js" if text
                else (boxes[nth] if nth < len(boxes) and boxes[nth] else f"the picture of {sid}") if sid in rep.SECTION_IDS
                else "a visual")

    def file_lines(who, line):   # a block's "line N" as the line of its pictures file, as check says it
        b = rep.PICTURES.find(who.split("#", 1)[1]) if "#" in who and getattr(rep, "PICTURES", None) else None
        return blocks_mod().say_lines(b, line) if b is not None and b.ref == who else line

    # a picture that failed while drawing shows "This chart failed" in its box: a page error, named by its block
    for f in re.finditer(r'class="visual-out visual-failed"[^>]*>([^<]*)<', dom):
        m = next((b for b in reversed(boxes_at) if b.start() < f.start()), None)
        who = who_of(m) if m else "a visual"
        errors.append(f"{who}: {file_lines(who, html.unescape(f.group(1)).strip())}")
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
    shown_checks = 0
    for m in boxes_at:
        c = re.search(r'\sdata-checks="([^"]*)"', m.group(0))
        lay = re.search(r'\sdata-faults="([^"]*)"', m.group(0))
        if not c and not lay:
            continue
        who = who_of(m)
        for line in html.unescape(c.group(1)).split("\n") if c else []:
            if line.strip().startswith("warning: "):   # information: shown, never counted
                print(f"  warning: {who}: {file_lines(who, line.strip()[9:])}")
            elif line.strip():
                shown_checks += 1
                print(f"  check: {who}: {file_lines(who, line.strip())}")
        for line in html.unescape(lay.group(1)).split("\n") if lay else []:
            if line.strip():
                shown_checks += 1
                print(f"  check: {who}: {line.strip()}")
    if dom and not shown_checks:
        print("  check: run checks: none")
    return 0


# Commands that build or run the report read nothing from the design library; only these do.
ONLINE = {"convert-controls"}

# Commands taken out: pieces go in by hand now (an ordinary file copy and an edit). Each names the page with the steps.
REMOVED = {**dict.fromkeys(("add-section", "add-text", "show"), "add-a-section.md"),
           "swap": "change-a-section.md",
           **dict.fromkeys(("theme", "fonts", "card-frame", "masthead", "shell", "nav", "control", "add-control", "motion",
                            "update-library"), "change-the-look.md")}


def removed_line(argv) -> str:
    """The one line for a removed command typed by habit, or '' when the command is not one of them."""
    cmd = next((t for t in argv if not t.startswith("-")), "")
    if cmd not in REMOVED:
        return ""
    return (f"STOP: `{cmd}` was removed: do it by hand, as the reports skill's references/{REMOVED[cmd]} says. "
            "Nothing was written.")


def main(argv=None) -> int:
    said = removed_line(sys.argv[1:] if argv is None else list(argv))
    if said:
        print(said)
        return 2
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("what", nargs="*", help="nothing, analytic names, report, check, list, shot, data, inputs, dev or convert-controls")
    ap.add_argument("--set", action="append", default=[], metavar="name=value", help="a setting for the load (load.py SETTINGS)")
    ap.add_argument("--json", action="store_true", help="with data and inputs: JSON")
    ap.add_argument("--out", help="with data: write to this file instead of printing")
    ap.add_argument("--rows", action="append", help="with NAME: table rows to print (a number)")
    ap.add_argument("--library", help="with convert-controls (and a build missing its shared files): the design library")
    ap.add_argument("--dev", action="store_true", help="with shot: picture the dev page (labels and marks)")
    ap.add_argument("--no-picture", action="store_true", help="with shot: print the same lines, write no picture")
    ap.add_argument("--port", type=int, default=0, help="with dev: the port to serve on (default: a free one)")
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
        what = args.what
        if (ROOT / MAP_NAME).is_file():
            said = layout_mod().old_form()
            if said:
                print(f"STOP: {said}.")
                return 2
        rep = load_report()
        if what == ["convert"]:   # typed by habit: the oldest form is not converted by any tool now (see OLDEST)
            raise Stop(f"convert is not in this tool: {OLDEST}")
        need_map(rep)
        if what == ["convert-controls"]:
            return convert_controls_cmd(rep, args)
        if what == ["dev"]:
            SET_VALUES[:] = args.set
            return dev_serve(args.port)
        SET_VALUES[:] = args.set
        if what == ["inputs"]:
            return inputs_cmd(args.set, args.json)
        load_sections(rep)
        runner = Runner(rep, args.set)
        if what in (["list"], ["status"]):
            return inventory(rep, runner)
        if what[:1] == ["shot"]:
            return screenshot(rep, what[1:], args.dev, picture=not args.no_picture)
        if what[:1] == ["data"]:
            return export_data(runner, what[1:], args.json, args.out)
        if what == ["check"]:   # the wiring checks, then every check of the build, nothing written; exit 1 when something is to fix
            wired = wiring(rep, runner)
            if any(": warning:" not in w for w in wired):
                warns = wired + ["warning: the build's own checks run once the lines above are fixed"]
            else:
                try:
                    _, warns = build(rep, runner, write=False)
                except Stop as e:
                    warns = [str(e)]
                warns = wired + [w for w in warns if w not in wired]
            lines = [check_line(w) for w in warns if not isinstance(w, tuple)]
            fix = [ln for ln in lines if not ln.startswith("  warning:")]
            info = [ln for ln in lines if ln.startswith("  warning:")] + [
                f"  check this is supported: {w[1]}" for w in warns if isinstance(w, tuple)]
            if fix:
                print(f"{len(fix)} to fix:\n" + "\n".join(fix))
            if info:
                print(f"{len(info)} warning{'s' if len(info) != 1 else ''} (information, not counted):\n" + "\n".join(info))
            print(f"Check: {len(fix)} to fix." if fix else "Check: nothing to fix.")
            return 1 if fix else 0
        if what == ["report"]:
            out, warns = build(rep, runner)
            print(f"Report: {out}")
            fix = 0
            for w in warns:   # a ("supported", ...) pair: a word that needs evidence, listed after the rest
                if not isinstance(w, tuple):
                    line = check_line(w)
                    fix += not line.startswith("  warning:")
                    print(line)
            for w in warns:
                if isinstance(w, tuple):
                    print(f"  check this is supported: {w[1]}")
            return 1 if fix else 0   # as check: a check: line is a fault to fix (the page is still written); warnings never count
        names = what or list(rep.SECTION_IDS)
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
