# Wording check: every section's words under many filter choices, flagging those that read wrong.
# Reads: page-map.json, each section's table and words (calculations/<topic>.py run in this process, words/<topic>.json),
#   the saved copy of the data the page starts on and its commentary file, and the stylesheets (theme.css, fonts.css,
#   card-frame*.css, styles.css, lib/host.css, each picture's (a block of visuals/<topic>.visual.js) and control's css).
# Writes nothing. No server needed. Run from the dashboard folder: python tools/wording.py   (or python run.py wording)
# Prints one warning per offence, then a last line:
#   wording <section> [<filter choice>] <part>: <what is wrong> in "<the words>"
#   floors <file>: <selector>: <what is wrong>
#   wording OK: no offences (...)   or   wording: N wording offence(s), M floor offence(s) (...)
# Choices: nothing chosen; up to 6 values of each dropdown, spread over its list; up to 3 values of a multi-select alone and
#   two together; a toggle on; a date range's last three months; each grain of a period filter but its default (only in
#   the sections that follow it: month=True or grain()); the first value of every dropdown together (two or more).
#   A range stays at its default; a slow filter on the copy the page starts on (a note line says so).
# Offences: a long dash; a listed phrase or pattern; a word that needs evidence; unfilled text ({figure|format},
#   [missing: ...], undefined, NaN, n/a, a [[C9]] the commentary file in use lacks); an empty figure; a share at 100%; a largest that
#   is also the smallest; "1" before a plural; a section whose table fails. Floors: mixed-case text under 11px;
#   transition: all. All are warnings: the exit code is 0 unless the check itself could not run.
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common as c  # noqa: E402

PER, LIMIT = 6, 48

# Built-in copy of the design library's support/wording.json (the library is not read)
LIST = {
    "long_dashes": ["—", "–"],
    "phrases": ["notably", "key insight", "underscores", "highlights that", "it is worth noting", "it's worth noting", "robust",
                "leverage", "crucial", "delve", "in conclusion", "game.changer", "deep dive", "seamless"],
    "patterns": [("not X but Y", r"\b(is|are|was|were|it'?s)\s+not\s+(just|only|merely|simply)\b[^.]{0,80}\b(but|it'?s)\b")],
    "needs_evidence": ["significant", "significantly"],
    "unfilled": [r"\{[a-z0-9_.|:$-]+\}", r"\bundefined\b", r"\bNaN\b", r"\bWORD:", r"\bn/a\b", r"\[missing", r"\[object",
                 r"\$\{", r"\bnull\b", r"\bInfinity\b", r"\[\[C\d+\]\]"],
}
PHRASES = [(p, re.compile(rf"\b{p}\b", re.I)) for p in LIST["phrases"]]
PATTERNS = [(n, re.compile(p, re.I)) for n, p in LIST["patterns"]]
EVIDENCE = [(p, re.compile(rf"\b{p}\b", re.I)) for p in LIST["needs_evidence"]]
UNFILLED = [re.compile(p) for p in LIST["unfilled"]]
# "1" before a plural: "1 claim lines", "1 months" (words ending in -ss and a few others are not plurals)
ONE_PLURAL = re.compile(r"(?<![\d.,$])\b1 ((?:[a-z]+ )?[a-z]+s)\b", re.I)
NOT_PLURAL = re.compile(r"(ss|us|is|news|series|status|plus|less)$", re.I)


def spread(values: list, n: int = PER) -> list:
    if len(values) <= n:
        return list(values)
    step = (len(values) - 1) / (n - 1)
    return [values[round(i * step)] for i in range(n)]


