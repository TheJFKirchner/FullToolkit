# Drives the dashboard in hidden Chrome or Edge as a reader would, to test hover readouts, filters, tabs and menus.
# Reads: page-map.json (tabs, filters), the page served by server.py (/api/filters for the choices). Writes nothing but
#   the pictures a "shot" step names. Uses a server.py already serving this folder on the config port, else starts its own
#   on a free port and stops it afterwards. --url opens another address instead.
# Run from the dashboard folder (or python run.py probe ...):
#   python tools/probe.py --hover-all [tab]          every mark of every chart, nothing chosen, then a dashboard filter set
#   python tools/probe.py <steps.json> [--url <page>]
# --hover-all: each tab (or the one named) with nothing chosen, then with the middle value of the last dashboard-wide
#   dropdown or multi-select, then with each grain of a period filter but its default, then with the middle third of each
#   dashboard-wide date range (a range stays at its default, a slow filter on the copy the page starts on: a note line says so). Every bar, point, slice or
#   cell of every chart shown is hovered (60 at most per chart, spread over them) and its readout read. A readout that is
#   empty, "undefined", a raw list of numbers, unfilled template text, or a value with no name is flagged.
# steps.json: { "width": 1280, "height": 900, "hash": "tab=detail", "steps": [ ... ] }, each step one of:
#   { "click": "<css selector>" }   { "key": "ArrowDown" }   { "type": "text" }   { "wait": 500 }   { "settle": true }
#   { "hash": "tab=detail&claim_type=facility" }  opens the page at that address hash (tab and filters) and settles
#   { "read": "<js expression>", "as": "name" }   { "hover": "charts", "as": "name" } (each mark of every chart shown)
#   { "shot": "<file.png>", "full": true, "width": 600 }   { "visuals": true, "as": "name" }
# Prints the readouts (one line per chart, then each flagged one), the visuals' checks, the page errors, then one JSON line.
# Exit code: 0 clean, 2 page errors, 1 the run failed.
import json
import math
import sys
import time
from pathlib import Path
from urllib.parse import urlencode

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common as c  # noqa: E402

PER_CHART = 60
BOXES = ("[...document.querySelectorAll('section.section .chart[data-visual], section.section .chart[data-echart]')]"
         ".filter((e) => e.offsetParent && e.clientWidth && !e.closest('[data-tab-hidden]'))")

