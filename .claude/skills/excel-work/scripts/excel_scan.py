# Describe an Excel workbook's shape and logic as short markdown, without its data rows.
# Run: python excel_scan.py <workbook.xlsx|.xlsm> [--out scan.md]   or   --peek "Sheet!A1:F20"
# Reads: one workbook (cells via openpyxl read-only; charts, pivots, validation from the file's XML).
# Writes: markdown to the screen, or to --out. --peek prints one small range, formulas and values.
import argparse
import datetime as dt
import posixpath
import re
import sys
import time
import zipfile
from collections import Counter, defaultdict
import xml.etree.ElementTree as ET

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter, column_index_from_string, range_boundaries

NS_M = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
NS_R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
NS_C = "{http://schemas.openxmlformats.org/drawingml/2006/chart}"
NS_A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"

PREFIX = r"(?:'(?P<q>(?:[^']|'')+)'|(?P<s>(?:\[\d+\])?[A-Za-z_À-￿][\w.À-￿]*))!"
CELL = r"\$?[A-Z]{1,3}\$?\d+"
REF_RE = re.compile(r"(?<![\w.$'\]\[!])(?:" + PREFIX + r")?(?P<ref>" + CELL + r"(?::" + CELL +
                    r")?|\$?[A-Z]{1,3}:\$?[A-Z]{1,3}|\$?\d+:\$?\d+)(?![\w(!\]])")
STR_RE = re.compile(r'"(?:[^"]|"")*"')
NUM_RE = re.compile(r"(?<![\w.§$\]\[])(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?%?|\.\d+%?)(?![\w.(§\[])")
NAME_RE = re.compile(r"(?<![\w.$!'\\\[])([A-Za-z_\\][\w.]*)(?![\w(!])")
SQL_RE = re.compile(r"\b(select|from|where|join|group\s+by|order\s+by|insert|union|having)\b", re.I)
SOURCE_RE = re.compile(r"\b(source|sql|select|query|extract|pulled|refreshed|as of|warehouse)\b", re.I)
DATA_NAME_RE = re.compile(r"data|raw|claim|extract|member|month|enrol|export|dump|pull|detail|line|source|txn|trans|gl\b", re.I)
VIEW_NAME_RE = re.compile(r"summ|calc|input|assum|dash|report|pivot|output|exhibit|chart|control|overview", re.I)
INPUT_NAME_RE = re.compile(r"input|entry|manual|fill|submission", re.I)
# Function arguments that hold structural numbers (column index, match type, digits), not assumptions.
SKIP_ARGS = {"VLOOKUP": {2, 3}, "HLOOKUP": {2, 3}, "MATCH": {2}, "XMATCH": {2, 3}, "ROUND": {1},
             "ROUNDUP": {1}, "ROUNDDOWN": {1}, "LEFT": {1}, "RIGHT": {1}, "MID": {1, 2}, "SUBTOTAL": {0},
             "AGGREGATE": {0, 1}, "WEEKDAY": {1}, "WEEKNUM": {1}, "INDEX": {3}, "LARGE": {1}, "SMALL": {1},
             "TEXT": {1}, "FIND": {2}, "SEARCH": {2}}
PEEK_MAX_CELLS = 200
PEEK_MAX_DATA_ROWS = 5
TEXT_CAP = 4000


# ---------- small helpers ----------

def fmt(v, n=40):
    if isinstance(v, dt.datetime):
        return v.date().isoformat() if v.time() == dt.time(0) else v.isoformat(sep=" ")
    if isinstance(v, (dt.date, dt.time)):
        return v.isoformat()
    if isinstance(v, float):
        return f"{v:.6g}"
    if isinstance(v, str):
        s = v.replace("\n", " ").replace("|", "/")
        return '"' + (s[:n] + "..." if n and len(s) > n else s) + '"'
    return str(v)


def addr(r, c):
    return f"{get_column_letter(c)}{r}"


def rng(r1, c1, r2, c2):
    return addr(r1, c1) if (r1, c1) == (r2, c2) else f"{addr(r1, c1)}:{addr(r2, c2)}"


def qsheet(name):
    return f"'{name}'" if re.search(r"[^\w]", name) else name


def vtype(v, is_formula=False):
    if is_formula:
        return "formula"
    if isinstance(v, bool):
        return "bool"
    if isinstance(v, (int, float)):
        return "number"
    if isinstance(v, (dt.datetime, dt.date, dt.time)):
        return "date"
    return "text"


def header_like(v):
    return (isinstance(v, str) and not v.startswith("=")) or (
        isinstance(v, int) and not isinstance(v, bool) and 1900 <= v <= 2100)


def compress_nums(nums):
    nums = sorted(set(nums))
    out, start, prev = [], None, None
    for n in nums + [None]:
        if start is not None and n is not None and n == prev + 1:
            prev = n
            continue
        if start is not None:
            out.append(str(start) if start == prev else f"{start}-{prev}")
        start = prev = n
    return ", ".join(out)


def ref_sheet(m):
    if m.group("q"):
        return m.group("q").replace("''", "'")
    return m.group("s")


def bounds(ref):
    """(c1, r1, c2, r2) for a ref; None parts become 1 / huge."""
    c1, r1, c2, r2 = range_boundaries(ref)
    return (c1 or 1, r1 or 1, c2 or 16384, r2 or 1048576)


def where(cells):
    rows = [r for r, _ in cells]
    cols = [c for _, c in cells]
    r1, c1, r2, c2 = min(rows), min(cols), max(rows), max(cols)
    area = (r2 - r1 + 1) * (c2 - c1 + 1)
    if len(cells) == area:
        return f"{rng(r1, c1, r2, c2)} ({len(cells):,})" if len(cells) > 1 else addr(r1, c1)
    return f"{len(cells):,} cells within {rng(r1, c1, r2, c2)}"


# ---------- XML metadata (fast, no cell parsing) ----------

def read_rels(z, part):
    d, f = posixpath.split(part)
    path = posixpath.join(d, "_rels", f + ".rels")
    out = {}
    if path not in z.namelist():
        return out
    for rel in ET.fromstring(z.read(path)):
        tgt = rel.get("Target", "")
        if rel.get("TargetMode") != "External":
            tgt = tgt.lstrip("/") if tgt.startswith("/") else posixpath.normpath(posixpath.join(d, tgt))
        out[rel.get("Id")] = (rel.get("Type", "").rsplit("/", 1)[-1], tgt)
    return out


def attrs(b):
    return {k.decode().split(":")[-1]: v.decode("utf-8", "replace")
            for k, v in re.findall(rb'([\w:]+)="([^"]*)"', b)}


