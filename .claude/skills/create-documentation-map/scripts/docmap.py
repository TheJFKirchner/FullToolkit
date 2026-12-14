# Builds and updates a one-page documentation map of a project folder.
# Commands: look "<folder>" | start "<folder>" --name <name> | build "<map>" | choices "<map>" | finish "<map>"
# Reads: the project folder (names and code text, never data rows), reader answer files, the choices file.
# Writes: only <folder>/documentation-map/ (the page, the map file, and a work/ folder removed by finish).
# Python 3.10+, standard library only.

from __future__ import annotations

import argparse
import datetime as _dt
import fnmatch
import hashlib
import json
import os
import posixpath
import re
import shutil
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
TEMPLATE = SKILL / "template" / "map.html"
BANNED_FILE = SKILL / "banned-words.txt"
BRIEF = SKILL / "reader-brief.md"
WORD_BRIEF = SKILL / "word-check-brief.md"

CODE_EXT = {".py", ".sql", ".r", ".ipynb", ".sas", ".sh", ".bash", ".ps1", ".bat", ".cmd", ".jl", ".do", ".scala", ".rmd", ".qmd"}
DATA_EXT = {".csv", ".tsv", ".parquet", ".feather", ".arrow", ".xlsx", ".xls", ".xlsm", ".json", ".jsonl", ".sqlite",
            ".sqlite3", ".db", ".duckdb", ".rds", ".rdata", ".rda", ".pkl", ".pickle", ".sas7bdat", ".dta", ".sav",
            ".h5", ".hdf5", ".orc", ".avro"}
FINISHED_EXT = {".html", ".htm", ".pdf", ".pptx", ".ppt", ".docx", ".doc"}
EXCEL_EXT = {".xlsx", ".xls", ".xlsm"}
PICTURE_EXT = {".png", ".svg", ".jpg", ".jpeg"}
KNOWN_EXT = CODE_EXT | DATA_EXT | FINISHED_EXT | PICTURE_EXT
HANDOUT_DIRS = {"exports", "export", "outputs", "output", "out", "handout", "handouts", "hand-out", "hand-outs",
                "deliverables", "reports", "results", "publish", "share", "send", "outbox"}
NEVER_DIRS = {".git", "node_modules", "__pycache__", "documentation-map", "venv", ".venv", "env", "site-packages",
              ".ipynb_checkpoints", "dist-packages"}
SCRAP_DIRS = {"old", "archive", "archived", "scratch", "tmp", "temp", "backup", "backups", "bak", "test", "tests",
              "sandbox", "trash", "deprecated", "unused"}
NOT_DATA_NAMES = {"package.json", "package-lock.json", "tsconfig.json", "jsconfig.json", "settings.json",
                  "launch.json", "composer.json", "manifest.json", "renv.lock"}
OUTPUT_MARKERS = {"index.html", "package.json", "report.json", "deck.json", "dashboard.json", "presentation.html"}
SHAPES = ["rounded", "pill", "hexagon", "cylinder", "folded-sheet", "wavy-sheet", "grid", "screen", "slide"]
TEXT_COLOUR = "#0C4A6E"
STAGES = ("Where the data comes from", "What is built from it", "What people see")
DEFAULT_KINDS = {
    "Database table": ("cylinder", "fill-1"),
    "Prepared data": ("rounded", "fill-2"),
    "File handed over": ("folded-sheet", "fill-3"),
    "Web page": ("screen", "fill-4"),
    "Slide deck": ("slide", "fill-5"),
    "Report": ("wavy-sheet", "fill-6"),
    "Excel file": ("grid", "fill-7"),
    "Dashboard": ("screen", "fill-8"),
    "Chart": ("hexagon", "fill-8"),
    "Something people see": ("pill", "fill-4"),
}
NAMED_COLOURS = {"white": "#FFFFFF", "black": "#000000", "lightblue": "#ADD8E6", "lightgreen": "#90EE90",
                 "lightyellow": "#FFFFE0", "lightgray": "#D3D3D3", "lightgrey": "#D3D3D3", "lavender": "#E6E6FA",
                 "honeydew": "#F0FFF0", "mintcream": "#F5FFFA", "aliceblue": "#F0F8FF", "beige": "#F5F5DC",
                 "ivory": "#FFFFF0", "linen": "#FAF0E6", "mistyrose": "#FFE4E1", "seashell": "#FFF5EE",
                 "lemonchiffon": "#FFFACD", "azure": "#F0FFFF", "lightcyan": "#E0FFFF", "pink": "#FFC0CB",
                 "peachpuff": "#FFDAB9", "wheat": "#F5DEB3", "gainsboro": "#DCDCDC", "whitesmoke": "#F5F5F5"}


class Stop(Exception):
    """An expected problem: printed as one plain line, never a traceback."""


# ---------------------------------------------------------------- small helpers

def out(line: str = "") -> None:
    sys.stdout.write(line + "\n")


def today() -> str:
    d = _dt.date.today()
    return f"{d.day} {d:%B %Y}"


def rel_of(path: Path, root: Path) -> str:
    return os.path.relpath(path, root).replace(os.sep, "/")


def norm_rel(p: str, root: Path | None = None) -> str:
    p = p.strip().strip("`'\"").replace("\\", "/")
    if root is not None:
        r = str(root).replace("\\", "/").rstrip("/")
        if p.lower().startswith(r.lower() + "/"):
            p = p[len(r) + 1:]
    while p.startswith("./"):
        p = p[2:]
    trail = p.endswith("/")
    p = posixpath.normpath(p) if p else p
    while p.startswith("../"):
        p = p[3:]
    return p + ("/" if trail and not p.endswith("/") else "")


def canon(i: str) -> str:
    return i.strip().lower()


def ext_of(p: str) -> str:
    return posixpath.splitext(p.rstrip("/"))[1].lower()


def words(t: str) -> int:
    return len(t.split())


def humanize(i: str) -> str:
    if i.lower().startswith("database "):
        base = i.split()[-1].split(".")[-1]
    else:
        base = posixpath.basename(i.rstrip("/"))
        base = posixpath.splitext(base)[0] if not i.endswith("/") else base
    base = base.replace("*", " ")
    t = re.sub(r"[_\-.]+", " ", base)
    t = re.sub(r"\s+", " ", t).strip()
    t = " ".join(t.split()[:5]) or "Unnamed"
    return t[:1].upper() + t[1:]


def fingerprint(p: Path) -> str:
    try:
        b = p.read_bytes()
    except OSError:
        return ""
    return hashlib.sha256(b.replace(b"\r\n", b"\n")).hexdigest()[:16]


def read_text(p: Path) -> str:
    try:
        b = p.read_bytes()[:3_000_000]
    except OSError:
        return ""
    t = b.decode("utf-8", errors="replace")
    if p.suffix.lower() == ".ipynb":
        try:
            nb = json.loads(t)
            parts = []
            for c in nb.get("cells", []):
                s = c.get("source", "")
                parts.append("".join(s) if isinstance(s, list) else str(s))
            t = "\n".join(parts)
        except (ValueError, AttributeError):
            pass
    return t


def is_ignored(rel: str, ignore: list[str]) -> bool:
    r = rel.lower().strip("/")
    segs = r.split("/")
    for e in ignore or []:
        e2 = str(e).replace("\\", "/").strip().strip("/").lower()
        if not e2:
            continue
        if r == e2 or r.startswith(e2 + "/") or fnmatch.fnmatch(r, e2) or fnmatch.fnmatch(segs[-1], e2):
            return True
        if "/" not in e2 and e2 in segs:
            return True
    return False


def load_json(path: Path, what: str) -> dict:
    try:
        text = path.read_text(encoding="utf-8")
    except FileNotFoundError:
        raise Stop(f"No {what} at {path}.")
    except OSError as e:
        raise Stop(f"Could not open the {what} at {path}: {e.strerror}.")
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise Stop(f"The {what} is not valid JSON: {path}, line {e.lineno}, column {e.colno} ({e.msg}). Fix that spot and run again.")
    if not isinstance(data, dict):
        raise Stop(f"The {what} must hold one JSON object in curly brackets: {path}.")
    return data


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def join_names(names: list[str]) -> str:
    names = [n for n in names if n]
    if len(names) <= 1:
        return "".join(names)
    return ", ".join(names[:-1]) + " and " + names[-1]


# ---------------------------------------------------------------- scanning (free, no AI)

LIT_RE = re.compile(r'"([^"\n]{1,300})"|\'([^\'\n]{1,300})\'')
WRITE_RE = re.compile(r"(to_csv|to_parquet|to_excel|to_json|to_feather|to_html|to_pickle|write\.csv|write_csv|write_xlsx|"
                      r"write\.xlsx|write_parquet|write_feather|write_rds|saveRDS|savefig|ggsave|saveWidget|writeLines|"
                      r"ExcelWriter|save_workbook|wb\.save|\.save\(|\.write\(|export\s|outfile|\bCOPY\b.*\bTO\b|\bTO\s+'|"
                      r"open\([^)]*['\"][wax]b?\+?['\"]|sink\(|cat\(.*file\s*=|write\.table|fwrite|dump\()", re.I)
READ_RE = re.compile(r"(read_csv|read_parquet|read_excel|read_json|read_feather|read_pickle|read_table|read\.csv|"
                     r"read_xlsx|read\.xlsx|readRDS|read_rds|readxl|fread|vroom|scan_csv|scan_parquet|load_workbook|"
                     r"read_sql|open\(|\bload\(|glob|\bFROM\b|source_file|read\.table|import\s)", re.I)
SQL_TABLE_RE = re.compile(r"\b(?:FROM|JOIN)\s+([A-Za-z_\[\"][\w$\]\"]*(?:\.[A-Za-z_\[\"][\w$\]\"]*){0,2})(\s*\()?", re.I)
SQL_MAKE_RE = re.compile(r"\b(?:CREATE\s+(?:OR\s+REPLACE\s+)?TABLE(?:\s+IF\s+NOT\s+EXISTS)?|INSERT\s+(?:OVERWRITE\s+)?INTO)\s+"
                         r"([A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*){0,2})", re.I)
CTE_RE = re.compile(r"(?:\bWITH|,)\s*([A-Za-z_]\w*)\s+AS\s*\(", re.I)
SQL_WORDS = {"select", "lateral", "unnest", "dual", "where", "values", "table", "the", "a", "an", "this", "that", "each", "which"}
HEADER_RE = re.compile(r"^\s*(?:#|--|//|%)\s*(reads?|writes?|inputs?|outputs?|makes?|takes?)\s*:\s*(.*)$", re.I)
PY_IMPORT_RE = re.compile(r"^\s*(?:from\s+([\w.]+)\s+import\b|import\s+([\w.]+(?:\s*,\s*[\w.]+)*))", re.M)


def strip_sql_comments(t: str) -> str:
    t = re.sub(r"/\*.*?\*/", " ", t, flags=re.S)
    return re.sub(r"--[^\n]*", " ", t)


def literal_candidates(line: str) -> list[str]:
    lits = [(m.group(1) if m.group(1) is not None else m.group(2)) for m in LIT_RE.finditer(line)]
    cands = []
    for i, s in enumerate(lits):
        cands.append(s)
        if i + 1 < len(lits) and re.match(r"^[._-][^/\\]*\.[A-Za-z0-9]{1,8}$|^\.[A-Za-z0-9]{1,8}$", lits[i + 1]) \
                and not re.search(r"\.[A-Za-z0-9]{1,8}$", s):
            cands.append(s + "*" + lits[i + 1])
    res = []
    for s in cands:
        s = re.sub(r"\$?\{[^}]*\}", "*", s)
        s = re.sub(r"%[-+0-9.]*[sdifr]", "*", s)
        s = re.sub(r"\*+", "*", s).strip()
        if s.lower().startswith(("http:", "https:", "s3:", "gs:")) or len(s) > 260:
            continue
        if ext_of(s) in KNOWN_EXT and not s.startswith(".") and " " not in s.strip("/").split("/")[-1][:1]:
            res.append(s)
    return res


