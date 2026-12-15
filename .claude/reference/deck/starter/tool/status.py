# Lists the slides (number, id, section, file, figure and where it comes from, purpose), the look and motion lines, the
# commentary pieces, and the data files and analysis scripts of the deck's own figures. Run from the deck folder: python tool/status.py. Reads only; starts nothing.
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
    built = core.ROOT / f"{core.ROOT.name}.html"
    print(f"{m.get('title', '')}  (deck; version {m.get('version') or '(none)'}; built file: "
          f"{built.name if built.is_file() else '(not built: python tool/build.py)'})")
    print(f"Look: transition {m.get('transition') or 'slide'}; builds appear by {m.get('build') or 'reveal.js fade'}; "
          f"motions in theme/motion/: {', '.join(sorted(p.stem for p in core.MOTION.glob('*.js'))) if core.MOTION.is_dir() else 'none'}; "
          f"effects: {', '.join(sorted(p.stem for p in core.MOTION.glob('*.css'))) if core.MOTION.is_dir() else 'none'}")
    print("\nSlides")
    for s in core.slides(m):
        files = core.slide_files(s["section"], s["id"])
        f = files[0].relative_to(core.ROOT).as_posix() if files else "(no file)"
        label = f"{s['id']} · {files[0].stem.split('-', 1)[1]}" if files and "-" in files[0].stem else s["id"]
        fig = s["figure"] or "(no figure)"
        if s["from"]:
            fig += f" from {s['from']}" + (" (" + ", ".join(f"{k}={v}" for k, v in s["filters"].items()) + ")" if s["filters"] else "")
        extra = []
        line = s["line"]
        if line.get("builds"):
            extra.append("builds " + ", ".join(line["builds"]))
        if line.get("motion"):
            extra.append("motion " + ", ".join(f"{k} {v if isinstance(v, str) else v.get('kind')}" for k, v in line["motion"].items()))
        if line.get("transition"):
            extra.append(f"transition {line['transition']}")
        if line.get("bar") is False:
            extra.append("no bar")
        print(f"  {s['number']:>2}. {label:<26} {core.section_label(m, s['section']):<16} {f:<40} {fig}")
        print(f"      {s['purpose']}" + (f"  [{'; '.join(extra)}]" if extra else ""))
    pieces = core.shell()
    if pieces:
        placed = {}
        for f in sorted(core.SLIDES.glob("**/*.jsx")) if core.SLIDES.is_dir() else []:
            for pid in re.findall(r"<Commentary\s+id=[\"'](C\d+)[\"']", f.read_text(encoding="utf-8")):
                placed[pid] = f.stem.split("-", 1)[0]
        print("\nCommentary pieces")
        for p in pieces:
            pid = str(p.get("id", "?"))
            print(f"  {pid:<4} on {placed.get(pid, '(none)'):<6} {p.get('writer', ''):<6} {p.get('about', '')}")
    d = core.Data()
    print("\nData files (" + str(core.data_dir(m)) + ")" + ("" if d.used(m) else ": none read by the deck's own figures"))
    for n in d.used(m):
        print(f"  {n:<16} {len(d.frame(m, n)):>10,} rows")
    print("\nAnalysis scripts (the deck's own)" + ("" if core.script_names() else ": none"))
    for name in core.script_names():
        try:
            figs = ", ".join(core.figures_of(core.load_script(m, name)))
        except core.Problem as e:
            figs = f"(does not load: {e})"
        print(f"  {name:<16} figures: {figs}")
    own = [s["figure"] for s in core.slides(m) if s["figure"] and not s["from"]]
    if own:
        print("\nFigures (the deck's own)")
    for fig in dict.fromkeys(own):
        try:
            files = d.figure(m, fig)[1]
        except core.Problem as e:
            print(f"  {fig:<26} PROBLEM: {e}")
            continue
        print(f"  {fig:<26} reads: {', '.join(files) or 'no data file'}")
    print(f"\nWords file in use: commentary/{core.words_name(m)}; files: "
          + (", ".join(p.name for p in sorted(core.COMMENTARY.glob('*.json'))) if core.COMMENTARY.is_dir() else "none"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
