# Dev mode's server side: what the dev layer shows (labels, source cards), the checked ticks, and rewording saves.
# Added to the server only by python tool/serve.py --dev (tool/start.py --dev, the check's dev pass); never on Databricks.
# Writes only when the request comes from 127.0.0.1 with this run's token, and only text in sections/, commentary/ and
# dev-checked.json. A damaged dev-checked.json is read as nothing checked and is never overwritten.
import hashlib
import json
import os
import posixpath
import re
import secrets
import subprocess
import time
from collections import Counter
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from tool import core

router = APIRouter()
TOKEN = secrets.token_hex(16)
CHECKED = core.ROOT / "dev-checked.json"
FIG = re.compile(r"<[A-Za-z]*Fig\s(?:[^>{}\"]|\"[^\"]*\"|\{[^{}]*\})*/>")


def _local(request: Request) -> bool:
    host = (request.headers.get("host") or "").split(":")[0]
    return request.client is not None and request.client.host in ("127.0.0.1", "::1") and host in ("127.0.0.1", "localhost")


def _refuse(msg: str, code: int = 409):
    return JSONResponse({"ok": False, "error": msg}, status_code=code)


def _guard(request: Request, body: dict):
    if not _local(request):
        return _refuse("dev mode writes only for a page on 127.0.0.1", 403)
    if body.get("token") != TOKEN:
        return _refuse("not this dev run's page: reload it", 403)
    return None


def project_prefix() -> str:
    """The dashboard folder as its project sees it: relative to the nearest folder above holding CLAUDE.md, else its own name."""
    for up in core.ROOT.parents:
        if (up / "CLAUDE.md").is_file():
            return core.ROOT.relative_to(up).as_posix()
    return core.ROOT.name


def _when(p: Path) -> str:
    return time.strftime("%Y-%m-%d %H:%M", time.localtime(p.stat().st_mtime))


PIECE_ID = re.compile(r"^[A-Za-z]+\d+$")
PIECE_FILE = re.compile(r"^([A-Za-z]+\d+)-")


def read_checked():
    """The ticks: {"sections": {piece id: [words hash, ..]}, "commentary": {words file: {piece id: [words, ..]}}}, and
    whether the file is damaged. Ticks kept under a section file's path (the older shape) are read by the piece id its file
    name starts with; the file is written in the new shape at the next tick."""
    if not CHECKED.is_file():
        return {"sections": {}, "commentary": {}}, False
    try:
        d = json.loads(CHECKED.read_text(encoding="utf-8"))
        if not isinstance(d, dict) or not isinstance(d.get("sections", {}), dict) or not isinstance(d.get("commentary", {}), dict):
            raise ValueError
        secs = {}
        for k, v in d.get("sections", {}).items():
            pid = k if PIECE_ID.match(k) else (PIECE_FILE.match(k.rsplit("/", 1)[-1]) or [None, None])[1]
            if pid and isinstance(v, list):
                lst = secs.setdefault(pid, [])
                lst.extend(x for x in v if isinstance(x, str) and x not in lst)
        d["sections"] = secs
        d.setdefault("commentary", {})
        return d, False
    except (ValueError, json.JSONDecodeError):
        return {"sections": {}, "commentary": {}}, True


@router.get("/api/dev/token")
def token(request: Request):
    if not _local(request):
        return _refuse("dev mode answers only on 127.0.0.1", 403)
    return {"token": TOKEN}