class Scan:
    """What a folder holds, found from names and code text alone."""

    def __init__(self, root: Path, ignore: list[str], out_dirs: list[str] | None = None):
        self.root = root
        self.ignore = list(ignore or [])
        self.files: list[str] = []
        self.out_dirs: list[str] = [d.rstrip("/") + "/" for d in (out_dirs or []) if (root / d).is_dir()]
        self.code: list[str] = []
        self.data: list[str] = []
        self.outputs: list[str] = []
        self.scrap_guess: list[str] = []
        self.patterns: dict[str, list[str]] = {}
        self.file_to_pattern: dict[str, str] = {}
        self.guess: dict[str, dict[str, set]] = {}
        self.out_feeds: dict[str, set] = {}
        self.tables: dict[str, set] = {}
        self._walk()
        self.free = [f for f in self.files if not self.in_output(f)]   # files outside every output folder
        self._group_alike()
        self.lower_files = {f.lower(): f for f in self.files}
        for c in self.code:
            self.guess[c] = self._scan_code(c)
        for d in self.out_dirs:
            self.out_feeds[d] = self._scan_output_dir(d)

    # walking
    def _walk(self) -> None:
        root = self.root
        for dirpath, dirnames, filenames in os.walk(root):
            d = Path(dirpath)
            drel = "" if d == root else rel_of(d, root)
            keep = []
            for n in sorted(dirnames):
                sub = d / n
                srel = (drel + "/" + n) if drel else n
                if n.startswith(".") or n.lower() in NEVER_DIRS or (sub / "pyvenv.cfg").exists() or (sub / "conda-meta").exists():
                    continue
                if is_ignored(srel, self.ignore):
                    continue
                if n.lower() in SCRAP_DIRS:
                    self.scrap_guess.append(srel + "/")
                keep.append(n)
            dirnames[:] = keep
            names = {f.lower() for f in filenames}
            if drel and not any(drel == o.rstrip("/") or drel.startswith(o) for o in self.out_dirs):
                has_html = any(f.endswith((".html", ".htm")) for f in names)
                has_asset = any(f.endswith((".js", ".css", ".jsx")) for f in names)
                if names & OUTPUT_MARKERS or (has_html and has_asset):
                    self.out_dirs.append(drel + "/")
            for f in sorted(filenames):
                if f.startswith("."):
                    continue
                frel = (drel + "/" + f) if drel else f
                if is_ignored(frel, self.ignore):
                    continue
                self.files.append(frel)
        for f in self.files:
            if self.in_output(f):
                continue
            e = ext_of(f)
            base = posixpath.basename(f).lower()
            parent = posixpath.basename(posixpath.dirname(f)).lower()
            if e in CODE_EXT:
                self.code.append(f)
            elif e in FINISHED_EXT or (e in EXCEL_EXT and parent in HANDOUT_DIRS) or (e in {".pdf", ".pptx", ".docx"}):
                self.outputs.append(f)
            elif e in DATA_EXT and base not in NOT_DATA_NAMES and not base.endswith("-choices.json"):
                self.data.append(f)
        self.outputs = sorted(set(self.outputs) | set(self.out_dirs))

    def in_output(self, rel: str) -> str | None:
        rl = rel.lower()
        for o in self.out_dirs:
            if rl.startswith(o.lower()) or rl == o.lower().rstrip("/"):
                return o
        return None

    def _group_alike(self) -> None:
        groups: dict[str, list[str]] = {}
        for f in self.data:
            d, b = posixpath.split(f)
            pat = re.sub(r"\d+(?:[_\-.]\d+)*", "*", posixpath.splitext(b)[0]) + posixpath.splitext(b)[1]
            if "*" in pat:
                groups.setdefault((d + "/" if d else "") + pat, []).append(f)
        for pat, members in groups.items():
            if len(members) >= 3:
                self.patterns[pat] = sorted(members)
                for m in members:
                    self.file_to_pattern[m.lower()] = pat

    # turning a path into a thing id
    def thing_id(self, rel: str, allow_new: bool = True) -> str | None:
        """The one id a path stands for. None for a pattern too general to name one set of files."""
        if rel.lower().startswith("database "):
            return "database " + rel.split(None, 1)[1].strip().strip("[]\"").lower()
        o = self.in_output(rel)
        if o:
            return o
        if rel.lower() in self.file_to_pattern:
            return self.file_to_pattern[rel.lower()]
        if "*" in rel:
            if self.in_output(rel.split("*")[0]):
                return self.in_output(rel.split("*")[0])
            if not specific_pattern(rel):
                return None
            mine = set(m.lower() for m in self.match(rel))
            if len(mine) == 1:
                one = next(iter(mine))
                return self.file_to_pattern.get(one, self.lower_files[one])
            for pat, members in self.patterns.items():
                if mine and mine <= set(m.lower() for m in members):
                    return pat
            if not allow_new:
                return None
            if mine:
                self.patterns[rel] = sorted(self.lower_files[m] for m in mine)
                for m in mine:
                    self.file_to_pattern.setdefault(m, rel)
        return rel

    def match(self, pattern: str) -> list[str]:
        p = pattern.lower()
        if "/" in p:
            return [f for f in self.free if fnmatch.fnmatch(f.lower(), p)]
        return [f for f in self.free if "/" not in f and fnmatch.fnmatch(f.lower(), p)]

    def dir_fingerprint(self, d: str) -> str:
        """Cheap: the names and sizes of the folder's own text and code files (not its data)."""
        h = hashlib.sha256()
        for f in self.files:
            if f.lower().startswith(d.lower()) and ext_of(f) not in DATA_EXT | PICTURE_EXT:
                try:
                    h.update(f"{f}\t{(self.root / f).stat().st_size}\n".encode())
                except OSError:
                    pass
        return h.hexdigest()[:16]

    def stack_count(self, tid: str) -> int:
        return len(self.patterns.get(tid, []))

    def resolve_literal(self, cand: str, base_dir: str) -> list[str]:
        c = norm_rel(cand, self.root)
        tries = [c]
        if base_dir:
            tries.append(norm_rel(posixpath.join(base_dir, cand.replace("\\", "/"))))
        if "*" in c:
            for t in tries:
                m = self.match(t)
                if m:
                    return [t]
            return []
        for t in tries:
            if t.lower() in self.lower_files:
                return [self.lower_files[t.lower()]]
        cl = c.lower()
        suffix = [f for f in self.files if f.lower().endswith("/" + cl)]
        if len(suffix) == 1:
            return suffix
        if "/" not in c:
            same = [f for f in self.files if posixpath.basename(f).lower() == cl]
            if len(same) == 1:
                return same
        return []

    def _scan_code(self, rel: str) -> dict[str, set]:
        g = {"takes": set(), "makes": set(), "mentions": set(), "calls": set()}
        p = self.root / rel
        text = read_text(p)
        base_dir = posixpath.dirname(rel)
        is_sql = ext_of(rel) == ".sql"
        body = strip_sql_comments(text) if is_sql else text
        for line in text.splitlines()[:15]:
            hm = HEADER_RE.match(line)
            if hm:
                for tok in re.findall(r"[\w./\\*{}-]+\.[A-Za-z0-9]{1,8}\b", hm.group(2)):
                    found = self.resolve_literal(tok, base_dir)
                    target = found[0] if found else norm_rel(tok, self.root)
                    if ext_of(target) in CODE_EXT:
                        continue
                    key = "makes" if hm.group(1).lower().startswith(("write", "output", "make")) else "takes"
                    tid = self.thing_id(target, allow_new=False)
                    if tid:
                        g[key].add(tid)
        for line in body.splitlines():
            cands = literal_candidates(line)
            if not cands:
                continue
            w, r = bool(WRITE_RE.search(line)), bool(READ_RE.search(line))
            for cand in cands:
                found = self.resolve_literal(cand, base_dir)
                if found:
                    target = found[0]
                elif w and ext_of(cand) in DATA_EXT | FINISHED_EXT:
                    target = norm_rel(cand, self.root)
                else:
                    continue
                if ext_of(target) in CODE_EXT and target.lower() != rel.lower():
                    if not self.in_output(target):
                        g["calls"].add(target)
                    continue
                if target.lower() == rel.lower():
                    continue
                tid = self.thing_id(target, allow_new=False)
                if tid:
                    (g["makes"] if w else g["takes"] if r else g["mentions"]).add(tid)
        if ext_of(rel) == ".py":
            for m in PY_IMPORT_RE.finditer(text):
                mods = [m.group(1)] if m.group(1) else [x.strip() for x in m.group(2).split(",")]
                for mod in mods:
                    path = mod.replace(".", "/") + ".py"
                    for cand in (posixpath.join(base_dir, path) if base_dir else path, path):
                        if cand.lower() in self.lower_files:
                            g["calls"].add(self.lower_files[cand.lower()])
                            break
        for t in self._sql_tables(body, is_sql):
            g["takes"].add("database " + t)
            self.tables.setdefault(t, set()).add(rel)
        if is_sql or re.search(r"\bselect\b", body, re.I):
            for m in SQL_MAKE_RE.finditer(body):
                t = m.group(1).lower()
                if not t.startswith(("#", "temp", "tmp")):
                    g["makes"].add("database " + t)
        return g

    def _sql_tables(self, text: str, is_sql: bool) -> set[str]:
        regions = [text] if is_sql else [text[m.start(): m.start() + 2000] for m in re.finditer(r"\bselect\b", text, re.I)]
        found = set()
        for reg in regions:
            ctes = {c.lower() for c in CTE_RE.findall(reg)}
            for m in SQL_TABLE_RE.finditer(reg):
                name, call = m.group(1), m.group(2)
                n = name.replace("[", "").replace("]", "").replace('"', "").lower()
                after = reg[m.end(): m.end() + 8].lower()
                if call or n in ctes or n in SQL_WORDS or after.strip().startswith("import"):
                    continue
                if not is_sql and "." not in n and not re.search(r"\bselect\b", reg[: m.start()], re.I):
                    continue
                found.add(n)
        return found

    def _scan_output_dir(self, d: str) -> set:
        feeds = set()
        for f in self.files:
            if not f.lower().startswith(d.lower()):
                continue
            if ext_of(f) not in {".html", ".htm", ".js", ".jsx", ".ts", ".tsx", ".py", ".r", ".json", ".yaml",
                                 ".yml", ".md", ".sql", ".txt", ".toml"}:
                continue
            text = read_text(self.root / f)
            base_dir = posixpath.dirname(f)
            for line in text.splitlines():
                for cand in literal_candidates(line):
                    found = self.resolve_literal(cand, base_dir)
                    if found and not self.in_output(found[0]) and ext_of(found[0]) not in CODE_EXT:
                        tid = self.thing_id(found[0], allow_new=False)
                        if tid:
                            feeds.add(tid)
        return feeds

    def resolve_declared(self, tok: str, base_dir: str) -> str | None:
        """A declared path as a project path, if it is real: a file, a pattern matching real files, or a path in a folder that exists."""
        if tok.lower().startswith("database "):
            return tok
        tok = re.sub(r"\{[^}]*\}", "*", tok)
        if re.match(r"^[A-Za-z]:/|^/", tok):
            q = inside_path(tok, self.root)
            cands = [q] if q else []
        else:
            cands = [norm_rel(tok)] + ([norm_rel(posixpath.join(base_dir, tok))] if base_dir else [])
            if tok.startswith("../") and base_dir:
                cands = [posixpath.normpath(posixpath.join(base_dir, tok))] + cands
        for q in cands:
            if not q or q.startswith(".."):
                continue
            if "*" in q:
                if [f for f in self.files if fnmatch.fnmatch(f.lower(), q.lower())]:
                    return q
                continue
            full = self.root / q
            if full.exists() or (full.parent.is_dir() and full.parent != self.root.parent):
                return q.rstrip("/") + ("/" if full.is_dir() else "")
        return None

    def settle_code(self, rel: str) -> dict | None:
        """Takes and makes a code file's own top comment declares; None unless it names both and every path is real."""
        text = read_text(self.root / rel)
        head = top_comment(text)
        if not head:
            return None
        reads, writes, bad = [], [], []
        base = posixpath.dirname(rel)
        for line in head.splitlines():
            for part in line.split(";"):
                hits = list(DOC_KW.finditer(part))
                for i, h in enumerate(hits):
                    clause = part[h.end(): hits[i + 1].start() if i + 1 < len(hits) else len(part)]
                    for tok in path_tokens(clause):
                        if ext_of(tok) in CODE_EXT and not tok.lower().startswith("database "):
                            continue
                        q = self.resolve_declared(tok, base)
                        if q is None:
                            bad.append(tok)
                        else:
                            (reads if h.group("r") else writes).append(q)
        if not reads or not writes or bad:
            return None
        return {"takes": sorted(set(reads)), "makes": sorted(set(writes)), "where": "its top comment"}

    def settle_output(self, d: str) -> dict | None:
        """What an output folder's own map or settings file names that it takes from outside itself."""
        takes, bad, files = set(), [], []
        title = desc = None
        for f in self.files:
            if not f.lower().startswith(d.lower()) or f[len(d):].count("/") > 1:
                continue
            base = posixpath.basename(f)
            if ext_of(f) not in STRUCTURED_EXT or LOCKISH.match(base):
                continue
            text = read_text(self.root / f)
            strings: list[tuple[str, str]] = []
            if ext_of(f) == ".json":
                try:
                    data = json.loads(text)
                except ValueError:
                    data = None

                def walk(x, key=""):
                    if isinstance(x, dict):
                        for k, v in x.items():
                            walk(v, str(k))
                    elif isinstance(x, list):
                        for v in x:
                            walk(v, key)
                    elif isinstance(x, str):
                        strings.append((key, x))
                walk(data)
                if isinstance(data, dict) and f[len(d):].count("/") == 0:
                    title = title or (data.get("title") if isinstance(data.get("title"), str) else None)
                    for k in ("description", "summary", "subtitle"):
                        if isinstance(data.get(k), str):
                            desc = desc or data[k]
            else:
                strings = [("", v.strip()) for v in re.findall(r"""[:=]\s*["']?([^"'\n#,\]]+)""", text)]
            found = False
            fdir = posixpath.dirname(f)
            for _, v in strings:
                v = v.strip()
                if not v or v.lower().startswith(("http", "data:")) or ("/" not in v and ext_of(v) not in KNOWN_EXT):
                    continue
                v = v.replace("\\", "/")
                here = posixpath.normpath(posixpath.join(fdir, v))
                if here.startswith(".."):
                    bad.append(v)
                    continue
                if (here + "/").lower().startswith(d.lower()) or here.lower() + "/" == d.lower():
                    if v.startswith("../") or (self.root / here).exists():
                        continue          # inside the folder: part of it
                    root_rel = norm_rel(v)
                    if not (self.root / root_rel).exists() or (root_rel + "/").lower().startswith(d.lower()):
                        continue          # an inside name that does not exist yet
                    here = root_rel
                if is_ignored(here, self.ignore):
                    continue
                q = self.resolve_declared(here, "")
                if q is None:
                    bad.append(v)
                else:
                    takes.add(q)
                    found = True
            if found:
                files.append(f[len(d):])
        if not takes or bad:
            return None
        return {"takes": sorted(takes), "title": title, "desc": desc,
                "where": "its own map file " + ", ".join(files)}

    def data_things(self) -> list[str]:
        return sorted({t for t in (self.thing_id(f, allow_new=False) for f in self.data) if t})