def chart_info(z, part):
    root = ET.fromstring(z.read(part))
    kind, title = "chart", ""
    plot = root.find(f".//{NS_C}plotArea")
    if plot is not None:
        kind = " + ".join(ch.tag.split("}")[-1] for ch in plot if ch.tag.endswith("Chart")) or kind
    t = root.find(f"{NS_C}chart/{NS_C}title")
    if t is not None:
        title = "".join(x.text or "" for x in t.iter(f"{NS_A}t"))
        if not title:
            f = t.find(f".//{NS_C}f")
            title = f"(from {f.text})" if f is not None else ""
    srcs = []
    for f in root.iter(f"{NS_C}f"):
        if f.text and f.text not in srcs:
            srcs.append(f.text)
    return kind, title or "(no title)", srcs


def workbook_meta(z):
    wbp = "xl/workbook.xml"
    root = ET.fromstring(z.read(wbp))
    rels = read_rels(z, wbp)
    sheets = []
    for s in root.iter(f"{NS_M}sheet"):
        typ, path = rels.get(s.get(f"{NS_R}id"), ("", ""))
        sheets.append({"name": s.get("name"), "state": s.get("state", "visible"), "path": path,
                       "chartsheet": typ == "chartsheet"})
    names = []
    for dn in root.iter(f"{NS_M}definedName"):
        local = dn.get("localSheetId")
        scope = sheets[int(local)]["name"] if local is not None and int(local) < len(sheets) else "workbook"
        names.append({"name": dn.get("name"), "text": dn.text or "", "scope": scope,
                      "hidden": dn.get("hidden") in ("1", "true")})
    ext = []
    for typ, path in rels.values():
        if typ == "externalLink" and path in z.namelist():
            ext.extend(tgt for _, tgt in read_rels(z, path).values())
    return sheets, names, ext


def sheet_meta(z, sh):
    meta = {"tab": "none", "hidden_rows": [], "hidden_cols": [], "dv": [], "tables": [], "charts": [],
            "pivots": [], "merges": []}
    if not sh["path"] or sh["path"] not in z.namelist():
        return meta
    raw = z.read(sh["path"])
    m = re.search(rb"<(?:\w+:)?tabColor ([^>]*?)/?>", raw)
    if m:
        a = attrs(m.group(1))
        meta["tab"] = ("#" + a["rgb"][-6:]) if "rgb" in a else (
            f"theme {a['theme']}" if "theme" in a else f"indexed {a.get('indexed', '?')}")
    for m in re.finditer(rb'<(?:\w+:)?row [^>]*?hidden="(?:1|true)"[^>]*>', raw):
        r = re.search(rb'\br="(\d+)"', m.group(0))
        if r:
            meta["hidden_rows"].append(int(r.group(1)))
    for m in re.finditer(rb"<(?:\w+:)?col ([^>]*?)/?>", raw):
        a = attrs(m.group(1))
        if a.get("hidden") in ("1", "true"):
            meta["hidden_cols"].extend(range(int(a["min"]), int(a["max"]) + 1))
    for m in re.finditer(rb'<(?:\w+:)?mergeCell ref="([^"]+)"', raw):
        meta["merges"].append(bounds(m.group(1).decode()))
    for m in re.finditer(rb"<(?:\w+:)?dataValidation\b([^>]*)>(.*?)</(?:\w+:)?dataValidation>", raw, re.S):
        a = attrs(m.group(1))
        f1 = re.search(rb"<(?:\w+:)?formula1>(?:<(?:\w+:)?f>)?(.*?)<", m.group(2), re.S)
        sq = a.get("sqref") or (re.search(rb"<(?:\w+:)?sqref>(.*?)<", m.group(2)) or [b"", b""])[1]
        if isinstance(sq, bytes):
            sq = sq.decode()
        meta["dv"].append({"range": sq, "type": a.get("type", "any"),
                           "rule": f1.group(1).decode("utf-8", "replace") if f1 else ""})
    for typ, path in read_rels(z, sh["path"]).values():
        if path not in z.namelist():
            continue
        if typ == "table":
            t = ET.fromstring(z.read(path))
            meta["tables"].append((t.get("displayName") or t.get("name"), t.get("ref")))
        elif typ == "drawing":
            for t2, cp in read_rels(z, path).values():
                if t2 == "chart" and cp in z.namelist():
                    meta["charts"].append(chart_info(z, cp))
        elif typ == "pivotTable":
            p = ET.fromstring(z.read(path))
            loc = p.find(f"{NS_M}location")
            src = "?"
            for t2, cp in read_rels(z, path).values():
                if t2 == "pivotCacheDefinition" and cp in z.namelist():
                    ws = ET.fromstring(z.read(cp)).find(f".//{NS_M}worksheetSource")
                    src = (ws.get("name") or f"{ws.get('sheet', '')}!{ws.get('ref', '')}") if ws is not None \
                        else "external or OLAP source"
            meta["pivots"].append((p.get("name"), loc.get("ref") if loc is not None else "?", src))
    return meta


# ---------- one pass over a sheet's cells ----------

def pass_sheet(ws, fill_rows=300):
    cells, formulas, fills = {}, {}, {}
    if hasattr(ws, "reset_dimensions"):
        ws.reset_dimensions()
    for row in ws.iter_rows():
        for cell in row:
            v = cell.value
            if v is None or v == "":
                continue
            key = (cell.row, cell.column)
            if cell.data_type == "f":
                t = v if isinstance(v, str) else (getattr(v, "text", None) or str(v))
                t = t if t.startswith("=") else "=" + t
                formulas[key] = t
                cells[key] = t
            else:
                cells[key] = v
                if cell.row <= fill_rows:
                    try:
                        f = cell.fill
                        if f is not None and f.patternType == "solid":
                            col = f.fgColor
                            fills[key] = ("#" + col.rgb[-6:]) if col.type == "rgb" and isinstance(col.rgb, str) \
                                else f"theme {col.theme}"
                    except (AttributeError, IndexError, KeyError):
                        pass
    return cells, formulas, fills


def find_blocks(cells):
    """Connected groups of filled cells (touching, diagonals included), via row runs."""
    by_row = defaultdict(list)
    for r, c in cells:
        by_row[r].append(c)
    parent, runs, prev_runs, prev_r = [], [], [], None

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for r in sorted(by_row):
        cols = sorted(by_row[r])
        cur, start, last = [], cols[0], cols[0]
        for c in cols[1:] + [None]:
            if c is not None and c == last + 1:
                last = c
                continue
            runs.append((r, start, last, last - start + 1))
            parent.append(len(runs) - 1)
            cur.append(len(runs) - 1)
            if c is not None:
                start = last = c
        if prev_r == r - 1:
            for i in cur:
                for j in prev_runs:
                    if runs[i][1] <= runs[j][2] + 1 and runs[j][1] <= runs[i][2] + 1:
                        a, b = find(i), find(j)
                        if a != b:
                            parent[a] = b
        prev_runs, prev_r = cur, r
    comp = {}
    for i, (r, c1, c2, n) in enumerate(runs):
        b = comp.setdefault(find(i), [r, c1, r, c2, 0])
        b[0], b[1], b[2], b[3] = min(b[0], r), min(b[1], c1), max(b[2], r), max(b[3], c2)
        b[4] += n
    return sorted(comp.values(), key=lambda b: (-b[4], b[0], b[1]))


