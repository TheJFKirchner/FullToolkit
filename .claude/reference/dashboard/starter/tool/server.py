# The dashboard's small Python program: serves the built page and answers each section's figure under the filters.
# Reads the map (dashboard.json or report.json), the data folder's Parquet files, tables/*.py, commentary/*.json; serves dist/.
# Run: python tool/serve.py (Databricks Apps, the check) or python tool/start.py (a person, locally). A report uses it only
# in dev mode; its sent file needs no server.
import json
from pathlib import Path

from fastapi import FastAPI, Query
from fastapi.responses import FileResponse, JSONResponse

from tool import core

DIST = core.ROOT / "dist"
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)   # a reader gets the page and its figures, nothing more
data = core.Data()


def _chosen(f: str) -> dict:
    try:
        v = json.loads(f or "{}")
        return v if isinstance(v, dict) else {}
    except json.JSONDecodeError:
        return {}


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/map")
def page_map():
    """The map, each filter's values, each table's columns, and what the data covers."""
    try:
        return core.page_map(core.read_map(), data)
    except core.Problem as e:
        return JSONResponse({"error": str(e)}, status_code=500)


@app.get("/api/figure")
def figure(name: str = Query(...), f: str = Query("{}")):
    """One figure's answer under the filter choices f (JSON: {"<filter>": "value" or ["values"]})."""
    try:
        return data.run(core.read_map(), name, _chosen(f))
    except core.Problem as e:
        return JSONResponse({"error": str(e)}, status_code=500)
    except Exception as e:  # noqa: BLE001 - a figure's own error, shown in its section
        table, _, fn = name.partition(".")
        return JSONResponse({"error": f"tables/{table}.py {fn}() failed: {type(e).__name__}: {e}"}, status_code=500)


@app.get("/api/commentary")
def commentary(f: str = Query("{}")):
    """The words file in use for the choice: {"file", "items"}."""
    return core.commentary(core.read_map(), _chosen(f))


@app.get("/{path:path}")
def page(path: str):
    p = (DIST / path).resolve()
    if path and p.is_file() and DIST.resolve() in p.parents:
        return FileResponse(p)
    index = DIST / "index.html"
    if not index.is_file():
        return JSONResponse({"error": "the page is not built: run npm install, then npm run build"}, status_code=500)
    return FileResponse(index)