# In the page: the marks of every chart shown, as points in the chart's box. ECharts: every item of every series that
# takes hover (an axis tooltip: the first series only, as it reads out every series); a freeform drawing: every named
# element, else every mark; a canvas chart (Chart.js): its first dataset's points.
MARKS = """(() => {
  const PER = %d;
  const thin = (list) => list.length <= PER ? list : Array.from({ length: PER }, (_, i) => list[Math.round(i * (list.length - 1) / (PER - 1))]);
  const out = [];
  for (const el of %s) {
    const sid = el.closest('section.section').id;
    const at = [];
    let kind = el._chart ? 'echarts' : 'draw:' + (el.dataset.draw || el.dataset.visualFile);
    const eb = el.getBoundingClientRect();
    if (el._chart) {
      const c = el._chart, opt = c.getOption();
      const hb = c.getDom().getBoundingClientRect(), ox = hb.left - eb.left, oy = hb.top - eb.top;
      const tip = [].concat(opt.tooltip || [])[0] || {};
      if (tip.show === false) { out.push({ section: sid, kind, at: [], off: true }); continue; }
      const axis = tip.trigger === 'axis';
      for (let si = 0; si < (opt.series || []).length; si++) {
        const s = opt.series[si];
        if (s.silent || String(s.name || '').startsWith('_') || (s.itemStyle && s.itemStyle.opacity === 0)) continue;
        const d = c.getModel().getSeriesByIndex(si)?.getData();
        if (!d) continue;
        if (s.type === 'map') {
          kind = 'echarts map';
          for (const x of (s.data || []).filter((x) => x && x.name && typeof (x.raw ?? x.value) === 'number')) {
            const xy = c.convertToPixel({ seriesIndex: si }, x.name);
            if (xy && isFinite(xy[0]) && isFinite(xy[1])) at.push({ x: ox + xy[0], y: oy + xy[1], what: x.name });
          }
          continue;
        }
        const found = [];
        const pts = d.getLayout && d.getLayout('points');
        if (pts && pts.length >= 2) for (let i = 0; i + 1 < pts.length; i += 2) if (isFinite(pts[i]) && isFinite(pts[i + 1])) found.push({ i: i / 2, x: pts[i], y: pts[i + 1] });
        if (!found.length) for (let i = 0; i < d.count(); i++) {
          const l = d.getItemLayout(i);
          if (!l) continue;
          if (Array.isArray(l) && isFinite(l[0]) && isFinite(l[1])) found.push({ i, x: l[0], y: l[1] });
          else if (l && isFinite(l.x) && isFinite(l.width)) found.push({ i, x: l.x + l.width / 2, y: l.y + l.height / 2 });
          else if (l && isFinite(l.cx) && isFinite(l.r)) { const a = ((l.startAngle || 0) + (l.endAngle || 0)) / 2; const rr = ((l.r0 || 0) + l.r) / 2; found.push({ i, x: l.cx + Math.cos(a) * rr, y: l.cy + Math.sin(a) * rr }); }
        }
        for (const f of found) at.push({ x: ox + f.x, y: oy + f.y, what: (s.name || s.type) + ' #' + (f.i + 1) });
        if (axis && found.length) break;
      }
    } else {
      const canvas = el.querySelector('canvas');
      const cj = canvas && window.Chart && window.Chart.getChart && window.Chart.getChart(canvas);
      if (cj) {
        kind += ' (canvas)';
        const r = canvas.getBoundingClientRect();
        (cj.getDatasetMeta(0).data || []).forEach((q, i) => at.push({ x: r.left - eb.left + q.x, y: r.top - eb.top + q.y, what: 'point #' + (i + 1) }));
      } else {
        const marks = [...el.querySelectorAll('[data-name], g.tile, svg circle, svg rect, svg path')]
          .filter((m) => { const r = m.getBoundingClientRect(); return r.width >= 3 && r.height >= 3 && r.width < eb.width * 0.9 && getComputedStyle(m).pointerEvents !== 'none'; });
        const named = marks.filter((m) => m.hasAttribute('data-name') || m.querySelector(':scope > title'));
        for (const m of named.length ? named : marks) { const r = m.getBoundingClientRect(); at.push({ x: r.left - eb.left + r.width / 2, y: r.top - eb.top + r.height / 2, what: m.getAttribute('data-name') || m.getAttribute('aria-label') || m.tagName }); }
      }
    }
    out.push({ section: sid, kind, at: thin(at) });
  }
  return out;
})()""" % (PER_CHART, BOXES)

# In the page, after the mouse moved: the readout chart k shows. ECharts: its tooltip; a freeform drawing: a tooltip box
# inside its box, else the <title> of the element under the mouse, else a canvas chart's own tooltip.
READOUT = """(() => {
  const shown = (t) => { const cs = getComputedStyle(t); return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && t.innerText.trim(); };
  const text = (t) => t.innerText.replace(/\\s*\\n\\s*/g, ' / ').trim();
  const box = %s[%%d];
  if (!box) return null;
  const tips = [...box.closest('section.section').querySelectorAll('.chart-tip')].filter(shown);
  if (tips.length) return tips.map(text).join(' || ');
  if (box._chart) {
    const t = [...box.querySelectorAll('div')].filter((d) => getComputedStyle(d).position === 'absolute' && /z-index/.test(d.getAttribute('style') || '') && shown(d));
    return t.length ? t.map(text).join(' || ') : null;
  }
  const floating = [...box.querySelectorAll('div')].filter((d) => d !== box && !d.classList.contains('draw-holder') && !d.classList.contains('visual-out') && getComputedStyle(d).position === 'absolute' && getComputedStyle(d).pointerEvents === 'none' && shown(d));
  if (floating.length) return floating.map(text).join(' || ');
  for (let el = document.elementFromPoint(%%f, %%f); el && el !== box; el = el.parentElement) {
    const t = el.querySelector && el.querySelector(':scope > title');
    if (t && t.textContent.trim()) return t.textContent.trim() + ' (svg title)';
  }
  const canvas = box.querySelector('canvas'), cj = canvas && window.Chart && window.Chart.getChart && window.Chart.getChart(canvas);
  if (cj && cj.tooltip && cj.tooltip.opacity > 0) return [...(cj.tooltip.title || []), ...(cj.tooltip.body || []).flatMap((b) => b.lines)].join(' / ') + ' (canvas)';
  return null;
})()""" % BOXES