@router.get("/api/dev/info")
def info():
    m = core.read_map()
    pre = project_prefix()
    data = core.Data()
    out = {"folder": core.ROOT.name, "kind": core.KIND, "prefix": pre, "filters": [], "sections": {}}
    fs = core.filters(m)
    for i, f in enumerate(core.filter_info(m, data), 1):
        out["filters"].append({"label": f"F{i} · {f['name']}", "name": f["name"], "control": f["control"], "start": f.get("start"),
                               "values": f["values"]})
    out["commentary_by"] = None if core.IS_REPORT else m.get("commentary")
    for s in core.sections(m):
        files = core.section_files(s["tab"], s["id"])
        f = files[0] if files else None
        slug = f.stem.split("-", 1)[1] if f and "-" in f.stem else ""
        text = f.read_text(encoding="utf-8") if f else ""
        items = list(dict.fromkeys(re.findall(r"^\s*// ([A-Z]{2}-\d{2,} [\w-]+), copied from the design library", text, re.M)
                                   + [x for x in re.findall(r'data-lib="([A-Z]{2}-\d{2,})"', text)
                                      if not re.search(rf"// {x} ", text)]))
        try:
            files = data.figure(m, s["figure"])[1]
            r = data.reach(m, s["figure"])
        except core.Problem:
            files, r = [], {"follows": [], "ignores": [x["name"] for x in fs]}
        pqs = [core.data_dir(m) / f"{n}.parquet" for n in files]
        out["sections"][s["id"]] = {
            "label": f"{s['id']} · {slug}", "tab": s["tab"], "file": f"{pre}/{f.relative_to(core.ROOT).as_posix()}" if f else None,
            "figure": s["figure"], "script_file": f"{pre}/analysis/{s['script']}.py",
            "data": [{"file": posixpath.normpath(f"{pre}/{Path(os.path.relpath(p, core.ROOT)).as_posix()}"), "changed": _when(p)} for p in pqs],
            "purpose": s["purpose"], "built": _when(f) if f else None, "items": items,
            "follows": r["follows"], "ignores": r["ignores"]}
    out["checked"], out["damaged"] = read_checked()
    return out


@router.get("/api/dev/commentary-file")
def commentary_file(f: str = "{}"):
    m = core.read_map()
    try:
        chosen = json.loads(f)
    except json.JSONDecodeError:
        chosen = {}
    name = core.words_name(m, chosen if isinstance(chosen, dict) else {})
    return {"file": f"commentary/{name}" if name and (core.COMMENTARY / name).is_file() else None}


@router.post("/api/dev/check")
async def check(request: Request):
    body = await request.json()
    bad = _guard(request, body)
    if bad:
        return bad
    d, damaged = read_checked()
    if damaged:
        return _refuse("dev-checked.json is damaged: fix it or delete it; ticks are not saved until then")
    on = bool(body.get("on"))
    if body.get("kind") == "commentary":
        lst = d["commentary"].setdefault(str(body["file"]), {}).setdefault(str(body["id"]), [])
        key = str(body["words"])
    else:
        pid = str(body.get("id") or "")
        if not PIECE_ID.match(pid):
            return _refuse("this text has no piece id: reload the page")
        lst = d["sections"].setdefault(pid, [])
        key = str(body["fp"])
    if on and key not in lst:
        lst.append(key)
    if not on and key in lst:
        lst.remove(key)
    CHECKED.write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return {"ok": True, "checked": d}


def _py_index(text: str, js: int) -> int:
    """A JavaScript string offset (UTF-16 units) as a Python one."""
    return len(text.encode("utf-16-le")[: 2 * js].decode("utf-16-le", errors="ignore"))


def _escape(t: str) -> str:
    return re.sub(r"[{}<>]", lambda x: '{"%s"}' % x.group(0), t)


def compiles(text: str):
    r = subprocess.run(["node", str(core.ROOT / "tool" / "dev" / "compile.mjs")], input=text, capture_output=True, text=True,
                       encoding="utf-8", cwd=core.ROOT)
    return r.returncode == 0, (r.stdout or r.stderr).strip()


