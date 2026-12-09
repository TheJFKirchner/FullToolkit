# Saved copies of the data, one per value of a slow filter, and the commentary file each version reads.
# Reads: page-map.json (filters with "slow": true; "version": true on at most one), data/copies/*/copy.json. Writes nothing.
# Layout: no slow filter: data/app.duckdb, one copy, as always. Slow filters: data/copies/<name>=<value>[,<name>=<value>]/
#   holding app.duckdb and copy.json {"set": {name: value}, "settings", "first_saved", "saved"}; python load.py --set
#   <name>=<value> writes one. A copy is found by its copy.json, never by its folder name.
# Commentary: commentary/<version value>.json with a version filter; else commentary/<page map "version">.json; else
#   commentary/commentary.json. commentary/shell.json is the list of items to write. Used by load.py, server.py, run.py, tools/.
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent   # the dashboard folder
SINGLE = ROOT / "data" / "app.duckdb"
COPIES = ROOT / "data" / "copies"
COMMENTARY = ROOT / "commentary"
UNSAFE = re.compile(r'[<>:"/\\|?*=,\x00-\x1f]')


def page_map(root=ROOT) -> dict:
    """page-map.json as an object; {} when it is missing or not valid JSON (run.py check says why)."""
    f = Path(root) / "page-map.json"
    try:
        m = json.loads(f.read_text(encoding="utf-8").lstrip("﻿")) if f.is_file() else {}
    except ValueError:
        return {}
    return m if isinstance(m, dict) else {}


def lines(pmap) -> list:
    found = (pmap or {}).get("filters")
    return [f for f in found if isinstance(f, dict) and f.get("name")] if isinstance(found, list) else []


def slow_specs(pmap) -> list:
    """The page map's slow filters, in page-map order."""
    return [f for f in lines(pmap) if f.get("slow")]


def version_spec(pmap):
    """The slow filter with "version": true (the first, when a hand marked two), or None."""
    return next((f for f in slow_specs(pmap) if f.get("version")), None)


def old_reloads(pmap) -> list:
    """Filter names still marked "reloads": true (the old word)."""
    return [f["name"] for f in lines(pmap) if "reloads" in f]


def rename_line(names) -> str:
    return (f'filter {", ".join(names)} says "reloads": true, an old word that is no longer read: rename it to "slow": true '
            "in page-map.json (the dropdown then offers each value saved with python load.py --set <name>=<value>)")


def folder_name(values: dict, specs: list) -> str:
    """data/copies/ folder for one combination: as_of=2026-09 (characters a file name cannot hold become _)."""
    return ",".join(f'{f["name"]}={UNSAFE.sub("_", str(values[f["name"]])).strip(" .") or "_"}' for f in specs)


def describe(values: dict) -> str:
    return ", ".join(f"{k}={v}" for k, v in (values or {}).items()) or "the one copy"


def saved(root=ROOT) -> list:
    """Every saved copy: [{"set", "settings", "first_saved", "saved", "folder", "db"}], newest first by first_saved."""
    out = []
    base = Path(root) / "data" / "copies"
    for d in sorted(base.iterdir()) if base.is_dir() else []:
        info, db = d / "copy.json", d / "app.duckdb"
        if not (d.is_dir() and info.is_file() and db.is_file()):
            continue
        try:
            c = json.loads(info.read_text(encoding="utf-8"))
        except ValueError:
            continue
        if not isinstance(c, dict) or not isinstance(c.get("set"), dict):
            continue
        out.append({"set": {str(k): str(v) for k, v in c["set"].items()}, "settings": c.get("settings") or {},
                    "first_saved": str(c.get("first_saved") or ""), "saved": str(c.get("saved") or ""), "folder": d, "db": db})
    out.sort(key=lambda c: c["first_saved"], reverse=True)
    return out


def usable(found: list, specs: list) -> list:
    """The copies saved with exactly these slow filters (one saved before a filter was added or taken out is not used)."""
    names = {f["name"] for f in specs}
    return [c for c in found if set(c["set"]) == names]


def default_copy(specs: list, found: list):
    """The copy the page starts on: the newest by first saved among those matching each line's "default"; None when none."""
    want = {f["name"]: str(f["default"]) for f in specs if f.get("default") not in (None, "")}
    fits = [c for c in found if all(c["set"].get(k) == v for k, v in want.items())]
    return (fits or found or [None])[0]


