# Builds the deck's one file: runs every slide's figure (its own, and each borrowed one through its report or dashboard at the
# filter choices given), packs the answers, slides, reveal.js, styling, charts, motions and fonts into <folder name>.html in the
# deck folder, which opens by double-click with no internet and no server. Present: arrows or space; S: speaker view.
# Run from the deck folder: python tool/build.py. Exit 0: written; 1: problems, each naming the slide, file and fix.
import json
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import core  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass

WORK = core.ROOT / ".build"
OUT = core.ROOT / f"{core.ROOT.name}.html"
# what would reach outside the file: a script, style sheet, image or font fetched by address
EXTERNAL = re.compile(r"""<(?:script|link|img|iframe|source)\b[^>]*\b(?:src|href)\s*=\s*["']?(?!data:|#|blob:)[^"'\s>]+|@import\s+url\(|url\(\s*["']?(?:https?:)?//""", re.I)


def npm() -> str:
    return shutil.which("npm") or shutil.which("npm.cmd") or "npm"


def size(n: int) -> str:
    return f"{n / 1048576:.1f} MB" if n >= 1048576 else f"{n / 1024:.0f} KB"


def answers(m: dict, problems: list) -> dict:
    """Every slide's figure, worked out once: {slide id: {"data": ...}}; a figure that fails is a problem naming its slide."""
    got = core.run_all(m)
    for sid, g in got.items():
        if "error" in g:
            problems.append(f"{sid}: {g['error']}")
    return got


def sent(m: dict, figs: dict) -> dict:
    """What the file carries: the map's words and layout (no settings, paths or purposes), the answers, and each piece's words
    (no sources, notes or prompts: those stay in the commentary files)."""
    words = core.commentary(m)
    items = [{"id": i.get("id"), "commentary": i.get("commentary")} for i in words["items"]]
    return {"map": core.page_map(m), "figures": figs, "commentary": {"file": None, "items": items}}


def build(problems: list, quiet: bool = False):
    """Writes <folder name>.html; returns its path, or None with the problems named."""
    try:
        m = core.read_map()
    except core.Problem as e:
        problems.append(str(e))
        return None
    if not (core.ROOT / "node_modules").is_dir():
        problems.append("node_modules is missing: run npm install in the deck folder (once), then build again")
        return None
    t0 = time.time()
    figs = answers(m, problems)
    if problems:
        return None
    WORK.mkdir(exist_ok=True)
    (WORK / "answers.json").write_text(json.dumps(sent(m, figs), ensure_ascii=False), encoding="utf-8")
    r = subprocess.run([npm(), "run", "report", "--silent"], cwd=core.ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    page = WORK / "page" / "index.html"
    if r.returncode != 0 or not page.is_file():
        text = re.sub(r"\x1b\[[0-9;]*m", "", (r.stdout or "") + "\n" + (r.stderr or ""))
        lines = [x.rstrip() for x in text.splitlines() if x.strip() and not re.match(r"\s*(at |errors: |\}|error during build)", x.strip())
                 and "Build failed" not in x]
        problems.append("the page does not build (npm run report); fix the file and line it names:\n      " + "\n      ".join(lines[:14]))
        return None
    html = page.read_text(encoding="utf-8")
    outside = re.sub(r"(<script\b[^>]*>)[\s\S]*?</script>", r"\1</script>", html, flags=re.I)   # tags and styles, not script text
    left = sorted(set(x.group(0)[:90] for x in EXTERNAL.finditer(outside)))
    if left:
        problems.append("the built page still reaches outside the file: " + "; ".join(left[:5])
                        + ": a style sheet or font that names an address (theme/fonts.css) must point at a file in the folder instead")
        return None
    if len(list((WORK / "page").rglob("*"))) > 1:
        extra = [p.relative_to(WORK / "page").as_posix() for p in (WORK / "page").rglob("*") if p.is_file() and p.name != "index.html"]
        if extra:
            problems.append("the build left files beside the page that the single file does not hold: " + ", ".join(extra[:5]))
            return None
    import html as _h
    html = re.sub(r"<title>[^<]*</title>", lambda _: f"<title>{_h.escape(str(m.get('title') or 'Deck'))}</title>", html, count=1)
    tmp = OUT.with_suffix(".html.tmp")
    tmp.write_text(html, encoding="utf-8")
    tmp.replace(OUT)
    if not quiet:
        print(f"Wrote {OUT.name}: {size(OUT.stat().st_size)}, {len(m.get('slides') or [])} slides, {sum(1 for g in figs.values() if g.get('data') is not None)} figures worked out, version "
              f"{m.get('version') or '(none)'} ({time.time() - t0:.0f}s)")
    return OUT


def main(argv=None) -> int:
    problems = []
    out = build(problems)
    for p in problems:
        print(f"PROBLEM: {p}")
    return 0 if out else 1


if __name__ == "__main__":
    sys.exit(main())
