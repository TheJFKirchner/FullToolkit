# Scenario tables for the dashboard-commentary skill: each section's rows and figures per filter scenario.
# Reads: page-map.json, sections/<id>/settings.json and data.py (run in this process), one saved copy of the data and its
#   commentary file's notes.
# Writes: data/.tables/tables-<date-time>-<process id>.json (a new name each run), or --out <file>. Prints its path. The file
#   records the copy it ran on ("copy": the slow filters' values) and the commentary file that copy's words go in.
# Run from the dashboard folder: python tools/tables.py [--sections <id,id>] [--by <filter,filter>] [--set <name>=<value> ...]
#   [--out <file>] (or python run.py tables ...). --sections: default every section whose settings.json names "commentary".
#   --set: the saved copy to run on, by each slow filter's value (default: the copy the page starts on, the newest).
#   --by: filter names (or columns) to vary, one scenario per value plus "all"; default every dropdown filter that
#   reaches the section, and the period filter (its "all": the default grain; then each other grain) in the sections that
#   follow it (month=True or grain()). A section the filter does not reach (its settings.json "ignores" it, or the filter is
#   placed on another tab or section) gets "all" only. A range stays at its default (said on a note line and under
#   "left_at_default"). A slow filter is never varied (--by refuses it): one copy per run; a slow filter other than the
#   version filter is in every scenario's filters (commentary matches on it), the version filter in none (it names the file).
# Each scenario: filters (keyed by filter name, as a commentary item's "filters" are), label, data {rows}, metrics (the
#   figures data.py returns), already_on_page: the note lines a reader already sees on that tab in that scenario.
import argparse
import datetime as dt
import itertools
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common as c  # noqa: E402

USAGE = "python tools/tables.py [--sections <id,id>] [--by <filter,filter>] [--set <name>=<value> ...] [--out <file>]"


def tidy(v):
    """Round for reading: amounts to cents, small rates to 4 decimals."""
    if isinstance(v, float):
        return round(v, 2) if abs(v) >= 1 else round(v, 4)
    if isinstance(v, dict):
        return {k: tidy(x) for k, x in v.items()}
    if isinstance(v, list):
        return [tidy(x) for x in v]
    return v


def fail(msg: str) -> int:
    print(f"tables: {msg}")
    return 1