DOC_KW = re.compile(r"(?P<r>\b(?:reads?|takes?|loads?)\b\s*:?|\b(?:inputs?|sources?)\s*:)"
                    r"|(?P<w>\b(?:writes?|makes?|creates?|saves?|produces?)\b\s*:?|\b(?:outputs?|targets?)\s*:)", re.I)
LOCKISH = re.compile(r"^(package(-lock)?\.json|.*-lock\.(json|yaml)|.*\.lock|tsconfig.*\.json|jsconfig\.json|composer\.json)$", re.I)
STRUCTURED_EXT = {".json", ".yaml", ".yml", ".toml"}


def top_comment(text: str) -> str:
    """The comment block at the top of a code file, whatever the comment style."""
    got, closing = [], None
    for line in text.splitlines()[:80]:
        s = line.strip()
        if closing:
            if closing in s:
                got.append(s.split(closing)[0])
                break
            got.append(s.lstrip("* "))
            continue
        if not s:
            continue
        if s.startswith("#!") or re.match(r"#.*coding[:=]", s):
            continue
        m = re.match(r"^(?:#'?|--|//|%+|;+|REM\b|::)\s?(.*)$", s, re.I)
        if m:
            got.append(m.group(1))
            continue
        for q, end in (('"""', '"""'), (chr(39) * 3, chr(39) * 3), ("/*", "*/")):
            if s.startswith(q):
                rest = s[len(q):]
                if end in rest:
                    got.append(rest.split(end)[0])
                else:
                    got.append(rest)
                    closing = end
                break
        else:
            break
        if not closing:
            break
    return "\n".join(got)


def path_tokens(clause: str) -> list[str]:
    toks = []
    for m in re.finditer(r"database\s+([A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*){1,2})", clause, re.I):
        toks.append("database " + m.group(1))
    for t in re.findall(r"[A-Za-z0-9_.\-/\\*{}~:$]+", clause):
        t = t.strip(".,:;)(").replace("\\", "/")
        if not t or t.lower().startswith(("http", "database")) or re.match(r"^[A-Za-z]+:$", t):
            continue
        if ext_of(t) in KNOWN_EXT or (("/" in t) and not re.match(r"^[A-Za-z]+/[A-Za-z]+$", t)):
            toks.append(t)
    return toks


def specific_pattern(p: str) -> bool:
    """A pattern names one set of alike files: its file name keeps at least three plain characters and does not start with *."""
    stem = posixpath.basename(p)
    plain = re.sub(r"[*?\[\]._-]", "", posixpath.splitext(stem)[0])
    return not stem.startswith("*") and len(plain) >= 3


def looks_handed_out(rel: str) -> bool:
    """A finished file (a page, a document, a deck), or an Excel file in a hand-out style folder."""
    if rel.lower().startswith("database ") or "*" in rel:
        return False
    e = ext_of(rel)
    parent = posixpath.basename(posixpath.dirname(rel)).lower()
    return e in FINISHED_EXT or (e in EXCEL_EXT and parent in HANDOUT_DIRS)


# ---------------------------------------------------------------- reader answers

ANSWER_LINE = re.compile(r"^(file|takes|makes|calls|unsure)\s*:\s*(.*)$", re.I)


def parse_answer(text: str, expected: str, root: Path) -> tuple[dict | None, str]:
    ans = {"takes": [], "makes": [], "calls": [], "unsure": []}
    seen_file = None
    for i, raw in enumerate(text.splitlines(), 1):
        s = raw.strip()
        if not s or s.startswith("```"):
            continue
        m = ANSWER_LINE.match(s)
        if not m:
            return None, f"line {i} does not start with file:, takes:, makes:, calls: or unsure:"
        key, val = m.group(1).lower(), m.group(2).strip()
        if key == "file":
            seen_file = val
        elif key in ("takes", "makes"):
            parts = [x.strip() for x in val.split("|")]
            if len(parts) != 3 or not parts[0] or not parts[1]:
                return None, f"line {i} needs three parts split by |: where | name | what it is"
            ans[key].append({"path": parts[0], "name": parts[1], "says": parts[2]})
        elif key == "calls":
            if not val:
                return None, f"line {i} names no file after calls:"
            ans["calls"].append(val)
        else:
            ans["unsure"].append(val or "(no reason given)")
    # The script knows which file or folder this answer was written for; the answer's own file: line is not trusted.
    return ans, ""


def inside_path(p: str, root: Path) -> str | None:
    """A path from an answer as a path inside the project, or None for the project itself or anything outside it."""
    q = p.strip().strip("`'\"").replace("\\", "/")
    r = str(root).replace("\\", "/").rstrip("/")
    if re.match(r"^[A-Za-z]:/|^/", q):
        if q.lower().rstrip("/") == r.lower():
            return None
        if not q.lower().startswith(r.lower() + "/"):
            return None
        q = q[len(r) + 1:]
    first = q.lstrip("./").split("/")[0]
    if first.lower() == root.name.lower() and "/" in q.lstrip("./") and not (root / first).exists():
        q = q.lstrip("./")[len(first) + 1:]
    q = norm_rel(q)
    if q in ("", ".", "/"):
        return None
    return q


def answer_path(work: Path, rel: str) -> Path:
    safe = re.sub(r"[^A-Za-z0-9._-]+", "-", rel.replace("/", "__"))
    return work / f"answer-{safe}.txt"


# ---------------------------------------------------------------- colours and checks

def palette() -> dict[str, str]:
    try:
        css = TEMPLATE.read_text(encoding="utf-8")
    except OSError:
        raise Stop(f"The page template is missing: {TEMPLATE}.")
    return {f"fill-{n}": v.upper() for n, v in re.findall(r"--fill-(\d+):\s*(#[0-9A-Fa-f]{6})", css)}


def to_rgb(colour: str, pal: dict) -> tuple[float, float, float] | None:
    c = str(colour).strip()
    c = pal.get(c.lower(), c)
    c = NAMED_COLOURS.get(c.lower(), c)
    m = re.fullmatch(r"#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})", c)
    if m:
        h = m.group(1)
        if len(h) == 3:
            h = "".join(x * 2 for x in h)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    m = re.fullmatch(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*[\d.]+)?\s*\)", c, re.I)
    if m:
        return tuple(int(x) for x in m.groups())
    return None


def contrast(a, b) -> float:
    def lum(rgb):
        ch = []
        for v in rgb:
            v = v / 255
            ch.append(v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4)
        return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def banned_words() -> list[str]:
    try:
        return [w.strip() for w in BANNED_FILE.read_text(encoding="utf-8").splitlines() if w.strip()]
    except OSError:
        return []


FILELIKE = re.compile(r"\.[A-Za-z][A-Za-z0-9]{1,4}\b|_|/|\\")


# ---------------------------------------------------------------- the map file and the choices file

THING_FIELDS = ("what", "kind", "name", "says", "show")
PLACEHOLDERS = {"unnamed", "where some of the data starts.", "one of the things people see.",
                "a data file the project prepares."}
NUMWORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
            "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"]
DOC_RE = re.compile(r"^(readme|plan|index|overview|about|brief|notes|claude|summary)[^/]*\.(md|txt|rst|docx|pdf)$", re.I)


def count_words(t: str) -> int:
    """A word is whatever is separated by plain spaces."""
    return len([w for w in str(t or "").replace("\n", " ").split(" ") if w])


def cw(n: int) -> str:
    return NUMWORDS[n] if 0 <= n < len(NUMWORDS) else str(n)


def map_paths(map_path: Path) -> tuple[Path, Path, Path, str]:
    map_path = map_path.resolve()
    if map_path.suffix.lower() != ".json" or map_path.parent.name != "documentation-map":
        raise Stop(f"That is not a map file: {map_path}. A map file is <folder>/documentation-map/<name>.json.")
    return map_path, map_path.parent.parent, map_path.parent / "work", map_path.stem


def flatten_choices(ch: dict) -> dict[str, object]:
    flat = {}
    for k in ("title", "for", "purpose", "show", "links", "ignore", "documented"):
        if k in ch:
            flat[k] = ch[k]
    for tid, t in (ch.get("things") or {}).items():
        if isinstance(t, dict):
            for f in THING_FIELDS:
                if f in t:
                    flat[f"things\t{canon(tid)}\t{f}"] = t[f]
            flat[f"thingid\t{canon(tid)}"] = tid
    for kname, k in (ch.get("kinds") or {}).items():
        if isinstance(k, dict):
            for f in ("shape", "colour"):
                if f in k:
                    flat[f"kinds\t{kname}\t{f}"] = k[f]
    return flat


def key_words(key: str, m: dict) -> str:
    parts = key.split("\t")
    if parts[0] == "things":
        return f"{m.get('thing_ids', {}).get(parts[1], parts[1])} {parts[2]}"
    if parts[0] == "kinds":
        return f"kind '{parts[1]}' {parts[2]}"
    return parts[0]


def take_in_choices(m: dict, choices_path: Path) -> list[str]:
    """Pin every value that differs from what the script last wrote out. An entry a person edited is kept whole."""
    if not choices_path.exists():
        return []
    ch = load_json(choices_path, "choices file")
    for k, typ in (("things", dict), ("kinds", dict), ("links", dict), ("ignore", list), ("documented", list)):
        if k in ch and not isinstance(ch[k], typ):
            raise Stop(f"In the choices file {choices_path}, '{k}' must be a "
                       f"{'list in square brackets' if typ is list else 'block in curly brackets'}.")
    for tid, t in (ch.get("things") or {}).items():
        if not isinstance(t, dict):
            raise Stop(f"In the choices file {choices_path}, thing '{tid}' must be a block in curly brackets.")
        if "what" in t and t["what"] not in ("source", "built", "output", "skip"):
            raise Stop(f"In the choices file {choices_path}, thing '{tid}' has what '{t['what']}'; use source, built, output or skip.")
        if "show" in t and t["show"] not in ("auto", "yes", "no"):
            raise Stop(f"In the choices file {choices_path}, thing '{tid}' has show '{t['show']}'; use auto, yes or no.")
    for kname, k in (ch.get("kinds") or {}).items():
        if not isinstance(k, dict):
            raise Stop(f"In the choices file {choices_path}, kind '{kname}' must be a block in curly brackets.")
    show = ch.get("show", "everything")
    if not (show == "everything" or (isinstance(show, list) and all(isinstance(x, str) for x in show))):
        raise Stop(f"In the choices file {choices_path}, 'show' must be \"everything\" or a list of paths in square brackets.")
    links = ch.get("links", {})
    for side in ("add", "remove"):
        for pair in (links.get(side) or []):
            if not (isinstance(pair, (list, tuple)) and len(pair) == 2) and not isinstance(pair, dict):
                raise Stop(f"In the choices file {choices_path}, links {side} holds {pair!r}; each must be a [from, to] pair.")
    new_flat, old_flat = flatten_choices(ch), flatten_choices(m.get("written") or {})
    pins = m.setdefault("pins", {})
    changed, edited = [], set()
    for key, val in new_flat.items():
        if key.startswith("thingid\t"):
            m.setdefault("thing_ids", {})[key.split("\t")[1]] = val
            continue
        if key not in old_flat or old_flat[key] != val:
            if pins.get(key) != val:
                changed.append(key)
            pins[key] = val
            if key.startswith("things\t"):
                edited.add(key.split("\t")[1])
    for c in edited:
        for f in THING_FIELDS:
            k = f"things\t{c}\t{f}"
            if k in new_flat:
                pins[k] = new_flat[k]
    return changed


def pin(m: dict, key: str, default):
    return m.get("pins", {}).get(key, default)


def unit_answer_path(work: Path, unit: str) -> Path:
    if unit.endswith("/"):
        safe = re.sub(r"[^A-Za-z0-9._-]+", "-", unit.rstrip("/").replace("/", "__")) + "-folder"
        return work / f"answer-{safe}.txt"
    return answer_path(work, unit)


# ---------------------------------------------------------------- the model: from answers to boxes

