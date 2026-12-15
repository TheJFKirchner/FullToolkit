# The deck's small Python program for dev mode: answers the map, every slide's figure and the commentary while the deck is
# served from source (python tool/start.py --dev, the check's dev pass). The built file needs no server.
# Reads deck.json, analysis/*.py and the project's data folder, the borrowed outputs' own tools and analysis scripts, commentary/*.json.
from fastapi import FastAPI
from fastapi.responses import JSONResponse

from tool import core

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
_cache = {"stamp": None, "figures": None}


def _stamp(m: dict):
    d = core.Data()
    return (core.MAP_FILE.stat().st_mtime_ns, d.current_stamp(m), core.borrowed_stamp(m))


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/map")
def page_map():
    try:
        return core.page_map(core.read_map())
    except core.Problem as e:
        return JSONResponse({"error": str(e)}, status_code=500)


@app.get("/api/figures")
def figures():
    """Every slide's figure: {S1: {data} or {error}}; worked out again only when the map, an analysis script or the data changed."""
    try:
        m = core.read_map()
    except core.Problem as e:
        return JSONResponse({"error": str(e)}, status_code=500)
    st = _stamp(m)
    if _cache["stamp"] != st:
        _cache["figures"], _cache["stamp"] = core.run_all(m), st
    return _cache["figures"]


@app.get("/api/commentary")
def commentary():
    return core.commentary(core.read_map())