def merge_at(merges, r, c):
    for (c1, r1, c2, r2) in merges:
        if r1 <= r <= r2 and c1 <= c <= c2:
            return (c1, r1, c2, r2)
    return None


def find_header(cells, block, merges):
    """Header rows (first, last) of a block: a mostly filled row of labels, maybe two rows if merged."""
    r1, c1, r2, c2, _ = block
    width = c2 - c1 + 1

    def row_ok(r):
        filled = [cells[(r, c)] for c in range(c1, c2 + 1) if (r, c) in cells]
        ok = len(filled) >= max(1, width * 0.5) and sum(map(header_like, filled)) >= 0.9 * len(filled)
        return ok, len(filled)

    for r in range(r1, min(r2, r1 + 10)):
        ok, n = row_ok(r)
        if not ok:
            continue
        merged = any(m[1] <= r <= m[3] and m[0] <= c2 and m[2] >= c1 for m in merges)
        if r + 1 < r2 and (merged or n < width):
            ok2, _ = row_ok(r + 1)
            if ok2:
                return (r, r + 1)
        return (r, r)
    return None


def col_name(cells, merges, hdr, c):
    if not hdr:
        return None
    parts = []
    for r in range(hdr[0], hdr[1] + 1):
        v = cells.get((r, c))
        if v is None:
            m = merge_at(merges, r, c)
            if m:
                v = cells.get((m[1], m[0]))
        if v is not None and str(v) not in parts:
            parts.append(str(v))
    return " / ".join(parts) if parts else None


def rel_key(formula, r0, c0):
    def conv(m):
        sh = ref_sheet(m)
        parts = []
        for p in m.group("ref").split(":"):
            mm = re.match(r"(\$?)([A-Z]{1,3})?(\$?)(\d+)?$", p)
            s = ""
            if mm.group(2):
                ci = column_index_from_string(mm.group(2))
                s += f"C{ci}" if mm.group(1) else f"C[{ci - c0}]"
            if mm.group(4):
                ri = int(mm.group(4))
                s += f"R{ri}" if mm.group(3) else f"R[{ri - r0}]"
            parts.append(s)
        return ((sh + "!") if sh else "") + ":".join(parts)

    out, last = [], 0
    for m in STR_RE.finditer(formula):
        out.append(REF_RE.sub(conv, formula[last:m.start()]))
        out.append(m.group(0))
        last = m.end()
    out.append(REF_RE.sub(conv, formula[last:]))
    return "".join(out)


def formula_refs(formula, own_sheet, names):
    """(list of (sheet, ref, is_single_cell, external), names or tables used)."""
    refs, used = [], []
    bare = STR_RE.sub('""', formula)
    for m in REF_RE.finditer(bare):
        sh = ref_sheet(m) or own_sheet
        refs.append((sh, m.group("ref").replace("$", ""), ":" not in m.group("ref"), sh.startswith("[")))
    if names:
        for m in NAME_RE.finditer(REF_RE.sub("§", bare)):
            if m.group(1).lower() in names:
                used.append(m.group(1).lower())
    return refs, used


def enclosing_call(text, pos):
    depth, arg = 0, 0
    for i in range(pos - 1, -1, -1):
        ch = text[i]
        if ch == ")":
            depth += 1
        elif ch == "(":
            if depth == 0:
                m = re.search(r"([A-Za-z_][\w.]*)$", text[:i])
                return (m.group(1).upper() if m else "", arg)
            depth -= 1
        elif ch == "," and depth == 0:
            arg += 1
    return ("", 0)


def typed_numbers(formula):
    bare = REF_RE.sub("§", STR_RE.sub('""', formula))
    out = []
    for m in NUM_RE.finditer(bare):
        s = m.group(1)
        try:
            v = float(s.rstrip("%"))
        except ValueError:
            continue
        if not s.endswith("%") and v in (0.0, 1.0):
            continue
        fn, arg = enclosing_call(bare, m.start())
        if arg in SKIP_ARGS.get(fn.split(".")[-1], ()):
            continue
        out.append(s)
    return out


def column_stats(cells, formulas, c, first, last):
    st = {"col": c, "types": Counter(), "blank": 0, "ex": None, "first": None, "last": None,
          "distinct": set(), "lo": {}, "hi": {}}
    for r in range(first, last + 1):
        v = cells.get((r, c))
        if v is None:
            st["blank"] += 1
            continue
        t = vtype(v, (r, c) in formulas)
        st["types"][t] += 1
        if st["ex"] is None:
            st["ex"] = ((r, c), v)
        if t == "formula":
            continue
        if st["first"] is None:
            st["first"] = v
        st["last"] = v
        st["distinct"].add(v)
        if t not in st["lo"] or v < st["lo"][t]:
            st["lo"][t] = v
        if t not in st["hi"] or v > st["hi"][t]:
            st["hi"][t] = v
    st["n_distinct"] = len(st["distinct"])
    st["values"] = sorted(st["distinct"], key=lambda x: (str(type(x)), x)) if st["n_distinct"] <= 15 else None
    del st["distinct"]
    return st


def analyse_sheet(name, cells, formulas, names, merges):
    s = {"name": name, "n": len(cells), "nf": len(formulas), "nt": len(cells) - len(formulas),
         "fcells": set(formulas), "main_rows": 0, "cross_formulas": 0, "blocks": [], "bbox": None,
         "rows": 0, "cols": 0, "header": None, "columns": [], "patterns": [], "reads": Counter(),
         "refs": [], "nums": [], "block_headers": {}, "body_first": None}
    if not cells:
        return s
    rows = [r for r, _ in cells]
    colsx = [c for _, c in cells]
    s["bbox"] = (min(rows), min(colsx), max(rows), max(colsx))
    s["rows"] = s["bbox"][2] - s["bbox"][0] + 1
    s["cols"] = s["bbox"][3] - s["bbox"][1] + 1
    s["blocks"] = find_blocks(cells)
    for i, b in enumerate(s["blocks"]):
        if b[2] > b[0] and (b[3] > b[1] or i == 0):
            h = find_header(cells, b, merges)
            if h:
                s["block_headers"][i] = h
    main = s["blocks"][0]
    hdr = s["block_headers"].get(0)
    s["header"] = hdr
    first = hdr[1] + 1 if hdr else main[0]
    s["body_first"] = first
    s["main_rows"] = main[2] - first + 1
    for c in range(main[1], main[3] + 1):
        st = column_stats(cells, formulas, c, first, main[2])
        st["name"] = col_name(cells, merges, hdr, c)
        s["columns"].append(st)
    groups, reads, refs_all, nums = {}, Counter(), [], []
    for (r, c), f in formulas.items():
        g = groups.setdefault(rel_key(f, r, c), {"rep": f, "at": (r, c), "cells": []})
        g["cells"].append((r, c))
        refs, used = formula_refs(f, name, names)
        refs_all.append(((r, c), refs, used))
        for sh in {x[0] for x in refs if x[0] != name}:
            reads[sh] += 1
    for g in groups.values():
        found = typed_numbers(g["rep"])
        if found:
            nums.append((g, found))
    s["patterns"] = sorted(groups.values(), key=lambda g: (-len(g["cells"]), g["at"][1], g["at"][0]))
    s["reads"], s["refs"], s["nums"] = reads, refs_all, nums
    s["cross_formulas"] = sum(1 for _, refs, _ in refs_all if any(x[0] != name for x in refs))
    return s