class Model:
    def __init__(self, m: dict, folder: Path, work: Path, scan: Scan):
        self.m, self.folder, self.work, self.scan = m, folder, work, scan
        self.things: dict[str, dict] = {}
        self.edges: set[tuple[str, str]] = set()
        self.not_placed: list[dict] = []
        self.unsure: list[tuple[str, str]] = []
        self.left_off: list[str] = []
        self.problems: list[str] = []
        self.lost_feed: set[str] = set()
        self.unit_things: dict[str, set] = {}
        self.edge_by: dict[tuple[str, str], str] = {}
        self.idx_words = index_words(scan)

    def np(self, path: str, reason: str, fix: str) -> None:
        self.not_placed.append({"path": path, "reason": reason, "fix": fix})

    def add_thing(self, tid: str) -> str:
        c = canon(tid)
        if c not in self.things:
            self.things[c] = {"id": self.m.get("thing_ids", {}).get(c, tid), "name": None, "says": None,
                              "name_from": None, "makers": set(), "takers": set()}
        return c

    def placed_answers(self) -> dict[str, dict]:
        """Each unit's answer in force: its documentation's, unless this round reads everything and a reader answered."""
        res = {}
        read_all = self.m.get("read_all")
        for u, c in self.m.get("code", {}).items():
            reader_ok = c.get("answer") is not None and c.get("answer_fp") == c.get("fingerprint")
            if c.get("doc") is not None and not (read_all and reader_ok):
                res[u] = c["doc"]
            elif reader_ok:
                res[u] = c["answer"]
        return res

    def tid(self, e: dict, unit: str) -> str | None:
        p = e["path"].strip()
        if p.lower().startswith("database "):
            t = self.scan.thing_id("database " + p.split(None, 1)[1])
        else:
            q = inside_path(p, self.folder)
            if q is None:
                self.problems.append(f"{unit}: its reader named {p}, which is the project itself or outside it; left out")
                return None
            t = self.scan.thing_id(q)
        if t is None:
            self.np(p, f"the reader of {unit} gave a pattern too general to name one set of files",
                    "nothing to do unless the user names these files; the next reader of that file may be narrower")
            return None
        c = self.add_thing(t)
        self.unit_things.setdefault(unit, set()).add(c)
        return c

    def build_graph(self) -> None:
        answers = self.placed_answers()
        code = self.m.get("code", {})
        unplaced = {u for u, c in code.items() if u not in answers and c.get("status")}
        for a in answers.values():   # reader patterns first, so an exact path and its pattern meet as one thing
            for e in a["takes"] + a["makes"]:
                if "*" in e["path"] and not e["path"].lower().startswith("database "):
                    self.scan.thing_id(norm_rel(e["path"], self.folder))

        def takes_of(u, seen):
            if u in seen or u not in answers or u.endswith("/"):
                return set()
            seen.add(u)
            got = {c for c in (self.tid(t, u) for t in answers[u]["takes"]) if c}
            for call in answers[u]["calls"]:
                cu = self.match_code(call)
                if cu:
                    got |= takes_of(cu, seen)
            return got

        for u in sorted(answers):
            a = answers[u]
            by_doc = a.get("by") == "doc"
            if u.endswith("/"):
                # a folder reader: its takes feed this output, and its first makes line names it, whatever path it wrote
                d = self.add_thing(u)
                self.unit_things.setdefault(u, set()).add(d)
                if a["makes"]:
                    self.offer(d, a["makes"][0], maker=True, doc=by_doc)
                for e in a["takes"]:
                    c = self.tid(e, u)
                    if c and c != d:
                        self.things[c]["takers"].add(u)
                        self.offer(c, e, maker=False, doc=by_doc)
                        self.edges.add((c, d))
                        self.edge_by[(c, d)] = "doc" if by_doc else "reader"
            else:
                ins = takes_of(u, set())
                for e in a["takes"]:
                    c = self.tid(e, u)
                    if c:
                        self.things[c]["takers"].add(u)
                        self.offer(c, e, maker=False, doc=by_doc)
                for e in a["makes"]:
                    c = self.tid(e, u)
                    if not c:
                        continue
                    self.things[c]["makers"].add(u)
                    self.offer(c, e, maker=True, doc=by_doc)
                    for i in ins:
                        if i != c and not (c.endswith("/") and i == c):
                            self.edges.add((i, c))
                            self.edge_by.setdefault((i, c), "doc" if by_doc else "reader")
            for doubt in a["unsure"]:
                self.unsure.append((u, doubt))
        for u in sorted(unplaced):
            what = "folder" if u.endswith("/") else "file"
            self.np(u, code[u]["status"], f"leave it off and tell the user; the {what} gets a new reader when it changes")
        for o in self.scan.outputs:
            self.add_thing(o)
        for t in self.scan.data_things() + ["database " + t for t in sorted(self.scan.tables)]:
            self.add_thing(t)   # candidates the scan found; drawn only when a reader links them
        for u, g in self.scan.guess.items():
            for t in g["makes"]:
                if canon(t) in self.things:
                    self.things[canon(t)]["guess_made"] = True
        for key, val in self.m.get("pins", {}).items():
            parts = key.split("\t")
            if parts[0] == "things" and parts[2] == "what" and val == "output":
                self.add_thing(self.m.get("thing_ids", {}).get(parts[1], parts[1]))
        maybe = set()
        for u in unplaced:
            g = self.scan.guess.get(u, {})
            for t in g.get("makes", set()) | g.get("mentions", set()):
                c = canon(t)
                if c in self.things and not self.things[c]["makers"] and not c.startswith("database "):
                    maybe.add((c, u))
        for c, u in sorted(maybe):
            if c in self.things and not self.things[c].get("dropped"):
                self.drop(c, f"it may be made by {u}, which could not be placed", "nothing; it follows that file")
        links = pin(self.m, "links", self.m.get("written", {}).get("links", {"add": [], "remove": []})) or {}
        for pair in links.get("add", []) or []:
            a, b = self.pair(pair)
            if a and b:
                self.edges.add((a, b))
            else:
                self.problems.append(f"links add {pair}: could not find both ends among the things")
        for pair in links.get("remove", []) or []:
            a, b = self.pair(pair)
            if a and b and (a, b) in self.edges:
                self.edges.discard((a, b))
            else:
                self.problems.append(f"links remove {pair}: there is no such line")

    def match_code(self, p: str) -> str | None:
        r = norm_rel(p, self.folder).lower()
        for u in self.m.get("code", {}):
            if not u.endswith("/") and (u.lower() == r or u.lower().endswith("/" + r)):
                return u
        return None

    def offer(self, c: str, entry: dict, maker: bool, doc: bool = False) -> None:
        t = self.things[c]
        if doc:
            t["settled"] = True
            if entry.get("name") and not t.get("doc_name"):
                t["doc_name"] = entry["name"]
            if entry.get("says") and not t.get("doc_says"):
                t["doc_says"] = entry["says"]
            return
        if t["name_from"] == "maker":
            return
        if t["name_from"] is None or maker:
            t["name"], t["says"], t["name_from"] = entry["name"], entry["says"], ("maker" if maker else "taker")

    def pair(self, pair) -> tuple[str | None, str | None]:
        if isinstance(pair, dict):
            pair = [pair.get("from"), pair.get("to")]
        if not isinstance(pair, (list, tuple)) or len(pair) != 2:
            return None, None
        return self.find(str(pair[0])), self.find(str(pair[1]))

    def find(self, q: str) -> str | None:
        ql = q.strip().lower()
        if ql in self.things:
            return ql
        for c in self.things:
            if (self.value(c, "name") or "").lower() == ql or c.rstrip("/").endswith("/" + ql.rstrip("/")) \
                    or posixpath.basename(c.rstrip("/")) == ql.rstrip("/"):
                return c
        return None

    def drop(self, c: str, why: str, fix: str) -> None:
        self.np(self.things[c]["id"], why, fix)
        self.lost_feed |= {b for a, b in self.edges if a == c}
        self.edges = {(a, b) for a, b in self.edges if c not in (a, b)}
        self.things[c]["dropped"] = True   # kept in the choices file, never drawn

    def value(self, c: str, field: str):
        key = f"things\t{c}\t{field}"
        if key in self.m.get("pins", {}):
            return self.m["pins"][key]
        return self.guess_value(c, field)

    def is_pinned(self, c: str, field: str) -> bool:
        return f"things\t{c}\t{field}" in self.m.get("pins", {})

    def guess_value(self, c: str, field: str):
        t = self.things[c]
        if field == "what":
            if c in {canon(o) for o in self.scan.outputs} or looks_handed_out(t["id"]):
                return "output"
            return "built" if (t["makers"] or t.get("guess_made") or any(b == c for _, b in self.edges)) else "source"
        if field == "name":
            if t["name"]:
                return t["name"]
            if t.get("doc_name"):
                return t["doc_name"]
            return humanize(t["id"]) if t.get("settled") else ""
        if field == "says":
            if t["says"]:
                return t["says"]
            if t.get("doc_says"):
                return t["doc_says"]
            if t.get("settled") and self.idx_words.get(t["id"].rstrip("/").lower()):
                return self.idx_words[t["id"].rstrip("/").lower()]
            return self.default_says(c) if t.get("settled") else ""
        if field == "show":
            return "auto"
        if field == "kind":
            return self.guess_kind(c)
        return None

    def default_says(self, c: str) -> str:
        """A plain sentence written from the map in a fixed pattern."""
        what = self.value(c, "what")
        feeders = sorted({self.value(a, "name") for a, b in self.edges if b == c and a in self.things} - {""})
        if what == "source":
            return "A database table." if c.startswith("database ") else "A file handed over."
        kind = str(self.value(c, "kind") or "thing").lower()
        art = "An" if kind[:1] in "aeiou" else "A"
        if what == "output":
            return f"{art} {kind} built from {join_names(feeders)}." if feeders else f"{art} {kind}."
        return f"Built from {join_names(feeders)}." if feeders else "A data file the project builds."

    def words_source(self, c: str) -> str:
        """Where a thing's name and sentence come from, for the choices file."""
        t = self.things[c]
        if self.is_pinned(c, "name") or self.is_pinned(c, "says"):
            return "a person"
        if t["name"]:
            return "a reader"
        if t.get("doc_name") or t.get("doc_says") or (t.get("settled") and self.idx_words.get(t["id"].rstrip("/").lower())):
            return "the documentation" + ("; the rest is a plain default" if not (t.get("doc_name") and t.get("doc_says")) else "")
        if t.get("settled"):
            return "a plain default from the file name and the map"
        return "none yet"

    def label(self, c: str) -> str:
        n = self.value(c, "name") if c in self.things else ""
        i = self.things[c]["id"] if c in self.things else c
        return f"{n} ({i})" if n else i

    def guess_kind(self, c: str) -> str:
        w = self.value(c, "what")
        tid = self.things[c]["id"]
        e = ext_of(tid)
        if c.startswith("database "):
            return "Database table"
        if w == "output":
            if tid.endswith("/"):
                names = {posixpath.basename(f).lower() for f in self.scan.files if f.lower().startswith(c)}
                for marker, kind in (("deck.json", "Slide deck"), ("report.json", "Report"), ("dashboard.json", "Dashboard")):
                    if marker in names:
                        return kind
                if "deck" in c or "slides" in c or "presentation.html" in names:
                    return "Slide deck"
                if "dashboard.json" in names or "dashboard" in c or "package.json" in names:
                    return "Dashboard"
                if "report.json" in names or "report" in c:
                    return "Report"
                return "Web page"
            if e in EXCEL_EXT:
                return "Excel file"
            if e in {".html", ".htm"}:
                return "Web page"
            if e in {".pptx", ".ppt"}:
                return "Slide deck"
            if e in {".pdf", ".docx", ".doc"}:
                return "Report"
            if e in PICTURE_EXT:
                return "Chart"
            return "Something people see"
        if w == "source":
            return "File handed over"
        return "Prepared data"

    def kinds(self, used: list[str]) -> dict[str, dict]:
        res, taken = {}, set()
        for k in used:
            shape = pin(self.m, f"kinds\t{k}\tshape", None)
            colour = pin(self.m, f"kinds\t{k}\tcolour", None)
            d = DEFAULT_KINDS.get(k)
            if shape is None or colour is None:
                if d and (shape or d[0], colour or d[1]) not in taken:
                    shape, colour = shape or d[0], colour or d[1]
                else:
                    for s in SHAPES:
                        for n in range(1, 9):
                            if (shape or s, colour or f"fill-{n}") not in taken:
                                shape, colour = shape or s, colour or f"fill-{n}"
                                break
                        if shape and colour:
                            break
            taken.add((shape, colour))
            res[k] = {"shape": shape, "colour": colour}
        return res

    def output_gap(self, c: str) -> str:
        """Why an output has nothing feeding it."""
        code = self.m.get("code", {})
        tid = self.things[c]["id"]
        if tid.endswith("/"):
            u = next((u for u in code if u.lower() == c), None)
            if u and code[u].get("status"):
                return f"its folder's reader gave nothing usable ({code[u]['status']})"
            if u and code[u].get("answer") is not None:
                return "its folder's reader found nothing it takes from outside its folder"
            return "its folder has not been read"
        if self.things[c]["makers"]:
            return "the code that makes it takes nothing that is on the map"
        return "no code that was read makes it"

    # ---------------- from the thing graph to what is drawn
    def visible(self):
        what = {c: self.value(c, "what") for c in self.things}
        for c in sorted(c for c, w in what.items() if w == "skip"):
            self.left_off.append(f"{self.label(c)}: marked skip")
        edges = {(a, b) for a, b in self.edges if what.get(a) != "skip" and what.get(b) != "skip"}
        for a, b in sorted(e for e in edges if what[e[1]] == "source" or (what[e[0]] == "output" and what[e[1]] != "output")):
            self.left_off.append(f"line {self.label(a)} -> {self.label(b)}: "
                                 + ("a source takes nothing in" if what[b] == "source" else "a thing people see feeds only other things people see"))
        edges = {(a, b) for a, b in edges if what[b] != "source" and not (what[a] == "output" and what[b] != "output")}
        for a, b in self.loop_edges(edges):
            self.left_off.append(f"line {self.label(a)} -> {self.label(b)}: it would close a loop")
            edges.discard((a, b))
        nodes = {c for c, w in what.items() if w != "skip" and not self.things[c].get("dropped")}
        changed = True
        while changed:
            changed = False
            for c in sorted(nodes):
                if what[c] in ("built", "output") and c in self.lost_feed and not any(b == c for _, b in edges):
                    self.np(self.things[c]["id"], "everything feeding it could not be placed", "nothing; it follows what it is built from")
                    self.lost_feed |= {b for a, b in edges if a == c}
                    nodes.discard(c)
                    edges = {(a, b) for a, b in edges if c not in (a, b)}
                    changed = True
        show = pin(self.m, "show", self.m.get("written", {}).get("show", "everything"))
        if show == "everything":
            asked = {c for c in nodes if what[c] == "output"}
        else:
            named = set()
            for q in show:
                f = self.find(q)
                if f and f in nodes:
                    named.add(f)
                else:
                    self.problems.append(f"show names '{q}', which is not among the things")
            keep = set(named)
            for start in named:
                for forward in (True, False):
                    stack = [start]
                    while stack:
                        x = stack.pop()
                        for a, b in edges:
                            nxt = b if forward and a == x else a if not forward and b == x else None
                            if nxt and nxt not in keep:
                                keep.add(nxt)
                                stack.append(nxt)
            asked = {c for c in keep if what[c] == "output"}
            nodes &= keep
            edges = {(a, b) for a, b in edges if a in nodes and b in nodes}
        self.asked = asked
        linked = {a for a, _ in edges} | {b for _, b in edges}
        for c in sorted(nodes - linked):
            if what[c] == "output":
                self.np(self.things[c]["id"], f"nothing feeds it: {self.output_gap(c)}",
                        "check it is marked output and its folder is not ignored; if its reader could not tell, leave it off and tell the user")
            else:
                self.left_off.append(f"{self.label(c)}: nothing on the map links to it")
            nodes.discard(c)

        def outs(x):
            return {b for a, b in edges if a == x}

        def ins(x):
            return {a for a, b in edges if b == x}
        for c in self.topo(nodes, edges):
            s = self.value(c, "show")
            if what[c] != "built" or s == "yes":
                continue
            o = outs(c)
            if s == "no" or (s == "auto" and len(o) == 1 and what[next(iter(o))] != "output"):
                for a in ins(c):
                    for b in o:
                        edges.add((a, b))
                edges = {(a, b) for a, b in edges if c not in (a, b)}
                nodes.discard(c)
                self.left_off.append(f"{self.label(c)}: " + ("marked show no; its lines pass through" if s == "no"
                                     else "only on the way to one other file; its lines pass through"))
        groups: dict[tuple, list[str]] = {}
        for c in nodes:
            if what[c] in ("built", "source") and self.value(c, "show") == "auto":
                groups.setdefault((self.value(c, "kind"), frozenset(ins(c)), frozenset(outs(c))), []).append(c)
        stacks = {}
        for members in groups.values():
            if len(members) >= 3:
                members.sort()
                stacks[members[0]] = members
                for c in members[1:]:
                    nodes.discard(c)
                    edges = {(a, b) for a, b in edges if c not in (a, b)}
                    self.left_off.append(f"{self.label(c)}: shown inside the stack '{self.value(members[0], 'name')}'")
        # never a box on a placeholder: a thing nobody has described is not drawn
        for c in sorted(nodes):
            if not (str(self.value(c, "name") or "").strip() and str(self.value(c, "says") or "").strip()):
                self.np(self.things[c]["id"], "no description yet: no reader or person has given it a name and a sentence",
                        "nothing, unless the user names it; then set name and says in the choices file in the user's words")
                nodes.discard(c)
                edges = {(a, b) for a, b in edges if c not in (a, b)}
        changed = True
        while changed:
            changed = False
            for c in sorted(nodes):
                if what[c] != "source" and not ins(c):
                    reason = (f"nothing feeds it: {self.output_gap(c)}" if what[c] == "output"
                              else "everything feeding it is not on the page")
                    self.np(self.things[c]["id"], reason, "fix what feeds it, listed above, or leave it off")
                elif what[c] == "source" and not outs(c):
                    self.np(self.things[c]["id"], "nothing it feeds is on the page", "fix what it feeds, listed above, or leave it off")
                else:
                    continue
                nodes.discard(c)
                edges = {(a, b) for a, b in edges if c not in (a, b)}
                changed = True
        return nodes, edges, what, stacks

    @staticmethod
    def loop_edges(edges) -> list[tuple[str, str]]:
        """Lines that close a loop, found by a depth-first walk; removing them leaves the flow one-way."""
        succ: dict[str, list[str]] = {}
        for a, b in sorted(edges):
            succ.setdefault(a, []).append(b)
        state, back = {}, []

        def walk(x):
            state[x] = 1
            for y in succ.get(x, []):
                if state.get(y) == 1:
                    back.append((x, y))
                elif not state.get(y):
                    walk(y)
            state[x] = 2
        for n in sorted(succ):
            if not state.get(n):
                walk(n)
        return back

    @staticmethod
    def topo(nodes, edges):
        order, seen = [], set()

        def visit(x, path):
            if x in seen or x in path:
                return
            path.add(x)
            for a, b in sorted(edges):
                if b == x and a in nodes:
                    visit(a, path)
            seen.add(x)
            order.append(x)
        for n in sorted(nodes):
            visit(n, set())
        return order