def resolve(specs: list, found: list, asked: dict):
    """The copy for the values asked ({name: value}); a value not saved, or none asked: the default copy."""
    asked = {f["name"]: str(asked[f["name"]]) for f in specs if (asked or {}).get(f["name"]) not in (None, "", "All")}
    if len(asked) == len(specs):
        hit = next((c for c in found if c["set"] == asked), None)
        if hit:
            return hit
    if asked:   # some named: the newest copy that keeps them, else the default
        fits = [c for c in found if all(c["set"].get(k) == v for k, v in asked.items())]
        if fits:
            return fits[0]
    return default_copy(specs, found)


def value_ages(found: list, name: str) -> dict:
    """{value of one slow filter: when it was first saved (its oldest copy)}, newest first."""
    ages = {}
    for c in found:
        v = c["set"].get(name)
        if v is not None and (v not in ages or c["first_saved"] < ages[v]):
            ages[v] = c["first_saved"]
    return dict(sorted(ages.items(), key=lambda kv: kv[1], reverse=True))


def choices(specs: list, found: list, current: dict) -> dict:
    """{slow filter: the values it can take beside the other slow filters' current values}, newest first."""
    out = {}
    for f in specs:
        others = {g["name"]: current.get(g["name"]) for g in specs if g is not f}
        fits = [c for c in found if all(c["set"].get(k) == v for k, v in others.items())]
        out[f["name"]] = list(value_ages(fits or found, f["name"]))
    return out


# ------------------------------------------------------------------ commentary per version

def commentary_name(pmap, values: dict):
    """The commentary file the page reads for these slow values, relative to the dashboard folder, or None (a version
    filter with no value)."""
    v = version_spec(pmap)
    if v is not None:
        val = (values or {}).get(v["name"])
        return f"commentary/{val}.json" if val not in (None, "") else None
    name = (pmap or {}).get("version")
    return f"commentary/{name}.json" if isinstance(name, str) and name.strip() else "commentary/commentary.json"


def read_commentary(path: Path):
    """(object, None) of a commentary file in the new layout, (None, why) when it is not one; (None, None) when missing."""
    if not path.is_file():
        return None, None
    try:
        data = json.loads(path.read_text(encoding="utf-8").lstrip("﻿"))
    except ValueError as e:
        return None, f"not valid JSON ({e})"
    if not isinstance(data, dict) or not isinstance(data.get("items"), list):
        return None, ('must be {"written_for": {"deliverable": "...", "version": "...", "identified_by": "..."}, '
                      '"items": [ ...the items... ]}')
    return data, None


def commentary_items(root, pmap, values: dict) -> list:
    """The items of the commentary file in use for these slow values ([] when there is none)."""
    name = commentary_name(pmap, values)
    data, _ = read_commentary(Path(root) / name) if name else (None, None)
    return [it for it in (data or {}).get("items") or [] if isinstance(it, dict)]


def old_layout(root=ROOT):
    """The one plain message for commentary.json or commentary-shell.json loose in the dashboard folder, or None."""
    root = Path(root)
    loose = [n for n in ("commentary.json", "commentary-shell.json") if (root / n).is_file()]
    if not loose:
        return None
    v = version_spec(page_map(root))
    target = (f"commentary/<{v['name']} value>.json (one file per version, e.g. the value its words were written for)"
              if v else "commentary/commentary.json")
    steps = ["make a folder commentary/ here"]
    if "commentary-shell.json" in loose:
        steps.append("move commentary-shell.json to commentary/shell.json, unchanged")
    if "commentary.json" in loose:
        steps.append(f"move commentary.json to {target} and wrap its list as "
                     '{"written_for": {"deliverable": "<what it was written for>", "version": "<the file\'s name>", '
                     '"identified_by": "<how that version is known>"}, "items": [ ...the list as it was... ]} (when it is '
                     'already {"items": [...]}, add the "written_for" line)')
    return (f"{' and '.join(loose)} {'are' if len(loose) > 1 else 'is'} in the old layout and not read, so the page shows no "
            f"commentary. Move {'them' if len(loose) > 1 else 'it'} by hand: " + "; ".join(steps) + ".")