def main() -> int:
    ap = argparse.ArgumentParser(usage=USAGE)
    ap.add_argument("--sections")
    ap.add_argument("--by")
    ap.add_argument("--set", action="append", default=[])
    ap.add_argument("--out")
    a = ap.parse_args()
    asked = {}
    for kv in a.set:
        k, eq, v = kv.partition("=")
        if not eq or not k.strip():
            return fail(f"--set {kv}: write <slow filter>=<value> (e.g. --set as_of=2026-09)")
        asked[k.strip()] = v
    ids = c.section_ids()
    specs = c.filter_specs()
    if a.sections:
        wanted = [s for s in a.sections.split(",") if s]
        unknown = [s for s in wanted if s not in ids]
        if unknown:
            return fail(f"--sections: no section {', '.join(unknown)} (sections: {', '.join(ids) or 'none'})")
    else:
        wanted = [s for s in ids if c.settings(s).get("commentary")]
        if not wanted:
            return fail('no section names "commentary" in its settings.json; add "commentary": "C1" or give --sections <id,id>')
    by_name = {}
    for n, f in specs.items():
        by_name[n] = n
        by_name.setdefault(f["column"], n)
    if a.by is not None:
        given = [x for x in a.by.split(",") if x]
        unknown = [x for x in given if x not in by_name]
        if unknown:
            return fail(f"--by: {', '.join(unknown)} is not a filter (page-map.json filters: {', '.join(specs) or 'none'})")
        by = list(dict.fromkeys(by_name[x] for x in given))
        slow = [n for n in by if specs[n]["type"] == "slow"]
        if slow:
            n = slow[0]
            what = "the version filter: its value names the commentary file" if specs[n].get("version") else "a slow filter"
            return fail(f"--by: {n} is {what}, so one run covers one saved copy: run once per value with --set {n}=<value> "
                        f"(python run.py status lists the saved values)")
        odd = [n for n in by if specs[n]["type"] not in ("dropdown", "multi-select", "period")]
        if odd:
            t = specs[odd[0]]["type"]
            return fail(f"--by: {', '.join(odd)} is a {t} filter; only dropdown, multi-select and period filters have values to vary"
                        + (" (a range stays at its default)" if t == "range" else ""))
    else:
        by = [n for n, f in specs.items() if f["type"] in ("dropdown", "period")]
    try:
        db = c.open_db(asked)
    except c.Stop as e:
        return fail(str(e))
    words = c.notes()
    sys.path.insert(0, str(c.ROOT))
    from pylib import copies
    pmap = copies.page_map(c.ROOT)
    version = copies.version_spec(pmap)
    fixed = {k: v for k, v in c.COPY["set"].items() if not (version and k == version["name"])}   # in every scenario's filters
    out, count = {}, 0
    try:
        found = c.choices(db)
        for sid in wanted:
            reach = c.reaching(sid)
            grain = c.follows_grain(sid)
            vary = [n for n in by if n in reach and (grain or specs[n]["type"] != "period")]
            tab = c.tab_of(sid)
            siblings = [s for t in c.tabs() if t["id"] == tab for s in t["sections"] if s in ids] if tab else [sid]
            scenarios = []
            # a period filter: "all" is the grain the page starts on, then each other grain
            values = {n: [g for g in found.get(n, []) if g != c.period_default(specs[n])] if specs[n]["type"] == "period"
                      else found.get(n, []) for n in vary}
            for combo in itertools.product(*[[c.ALL, *values[n]] for n in vary]):
                chosen = {n: v for n, v in zip(vary, combo) if v != c.ALL}
                r = c.run_section(db, sid, chosen)
                chosen = {**fixed, **chosen}
                on_page = {}
                for s in siblings:
                    lines = c.note_lines(s)
                    if not lines:
                        continue
                    rs = r if s == sid else c.run_section(db, s, chosen)
                    if "error" not in rs:
                        on_page[s] = " ".join(c.render(n, rs["figures"], words) for n in lines)
                scenarios.append({"filters": chosen, "label": ", ".join(f"{k}={v}" for k, v in chosen.items()) or "all",
                                  **({"note": r["error"]} if "error" in r else {"data": {"rows": r["rows"]}, "metrics": r["figures"]}),
                                  "already_on_page": on_page})
                count += 1
            out[sid] = {"title": c.settings(sid).get("headline"), "commentary": c.settings(sid).get("commentary"),
                        "filters_reaching": reach, "scenarios": scenarios}
            if any(specs[n]["type"] == "period" for n in vary):
                out[sid]["period_all"] = f"the period filter's \"all\" is its default grain ({', '.join(c.period_default(specs[n]) for n in vary if specs[n]['type'] == 'period')})"
    finally:
        db.close()
    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    target = (c.ROOT / a.out).resolve() if a.out else c.ROOT / "data" / ".tables" / f"tables-{stamp}-{os.getpid()}.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    kept = c.left_at_default()
    cfile = copies.commentary_name(pmap, c.COPY["set"])
    ran_on = {"copy": c.COPY["set"], "commentary_file": cfile} if c.COPY["set"] else {"commentary_file": cfile}
    target.write_text(json.dumps(tidy({**ran_on, "sections": out, **({"left_at_default": kept} if kept else {})}), indent=1,
                                 default=str) + "\n", encoding="utf-8")
    print(f"tables: wrote {target} ({len(out)} section(s), {count} scenario(s))")
    if c.COPY["set"]:
        print(f"tables: ran on the saved copy {copies.describe(c.COPY['set'])}; its commentary goes in {cfile}")
    for ln in kept:
        print(f"note: {ln}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