# ---------------------------------------------------------------- building the page data

def layout_columns(nodes, edges, what):
    depth = {}
    for c in Model.topo(nodes, edges):
        preds = [a for a, b in edges if b == c and a in depth]
        depth[c] = 0 if what[c] == "source" or not preds else 1 + max(depth[a] for a in preds)
    built_depths = [depth[c] for c in nodes if what[c] == "built"]
    max_built = max(built_depths) if built_depths else 0
    odepth = {}   # an output fed by another output sits further right
    for c in Model.topo(nodes, edges):
        if what[c] == "output":
            ups = [odepth[a] for a, b in edges if b == c and what.get(a) == "output" and a in odepth]
            odepth[c] = 1 + max(ups) if ups else 0
    col = {}
    for c in nodes:
        col[c] = 0 if what[c] == "source" else max_built + 1 + odepth[c] if what[c] == "output" else max(1, depth[c])
    ncols = max(col.values()) + 1 if col else 1
    columns = [sorted([c for c in nodes if col[c] == k]) for k in range(ncols)]
    pos = {c: i for colm in columns for i, c in enumerate(colm)}
    for sweep in range(6):
        rng = range(1, ncols) if sweep % 2 == 0 else range(ncols - 2, -1, -1)
        for k in rng:
            def bary(c):
                nb = [pos[a] for a, b in edges if b == c and a in pos and col[a] < k] if sweep % 2 == 0 else \
                     [pos[b] for a, b in edges if a == c and b in pos and col[b] > k]
                return sum(nb) / len(nb) if nb else pos[c]
            columns[k].sort(key=lambda c: (bary(c), c))
            for i, c in enumerate(columns[k]):
                pos[c] = i
    return columns, max_built


def page_data(model: Model, nodes, edges, what, stacks, title, audience, purpose):
    columns, max_built = layout_columns(nodes, edges, what) if nodes else ([], 0)
    used_kinds = []
    for colm in columns:
        for c in colm:
            k = model.value(c, "kind")
            if k not in used_kinds:
                used_kinds.append(k)
    kinds = model.kinds(used_kinds)
    kid = {k: f"k{i + 1}" for i, k in enumerate(used_kinds)}
    ids, boxes, n = {}, [], 0
    for ci, colm in enumerate(columns):
        for oi, c in enumerate(colm):
            n += 1
            ids[c] = f"b{n}"
            count = sum(max(1, model.scan.stack_count(model.things[x]["id"])) for x in stacks.get(c, [c]))
            box = {"id": ids[c], "name": model.value(c, "name"), "kind": kid[model.value(c, "kind")], "column": ci,
                   "order": oi + 1, "about": model.value(c, "says")}
            if count >= 2:
                box["stack"] = count
            boxes.append((c, box))
    nm = {c: b["name"] for c, b in boxes}

    def feeders(c):
        return [a for a, b in edges if b == c]
    for c, box in boxes:
        if what[c] != "output":
            continue
        direct = sorted(nm[a] for a in feeders(c))
        seen, stack, srcs = set(), list(feeders(c)), set()
        while stack:
            x = stack.pop()
            if x in seen:
                continue
            seen.add(x)
            if what[x] == "source":
                srcs.add(nm[x])
            stack.extend(feeders(x))
        back = sorted(srcs - set(direct))
        direct_src = all(what[a] == "source" for a in feeders(c))
        box["feeds"] = f"It is built from {join_names(direct)}." + (
            f" Those go back to {join_names(back)}." if back else " Those are where the data starts." if direct_src
            else f" Everything behind it goes back to {join_names(sorted(srcs))}.")
    srcs = [nm[c] for c in columns[0]] if columns else []
    built_n = sum(len(colm) for colm in columns[1:max_built + 1])
    outs = [nm[c] for colm in columns[max_built + 1:] for c in colm] if len(columns) > 1 else []
    intro = [purpose] if purpose else []
    if srcs:
        intro.append(f"It starts from {cw(len(srcs))} source{'s' if len(srcs) != 1 else ''}: {join_names(srcs)}."
                     if len(srcs) <= 6 else f"It starts from {cw(len(srcs))} sources, shown on the left.")
    if built_n:
        intro.append(f"From these, {cw(built_n)} data file{'s are' if built_n != 1 else ' is'} built.")
    if outs:
        intro.append(f"People see the results in {join_names(['the ' + o for o in outs])}.")
    stages = [{"heading": STAGES[0], "columns": 1}]
    if max_built:
        stages.append({"heading": STAGES[1], "columns": max_built})
    if len(columns) > 1:
        stages.append({"heading": STAGES[2], "columns": len(columns) - max_built - 1})
    data = {
        "title": title, "audience": audience, "date": today(), "intro": intro, "stages": stages,
        "kinds": {kid[k]: {"label": k, "shape": kinds[k]["shape"], "colour": kinds[k]["colour"]} for k in used_kinds},
        "boxes": [b for _, b in boxes],
        "links": [{"from": ids[a], "to": ids[b]} for a, b in sorted(edges) if a in ids and b in ids],
    }
    return data, {c: b for c, b in boxes}, kinds


DATA_TAG = re.compile(r'<script type="application/json" id="map-data">', re.I)


def data_tags(html: str) -> list[tuple[int, int]]:
    """Where each map-data block's content starts and ends, ignoring any that sit inside an HTML comment."""
    comments = [(m.start(), m.end()) for m in re.finditer(r"<!--.*?(?:-->|\Z)", html, re.S)]
    res = []
    for m in DATA_TAG.finditer(html):
        if any(a <= m.start() < b for a, b in comments):
            continue
        close = html.find("</script>", m.end())
        res.append((m.end(), close if close >= 0 else len(html)))
    return res


def page_whole(html: str, data: dict) -> list[str]:
    """Plain-text checks that the written page will draw: the drawing parts are outside comments and the data reads back."""
    bad = []
    if html.count("<!--") != html.count("-->"):
        bad.append("a comment is never closed, so the rest of the page would be hidden")
    bare = re.sub(r"<!--.*?(?:-->|\Z)", "", html, flags=re.S)
    if "<style>" not in bare:
        bad.append("the style block is missing or inside a comment")
    if not re.search(r"<script>\s*\(function", bare):
        bad.append("the drawing code is missing or inside a comment")
    tags = data_tags(html)
    if len(tags) != 1:
        bad.append(f"the page holds {len(tags)} data blocks outside comments, not one")
    else:
        try:
            if json.loads(html[tags[0][0]:tags[0][1]]) != data:
                bad.append("the data block does not read back as written")
        except json.JSONDecodeError as e:
            bad.append(f"the data block does not read back ({e.msg})")
    return bad


def write_page(page: Path, data: dict) -> str:
    try:
        tpl = TEMPLATE.read_text(encoding="utf-8")
    except OSError:
        raise Stop(f"The page template is missing: {TEMPLATE}.")
    # Every "<" in the data is written as <, so no text in it can close the block or open a comment.
    blob = json.dumps(data, indent=1, ensure_ascii=False).replace("<", "\\u003c")
    tags = data_tags(tpl)
    if len(tags) != 1:
        raise Stop(f"The page template must hold exactly one map-data block outside comments, and holds {len(tags)}: {TEMPLATE}.")
    start, end = tags[0]
    html = tpl[:start] + "\n" + blob + "\n" + tpl[end:]
    page.parent.mkdir(parents=True, exist_ok=True)
    page.write_text(html, encoding="utf-8")
    return html