def scenarios(found: dict) -> list:
    """[{filter name: value as the page sends it}], the first one {} (nothing chosen)."""
    import datetime as dt
    out, mixed = [{}], {}
    for name, f in c.filter_specs().items():
        kind, values = f["type"], found.get(name)
        if kind == "period" and values:   # each grain but the one the page starts on
            out += [{name: g} for g in values if g != c.period_default(f)]
        elif kind == "dropdown" and values:
            out += [{name: v} for v in spread(values)]
            mixed[name] = values[0]
        elif kind == "multi-select" and values:
            out += [{name: [v]} for v in spread(values, max(2, PER // 2))]
            if len(values) >= 2:
                out.append({name: values[:2]})
        elif kind == "toggle":
            out.append({name: True})
        elif kind == "date-range" and values and values[0] and values[1]:
            try:
                end = dt.date.fromisoformat(str(values[1])[:10])
                start = max(dt.date.fromisoformat(str(values[0])[:10]), end - dt.timedelta(days=91))
                out.append({name: {"from": start.isoformat(), "to": end.isoformat()}})
            except ValueError:
                pass
    if len(mixed) >= 2:
        out.append(mixed)
    seen, unique = set(), []
    for s in out:
        key = repr(sorted(s.items(), key=lambda kv: kv[0]))
        if key not in seen:
            seen.add(key)
            unique.append(s)
    return [unique[0], *spread(unique[1:], LIMIT - 1)] if len(unique) > LIMIT else unique


def label(choice: dict) -> str:
    def one(v):
        if isinstance(v, list):
            return "|".join(map(str, v))
        if isinstance(v, dict):
            return f"{v.get('low', v.get('from'))}..{v.get('high', v.get('to'))}"
        return "on" if v is True else str(v)
    return ", ".join(f"{k}={one(v)}" for k, v in choice.items()) or "nothing chosen"


def offences(text: str) -> list:
    out = []
    t = str(text or "")
    if not t.strip():
        return out
    if any(d in t for d in LIST["long_dashes"]):
        out.append("a long dash")
    out += [f'the phrase "{p}"' for p, rx in PHRASES if rx.search(t)]
    out += [f'a "{n}" construction' for n, rx in PATTERNS if rx.search(t)]
    out += [f'"{p}", which needs a test behind it (or plainer words)' for p, rx in EVIDENCE if rx.search(t)]
    for rx in UNFILLED:
        hit = rx.search(t)
        if hit:
            out.append(f'unfilled text "{hit.group(0)}"')
            break
    for m in ONE_PLURAL.finditer(t):
        if not NOT_PLURAL.search(m.group(1)):
            out.append(f'"1 {m.group(1)}": one, with a plural')
            break
    return out


def figure_offences(segs: list, figures: dict, used: set) -> list:
    """What the filled figures say is wrong: an empty one, a share at 100%."""
    out = []
    for text, ref in segs:
        if not ref:
            continue
        raw, metric, fmt = ref
        if text == "" and not str(raw).startswith("[missing"):
            out.append(f"an empty figure {raw} ({metric} is {figures.get(metric)!r})")
        if fmt in ("pct",) or (fmt and re.fullmatch(r"\+?\.[0-3]%", fmt)):
            if re.fullmatch(r"100(\.0+)?%", text.strip()):
                out.append(f"{raw} shows {text}: a share of the whole (one group under this choice)")
    return out


def same_ends(figures: dict, used: set) -> str | None:
    """Both a largest and a smallest figure in the words, and they are the same group."""
    big = [m for m in used if m.startswith("largest")]
    small = [m for m in used if m.startswith("smallest")]
    if not big or not small:
        return None
    if "largest_label" in figures and "smallest_label" in figures:
        if figures["largest_label"] is not None and figures["largest_label"] == figures["smallest_label"]:
            return f'the largest is also the smallest ("{figures["largest_label"]}": one group under this choice)'
    elif "largest" in figures and "smallest" in figures and figures["largest"] is not None and figures["largest"] == figures["smallest"]:
        return "the largest equals the smallest (one group under this choice)"
    return None


def floor_lines() -> tuple:
    sources = [f for f in ["styles.css", "lib/host.css", "theme.css", "fonts.css"] if (c.ROOT / f).is_file()]
    sources += sorted(p.relative_to(c.ROOT).as_posix() for p in c.ROOT.glob("card-frame*.css"))
    found = [(f, (c.ROOT / f).read_text(encoding="utf-8")) for f in sources]
    pics = c.layout.pictures()   # each picture block on its own, named visuals/<file>.visual.js#<id>
    pieces = [(b.ref, b.text) for b in pics.blocks if pics.index.get(b.id) is b]
    pieces += [(js.relative_to(c.ROOT).as_posix(), js.read_text(encoding="utf-8")) for js in sorted((c.ROOT / "controls").glob("*.js"))
               + ([c.ROOT / "nav.js"] if (c.ROOT / "nav.js").is_file() else [])]
    for name, text in pieces:
        css = "\n".join(re.findall(r"(?:const|export const) css = `([\s\S]*?)`", text))
        if css:
            found.append((name, css))
    lines = []
    for file, css in found:
        for block in re.sub(r"/\*[\s\S]*?\*/", "", css).split("}"):
            sel, _, decl = block.partition("{")
            decl = decl.strip()
            if not decl:
                continue
            at = sel.strip().split("\n")[-1].strip()
            if re.search(r"transition\s*:\s*all\b", decl):
                lines.append(f"floors {file}: {at}: transition: all (name the properties that change)")
            size = re.search(r"(?:^|;)\s*font-size\s*:\s*([\d.]+)px", decl) or re.search(r"(?:^|;)\s*font\s*:[^;]*?\s([\d.]+)px", decl)
            if size and float(size.group(1)) < 11 and not re.search(r"text-transform\s*:\s*uppercase", decl):
                lines.append(f"floors {file}: {at}: {size.group(1)}px text that is not all capitals (11px at least)")
    return lines, len(found)


def main() -> int:
    try:
        db = c.open_db()
    except c.Stop as e:
        print(f"wording: {e}")
        return 1
    try:
        found = c.choices(db)
        choices = scenarios(found)
        specs = c.filter_specs()
        words = c.notes()
        ids = c.section_ids()
        lines, seen, texts = [], {}, 0

        def look(sid, lab, part, text, extra=(), by=()):
            nonlocal texts
            texts += 1
            for o in [*offences(text), *extra]:
                key = (sid, part, o.split(" (")[0] if o.startswith("an empty figure") or "one group" in o else o)
                if key in seen:
                    seen[key]["more"].add(lab)
                    continue
                shown = text if len(text) <= 120 else text[:120] + "..."
                fix = ""
                if "one group" in o:   # one group left under a filter choice: the section follows a filter it may not need
                    ref = c.layout.drawn(c.read_map(), sid)
                    fix = ((f'; if this section should not follow {" or ".join(by)}, add "{ref}": {json.dumps(list(by))} to '
                            f'"ignores" in page-map.json (every section drawing {ref} then ignores it); else reword {sid} in '
                            f"{c.words_file(sid)} so the line reads right with one group") if by
                           else f"; reword {sid} in {c.words_file(sid)} so the line reads right with one group")
                seen[key] = {"more": set(), "line": f'wording {sid} [{lab}] {part}: {o} in "{shown}"', "fix": fix}
                lines.append(seen[key])

        for sid in ids:
            s = c.words(sid)
            hero = c.kind(sid) == "hero"
            reach = c.reaching(sid)
            parts = [("headline", s.get("headline"))] if s.get("headline") and not hero else []
            if hero and s.get("headline"):
                parts.append(("headline (screen readers)", s.get("headline")))
            parts += [(f"note {i + 1}", n) for i, n in enumerate(c.note_lines(sid))]
            if s.get("basis"):
                parts.append(("basis", s.get("basis")))
            used = {m for _, t in parts for _, _, m, _, _ in c.refs(t)}
            done = set()
            grain = c.follows_grain(db, sid)
            for choice in choices:
                mine = {k: v for k, v in choice.items() if k in reach and (grain or specs[k]["type"] != "period")}
                lab = label(choice)
                key = label(mine)
                if key in done:   # the same run as an earlier choice (a filter that does not reach it): counted once
                    continue
                done.add(key)
                r = c.run_section(db, sid, mine)
                if "error" in r:
                    lines.append(f"wording {sid} [{lab}] its numbers failed: {r['error']}")
                    continue
                figs = r["figures"]
                ends = same_ends(figs, used)
                for part, template in parts:
                    segs = c.segments(template, figs, words)
                    text = "".join(t for t, _ in segs)
                    extra = figure_offences(segs, figs, used)
                    if ends and any(m.startswith(("largest", "smallest")) for _, _, m, _, _ in c.refs(template)):
                        extra.append(ends)
                    look(sid, lab, part, text, extra, [k for k in mine if specs[k]["type"] != "period"])
    finally:
        db.close()

    floors, sheets = floor_lines()
    for item in lines:
        if isinstance(item, str):
            print(item)
        else:
            n = len(item["more"])
            print(item["line"] + (f" (and under {n} more filter choice{'s' if n > 1 else ''})" if n else "") + item.get("fix", ""))
    for ln in floors:
        print(ln)
    for ln in c.left_at_default():
        print(f"note: {ln}")
    tail =(f"{texts} texts from {len(ids)} sections in {len(choices)} filter choices, list from the built-in copy in "
            f"tools/wording.py; {sheets} stylesheets")
    print(f"wording: {len(lines)} wording offence(s), {len(floors)} floor offence(s) ({tail})" if lines or floors
          else f"wording OK: no offences ({tail})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