VISUALS = """[...document.querySelectorAll('section.section [data-visual]')].map((b) => {
  const c = b._chart, o = c && c.getOption();
  const cat = o && [].concat(o.xAxis || [], o.yAxis || []).find((a) => a && a.type === 'category' && Array.isArray(a.data));
  return { section: b.closest('section.section').id, file: b.dataset.visualFile, rows: Number(b.dataset.rows), drawn: Number(b.dataset.drawn),
    shown: !!b.offsetParent && !b.closest('[data-tab-hidden]'), labels: cat ? cat.data.map((d) => (d && typeof d === 'object' ? d.value : d)) : undefined,
    series: o ? (o.series || []).map((s) => (s.data || []).length) : undefined, tableRows: b.querySelectorAll('tbody tr').length || undefined };
})"""
CHECKS = ("[...document.querySelectorAll('section.section [data-visual][data-checks]')].flatMap((b) => "
          "b.dataset.checks.split('\\n').map((c) => [b.closest('section.section').id, b.dataset.visualFile, c]))")


def flag_of(t):
    """What is wrong with a readout, or None."""
    import re
    if t is None or not str(t).strip():
        return "EMPTY"
    s = str(t)
    if re.search(r"\bundefined\b|\bNaN\b|\[object ", s):
        return "UNFILLED (undefined, NaN or an object)"
    if re.search(r"\[\s*-?[\d.]+\s*(,\s*-?[\d.]+\s*)+\]|\d\.\d+,-?\d|\d,-\d|\b\d+,\d{1,2}\b(?![\d.])|\b\d+,\d{4,}\b", s):
        return "RAW LIST of numbers"
    if re.search(r"\{[a-z@][^{}]*\}|\$\{", s, re.I):
        return "TEMPLATE TEXT"
    words = re.sub(r"\((svg title|canvas)\)$", "", s)
    # a period label names its value as a word does ("2024-10 $403.4K", "2025 Q3 $1.2M", "2025 $4.1M" are named)
    period = re.compile(r"\b(19|20)\d{2}(-\d{2}(-\d{2})?|\s*-?\s*Q[1-4])?\b|\bQ[1-4]\b")
    rest = period.sub(" ", words, count=1)
    named_by_period = rest != words and re.search(r"\d", rest)
    if not named_by_period and not re.search(r"[A-Za-z]{2,}", re.sub(r"[-+]?\$?[\d.,]+\s*[KMBT%]?", " ", words)):
        return NO_NAME
    return None


NO_NAME = "NO NAME (a value alone: say what it is)"


def no_name_fix(sid: str) -> str:
    """Where to fix a readout with no name."""
    return (f"fix: in {c.layout.visual_rel(sid)} give the series a name (series: [{{ name: \"Paid amount\", ... }}]), or set the "
            "option's tooltip (tooltip: { formatter: ... }) so the readout says what the value is")