def run_checks(model: Model, data: dict, kinds: dict, html: str, title: str, purpose: str, boxmap: dict):
    pal = palette()
    text_rgb = to_rgb(TEXT_COLOUR, pal)
    ids = {b["id"]: b for b in data["boxes"]}
    path = {b["id"]: model.things[c]["id"] for c, b in boxmap.items()}
    last = max((b["column"] for b in data["boxes"]), default=0)
    feeds_in = {b: [] for b in ids}
    feeds_out = {b: [] for b in ids}
    bad_lines = []
    for l in data["links"]:
        if l["from"] in ids and l["to"] in ids:
            feeds_in[l["to"]].append(l["from"])
            feeds_out[l["from"]].append(l["to"])
        else:
            bad_lines.append(f"a line from {l['from']} to {l['to']}")
    is_src = {i: ids[i]["column"] == 0 for i in ids}
    out_ids = {b["id"] for c, b in boxmap.items() if model.value(c, "what") == "output"}
    is_out = {i: i in out_ids for i in ids}

    def reaches_source(i, seen):
        if is_src[i]:
            return True
        seen.add(i)
        return any(reaches_source(a, seen) for a in feeds_in[i] if a not in seen)
    no_feed = [f"{path[i]}: nothing feeds it" for i in ids if not is_src[i] and not feeds_in[i]]
    no_trace = [f"{path[i]}: no source behind it" for i in ids if is_out[i] and not reaches_source(i, set())]
    idle_src = [f"{path[i]}: it feeds nothing" for i in ids if is_src[i] and not feeds_out[i]]
    on_page = set(boxmap)
    missing_out = [f"{model.things[c]['id'] if c in model.things else c}: not on the page (see Not on the page)"
                   for c in sorted(getattr(model, "asked", set())) if c not in on_page]
    kind_bad, seen_pairs = [], {}
    for k, v in kinds.items():
        if v["shape"] not in SHAPES:
            kind_bad.append(f"kind '{k}' shape: '{v['shape']}' is not on offer")
        pair = (v["shape"], str(v["colour"]).lower())
        if pair in seen_pairs:
            kind_bad.append(f"kinds '{k}' and '{seen_pairs[pair]}' share shape and colour")
        seen_pairs[pair] = k
    colour_bad = []
    for k, v in kinds.items():
        rgb = to_rgb(v["colour"], pal)
        if rgb is None:
            colour_bad.append(f"kind '{k}' colour: cannot read '{v['colour']}'; use fill-1 to fill-8, #rrggbb or rgb()")
        else:
            ratio = contrast(rgb, text_rgb)
            if ratio < 4.5:
                colour_bad.append(f"kind '{k}' colour: {v['colour']} gives {ratio:.1f} to 1 with the names, at least 4.5 needed")
    real_bad = []
    for i, b in ids.items():
        for field, val in (("name", b["name"]), ("says", b["about"])):
            if not str(val or "").strip() or str(val).strip().lower() in PLACEHOLDERS:
                real_bad.append(f"{path[i]} {field}: '{val}' is not a real {'name' if field == 'name' else 'sentence'}")
    by_name: dict[str, list[str]] = {}
    for i, b in ids.items():
        by_name.setdefault(str(b["name"]).strip().lower(), []).append(path[i])
    dup = [f"'{ids[next(i for i in ids if path[i] == ps[0])]['name']}' on {', '.join(ps)}" for n, ps in by_name.items() if len(ps) > 1]
    long_names = [f"{path[i]} name: {count_words(b['name'])} words, limit is 5 ('{b['name']}')"
                  for i, b in ids.items() if count_words(b["name"]) > 5]
    long_sents = [f"{path[i]} says: {count_words(b['about'])} words, limit is 20"
                  for i, b in ids.items() if count_words(b["about"]) > 20]
    if count_words(purpose) > 20:
        long_sents.append(f"purpose: {count_words(purpose)} words, limit is 20")
    banned = banned_words()
    texts = [("title", "title", title), ("purpose", "purpose", purpose or "")]
    texts += [(path[i], "name", b["name"]) for i, b in ids.items()] + [(path[i], "says", b["about"] or "") for i, b in ids.items()]
    word_bad, file_bad = [], []
    for where, field, t in texts:
        for w in banned:
            if re.search(r"(?<![A-Za-z0-9])" + re.escape(w) + r"(?![A-Za-z0-9])", str(t), re.I):
                word_bad.append(f"{where if where == field else where + ' ' + field}: '{w}' in '{t}'")
        if FILELIKE.search(str(t)):
            file_bad.append(f"{where if where == field else where + ' ' + field}: '{t}'")
    outside = re.findall(r"<script[^>]+\bsrc\s*=|<link[^>]+\bhref\s*=|@import|url\(\s*['\"]?(?:https?:)?//|"
                         r"\bsrc\s*=\s*['\"](?:https?:)?//", html, re.I)
    outside += [m for m in re.findall(r"https?://[^\s'\"<>)]+", html) if "www.w3.org/" not in m]
    checks = [
        ("The page has boxes", [] if data["boxes"] else ["the page has no boxes: nothing could be placed"]),
        ("Every line joins two boxes that exist", bad_lines),
        ("Every box except a source has something feeding it", no_feed),
        ("Every output traces back to a source", no_trace),
        ("Every source feeds something", idle_src),
        ("Every thing people see that was asked for is on the page", missing_out),
        ("Every box has a real name and sentence", real_bad),
        ("No two boxes share a name", dup),
        ("Each kind has its own shape and colour", kind_bad),
        ("Every name reads on its colour", colour_bad),
        ("Names are five words at most", long_names),
        ("Sentences are 20 words at most", long_sents),
        ("No banned word", word_bad),
        ("Nothing that looks like a file name", file_bad),
        ("The page loads nothing from outside", outside),
        ("The page is whole and will draw", page_whole(html, data)),
    ]
    warnings = []
    if len(data["boxes"]) > 30:
        warnings.append(f"{len(data['boxes'])} boxes: more than 30 is hard to read; consider showing one part")
    return checks, warnings


# ---------------------------------------------------------------- the choices file written out

def choices_out(model: Model) -> dict:
    m = model.m
    w = m.get("written", {})

    def p(key, default):
        return pin(m, key, default)
    things = {}
    for c in sorted(model.things):
        t = model.things[c]
        things[t["id"]] = {f: model.value(c, f) for f in THING_FIELDS}
        things[t["id"]]["words from (read only)"] = model.words_source(c)
    kinds = model.kinds(sorted({v["kind"] for v in things.values()}))
    pal = palette()
    return {
        "_how": "Change what is wrong, then run build. Whatever you change is kept through every later update. "
                "'on offer' is read only.",
        "title": p("title", w.get("title", "")),
        "for": p("for", w.get("for", "")),
        "purpose": p("purpose", w.get("purpose", "")),
        "show": p("show", w.get("show", "everything")),
        "things": things,
        "kinds": kinds,
        "links": p("links", w.get("links", {"add": [], "remove": []})),
        "documented": p("documented", w.get("documented", [])),
        "ignore": p("ignore", w.get("ignore", [])),
        "on offer (read only)": {
            "what": ["source", "built", "output", "skip"],
            "show": ["auto", "yes", "no"],
            "shapes": SHAPES,
            "colours": {k: v for k, v in sorted(pal.items(), key=lambda kv: int(kv[0].split("-")[1]))},
            "colour note": "Any CSS colour also works (#rrggbb or rgb()); it must stay light enough for dark text.",
        },
    }


def choices_diff(old: dict, new: dict) -> list[str]:
    res = []
    ot, nt = old.get("things", {}) or {}, new.get("things", {})
    for t in sorted(set(nt) - set(ot)):
        res.append(f"added {t}")
    for t in sorted(set(ot) - set(nt)):
        res.append(f"removed {t}")
    for t in sorted(set(ot) & set(nt)):
        for f in THING_FIELDS:
            if ot[t].get(f) != nt[t].get(f):
                res.append(f"{t} {f}: '{ot[t].get(f)}' -> '{nt[t].get(f)}'")
    ok, nk = old.get("kinds", {}) or {}, new.get("kinds", {})
    for k in sorted(set(nk) - set(ok)):
        res.append(f"added kind '{k}'")
    for k in sorted(set(ok) - set(nk)):
        res.append(f"removed kind '{k}' (no thing uses it now)")
    for k in sorted(set(ok) & set(nk)):
        if ok[k] != nk[k]:
            res.append(f"kind '{k}': {ok[k]} -> {nk[k]}")
    return res


# ---------------------------------------------------------------- commands

def check_folder(folder: Path) -> Path:
    folder = folder.expanduser().resolve()
    if not folder.exists():
        raise Stop(f"No folder at {folder}.")
    if not folder.is_dir():
        raise Stop(f"That is a file, not a folder: {folder}.")
    return folder


def index_words(scan: Scan) -> dict[str, str]:
    """A sentence an index or listing file gives for a path, matched exactly; only sentences, never column lists."""
    res: dict[str, str] = {}
    for f in doc_files(scan):
        if ext_of(f) not in {".md", ".txt", ".rst"}:
            continue
        for line in read_text(scan.root / f).splitlines():
            m = re.match(r"^\s*[-*]?\s*`?([^`|\s]+)`?\s*(?:\||[-:]\s)\s*(.+)$", line)
            if not m:
                continue
            path = m.group(1).strip().strip("/")
            parts = [x.strip() for x in m.group(2).split("|")]
            parts = [x for x in parts if x and not x.lower().startswith("run:") and not re.match(r"^[\d.]+\s*[KMG]?B$", x)]
            if not parts:
                continue
            text = max(parts, key=count_words)
            wc = count_words(text)
            if wc < 4 or text.count(",") * 2 >= wc or text.endswith("..."):
                continue
            res[path.lower()] = text if text.endswith(".") else text + "."
    return res


def doc_files(scan: Scan) -> list[str]:
    return [f for f in scan.files if f.count("/") <= 1 and DOC_RE.match(posixpath.basename(f))]


def copies_of(scan: Scan) -> dict[str, list[str]]:
    """Folders that look like copies or trial versions of an output folder: the same name with something added."""
    res: dict[str, list[str]] = {}
    outs = [d.rstrip("/") for d in scan.out_dirs]
    for d in outs:
        for e in outs:
            if e != d and posixpath.dirname(e) == posixpath.dirname(d) and posixpath.basename(e).startswith(posixpath.basename(d) + "-"):
                res.setdefault(d + "/", []).append(e + "/")
    return res


def cmd_look(folder: Path) -> int:
    folder = check_folder(folder)
    scrap = Scan(folder, []).scrap_guess
    scan = Scan(folder, scrap)
    out(f"Folder: {folder}")
    docs = doc_files(scan)
    out("Documents that describe it: " + (", ".join(docs) if docs else "none found"))
    out(f"Code files: {len(scan.code)}. Data files: {len(scan.data)}"
        + (f" ({len(scan.patterns)} set(s) of alike files)" if scan.patterns else "")
        + f". Database tables named in code: {len(scan.tables)}.")
    if scan.outputs:
        out("Likely things people see:")
        for o in scan.outputs:
            out(f"  - {o}")
    else:
        out("Likely things people see: none found; ask the user which files people open.")
    cps = copies_of(scan)
    for d, cs in sorted(cps.items()):
        out(f"Look like copies or trial versions of {d}: {', '.join(cs)}")
    copies = {c for cs in cps.values() for c in cs}
    units = list(scan.code) + list(scan.out_dirs)
    st = [u for u in units if (scan.settle_output(u) if u.endswith("/") else scan.settle_code(u))]
    rest = [u for u in units if u not in st]
    out(f"Settled by their own documentation ({len(st)}): " + (", ".join(st) if st else "none"))
    out(f"Would need a reader ({len(rest)}): " + (", ".join(rest) if rest else "none")
        + (f" ({len([u for u in rest if u in copies])} of them copies or trial versions; ignoring those needs no reader)" if copies else ""))
    tops: dict[str, int] = {}
    for f in scan.data:
        top = f.split("/")[0] + "/" if "/" in f else "(top level)"
        tops[top] = tops.get(top, 0) + 1
    if tops:
        out("Data files by folder: " + "; ".join(f"{k} {v}" for k, v in sorted(tops.items())))
    if scan.tables:
        out("Database tables: " + ", ".join(sorted(scan.tables)))
    if scrap:
        out("Old or scratch work, ignored unless you say otherwise: " + ", ".join(scrap))
    things = len(scan.data_things()) + len(scan.tables) + len(scan.outputs)
    out(f"Things that could be boxes: about {things}" + (" - more than 30: recommend one part." if things > 30 else "."))
    dm = folder / "documentation-map"
    maps = sorted(p.stem for p in dm.glob("*.json")) if dm.exists() else []
    if maps:
        out("Maps already here: " + ", ".join(maps) + " - to update one, run build on it.")
    out("next: ask the user which part, the title, who it is for and what the project is for; then run start with a --name.")
    return 0