# ---------- kinds ----------

def data_score(s, idx, nsheets, read_by):
    """Score how much a sheet looks like a data tab; return (score, reasons)."""
    pts, why = 0, []
    if s["n"] == 0:
        return -9, []
    if s["main_rows"] >= 50 and s["header"]:
        pts += 2
        why.append(f"{s['main_rows']:,} rows under one header")
    elif s["main_rows"] >= 50:
        pts += 1
        why.append(f"{s['main_rows']:,} rows, no clear header")
    cols = [c for c in s["columns"] if sum(c["types"].values())]
    if cols and s["main_rows"] >= 50 and all(
            c["types"].most_common(1)[0][1] >= 0.9 * sum(c["types"].values()) for c in cols):
        pts += 1
        why.append("each column one type")
    share = s["nf"] / s["n"]
    uniform = all(len(g["cells"]) >= s["main_rows"] * 0.9 for g in s["patterns"]) if s["patterns"] else True
    lookup_only = False
    if s["nf"] == 0:
        pts += 1
        why.append("no formulas")
    elif share < 0.25 and uniform:
        pts += 1
        lookup_only = True
        why.append(f"{len(s['patterns'])} formula column(s) filled down ({share:.0%} of cells)")
    elif share >= 0.5:
        pts -= 2
        why.append(f"{share:.0%} of cells are formulas")
    if s["nf"] and s["cross_formulas"] > max(5, 0.1 * s["nf"]):
        if lookup_only:
            why.append(f"those look up {', '.join(sorted(s['reads']))}")
        else:
            pts -= 2
            why.append(f"reads {', '.join(sorted(s['reads']))}")
    elif s["nf"]:
        why.append("reads no other sheet")
    if read_by:
        pts += 1
        why.append(f"read by {', '.join(sorted(read_by))}")
    if DATA_NAME_RE.search(s["name"]):
        pts += 1
        why.append("name sounds like data")
    elif VIEW_NAME_RE.search(s["name"]):
        pts -= 1
    if nsheets > 2 and idx >= nsheets / 2:
        pts += 1
        why.append("near the end of the tabs")
    return pts, why


def guess_kind(s, meta, idx, nsheets, use):
    """use: read_by (set), single (count of single-cell reads from other sheets), ranges (count), dv (set)."""
    if s.get("chartsheet"):
        return "view", "chart sheet"
    if s["n"] == 0:
        return "empty", "no filled cells"
    score, why = data_score(s, idx, nsheets, use["read_by"])
    share = s["nf"] / s["n"]
    if score >= 4 and s["main_rows"] >= 50:
        return "data", "; ".join(why)
    rd = f", reading {', '.join(sorted(s['reads']))}" if s["reads"] else ""
    if share >= 0.3 and s["main_rows"] > 40:
        return "calculation", f"{share:.0%} of cells are formulas over {s['main_rows']} rows{rd}"
    if share >= 0.2 and use["formula_read_by"]:
        return "calculation", (f"{s['nf']} formulas{rd}; its formula results are read by "
                               f"{', '.join(sorted(use['formula_read_by']))}")
    if meta["charts"] or meta["pivots"] or (share >= 0.2 and s["reads"]):
        bits = [f"{s['nf']} formulas{rd}"]
        if meta["charts"]:
            bits.append(f"{len(meta['charts'])} chart(s)")
        if meta["pivots"]:
            bits.append(f"{len(meta['pivots'])} pivot(s)")
        return "view", f"small sheet ({s['rows']} rows), read by no other sheet; " + ", ".join(bits)
    hdr_rows = set(range(s["header"][0], s["header"][1] + 1)) if s["header"] else set()
    shaded = [k for k in s.get("fills", {}) if k[0] not in hdr_rows]
    by = f"; read by {', '.join(sorted(use['read_by']))}" if use["read_by"] else ""
    if share < 0.2 and (meta["dv"] or len(shaded) >= 3 or INPUT_NAME_RE.search(s["name"])):
        bits = []
        if meta["dv"]:
            bits.append(f"drop-down cells {', '.join(d['range'] for d in meta['dv'])}")
        if len(shaded) >= 3:
            colours = Counter(s["fills"][k] for k in shaded).most_common(1)[0][0]
            bits.append(f"{len(shaded)} typed cells shaded {colours}")
        if INPUT_NAME_RE.search(s["name"]) and not bits:
            bits.append("name says input")
        return "input", ", ".join(bits) + f", {'no' if not s['nf'] else 'few'} formulas" + by
    if s["nf"] == 0 and s["rows"] <= 200 and s["cols"] <= 3 and (use["dv"] or (use["ranges"] and not use["single"])):
        bits = []
        if use["dv"]:
            bits.append(f"read by drop-downs on {', '.join(sorted(use['dv']))}")
        if use["ranges"]:
            bits.append(f"looked up as a range by {', '.join(sorted(use['read_by']))}")
        return "list", f"{s['rows']} rows x {s['cols']} columns, no formulas; " + "; ".join(bits)
    if share < 0.2 and use["single"]:
        return "assumptions", f"typed values read cell by cell by {use['single']} formulas on other sheets"
    if s["nf"] == 0:
        return "data", f"{s['rows']} rows, no formulas: a short table{by}"
    return "calculation", f"{share:.0%} of cells are formulas{rd}"


# ---------- scan ----------

def col_type(c):
    tot = sum(c["types"].values())
    if not tot:
        return "empty"
    top, n = c["types"].most_common(1)[0]
    return top if n >= 0.95 * tot else "mixed: " + ", ".join(
        f"{k} {v / tot:.0%}" for k, v in c["types"].most_common(3))


def dominant(c):
    t = [k for k, _ in c["types"].most_common() if k != "formula"]
    return t[0] if t else None