def hover_charts(b: c.Browser) -> list:
    """One entry per chart shown: {section, kind, marks, sample: {mark, readout}, flagged: [{mark, readout, flag}]}."""
    charts = b.evaluate(MARKS) or []
    out = []
    for k, ch in enumerate(charts):
        entry = {"section": ch["section"], "kind": ch["kind"], "marks": len(ch["at"]), "flagged": [], "sample": None}
        if ch.get("off"):
            entry["note"] = "hover is off (tooltip show: false)"
            out.append(entry)
            continue
        if not ch["at"]:
            entry["flagged"].append({"mark": None, "readout": None, "flag": "NO MARK found to hover"})
            out.append(entry)
            continue
        origin = b.evaluate(f"(() => {{ const box = {BOXES}[{k}]; box.scrollIntoView({{ block: 'center' }}); "
                            "const r = box.getBoundingClientRect(); return { x: r.left, y: r.top }; })()")
        b.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 2, "y": 2})
        time.sleep(0.12)
        middle = len(ch["at"]) // 2
        for i, m in enumerate(ch["at"]):
            x, y = origin["x"] + m["x"], origin["y"] + m["y"]
            for dx in (-1, 0):
                b.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x + dx, "y": y})
            time.sleep(0.25)
            text = b.evaluate(READOUT % (k, x, y))
            for nudge in (2, -2):   # a mark on the plot's edge (a line's first or last point): just inside it
                if text and str(text).strip():
                    break
                b.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x + nudge, "y": y})
                time.sleep(0.25)
                text = b.evaluate(READOUT % (k, x + nudge, y))
            flag = flag_of(text)
            if flag:
                entry["flagged"].append({"mark": m["what"], "readout": text, "flag": flag})
            if i == middle:
                entry["sample"] = {"mark": m["what"], "readout": text}
        b.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 2, "y": 2})
        out.append(entry)
    return out


def hover_all_steps(tab_ids: list, choices: dict) -> list:
    """Steps for --hover-all: each tab with nothing chosen, then with one dashboard-wide choice, then each date range.
    A choice is hovered only on the tabs its filter reaches (a "tab:<id>" or "section:<id>" place: that tab)."""
    specs = c.filter_specs()

    def where(n):
        place = str(specs[n].get("place") or "dashboard")
        return (None if place == "dashboard" else [place[4:]] if place.startswith("tab:")
                else [c.tab_of(place[8:])] if place.startswith("section:") else None)
    wide = [(n, f) for n, f in specs.items() if f["place"] == "dashboard"]
    sets = []
    pick = [(n, f) for n, f in wide if f["type"] in ("dropdown", "multi-select") and len((choices.get(n) or {}).get("choices") or []) > 1]
    if pick:
        n, f = pick[-1]
        vals = choices[n]["choices"]
        v = vals[min(len(vals) - 1, math.ceil((len(vals) - 1) / 2))]
        sets.append((f"{n}={v}", [(n, v)], None))
    for n, f in specs.items():   # a period filter: each grain but the default (it changes every chart grouped by month)
        ch = choices.get(n) or {}
        if f["type"] == "period":
            for g in ch.get("choices") or []:
                if g != ch.get("default", c.period_default(f)):
                    sets.append((f"{n}={g}", [(n, g)], where(n)))
    for n, f in wide:
        lo, hi = (choices.get(n) or {}).get("min"), (choices.get(n) or {}).get("max")
        if f["type"] == "date-range" and lo and hi and hi > lo:
            import datetime as dt
            a, z = dt.date.fromisoformat(lo[:10]), dt.date.fromisoformat(hi[:10])
            third = (z - a) / 3
            v = f"{(a + third).isoformat()}..{(z - third).isoformat()}"
            sets.append((f"{n}={v}", [(n, v)], None))
    steps = []
    for lab, pairs, only in [("nothing chosen", [], None), *sets]:
        for t in [x for x in tab_ids if only is None or x in only] or ([None] if only is None else []):
            steps.append({"hash": urlencode(([("tab", t)] if t else []) + pairs)})
            steps.append({"hover": "charts", "as": f"{t or 'page'}, {lab}"})
    return steps


def open_at(b: c.Browser, url: str):
    """The page at this address, loaded fresh (the page reads its filters from the hash only as it opens), settled."""
    b.send("Page.navigate", {"url": "about:blank"})
    b.send("Page.navigate", {"url": url})
    time.sleep(0.3)
    c.settle(b)
    time.sleep(0.6)   # charts draw and fit after the data arrives


