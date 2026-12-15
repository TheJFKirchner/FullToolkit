# Lists the sections (id, tab, file, figure, purpose), commentary pieces, data files and filters that reach only some files.
# Run from the dashboard or report folder: python tool/status.py. Reads only; starts nothing.
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import core  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass


def main() -> int:
    try:
        m = core.read_map()
    except core.Problem as e:
        print(f"PROBLEM: {e}")
        return 1
    print(f"{m.get('title', '')}  ({core.KIND}; data: {core.data_dir(m)})")
    print("\nSections")
    for s in core.sections(m):
        files = core.section_files(s["tab"], s["id"])
        f = files[0].relative_to(core.ROOT).as_posix() if files else "(no file)"
        label = f"{s['id']} · {files[0].stem.split('-', 1)[1]}" if files and "-" in files[0].stem else s["id"]
        print(f"  {label:<28} {s['tab']:<10} {f:<42} {s['figure']:<26} {s['purpose']}")
    print("\nFilters" + (" (none: a report has no filters)" if core.IS_REPORT else ""))
    for i, fl in enumerate(core.filters(m), 1):
        print(f"  F{i} · {fl['name']:<22} {fl['control']:<13} column {fl['column']}")
    pieces = core.shell()
    if pieces:
        placed = {}
        for f in sorted(core.SECTIONS.glob("**/*.jsx")) if core.SECTIONS.is_dir() else []:
            for pid in re.findall(r"<Commentary\s+id=[\"'](C\d+)[\"']", f.read_text(encoding="utf-8")):
                placed[pid] = f.stem.split("-", 1)[0]
        print("\nCommentary pieces")
        for p in pieces:
            pid = str(p.get("id", "?"))
            print(f"  {pid:<4} in {placed.get(pid, '(none)'):<6} {p.get('writer', ''):<6} {p.get('about', '')}")
    d = core.Data()
    print("\nData files (" + str(core.data_dir(m)) + ")")
    for n in d.used(m):
        df = d.frame(m, n)
        follows = [f["name"] for f in core.filters(m) if core.follows(f, df.columns)]
        print(f"  {n:<16} {len(df):>10,} rows   follows: {', '.join(follows) or 'none'}")
    print("\nFigures")
    for fig in dict.fromkeys(s["figure"] for s in core.sections(m)):
        try:
            files = d.figure(m, fig)[1]
            r = d.reach(m, fig)
        except core.Problem as e:
            print(f"  {fig:<26} PROBLEM: {e}")
            continue
        print(f"  {fig:<26} reads: {', '.join(files) or 'no data file'}; follows: {', '.join(r['follows']) or 'none'}")
        for name, hit, miss in r["only_some"]:
            print(f"    reaches only some: {name} narrows {', '.join(hit)}, not {', '.join(miss)}")
    by = m.get("commentary")
    if core.IS_REPORT:
        print(f"\nVersion: {m.get('version') or '(none)'}; words file in use: commentary/{core.words_name(m)}; files: "
              + (", ".join(p.name for p in sorted(core.COMMENTARY.glob('*.json'))) if core.COMMENTARY.is_dir() else "none"))
        return 0
    print(f"\nCommentary follows: {by or '(none: commentary/commentary.json)'}; files: "
          + (", ".join(p.name for p in sorted(core.COMMENTARY.glob('*.json'))) if core.COMMENTARY.is_dir() else "none"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