def cmd_start(folder: Path, name: str) -> int:
    folder = check_folder(folder)
    name = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    if not name:
        raise Stop("The --name needs two or three plain words, such as whole-project.")
    map_path = folder / "documentation-map" / f"{name}.json"
    if map_path.exists():
        raise Stop(f"A map called {name} already exists: {map_path}. To update it, run build on it.")
    ignore = list(Scan(folder, []).scrap_guess)
    scan = Scan(folder, ignore)
    title_words = re.sub(r"[_\-.]+", " ", folder.name).strip()
    title_words = title_words[:1].upper() + title_words[1:]
    m = {"version": 2, "name": name, "created": today(), "code": {}, "pins": {}, "offered": [], "finished": None,
         "thing_ids": {}, "words_waiting": [],
         "written": {"title": f"{title_words}: how the pieces fit together",
                     "for": "For senior managers who want to see how the work fits together",
                     "purpose": "", "show": "everything", "links": {"add": [], "remove": []}, "ignore": ignore}}
    model = Model(m, folder, map_path.parent / "work", scan)
    for t in scan.data_things() + ["database " + t for t in sorted(scan.tables)] + scan.outputs:
        model.add_thing(t)
    for rel, g in scan.guess.items():
        for t in g["makes"]:
            if canon(t) in model.things:
                model.things[canon(t)]["makers"].add(rel)
    ch = choices_out(model)
    m["written"] = ch
    work = map_path.parent / "work"
    write_json(work / f"{name}-choices.json", ch)
    write_json(map_path, m)
    counts: dict[str, int] = {}
    for t in ch["things"].values():
        counts[t["what"]] = counts.get(t["what"], 0) + 1
    out(f"Started map '{name}'.")
    out(f"Choices file: {work / (name + '-choices.json')}")
    out("Best guesses: " + ", ".join(f"{v} {k}" for k, v in sorted(counts.items())) +
        f"; {len(ch['kinds'])} kinds; ignoring: {', '.join(ignore) or 'nothing'}.")
    out("Names and sentences are empty until readers describe each thing. Title, who it is for and purpose are yours to set.")
    cps = copies_of(scan)
    if cps:
        out("Look like copies or trial versions, not yet ignored: " + ", ".join(c for cs in cps.values() for c in cs))
    out(f"next: set the choices file, then run: python \"{Path(__file__)}\" build \"{map_path}\"")
    return 0


def prompt_line(folder: Path, unit: str, ap: Path) -> str:
    return (f"Read {SKILL / 'reader-brief.md'} and do what it says. Project: {folder}. "
            f"Read: {folder / Path(unit.rstrip('/'))}. Write your answer to: {ap}.")


def code_on_trail(model: Model, scan: Scan, show, units: list[str]) -> set[str]:
    """Units linked, by answer or by first guess, to the named things and what feeds them or they feed."""
    edges = set(model.edges)
    touch: dict[str, set] = {}
    answers = model.placed_answers()
    for u in units:
        if u.endswith("/"):
            touch[u] = {canon(u)} | {canon(x) for x in scan.out_feeds.get(u, set())}
            for x in scan.out_feeds.get(u, set()):
                edges.add((canon(x), canon(u)))
            continue
        g = scan.guess.get(u, {"takes": set(), "makes": set(), "mentions": set()})
        ins = {canon(t) for t in g["takes"]}
        outs = {canon(t) for t in g["makes"] | g["mentions"]}
        if u in answers:
            def ids(entries):
                got = set()
                for e in entries:
                    p = e["path"].strip()
                    t = scan.thing_id("database " + p.split(None, 1)[1]) if p.lower().startswith("database ") \
                        else scan.thing_id(norm_rel(p, model.folder), allow_new=False)
                    if t:
                        got.add(canon(t))
                return got
            ins, outs = ids(answers[u]["takes"]), ids(answers[u]["makes"])
        touch[u] = ins | outs
        for i in ins:
            for o in outs:
                edges.add((i, o))
    keep = set()
    nodes = {a for a, _ in edges} | {b for _, b in edges} | set(model.things)
    for q in show:
        ql = q.lower().strip()
        keep |= {n for n in nodes if n == ql or n.rstrip("/") == ql.rstrip("/") or n.rstrip("/").endswith("/" + ql.rstrip("/"))
                 or posixpath.basename(n.rstrip("/")) == ql.rstrip("/")
                 or (n in model.things and (model.value(n, "name") or "").lower() == ql)}
    frontier = list(keep)
    while frontier:
        x = frontier.pop()
        for a, b in edges:
            for y in ((b,) if a == x else ()) + ((a,) if b == x else ()):
                if y not in keep:
                    keep.add(y)
                    frontier.append(y)
    return {u for u, t in touch.items() if t & keep}


def snapshot(data: dict, boxmap: dict) -> dict:
    names = {b["id"]: b["name"] for b in data["boxes"]}
    return {"boxes": {c: b["name"] for c, b in boxmap.items()},
            "says": {c: b["about"] for c, b in boxmap.items()},
            "links": sorted(f"{names[l['from']]}\t{names[l['to']]}" for l in data["links"]),
            "date": today()}


def changes(old: dict, new: dict) -> list[str]:
    res = []
    ob, nb = old.get("boxes", {}), new["boxes"]
    for c in sorted(set(nb) - set(ob)):
        res.append(f"box added: {nb[c]} ({c})")
    for c in sorted(set(ob) - set(nb)):
        res.append(f"box removed: {ob[c]} ({c})")
    for c in sorted(set(ob) & set(nb)):
        if ob[c] != nb[c]:
            res.append(f"box renamed: {ob[c]} -> {nb[c]} ({c})")
        elif old.get("says", {}).get(c) != new["says"].get(c):
            res.append(f"sentence reworded: {nb[c]} ({c})")
    renamed = {ob[c]: nb[c] for c in set(ob) & set(nb)}
    ol = {"\t".join(renamed.get(x, x) for x in l.split("\t")) for l in old.get("links", [])}
    nl = set(new["links"])
    for l in sorted(nl - ol):
        res.append("line added: " + l.replace("\t", " -> "))
    for l in sorted(ol - nl):
        res.append("line removed: " + l.replace("\t", " -> "))
    return res or ["no change since the last finish"]


def waiting_line(work: Path, name: str) -> str:
    return (f"wording check: waiting, {work / (name + '-words.txt')}; write accepted lines, or `all clear`, "
            f"to {work / (name + '-rewording.txt')}")


