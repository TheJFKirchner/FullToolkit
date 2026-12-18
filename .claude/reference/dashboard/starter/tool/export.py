# Exports the dashboard as one offline HTML file, filters narrowed to allowed values.
# Called by a report script (reports/example.py shows how); writes <project folder>/exports/<name>.html.
# Every figure is worked out for every combination of the allowed values; the file switches between those answers.
import html
import itertools
import json
import re
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import build, core  # noqa: E402

ALL = None   # in a filter's list of allowed values: the "all" choice (no filter)
KEEP_CONTROL = ("dropdown", "period", "buttons")   # shown as they are; every other control becomes a dropdown of its values


def key(values: list) -> str:
    """One combination as text, the same way the page writes it (api.js): ["Ohio",null]."""
    return json.dumps(values, ensure_ascii=False, separators=(",", ":"))


def write(name: str, filters: dict, title=None, tabs=None, sections=None, cap=100):
    """Works out every combination of the allowed filter values and writes exports/<name>.html. Stops with a message on a problem."""
    t0 = time.time()
    m = core.read_map()
    data = core.Data()
    pm = core.page_map(m, data)
    known = {f["name"]: f for f in pm["filters"]}

    # the filters the report keeps, each with its allowed values ("all" as None)
    allowed = {}
    for fname, values in filters.items():
        if fname not in known:
            stop(f'FILTERS names "{fname}", which is not a filter in dashboard.json. The filters are: {", ".join(known)}')
        values = [v if v is None else str(v) for v in values]
        if not values:
            stop(f'FILTERS gives "{fname}" no values: list at least one, or take the filter out')
        f = known[fname]
        if f["control"] in core.LISTED:
            missing = [v for v in values if v is not None and v not in f["values"]]
            if missing:
                stop(f'"{fname}" has no rows with {", ".join(missing)} in the data. Its values are: {", ".join(f["values"][:30])}')
        allowed[fname] = values

    # the cap: stop before working anything out
    count = 1
    for values in allowed.values():
        count *= len(values)
    if count > cap:
        parts = [f"{known[n]['label']} ({len(v)} values)" for n, v in allowed.items() if len(v) > 1]
        stop(f"This report has {count} filter combinations, over the cap of {cap}. They multiply from: {' x '.join(parts)}. "
             f"Allow fewer values, or raise CAP in the report script.")

    # the tabs and sections the report shows
    kept_tabs = []
    for t in pm["tabs"]:
        if tabs and t.get("id") not in tabs:
            continue
        secs = [{"id": s.get("id"), "figure": s.get("figure")} for s in t.get("sections") or []
                if not sections or s.get("id") in sections]
        if secs:
            kept_tabs.append({"id": t.get("id"), "label": t.get("label", ""), "sections": secs})
    if not kept_tabs:
        stop("TABS and SECTIONS leave no section to show: check the ids against dashboard.json")
    figures = [s["figure"] for t in kept_tabs for s in t["sections"]] + list(core.masthead_figures(m).values())
    figures = list(dict.fromkeys(figures))

    # every figure and the commentary, for every combination
    names = list(allowed)
    answers, words = {}, {}
    for combo in itertools.product(*allowed.values()):
        chosen = {}
        for fname, v in zip(names, combo):
            if v is not None:
                chosen[fname] = [v] if known[fname]["control"] == "multi-select" else v
        here = {}
        for fig in figures:
            try:
                here[fig] = data.run(m, fig, chosen)
            except Exception as e:  # noqa: BLE001 - reported with its figure and choice
                stop(f"{fig} failed for {chosen or 'no filter'}: {type(e).__name__}: {e}")
        answers[key(list(combo))] = here
        items = core.commentary(m, chosen)["items"]
        words[key(list(combo))] = {"file": None, "items": [{"id": i.get("id"), "commentary": i.get("commentary"),
                                                            "filters": i.get("filters")} for i in items]}

    # the filters as the file shows them: only the allowed values; "all" only when the list has it
    shown = []
    for fname in names:
        f = dict(known[fname])
        values = allowed[fname]
        f["values"] = [v for v in values if v is not None]
        f["all"] = f["all"] if None in values else None
        f["start"] = values[0]   # the file opens on the first value listed
        if f["control"] in ("range", "date-range"):
            f["labels"] = {v: v.replace("..", " to ") for v in f["values"]}
        if f["control"] not in KEEP_CONTROL:
            f["control"] = "dropdown"
        shown.append(f)

    keep = {k: m[k] for k in ("title", "description", "source", "version", "masthead", "nav", "commentary") if k in m}
    if title:
        keep["title"] = title
    packed = {"map": {"map": keep, "kind": pm["kind"], "tabs": kept_tabs, "single": len(kept_tabs) == 1,
                      "filters": shown, "refreshed": pm["refreshed"]},
              "keys": names, "figures": answers, "commentary": words}

    # the page: the same one-file build a report uses (npm run report), with these answers packed in
    if not (core.ROOT / "node_modules").is_dir():
        stop("node_modules is missing: run npm install in the dashboard folder (once), then run the report again")
    build.WORK.mkdir(exist_ok=True)
    (build.WORK / "answers.json").write_text(json.dumps(packed, ensure_ascii=False), encoding="utf-8")
    r = subprocess.run([build.npm(), "run", "report", "--silent"], cwd=core.ROOT, capture_output=True, text=True,
                       encoding="utf-8", errors="replace")
    page = build.WORK / "page" / "index.html"
    if r.returncode != 0 or not page.is_file():
        stop("the page does not build (npm run report):\n" + (r.stdout or "")[-1500:] + (r.stderr or "")[-1500:])
    text = page.read_text(encoding="utf-8")
    text = re.sub(r"<title>[^<]*</title>", lambda _: f"<title>{html.escape(str(keep.get('title') or 'Report'))}</title>", text, count=1)

    out = core.ROOT.parent / "exports" / f"{name}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(text, encoding="utf-8")
    print(f"Wrote {out}: {build.size(out.stat().st_size)}, {count} combinations x {len(figures)} figures "
          f"({time.time() - t0:.0f}s)")
    return out


def stop(message: str):
    print(f"PROBLEM: {message}")
    print("Nothing was written.")
    sys.exit(1)
