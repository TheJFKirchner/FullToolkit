# Runs figures of another output (a report or dashboard) with that output's own tool, analysis scripts and data; the deck's borrowed figures.
# Run by tool/core.py, never by hand: python tool/borrow.py <report or dashboard folder>, the asks as JSON on stdin
# ([{"figure": "monthly.trend", "filters": {"claim_type": "facility"}}]); prints one JSON line: [{"data": ...} or {"error": "..."}].
import json
import os
import sys
from pathlib import Path


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    folder = Path(sys.argv[1]).resolve()
    asks = json.loads(sys.stdin.read() or "[]")
    sys.path.insert(0, str(folder))
    os.chdir(folder)
    from tool import core   # the other output's own tool
    name = folder.name
    try:
        m = core.read_map()
    except core.Problem as e:
        print(json.dumps([{"error": f"{name}: {e}"} for _ in asks]))
        return 0
    fs = {f["name"]: f for f in core.filters(m)}
    d, out = core.Data(), []
    for a in asks:
        fig, chosen = str(a.get("figure") or ""), {}
        script, _, fn = fig.partition(".")
        try:
            if script not in core.script_names():
                raise core.Problem(f'no analysis script "{script}": its figures are in analysis/{", analysis/".join(core.script_names()) or "(none)"}')
            if fn not in core.figures_of(core.load_script(m, script)):
                raise core.Problem(f"analysis/{script}.py has no figure {fn}(); it has {', '.join(core.figures_of(core.load_script(m, script))) or 'none'}")
            flt = a.get("filters") or {}
            if not isinstance(flt, dict):
                raise core.Problem('"filters" is {"<filter name>": "value"}')
            for k, v in flt.items():
                if k not in fs:
                    raise core.Problem(f'no filter "{k}" in {core.MAP_NAME}' + (f": its filters are {', '.join(fs)}" if fs else " (it has no filters)"))
                if fs[k]["control"] in ("range", "date-range") and core.pair(v) is None:
                    raise core.Problem(f'filter {k} is a {fs[k]["control"]}: write its value as "<low>..<high>"')
                if fs[k]["control"] not in core.LISTED:
                    chosen[k] = v
                    continue
                vals = d.values(m, fs[k]["column"])
                want = [str(x) for x in (v if isinstance(v, list) else [v])]
                bad = [x for x in want if x not in vals]
                if bad:
                    raise core.Problem(f'filter {k} has no value "{bad[0]}" in its data: its values are {", ".join(vals[:12])}{" ..." if len(vals) > 12 else ""}')
                chosen[k] = want if fs[k]["control"] == "multi-select" else want[0]
            got = d.run(m, fig, chosen)
            json.dumps(got["data"])
            out.append({"data": got["data"]})
        except core.Problem as e:
            out.append({"error": f"{name}: {fig}: {e}"})
        except Exception as e:  # noqa: BLE001 - the figure's own error, with its file
            out.append({"error": f"{name}: analysis/{script}.py {fn}() failed: {type(e).__name__}: {e}"})
    sys.stdout.write("\n" + json.dumps(out, ensure_ascii=False) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