def apply_rewording(m: dict, work: Path, name: str) -> tuple[bool, int]:
    """Takes in the rewording file. Returns (settled, how many lines applied). No file: nothing settled."""
    rf = work / f"{name}-rewording.txt"
    if not rf.exists():
        return False, 0
    raw_lines = [x.strip() for x in rf.read_text(encoding="utf-8", errors="replace").splitlines() if x.strip()]
    single = raw_lines[0].strip("`'\". ").lower() if len(raw_lines) == 1 else ""
    if single in ("all clear", "not checked"):
        m["wording_not_checked"] = single == "not checked"
        rf.unlink()
        return True, 0
    if not raw_lines:
        raise Stop(f"Rewording file {rf} is empty: write accepted lines, or the single line `all clear`, or `not checked`.")
    waiting = m.get("words_waiting") or []
    todo = []
    for i, raw in enumerate(rf.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
        s = raw.strip()
        if not s:
            continue
        mm = re.match(r"^(\d+)\s*:\s*(.+)$", s)
        if not mm:
            raise Stop(f"Rewording file {rf}, line {i}: write it as '<line number>: <new wording>', "
                       "or make the whole file the single line `all clear` or `not checked`.")
        n = int(mm.group(1))
        if not 1 <= n <= len(waiting):
            raise Stop(f"Rewording file {rf}, line {i}: number {n} is not in the words file"
                       + (f", which has lines 1 to {len(waiting)}." if waiting else ", which is empty now."))
        todo.append((waiting[n - 1], mm.group(2).strip()))
    for w, text in todo:
        m.setdefault("pins", {})[f"things\t{w['c']}\t{w['field']}"] = text
        m.setdefault("offered", []).append(f"{w['c']}\t{w['field']}\t{text}")
    m["wording_not_checked"] = False
    rf.unlink()
    return True, len(todo)


def evaluate(map_path: Path, read_all: bool = False):
    map_path, folder, work, name = map_paths(map_path)
    if not folder.exists():
        raise Stop(f"The project folder for this map is gone: {folder}.")
    m = load_json(map_path, "map file")
    if "written" not in m or "code" not in m:
        raise Stop(f"The map file is missing parts it needs: {map_path}. Start a new map with start.")
    choices_path = work / f"{name}-choices.json"
    newly = take_in_choices(m, choices_path)
    ignore = pin(m, "ignore", m["written"].get("ignore", []))
    marked = [m.get("thing_ids", {}).get(k.split("\t")[1], k.split("\t")[1]) for k, v in m.get("pins", {}).items()
              if k.startswith("things\t") and k.endswith("\twhat") and v == "output" and k.split("\t")[1].endswith("/")]
    scan = Scan(folder, ignore, marked)
    skipped = {k.split("\t")[1] for k, v in m.get("pins", {}).items() if k.endswith("\twhat") and v == "skip"}
    units = list(scan.code) + [d for d in scan.out_dirs if canon(d) not in skipped]
    code = m.setdefault("code", {})
    gone = sorted(set(code) - set(units))
    for u in gone:
        del code[u]
    if read_all:
        m["read_all"] = True
    documented = pin(m, "documented", m["written"].get("documented", [])) or []
    doc_units = {}
    for raw in documented:
        q = inside_path(str(raw), folder)
        hit = next((u for u in units if q and u.rstrip("/").lower() == q.rstrip("/").lower()), None)
        if hit is None:
            raise Stop(f"In the choices file, documented names '{raw}', which is not a code file or output folder in the project.")
        doc_units[hit] = True
    resend = []
    for u in units:
        c = code.setdefault(u, {"fingerprint": "", "answer": None, "answer_fp": None, "prompted": None, "misses": 0, "status": None})
        c["fingerprint"] = scan.dir_fingerprint(u) if u.endswith("/") else fingerprint(folder / u)
        # settled by documentation: the file's own top comment, the folder's own map file, or a person in the choices file
        c["doc"], c["doc_where"] = None, None
        if u in doc_units:
            c["doc"], c["doc_where"] = {"takes": [], "makes": [], "calls": [], "unsure": [], "by": "doc"}, "the choices file (documented)"
        else:
            st = scan.settle_output(u) if u.endswith("/") else scan.settle_code(u)
            if st:
                if u.endswith("/"):
                    c["doc"] = {"takes": [{"path": t, "name": None, "says": None} for t in st["takes"]],
                                "makes": [{"path": u, "name": st.get("title"), "says": st.get("desc")}],
                                "calls": [], "unsure": [], "by": "doc"}
                else:
                    c["doc"] = {"takes": [{"path": t, "name": None, "says": None} for t in st["takes"]],
                                "makes": [{"path": t, "name": None, "says": None} for t in st["makes"]],
                                "calls": [], "unsure": [], "by": "doc"}
                c["doc_where"] = st["where"]
        if c["doc"] is not None and not m.get("read_all"):
            c["status"], c["misses"] = None, 0
            continue
        if c.get("answer_fp") == c["fingerprint"]:
            c["status"] = None
            continue
        if c.get("prompted") != c["fingerprint"]:
            c["status"], c["misses"] = None, 0
            continue
        ap = unit_answer_path(work, u)
        why = "its reader left no answer file"
        if ap.exists():
            ans, bad = parse_answer(ap.read_text(encoding="utf-8", errors="replace"), u, folder)
            if ans is not None:
                c["answer"], c["answer_fp"], c["status"], c["misses"] = ans, c["fingerprint"], None, 0
                continue
            why = f"its answer could not be read ({bad})"
        c["misses"] = c.get("misses", 0) + 1
        if c["misses"] >= 2:
            c["status"] = f"{why}, twice"
        else:
            c["status"] = None
            resend.append((u, why))
    model = Model(m, folder, work, scan)
    model.build_graph()
    show = pin(m, "show", m["written"].get("show", "everything"))
    trail = set(units) if show == "everything" else code_on_trail(model, scan, show, units)
    for u in doc_units:
        if not u.endswith("/"):
            g = scan.guess.get(u, {})
            near = {canon(t) for t in g.get("takes", set()) | g.get("makes", set()) | g.get("mentions", set())}
        else:
            near = {canon(u)}
        ends = set()
        for pair in (pin(m, "links", {}) or {}).get("add", []) or []:
            a, b = model.pair(pair)
            ends |= {a, b} - {None}
        if not near & ends:
            model.np(u, "listed in documented, but no line in links.add touches anything it takes or makes",
                     "add its lines to links.add from the document, or take it out of documented so a reader reads it")
    answers = model.placed_answers()
    for u in list(trail):
        for call in (answers.get(u) or {}).get("calls", []) + sorted(scan.guess.get(u, {}).get("calls", set())):
            cu = model.match_code(call)
            if cu:
                trail.add(cu)
    needed = [u for u in sorted(trail) if code.get(u) and code[u].get("answer_fp") != code[u]["fingerprint"]
              and code[u].get("prompted") != code[u]["fingerprint"]
              and (code[u].get("doc") is None or m.get("read_all"))]
    return dict(map_path=map_path, folder=folder, work=work, name=name, m=m, scan=scan, model=model, needed=needed,
                resend=[r for r in resend if r[0] in trail], gone=gone, newly=newly, choices_path=choices_path)


def write_choices(ev) -> list[str]:
    old = ev["m"].get("written") or {}
    ch = choices_out(ev["model"])
    ev["m"]["written"] = ch
    write_json(ev["choices_path"], ch)
    mine = tuple(key_words(k, ev["m"]) + ":" for k in ev["newly"])   # a person's own edits are not the script's changes
    return [d for d in choices_diff(old, ch) if not d.startswith(mine)] if mine else choices_diff(old, ch)


def save_map(ev) -> None:
    write_json(ev["map_path"], ev["m"])


def link_origins(model: Model) -> str:
    by = {"doc": 0, "reader": 0}
    for e in model.edges:
        k = model.edge_by.get(e)
        if k in by:
            by[k] += 1
    person = len(model.edges) - by["doc"] - by["reader"]
    return (f"Links found: {by['doc']} from documentation, not checked against the code; {by['reader']} from readers"
            + (f"; {person} from the choices file" if person else "") + ".")


def print_list(title: str, items: list[str]) -> None:
    if items:
        out(title)
        for x in items:
            out(f"  - {x}")


def doc_differences(ev) -> list[str]:
    """In a read-everything round: where the documentation and the readers disagree, for units that have both."""
    model, m, scan = ev["model"], ev["m"], ev["scan"]
    res = []

    def pairs(u, a):
        sub = Model(m, ev["folder"], ev["work"], scan)
        sub.things = model.things
        ids = lambda es: {c for c in (sub.tid(e, u) for e in es) if c}
        if u.endswith("/"):
            return {(t, canon(u)) for t in ids(a["takes"])}
        return {(t, k) for t in ids(a["takes"]) for k in ids(a["makes"])}
    for u, c in sorted(m.get("code", {}).items()):
        if c.get("doc") is None or c.get("doc", {}).get("takes") == [] and c.get("doc", {}).get("makes") == []:
            continue
        if c.get("answer") is None or c.get("answer_fp") != c.get("fingerprint"):
            continue
        d, r = pairs(u, c["doc"]), pairs(u, c["answer"])
        nm = lambda x: model.label(x) if x in model.things else x
        for a, b in sorted(d - r):
            res.append(f"{u}: documentation says {nm(a)} -> {nm(b)}; the code shows no such link")
        for a, b in sorted(r - d):
            res.append(f"{u}: the code shows {nm(a)} -> {nm(b)}; the documentation does not say so")
    return res


def run(map_path: Path, finishing: bool, read_all: bool = False) -> int:
    ev = evaluate(map_path, read_all)
    m, model, work, folder, name = ev["m"], ev["model"], ev["work"], ev["folder"], ev["name"]
    me = f"python \"{Path(__file__)}\""
    report: list[str] = []

    def say(line=""):
        report.append(line)
    if ev["newly"]:
        say("Taken in from the choices file and kept from now on: " + "; ".join(key_words(k, m) for k in ev["newly"]))
    if ev["gone"]:
        say("Gone since last time: " + ", ".join(ev["gone"]))
    settled = [(u, c["doc_where"]) for u, c in sorted(m.get("code", {}).items()) if c.get("doc") is not None]
    if settled:
        say("Settled by documentation, no reader:" if not m.get("read_all") else
            "Settled by documentation (this round every file gets a reader as well; the code wins):")
        for u, where in settled:
            say(f"  - {u}: {where}")
    if ev["needed"] or ev["resend"]:
        if finishing:
            for line in report:
                out(line)
            out(f"Cannot finish: {len(ev['needed']) + len(ev['resend'])} reader(s) still to send. Run build and send them first.")
            save_map(ev)
            return 1
        work.mkdir(parents=True, exist_ok=True)
        if ev["needed"]:
            say(f"Readers to send ({len(ev['needed'])}). Send each line below to one reader, all in one message:")
            for u in ev["needed"]:
                ap = unit_answer_path(work, u)
                if ap.exists():
                    ap.unlink()
                m["code"][u]["prompted"], m["code"][u]["misses"] = m["code"][u]["fingerprint"], 0
                say(prompt_line(folder, u, ap))
        if ev["resend"]:
            say(f"No answer from these readers ({len(ev['resend'])}): send each once more:")
            for u, why in ev["resend"]:
                ap = unit_answer_path(work, u)
                say(f"  ({u}: {why})")
                if ap.exists():
                    ap.unlink()
                say(prompt_line(folder, u, ap))
        diff = write_choices(ev)
        if diff:
            say("Choices file updated by the script: " + "; ".join(diff))
        if m.get("words_waiting"):
            say(waiting_line(work, name))
        save_map(ev)
        for line in report:
            out(line)
        out(f"next: send the readers above, all in one message; when every reader has replied, run: {me} build \"{ev['map_path']}\"")
        return 0
    # waiting wording stays waiting until the rewording file is taken in; accepted rewordings are applied first
    settled, applied = apply_rewording(m, work, name)
    nodes, edges, what, stacks = model.visible()
    title = pin(m, "title", m["written"].get("title", ""))
    audience = pin(m, "for", m["written"].get("for", ""))
    purpose = pin(m, "purpose", m["written"].get("purpose", ""))
    data, boxmap, kinds = page_data(model, nodes, edges, what, stacks, title, audience, purpose)
    page = ev["map_path"].parent / f"{name}.html"
    html = write_page(page, data)
    checks, warnings = run_checks(model, data, kinds, html, title, purpose, boxmap)
    failed = [c for c in checks if c[1]]
    snap = snapshot(data, boxmap)
    drawn_units = {u for u, ts in model.unit_things.items() if ts & set(boxmap)}
    unsure_on = [f"from the reader of {u}: {d}" for u, d in model.unsure if u in drawn_units]
    for u, d in model.unsure:
        if u not in drawn_units:
            model.np(u, f"its reader was unsure: {d}", "leave it off and tell the user the doubt")
    not_on = [f"{x['path']}: {x['reason']}. Fix: {x['fix']}" for x in model.not_placed] + model.problems
    ign = pin(m, "ignore", m["written"].get("ignore", []))
    left = model.left_off + ([f"ignored as no part of the work: {', '.join(ign)}"] if ign else [])
    earlier = m.get("finished")
    change_list = changes(earlier, snap) if earlier else []
    # wording: each reader wording on the page is offered once; what waits keeps waiting until settled
    offered = set(m.setdefault("offered", []))
    still = []
    if not settled:
        for w in m.get("words_waiting") or []:
            b = boxmap.get(w["c"])
            shown = (b["name"] if w["field"] == "name" else b["about"]) if b else None
            if shown == w["text"] and not model.is_pinned(w["c"], w["field"]):
                still.append(w)
    new = []
    for c, b in boxmap.items():
        for field, text in (("name", b["name"]), ("says", b["about"])):
            src = model.words_source(c)
            from_doc = (field == "name" and model.things[c].get("doc_name")) or (field == "says" and (
                model.things[c].get("doc_says") or model.idx_words.get(model.things[c]["id"].rstrip("/").lower())))
            if model.is_pinned(c, field) or not text or not (model.things[c]["name_from"] or (src.startswith("the documentation") and from_doc)):
                continue
            key = f"{c}\t{field}\t{text}"
            if key not in offered:
                offered.add(key)
                new.append({"c": c, "field": field, "text": text})
    waiting = still + new
    m["offered"], m["words_waiting"] = sorted(offered), waiting
    wf, rf = work / f"{name}-words.txt", work / f"{name}-rewording.txt"
    if waiting:
        work.mkdir(parents=True, exist_ok=True)
        wf.write_text("".join(f"{i}: {w['text']}\n" for i, w in enumerate(waiting, 1)), encoding="utf-8")
        word_status = waiting_line(work, name)
    else:
        if wf.exists():
            wf.unlink()
        word_status = ("wording check: done" + (f" ({applied} rewording(s) applied)" if applied else "")) if settled \
            else "wording check: nothing new"
    if finishing:
        if failed:
            for line in report:
                out(line)
            out("Cannot finish while a check fails:")
            for label, bad in failed:
                out(f"  FAIL {label}: " + "; ".join(bad))
            out(f"next: fix each failed check in the choices file ({ev['choices_path']}), run build, then finish.")
            save_map(ev)
            return 1
        if waiting:
            for line in report:
                out(line)
            out("Cannot finish while wording waits for a check.")
            out(f"next: send one word-check reader: Read {WORD_BRIEF} and do what it says. Words file: {wf}. "
                f"Then write each accepted line as '<line number>: <new wording>', or the single line `all clear`, "
                f"or `not checked` if the check could not be run, to {rf}; run build, then finish.")
            save_map(ev)
            return 1
        for c in m.get("code", {}).values():
            if c.get("status"):
                c["prompted"], c["misses"] = None, 0   # a unit left unplaced gets a fresh reader on the next update
        m["finished"] = snap
        m["read_all"] = False
        save_map(ev)
        if work.exists():
            shutil.rmtree(work, ignore_errors=True)
        by_kind: dict[str, int] = {}
        labels = {k: v["label"] for k, v in data["kinds"].items()}
        for b in data["boxes"]:
            by_kind[labels[b["kind"]]] = by_kind.get(labels[b["kind"]], 0) + 1
        out(f"Finished. Page: {page}")
        out(f"On it: {len(data['boxes'])} boxes, {len(data['links'])} lines: " + ", ".join(f"{v} {k}" for k, v in by_kind.items()))
        out(link_origins(model))
        if m.get("read_all"):
            diffs = doc_differences(ev)
            print_list("Documentation and code differ (the code won):", diffs)
        m["read_all"] = False
        missing = [model.things[c]["id"] for c in sorted(model.asked) if c not in boxmap and c in model.things]
        if missing:
            out("WARNING: asked for but not on the page: " + ", ".join(missing))
        print_list("Not on the page:", not_on)
        print_list("On the page, but its reader was unsure:", unsure_on)
        print_list("Left off on purpose:", left)
        print_list("Changed since the last finish:", change_list)
        if m.get("wording_not_checked"):
            out("The wording was not checked: the word check could not be run.")
        out("The work folder was removed; the documentation-map folder now holds the page and the map file.")
        out("next: give the user the page as a link, what it shows in one line, what is not on the page and why, "
            "each doubt a reader had" + (", and what changed." if change_list else "."))
        return 0
    say(f"Page written: {page} ({len(data['boxes'])} boxes, {len(data['links'])} lines).")
    say(link_origins(model))
    if m.get("read_all"):
        diffs = doc_differences(ev)
        say("Read against the code: " + ("documentation and code agree." if not diffs else "they differ:"))
        for x in diffs:
            say(f"  - {x}")
    say("Checks: " + ("all pass." if not failed else f"{len(checks) - len(failed)} pass, {len(failed)} fail:"))
    for label, bad in failed:
        say(f"  FAIL {label}: " + "; ".join(bad))
    for w in warnings:
        say(f"  WARNING {w}")
    say(word_status)
    for title_, items in (("Not on the page:", not_on), ("On the page, but its reader was unsure:", unsure_on),
                          ("Left off on purpose:", left), ("Changed since the last finish:", change_list)):
        if items:
            say(title_)
            for x in items:
                say(f"  - {x}")
    diff = write_choices(ev)
    if diff:
        say("Choices file updated by the script: " + "; ".join(diff))
    save_map(ev)
    for line in report:
        out(line)
    if failed:
        out(f"next: fix each failed check in the choices file ({ev['choices_path']}), then run build again. Do not finish yet.")
    elif waiting:
        out(f"next: send one word-check reader: Read {WORD_BRIEF} and do what it says. Words file: {wf}. "
            f"Write each change you accept to {rf} as '<line number>: <new wording>', or the single line `all clear` "
            f"(or `not checked` if the check could not be run), then run build again.")
    else:
        out(f"next: run: {me} finish \"{ev['map_path']}\"")
    return 1 if failed else 0


def cmd_choices(map_path: Path) -> int:
    map_path, folder, work, name = map_paths(map_path)
    m = load_json(map_path, "map file")
    if "written" not in m:
        raise Stop(f"The map file has no choices to write out: {map_path}.")
    dest = work / f"{name}-choices.json"
    write_json(dest, m["written"])
    out(f"Choices file written: {dest}")
    out(f"next: change what is wrong in it, then run: python \"{Path(__file__)}\" build \"{map_path}\"")
    return 0


def main(argv: list[str]) -> int:
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(prog="docmap.py", description="Documentation map: look, start, build, choices, finish.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("look"); p.add_argument("folder")
    p = sub.add_parser("start"); p.add_argument("folder"); p.add_argument("--name", required=True)
    for c in ("build", "choices", "finish"):
        p = sub.add_parser(c); p.add_argument("map")
        if c == "build":
            p.add_argument("--read-all", action="store_true", help="every code file and output folder gets a reader; the code wins")
    a = ap.parse_args(argv)
    try:
        if a.cmd == "look":
            return cmd_look(Path(a.folder))
        if a.cmd == "start":
            return cmd_start(Path(a.folder), a.name)
        if a.cmd == "build":
            return run(Path(a.map), finishing=False, read_all=a.read_all)
        if a.cmd == "choices":
            return cmd_choices(Path(a.map))
        if a.cmd == "finish":
            return run(Path(a.map), finishing=True)
    except Stop as e:
        out(f"Problem: {e}")
        out("next: fix that, then run the same command again.")
        return 2
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
