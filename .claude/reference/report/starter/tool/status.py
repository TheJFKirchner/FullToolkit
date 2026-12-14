# Lists the sections (id, tab, file, figure, purpose), commentary pieces and tables (rows, figures, filters followed).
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
    print("\nTables")
    d = core.Data()
    fs = core.filters(m)
    for t in core.table_names():
        try:
            figs = ", ".join(core.figures_of(core.load_table(t)))
        except core.Problem as e:
            figs = f"(does not load: {e})"
        try:
            df = d.frame(m, t)
            rows = f"{len(df):,} rows"
            follows = [f["name"] for f in fs if core.follows(f, df.columns)]
        except core.Problem:
            rows, follows = "no data (python refresh.py)", []
        print(f"  {t:<10} {rows:<14} follows: {', '.join(follows) or 'none':<28} figures: {figs}")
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