def block_cells(cells, b):
    return [(r, c) for r in range(b[0], b[2] + 1) for c in range(b[1], b[3] + 1) if (r, c) in cells]


def scan(path):
    t0 = time.time()
    z = zipfile.ZipFile(path)
    sheets, names, ext = workbook_meta(z)
    metas = {sh["name"]: sheet_meta(z, sh) for sh in sheets}
    single_names, range_names = {}, {}
    for n in names:
        if n["name"].startswith("_xlnm"):
            continue
        m = REF_RE.fullmatch(n["text"].lstrip("="))
        if m and ref_sheet(m):
            tgt = (ref_sheet(m), m.group("ref").replace("$", ""))
            (single_names if ":" not in m.group("ref") else range_names)[n["name"].lower()] = tgt
    for sh, m in metas.items():
        for tname, tref in m["tables"]:
            range_names[tname.lower()] = (sh, tref)
    lookup_names = set(single_names) | set(range_names)

    wb = load_workbook(path, read_only=True, data_only=False, keep_links=False)
    wbv = load_workbook(path, read_only=True, data_only=True, keep_links=False)
    info, keep = {}, {}
    any_formula, any_cache = False, False
    for sh in sheets:
        nm = sh["name"]
        if sh["chartsheet"]:
            info[nm] = analyse_sheet(nm, {}, {}, set(), [])
            info[nm].update(chartsheet=True, stray=[], fills={}, source_note=False)
            continue
        cells, formulas, fills = pass_sheet(wb[nm])
        s = analyse_sheet(nm, cells, formulas, lookup_names, metas[nm]["merges"])
        s["fills"] = fills
        top = (s["header"][1] if s["header"] else 1) + 3
        cached = {}
        for row in wbv[nm].iter_rows(max_row=top):
            for cell in row:
                if cell.value is not None and hasattr(cell, "row"):
                    cached[(cell.row, cell.column)] = cell.value
        s["cached"] = cached
        if formulas:
            any_formula = True
            any_cache = any_cache or any(k in cached for k in formulas)
        stray = []
        for i, b in enumerate(s["blocks"][1:], 1):
            bc = block_cells(cells, b)
            texts = [str(cells[k]) for k in bc if k not in formulas and isinstance(cells[k], str)]
            joined = "\n".join(t.strip() for t in texts)
            is_sql = len(set(x.lower().split()[0] for x in SQL_RE.findall(joined))) >= 2
            if (b[4] <= 40 and i not in s["block_headers"]) or is_sql:
                stray.append({"block": b, "cells": [(k, cells[k]) for k in bc], "sql": is_sql, "joined": joined})
        s["stray"] = stray
        hr = s["header"][0] if s["header"] else (s["blocks"][0][0] if s["blocks"] else 1)
        above = [v for (r, c), v in cells.items() if r < hr and isinstance(v, str)]
        s["source_note"] = any(st["sql"] or SOURCE_RE.search(st["joined"]) for st in stray) or any(
            SOURCE_RE.search(v) for v in above)
        info[nm] = s
        keep[nm] = cells if len(cells) < 50000 else {k: v for k, v in cells.items() if k[0] <= 50}
    wb.close()
    wbv.close()

    # ---- cross-sheet use ----
    deps, read_by = Counter(), defaultdict(Counter)
    readers = defaultdict(set)
    single_in, range_in = Counter(), Counter()
    cols_read = defaultdict(set)
    formula_read_by = defaultdict(set)
    fspan = {}
    for name, s in info.items():
        span = {}
        for r, c in s["fcells"]:
            lo, hi = span.get(c, (r, r))
            span[c] = (min(lo, r), max(hi, r))
        fspan[name] = span
    ext_formulas = 0
    for name, s in info.items():
        for (r, c), refs, used in s["refs"]:
            seen = set()
            targets = [(sh, ref, single) for sh, ref, single, e in refs if not e]
            ext_formulas += sum(1 for x in refs if x[3])
            for n in used:
                if n in single_names:
                    targets.append((*single_names[n], True))
                elif n in range_names:
                    targets.append((*range_names[n], False))
            for sh, ref, single in targets:
                if sh != name:
                    if sh not in seen:
                        deps[(name, sh)] += 1
                        read_by[sh][name] += 1
                        seen.add(sh)
                    (single_in if single else range_in)[sh] += 1
                if single:
                    readers[(sh, ref)].add((name, r, c))
                try:
                    c1, r1, c2, r2 = bounds(ref)
                except ValueError:
                    continue
                cols_read[sh].update(range(c1, c2 + 1) if c2 - c1 < 1000 else {-1})
                if sh != name and name not in formula_read_by[sh]:
                    span = fspan.get(sh, {})
                    if any(c in span and span[c][0] <= r2 and span[c][1] >= r1
                           for c in range(c1, min(c2, c1 + 300) + 1)):
                        formula_read_by[sh].add(name)
    dv_targets = defaultdict(set)
    for name, m in metas.items():
        for d in m["dv"]:
            for mm in REF_RE.finditer(d["rule"]):
                if ref_sheet(mm) and ref_sheet(mm) != name:
                    dv_targets[ref_sheet(mm)].add(name)

    kinds = {}
    for i, sh in enumerate(sheets):
        nm = sh["name"]
        use = {"read_by": {k for k in read_by[nm] if k != nm}, "single": single_in[nm], "ranges": range_in[nm],
               "dv": dv_targets[nm], "formula_read_by": formula_read_by[nm]}
        kinds[nm] = guess_kind(info[nm], metas[nm], i, len(sheets), use)

    # ---- typed numbers that formulas read: assumptions, header values, table columns ----
    cands, header_vals, table_cols = [], [], defaultdict(lambda: [0, set(), []])
    for (sh, ref), who in readers.items():
        if sh not in keep or kinds.get(sh, ("",))[0] == "data":
            continue
        try:
            c0, r0, _, _ = range_boundaries(ref)
        except ValueError:
            continue
        cells = keep[sh]
        v = cells.get((r0, c0))
        if isinstance(v, bool) or not isinstance(v, (int, float)) or (r0, c0) in info[sh]["fcells"]:
            continue
        by = Counter(w[0] for w in who)
        s = info[sh]
        place = None
        for bi, b in enumerate(s["blocks"]):
            if b[0] <= r0 <= b[2] and b[1] <= c0 <= b[3]:
                place = (bi, b)
                break
        hdr = s["block_headers"].get(place[0]) if place else None
        if hdr and hdr[0] <= r0 <= hdr[1]:
            header_vals.append((len(who), sh, ref, v, by))
            continue
        colname = col_name(cells, metas[sh]["merges"], hdr, c0) if hdr else None
        if hdr and colname and place[1][2] - hdr[1] >= 3:
            key = (sh, place[0], c0)
            tc = table_cols[key]
            tc[0] += 1
            tc[1].update(who)
            tc[2] = [hdr, place[1], colname]
            continue
        label = None
        for cc in range(c0 - 1, max(0, c0 - 6), -1):
            lv = cells.get((r0, cc))
            if isinstance(lv, str) and not lv.startswith("="):
                label = lv
                break
            if lv is not None and not isinstance(lv, str):
                continue
        if label is None:
            for rr in range(r0 - 1, max(0, r0 - 6), -1):
                lv = cells.get((rr, c0))
                if isinstance(lv, str) and not lv.startswith("="):
                    label = lv
                    break
        cands.append((len(who), sh, ref, v, label, by))
    cands.sort(key=lambda x: (-x[0], x[1], x[2]))
    header_vals.sort(key=lambda x: (x[1], x[2]))

    # ---------- write markdown ----------
    L = []
    nform = sum(s["nf"] for s in info.values())
    hidden = [sh["name"] for sh in sheets if sh["state"] != "visible"]
    L += [f"# Workbook scan: {path.replace(chr(92), '/').rsplit('/', 1)[-1]}", "",
          f"{len(sheets)} sheets ({len(hidden)} hidden), {nform:,} formulas. No data rows shown. "
          "Not read: comments, macros; cell colours only as shading on the first 300 rows."]
    if any_formula and not any_cache:
        L.append("Formula results: none are saved in this file (never recalculated in Excel since it was "
                 "written), so formulas below are shown without values.")
    L += ["", "## Sheets, in tab order", "",
          "| # | Sheet | Tab | Hidden | Used range | Rows x cols | Formulas | Typed | Kind | Why |",
          "|---|---|---|---|---|---|---|---|---|---|"]
    for i, sh in enumerate(sheets, 1):
        s, m = info[sh["name"]], metas[sh["name"]]
        ur = rng(*s["bbox"]) if s["bbox"] else "-"
        hid = "no" if sh["state"] == "visible" else sh["state"]
        k, why = kinds[sh["name"]]
        L.append(f"| {i} | {sh['name']} | {m['tab']} | {hid} | {ur} | {s['rows']:,} x {s['cols']} | "
                 f"{s['nf']:,} | {s['nt']:,} | {k} | {why} |")

    for sh in sheets:
        nm = sh["name"]
        s, m = info[nm], metas[nm]
        if not s["n"]:
            continue
        kind = kinds[nm][0]
        main = s["blocks"][0]
        hdr = s["header"]
        hdr_txt = (f"header row {hdr[0]}" if hdr and hdr[0] == hdr[1] else
                   f"header rows {hdr[0]}-{hdr[1]}" if hdr else "no header row found")
        L += ["", f"## {nm} ({kind})"]
        if kind == "list":
            c = s["columns"][0] if len(s["columns"]) == 1 else None
            vals = [keep[nm].get((r, main[1])) for r in range(main[0], main[2] + 1)] if c else None
            if vals and len(vals) <= 15:
                L.append(f"- List {rng(*main[:4])}, {len(vals)} values (first may be a header): "
                         + ", ".join(fmt(v) for v in vals))
            else:
                L.append(f"- List {rng(*main[:4])}, {hdr_txt}, {s['main_rows']} rows")
                for c in s["columns"][:10]:
                    vv = f": {', '.join(fmt(v, 25) for v in c['values'])}" if c["values"] else \
                        f", {c['n_distinct']} distinct, {fmt(c['first'])} to {fmt(c['last'])}"
                    L.append(f"  - {get_column_letter(c['col'])} {fmt(c['name'])}{vv}")
            continue
        stray_txt = "; ".join(f"{rng(*st['block'][:4])}{' (SQL)' if st['sql'] else ''}" for st in s["stray"][:8])
        other = [b for j, b in enumerate(s["blocks"][1:], 1) if not any(st["block"] is b for st in s["stray"])]
        if kind == "data":
            L.append(f"- Table: {rng(*main[:4])} ({hdr_txt}, {s['main_rows']:,} rows). "
                     f"Stray: {stray_txt or 'none'}."
                     + (f" Other blocks: {'; '.join(rng(*b[:4]) for b in other[:6])}." if other else ""))
        else:
            L.append(f"- Main block {rng(*main[:4])}, {hdr_txt}, {s['main_rows']:,} rows below it")
        fc = s["fcells"]
        for c in s["columns"][:30]:
            nmc = fmt(c["name"]) if c["name"] is not None else "(no name)"
            letter = get_column_letter(c["col"])
            nonblank = sum(c["types"].values())
            if c["ex"] is None:
                L.append(f"  - {letter} {nmc}: empty")
                continue
            (er, ec), ev = c["ex"]
            if (er, ec) in fc:
                cv = s["cached"].get((er, ec))
                desc = f"formula `{ev[:90]}`" + (f" -> {fmt(cv)}" if cv is not None else "")
                if c["types"]["formula"] < nonblank:
                    desc += f" ({col_type(c)})"
            else:
                desc = col_type(c)
            if kind == "data":
                stats = f"{nonblank:,} filled"
                if dominant(c):
                    t = dominant(c)
                    stats += f", {c['n_distinct']:,} distinct"
                    if c["values"] and len(c["values"]) <= 8 and t == "text":
                        stats += ": " + ", ".join(fmt(v, 25) for v in c["values"])
                    else:
                        stats += f", {fmt(c['lo'][t])} to {fmt(c['hi'][t])}"
                L.append(f"  - {letter} {nmc}: {desc}; {stats}")
            else:
                blank = f" ({c['blank']:,} blank)" if c["blank"] else ""
                ex = "" if (er, ec) in fc else f"; e.g. {fmt(ev)}"
                L.append(f"  - {letter} {nmc}: {desc}{blank}{ex}")
        if len(s["columns"]) > 30:
            L.append(f"  - ... {len(s['columns']) - 30} more columns")
        if kind == "data":
            read = cols_read.get(nm, set())
            if -1 not in read:
                unread = [f"{get_column_letter(c['col'])} {fmt(c['name'], 25)}" for c in s["columns"]
                          if c["col"] not in read]
                L.append("- Columns no formula reads: " + (", ".join(unread) or "none")
                         + (" (INDIRECT/OFFSET reads are not traced)" if unread else ""))
        if kind == "calculation":
            read = cols_read.get(nm, set())
            keys = [c for c in s["columns"] if c["col"] in read and dominant(c) in ("text", "date")
                    and not c["types"]["formula"]]
            for c in keys[:6]:
                vals = (": " + ", ".join(fmt(v, 25) for v in c["values"])) if c["values"] else ""
                L.append(f"- Key column {get_column_letter(c['col'])} {fmt(c['name'])}: {c['n_distinct']} distinct, "
                         f"first {fmt(c['first'])}, last {fmt(c['last'])}{vals}")
        if kind != "data" and len(s["blocks"]) > 1:
            bl = []
            for j, b in enumerate(s["blocks"][:10]):
                h = s["block_headers"].get(j)
                ht = f", header row {h[0]}" + (f"-{h[1]}" if h and h[1] != h[0] else "") if h else ""
                bl.append(f"{rng(*b[:4])} ({b[4]:,} cells{', main' if j == 0 else ''}{ht})")
            more = f"; +{len(s['blocks']) - 10} more" if len(s["blocks"]) > 10 else ""
            L.append(f"- Blocks: {'; '.join(bl)}{more}")
        if m["merges"]:
            L.append("- Merged cells: " + ", ".join(rng(r1, c1, r2, c2) for c1, r1, c2, r2 in m["merges"][:10])
                     + (f", +{len(m['merges']) - 10} more" if len(m["merges"]) > 10 else ""))
        hdr_rows = set(range(hdr[0], hdr[1] + 1)) if hdr else set()
        shaded = Counter(v for k, v in s["fills"].items() if k[0] not in hdr_rows)
        if shaded and kind != "data":
            col, n = shaded.most_common(1)[0]
            cellsx = [k for k, v in s["fills"].items() if v == col and k[0] not in hdr_rows]
            L.append(f"- Shaded typed cells: {n} in {col} ({where(cellsx)})"
                     + (f"; other shades: {', '.join(f'{k} {v}' for k, v in shaded.most_common()[1:4])}"
                        if len(shaded) > 1 else ""))
        if s["stray"]:
            L.append("- Cells outside the main block (text in full):")
            for st in s["stray"][:8]:
                b = st["block"]
                if st["sql"]:
                    L.append(f"  - {rng(*b[:4])} SQL, {len(st['cells'])} cells:")
                    L.append("```sql")
                    L.extend(st["joined"][:TEXT_CAP].splitlines())
                    L.append("```")
                    continue
                used = 0
                for (r, c), v in st["cells"][:12]:
                    t = fmt(v, 0) if not isinstance(v, str) else fmt(v[:max(0, TEXT_CAP - used)], 0)
                    used += len(str(v))
                    L.append(f"  - {addr(r, c)}: {t}")
                    if used >= TEXT_CAP:
                        break
                if len(st["cells"]) > 12:
                    L.append(f"  - ... {len(st['cells']) - 12} more cells in {rng(*b[:4])}")
            if len(s["stray"]) > 8:
                L.append(f"  - ... {len(s['stray']) - 8} more small blocks")
        if s["patterns"]:
            L.append(f"- Formulas: {s['nf']:,} cells, {len(s['patterns'])} patterns")
            for g in s["patterns"][:12]:
                L.append(f"  - {where(g['cells'])}: `{g['rep'][:140]}`")
            if len(s["patterns"]) > 12:
                rest = s["patterns"][12:]
                L.append(f"  - ... {len(rest)} more patterns covering {sum(len(g['cells']) for g in rest):,} cells")

    L += ["", "## Numbers typed inside formulas", "",
          "0 and 1 skipped, and structural arguments (lookup column index, match type, rounding digits)."]
    any_num = False
    for sh in sheets:
        for g, found in info[sh["name"]]["nums"]:
            any_num = True
            L.append(f"- {qsheet(sh['name'])}!{where(g['cells'])}: `{g['rep'][:140]}` -> {', '.join(found)}")
    if not any_num:
        L.append("- none")

    L += ["", "## Typed numbers that formulas read", "", "Assumption candidates (label from the cell's row, "
          "else its column):"]
    for n, sh, ref, v, label, by in cands[:20]:
        lab = f" ({fmt(label)})" if label else " (no label)"
        L.append(f"- {qsheet(sh)}!{ref} = {fmt(v)}{lab}: read by {n} formulas "
                 f"({', '.join(f'{k} {c}' for k, c in by.most_common())})")
    if len(cands) > 20:
        L.append(f"- ... {len(cands) - 20} more")
    if not cands:
        L.append("- none")
    if header_vals:
        L.append("Header values read by formulas (a table header used as a key, such as a year):")
        for n, sh, ref, v, by in header_vals[:10]:
            L.append(f"- {qsheet(sh)}!{ref} = {fmt(v)}: read by {n} formulas "
                     f"({', '.join(f'{k} {c}' for k, c in by.most_common())})")
    if table_cols:
        L.append("Typed table columns that formulas read cell by cell (table inputs, not assumptions):")
        for (sh, bi, c0), (ncell, who, (hdr, b, colname)) in sorted(table_cols.items(), key=lambda x: x[0][:1] + x[0][2:]):
            L.append(f"- {qsheet(sh)}!{rng(hdr[1] + 1, c0, b[2], c0)} {fmt(colname)}: {ncell} typed values read by "
                     f"{len(who)} formulas")

    L += ["", "## Which sheets read which (formula counts)", ""]
    froms = defaultdict(list)
    for (a, b), n in sorted(deps.items(), key=lambda x: -x[1]):
        froms[a].append(f"{b} ({n:,})")
    for sh in sheets:
        if froms[sh["name"]]:
            L.append(f"- {sh['name']} reads {', '.join(froms[sh['name']])}")
    unread = [sh["name"] for sh in sheets if not read_by[sh["name"]] and not froms[sh["name"]]]
    if unread:
        L.append(f"- No formulas read or are read by: {', '.join(unread)}"
                 + (" (some feed drop-downs, see Data validation)" if any(dv_targets[u] for u in unread) else ""))
    if ext_formulas:
        L.append(f"- {ext_formulas} references point to other workbooks")

    L += ["", "## Objects", ""]
    shown = [n for n in names if not n["name"].startswith("_xlnm")]
    L.append("- Named ranges: " + ("; ".join(
        f"{n['name']} = {n['text']}" + (f" (scope {n['scope']})" if n["scope"] != "workbook" else "") +
        (" hidden" if n["hidden"] else "") for n in shown[:15]) or "none") +
        (f"; +{len(shown) - 15} more" if len(shown) > 15 else ""))
    L.append("- Tables: " + ("; ".join(f"{t[0]} {sh}!{t[1]}" for sh, m in metas.items() for t in m["tables"])
                             or "none"))
    charts = [(sh, c) for sh, m in metas.items() for c in m["charts"]]
    if charts:
        L.append("- Charts:")
        for sh, (kind, title, srcs) in charts[:10]:
            L.append(f"  - {sh}: {kind}, \"{title}\", from {', '.join(srcs[:6])}")
    else:
        L.append("- Charts: none")
    piv = [f"{p[0]} at {sh}!{p[1]} from {p[2]}" for sh, m in metas.items() for p in m["pivots"]]
    L.append("- Pivot tables: " + ("; ".join(piv) or "none"))
    dvs = [f"{sh}!{d['range']} {d['type']} {d['rule']}".strip() for sh, m in metas.items() for d in m["dv"]]
    L.append("- Data validation: " + ("; ".join(dvs[:10]) or "none"))
    L.append("- External links: " + ("; ".join(ext) or "none"))
    hrc = []
    for sh, m in metas.items():
        if m["hidden_rows"]:
            hrc.append(f"{sh} rows {compress_nums(m['hidden_rows'])[:120]}")
        if m["hidden_cols"]:
            hrc.append(f"{sh} columns " + ", ".join(get_column_letter(c) for c in sorted(set(m["hidden_cols"])))[:120])
    L.append("- Hidden rows or columns: " + ("; ".join(hrc) or "none"))
    L.append("- Hidden sheets: " + (", ".join(hidden) or "none"))

    L += ["", "## Not known from the file", ""]
    nk = []
    for sh in sheets:
        nm = sh["name"]
        s = info[nm]
        k = kinds[nm][0]
        if k == "data" and s["main_rows"] >= 50:
            sql = [st for st in s["stray"] if st["sql"]]
            if sql:
                nk.append(f"{nm}: SQL text at {rng(*sql[0]['block'][:4])}, but not whether the rows are its "
                          "current output, or when it was run.")
            elif not s["source_note"]:
                nk.append(f"{nm}: data tab with no SQL or source note; where its rows came from and as of when.")
            else:
                nk.append(f"{nm}: a source note is present, but not when the rows were last refreshed.")
        if k == "input":
            nk.append(f"{nm}: who fills the input cells, and when.")
    if any_num:
        nk.append("Why each number typed into a formula was chosen, and whether it is still current.")
    nk += [f"{h}: why the sheet is hidden." for h in hidden]
    if ext:
        nk.append("External links: whether the linked files still exist and are current.")
    if piv:
        nk.append("Pivot tables: when their caches were last refreshed.")
    L += [f"- {x}" for x in nk or ["nothing flagged"]]
    L += ["", f"_Scanned in {time.time() - t0:.1f} s._"]
    return "\n".join(L)