def run(argv) -> tuple:
    given = argv[argv.index("--url") + 1] if "--url" in argv and argv.index("--url") + 1 < len(argv) else None
    hover_all = "--hover-all" in argv
    rest = [x for i, x in enumerate(argv) if not x.startswith("--") and (i == 0 or argv[i - 1] != "--url")]
    c.refuse_old()
    tab_ids = [t["id"] for t in c.tabs()]
    if hover_all:
        if len(rest) > 1 or (rest and rest[0] not in tab_ids):
            raise c.Stop(f'--hover-all [tab]: no tab "{rest[0] if rest else ""}" (tabs: {", ".join(tab_ids) or "none"})')
        if rest:
            tab_ids = rest
        plan = {"steps": []}
    elif rest:
        try:
            plan = json.loads(Path(rest[0]).read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            raise c.Stop(f"{rest[0]}: {e}")
    else:
        raise c.Stop("python tools/probe.py --hover-all [tab]   or   python tools/probe.py <steps.json> [--url <page>]"
                     "   (see the top of tools/probe.py)")
    width, height = plan.get("width", 1280), plan.get("height", 900)
    proc = log = None
    base = given
    if not base:
        port = c.config_port()
        if not c.serves_this_folder(port):
            proc, port, log = c.start_server()
            print(f"probe: started server.py on port {port} for this run")
        base = f"http://127.0.0.1:{port}/"
    base = base.split("#", 1)[0]
    out = {"url": base, "steps": []}
    exes = c.browsers()
    if not exes:
        c.stop_server(proc, log)
        raise c.Stop("no Chrome or Edge found (looked in the standard Windows, macOS and Linux places and on the path)")
    b = None
    try:
        b = c.Browser(exes[0], width, height)
        open_at(b, base + (f"#{plan['hash']}" if plan.get("hash") else ""))
        if hover_all:
            st, body = c.http_get(base.rstrip("/") + "/api/filters", 10)
            choices = (json.loads(body or b"{}").get("filters") or {}) if st == 200 else {}
            steps = hover_all_steps(tab_ids, choices)
        else:
            steps = plan.get("steps") or []
        for step in steps:
            done = dict(step)
            if "click" in step:
                box = b.evaluate(f"(() => {{ const el = document.querySelector({json.dumps(step['click'])}); if (!el) return null; "
                                 "el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); "
                                 "return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()")
                if not box:
                    raise c.Stop(f"no element {step['click']} (step {json.dumps(step)})")
                for t in ("mouseMoved", "mousePressed", "mouseReleased"):
                    b.send("Input.dispatchMouseEvent", {"type": t, "x": box["x"], "y": box["y"], "button": "left", "clickCount": 1})
                time.sleep(0.12)
            elif "key" in step:
                keys = {"Enter": (13, "\r"), "Escape": (27, None), "Tab": (9, None), "ArrowDown": (40, None), "ArrowUp": (38, None),
                        "ArrowLeft": (37, None), "ArrowRight": (39, None), "Home": (36, None), "End": (35, None),
                        "PageUp": (33, None), "PageDown": (34, None), " ": (32, " "), "Backspace": (8, None)}
                k = step["key"]
                code, text = keys.get(k, (ord(k[:1].upper() or " "), k))
                base_ev = {"key": k, "code": "Space" if k == " " else k, "windowsVirtualKeyCode": code, "nativeVirtualKeyCode": code}
                b.send("Input.dispatchKeyEvent", {"type": "keyDown" if text else "rawKeyDown", **base_ev, **({"text": text} if text else {})})
                b.send("Input.dispatchKeyEvent", {"type": "keyUp", **base_ev})
                time.sleep(0.12)
            elif "type" in step:
                b.send("Input.insertText", {"text": str(step["type"])})
                time.sleep(0.12)
            elif "hash" in step:
                open_at(b, base + (f"#{step['hash']}" if step["hash"] else ""))
            elif step.get("visuals"):
                done["value"] = b.evaluate(VISUALS)
            elif step.get("hover") == "charts":
                done["value"] = hover_charts(b)
            elif step.get("settle"):
                time.sleep(0.15)
                c.settle(b)
            elif step.get("wait"):
                time.sleep(step["wait"] / 1000)
            elif "read" in step:
                done["value"] = b.evaluate(step["read"])
            elif "shot" in step:
                import base64
                w = step.get("width", width)
                b.size(w, height)
                time.sleep(0.4)
                c.settle(b)
                h = min(12000, int(b.evaluate("Math.ceil(document.documentElement.scrollHeight)") or height)) if step.get("full") else height
                b.size(w, h)
                time.sleep(0.4)
                data = b.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": bool(step.get("full"))}).get("data")
                target = Path(step["shot"]).resolve()
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(base64.b64decode(data or ""))
                done["file"] = str(target)
                b.size(width, height)
                time.sleep(0.2)
            out["steps"].append(done)
        out["checks"] = b.evaluate(CHECKS) or []
        out["ok"] = True
    except (c.Stop, OSError, ValueError, KeyError) as e:
        out["ok"] = False
        out["error"] = str(e)
    finally:
        out["errors"] = [e for e in dict.fromkeys(b.errors if b else []) if not e.startswith("failed request: 404 /commentary/")]
        if b:
            b.close()
        c.stop_server(proc, log)
    return out


def main() -> int:
    try:
        out = run(sys.argv[1:])
    except c.Stop as e:
        print(json.dumps({"ok": False, "error": str(e)}))
        return 1
    flagged = readouts = 0
    for s in out["steps"]:
        if s.get("hover") != "charts":
            continue
        charts = s.get("value") or []
        print(f"hover {s.get('as', '')}:{'' if charts else ' no charts on this tab'}")
        for ch in charts:
            readouts += ch["marks"]
            flagged += len(ch["flagged"])
            sm = ch["sample"] or {}
            extra = f", {sm['mark']}" if sm.get("mark") else ""
            say = ch.get("note") or (sm.get("readout") if sm else None) or "(no readout)"
            print(f"  {ch['section']} ({ch['kind']}{extra}; {ch['marks']} marks hovered, {len(ch['flagged']) or 'none'} flagged): {say}")
            for f in ch["flagged"]:
                print(f"    {f['flag']}: {ch['section']} ({ch['kind']}{', ' + f['mark'] if f['mark'] else ''}): {f['readout'] or '(no readout)'}")
            if any(f["flag"] == NO_NAME for f in ch["flagged"]):
                print(f"    {no_name_fix(ch['section'])}")
    if any(s.get("hover") == "charts" for s in out["steps"]):
        print(f"hover: {readouts} readouts, {f'{flagged} flagged' if flagged else 'none flagged'}")
        for ln in c.left_at_default():
            print(f"note: {ln}")
    for s in [x for x in out["steps"] if x.get("visuals")]:
        print(f"visuals {s.get('as', '')}:")
        for v in s.get("value") or []:
            print(f"  {v['section']} ({v['file']}): {v['rows']} rows, drawn {v['drawn']}x"
                  + (f", labels {' | '.join(map(str, v['labels']))}" if v.get("labels") else "")
                  + (f", series points {', '.join(map(str, v['series']))}" if v.get("series") else "")
                  + (f", {v['tableRows']} table rows" if v.get("tableRows") else "") + ("" if v.get("shown") else " (hidden tab)"))
    for sid, f, chk in out.get("checks") or []:
        print(f"warning: {sid} ({f}): {chk[9:]}" if chk.startswith("warning: ") else f"check: {sid} ({f}): {chk}")
    errs = out.get("errors") or []
    print(f"page errors: {len(errs)} (not clean)" if errs else "page errors: none (clean)")
    for e in errs:
        print(f"  {e}")
    if not out.get("ok"):
        print(f"probe: stopped: {out.get('error')}")
    print(json.dumps({**out, "clean": not errs}, default=str))
    return 1 if not out.get("ok") else 0 if not errs else 2


if __name__ == "__main__":
    sys.exit(main())