@router.post("/api/dev/save")
async def save(request: Request):
    body = await request.json()
    bad = _guard(request, body)
    if bad:
        return bad
    if body.get("kind") == "commentary":
        return _save_commentary(body)
    try:
        rel, s, e, h = str(body["src"]).split("|")
        s, e = int(s), int(e)
    except (KeyError, ValueError):
        return _refuse("the text's place is not readable: reload the page")
    path = (core.ROOT / rel).resolve()
    if core.SECTIONS.resolve() not in path.parents or path.suffix != ".jsx" or not path.is_file():
        return _refuse("dev mode saves only into section files under sections/", 403)
    raw = path.read_bytes()
    text = raw.decode("utf-8")
    if hashlib.sha1(raw).hexdigest()[:16] != h:
        return _refuse(f"{rel} changed on disk since the page loaded: reload the page, then reword again")
    ps, pe = _py_index(text, s), _py_index(text, e)
    old = text[ps:pe]
    parts = body.get("parts") or []
    held = Counter(FIG.findall(old))
    used = Counter(p["fig"] for p in parts if p.get("fig") is not None)
    for fig, n in used.items():
        if held[fig] < n:
            return _refuse("a figure in the new text is not one the text held: figures can be moved or deleted, not added")
    if body.get("title"):
        if used:
            return _refuse("a title holds no figures")
        new = "".join(p.get("t", "") for p in parts).strip()
        if '"' in new or "\n" in new:
            return _refuse('a title cannot hold a double quote (") or a line break')
    else:
        body_text = "".join(_escape(p["t"]) if p.get("t") is not None else p["fig"] for p in parts).strip()
        lead, trail = re.match(r"\s*", old).group(0), re.search(r"\s*$", old).group(0)
        new = lead + body_text + trail
    result = text[:ps] + new + text[pe:]
    ok, why = compiles(result)
    if not ok:
        return _refuse(f"the new text would not compile, so nothing was saved: {why}")
    path.write_bytes(result.encode("utf-8"))
    return {"ok": True, "file": rel}


def string_spans(raw: str) -> dict:
    """Where each JSON string value sits in raw text: {("items", 0, "commentary"): (start, end)}, end past the closing quote;
    a list's strings by their place (("items", 0, "commentary", 1)). Lets a save change one string and nothing else."""
    out, i, n = {}, 0, len(raw)

    def ws():
        nonlocal i
        while i < n and raw[i] in " \t\r\n":
            i += 1

    def string():
        nonlocal i
        start = i
        i += 1
        while raw[i] != '"':
            i += 2 if raw[i] == "\\" else 1
        i += 1
        return start, i

    def value(path):
        nonlocal i
        ws()
        c = raw[i]
        if c == "{":
            i += 1
            ws()
            if raw[i] == "}":
                i += 1
                return
            while True:
                ws()
                ks, ke = string()
                key = json.loads(raw[ks:ke])
                ws()
                i += 1   # the colon
                value(path + (key,))
                ws()
                if raw[i] == ",":
                    i += 1
                    continue
                i += 1   # the closing brace
                return
        if c == "[":
            i += 1
            ws()
            if raw[i] == "]":
                i += 1
                return
            k = 0
            while True:
                value(path + (k,))
                k += 1
                ws()
                if raw[i] == ",":
                    i += 1
                    continue
                i += 1
                return
        if c == '"':
            out[path] = string()
            return
        while i < n and raw[i] not in ",]} \t\r\n":
            i += 1

    value(())
    return out


def _save_commentary(body: dict):
    """One item's "commentary" string (or one bullet of it) in the words file in use; every other byte stays as it was."""
    name = str(body.get("file") or "")
    path = (core.ROOT / name).resolve()
    if core.COMMENTARY.resolve() != path.parent or path.suffix != ".json" or path.name == "shell.json" or not path.is_file():
        return _refuse("dev mode saves commentary only into a words file under commentary/", 403)
    raw = path.read_bytes().decode("utf-8")   # bytes in and out: line endings stay as they are
    try:
        doc = core.read_words(path)
    except ValueError as e:
        return _refuse(f"{name} {e}: fix it by hand")
    pid, words = str(body.get("id")), str(body.get("text", "")).strip()
    try:
        k = int(body.get("item"))
        item = doc["items"][k]
    except (TypeError, ValueError, IndexError):
        return _refuse(f"{name} has no such item: reload the page")
    if not isinstance(item, dict) or item.get("id") != pid or not words:
        return _refuse(f"{name}: the item is not {pid} any more, or the new words are empty: reload the page")
    cur = item.get("commentary")
    bullet = isinstance(cur, list)
    j = int(body.get("index", 0)) if bullet else None
    now = (cur[j] if j is not None and j < len(cur) else None) if bullet else cur
    if now != body.get("old"):
        return _refuse(f"{name} changed on disk since the page loaded: reload the page, then reword again")
    at = ("items", k, "commentary") + ((j,) if bullet else ())
    span = string_spans(raw).get(at)
    if not span:
        return _refuse(f"{name}: the words were not found where expected: reword them by hand")
    path.write_bytes((raw[:span[0]] + json.dumps(words, ensure_ascii=False) + raw[span[1]:]).encode("utf-8"))
    return {"ok": True, "file": name}