# ---------- peek ----------

def peek(path, target):
    """Return (text, exit code)."""
    m = re.fullmatch(r"(?:'((?:[^']|'')+)'|([^!]+))!(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)", target.strip())
    if not m:
        return "Refused: give the range as Sheet!A1:F20.", 2
    sheet = (m.group(1) or "").replace("''", "'") or m.group(2)
    c1, r1, c2, r2 = range_boundaries(m.group(3).replace("$", ""))
    n = (r2 - r1 + 1) * (c2 - c1 + 1)
    if n > PEEK_MAX_CELLS:
        return f"Refused: {n:,} cells asked for; a peek shows at most {PEEK_MAX_CELLS}.", 3
    wb = load_workbook(path, read_only=True, data_only=False, keep_links=False)
    if sheet not in wb.sheetnames:
        return f"Refused: no sheet named {sheet!r}. Sheets: {', '.join(wb.sheetnames)}.", 2
    cells, formulas, _ = pass_sheet(wb[sheet], fill_rows=0)
    wb.close()
    z = zipfile.ZipFile(path)
    sheets, _, _ = workbook_meta(z)
    merges = sheet_meta(z, next(x for x in sheets if x["name"] == sheet))["merges"]
    s = analyse_sheet(sheet, cells, formulas, set(), merges)
    idx = [x["name"] for x in sheets].index(sheet)
    score, _ = data_score(s, idx, len(sheets), set())
    if score >= 3 and s["main_rows"] >= 50 and (r2 - r1 + 1) > PEEK_MAX_DATA_ROWS:
        b = s["blocks"][0]
        touches = not (r2 < b[0] or r1 > b[2] or c2 < b[1] or c1 > b[3])
        if touches:
            return (f"Refused: {sheet} looks like a data sheet and {m.group(3)} overlaps its table "
                    f"{rng(*b[:4])}; a peek there shows at most {PEEK_MAX_DATA_ROWS} rows "
                    f"(asked for {r2 - r1 + 1}).", 3)
    wbv = load_workbook(path, read_only=True, data_only=True, keep_links=False)
    cached = {}
    for row in wbv[sheet].iter_rows(min_row=r1, max_row=r2, min_col=c1, max_col=c2):
        for cell in row:
            if cell.value is not None and hasattr(cell, "row"):
                cached[(cell.row, cell.column)] = cell.value
    wbv.close()
    out = [f"Peek {qsheet(sheet)}!{rng(r1, c1, r2, c2)} (formula -> saved value; text in full)", "",
           "| row | " + " | ".join(get_column_letter(c) for c in range(c1, c2 + 1)) + " |",
           "|---|" + "---|" * (c2 - c1 + 1)]
    for r in range(r1, r2 + 1):
        vals = []
        for c in range(c1, c2 + 1):
            v = cells.get((r, c))
            if v is None:
                vals.append("")
            elif (r, c) in formulas:
                cv = cached.get((r, c))
                vals.append(f"`{v}`" + (f" -> {fmt(cv, 0)}" if cv is not None else ""))
            else:
                vals.append(fmt(v, 0))
        out.append(f"| {r} | " + " | ".join(vals) + " |")
    if formulas and not any(k in cached for k in formulas):
        out.append("")
        out.append("No saved formula results in this file.")
    return "\n".join(out), 0


def main():
    ap = argparse.ArgumentParser(description="Describe an Excel workbook without reading its data rows.")
    ap.add_argument("workbook")
    ap.add_argument("--out", help="write the scan to this markdown file")
    ap.add_argument("--peek", help='print one small range, e.g. "Summary!A1:F10"')
    a = ap.parse_args()
    ext = a.workbook.lower().rsplit(".", 1)[-1]
    if ext in ("xls", "xlsb"):
        sys.exit(f"Cannot read .{ext}: save it as .xlsx (or .xlsm) in Excel first, then scan that copy.")
    if ext not in ("xlsx", "xlsm", "xltx", "xltm"):
        sys.exit(f"Not an Excel workbook this scan reads (.{ext}); it reads .xlsx and .xlsm.")
    code = 0
    try:
        if a.peek:
            text, code = peek(a.workbook, a.peek)
        else:
            text = scan(a.workbook)
    except (zipfile.BadZipFile, KeyError) as e:
        sys.exit(f"Cannot open {a.workbook}: not a valid .xlsx/.xlsm file ({e}).")
    sys.stdout.reconfigure(encoding="utf-8")
    if a.out and not code:
        with open(a.out, "w", encoding="utf-8") as f:
            f.write(text + "\n")
        print(f"wrote {a.out} ({text.count(chr(10)) + 1} lines)")
    else:
        print(text)
    sys.exit(code)


if __name__ == "__main__":
    main()
