// Dev mode: the author's view, laid over the page in its own layer (#dev-root). Only in dev mode (python tool/start.py --dev);
// the normal build has tool/dev/off.js instead. It reads the markup tool/dev/plugin.js puts on section files and the
// server's /api/dev/* routes (tool/devapi.py).
//   Labels: S5 · paid-by-month (top right of each section), F1 · month (each filter), C1 (each commentary piece; hover it:
//   its source card, "C1: <source>"); a part's name on hover (S5.chart). Click a section label: copies one line for an agent and pins its card (Data, Details, a copy
//   button per part). Hover a label: its Data card.
//   Marks: a sentence with a figure light green, the figure stronger green; a sentence with none light red; a number typed
//   into words stronger red (years excepted); commentary counts as written. A title or kicker with no figure has no mark and
//   is not counted as written; a number typed into it is still marked and counted as typed. Ticks: point at a written or
//   typed text, click its tick at the end of its words (orange: checked); it stays until another such text is pointed at.
//   Kept in dev-checked.json: a section's by its piece id and words, commentary's by words file, piece id and words.
//   Corner: the marks switch and the counts.
//   Reword: click a title, a <Text>, a bullet or a commentary line; Save or Ctrl+Enter, Esc cancels.
import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useRef, useState } from "react";
import "./dev.css";

let TOKEN = null;
const get = (p) => fetch(p).then((r) => r.json());
const post = (p, body) => fetch(p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, token: TOKEN }) }).then((r) => r.json());

export const devOn = true;

export function mountDev() {
  const el = document.createElement("div");
  el.id = "dev-root";
  document.body.appendChild(el);
  document.documentElement.setAttribute("data-dev", "");
  createRoot(el).render(<Dev />);
}

function copy(text) {
  window.__devCopied = text;
  const fallback = () => { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* nothing more to try */ } t.remove(); };
  try { navigator.clipboard.writeText(text).catch(fallback); } catch { fallback(); }
}

const YEAR = /^(19|20)\d\d$/;
function typedRanges(el) {
  const out = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement && n.parentElement.closest("[data-fig-name], #dev-root") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    for (const m of n.data.matchAll(/\d[\d,.]*/g)) {
      const s = m[0].replace(/[.,]+$/, "");
      if (YEAR.test(s)) continue;
      const r = new Range(); r.setStart(n, m.index); r.setEnd(n, m.index + s.length); out.push(r);
    }
  }
  return out;
}

function readHash() {
  const out = {};
  location.hash.replace(/^#/, "").split("&").filter(Boolean).forEach((p) => { const [k, v = ""] = p.split("="); out[decodeURIComponent(k)] = decodeURIComponent(v); });
  return out;
}
function chosenNow(info) {
  const h = readHash(), out = {};
  for (const f of info.filters) {
    if (f.name in h) out[f.name] = f.control === "multi-select" ? (h[f.name] ? h[f.name].split(",") : []) : h[f.name] || null;
    else if (f.start != null && f.control === "toggle") out[f.name] = f.start === "off" ? "off" : null;
    else if (f.start != null) out[f.name] = f.start === "last" ? f.values[f.values.length - 1] : f.start === "first" ? f.values[0] : f.start;
    else out[f.name] = f.control === "multi-select" ? [] : null;
  }
  return out;
}

/* where a text's words end: its tick sits there */
function endOf(el) {
  const r = document.createRange(); r.selectNodeContents(el);
  const rs = [...r.getClientRects()].filter((x) => x.width > 0 || x.height > 0);
  const b = rs.length ? rs[rs.length - 1] : el.getBoundingClientRect();
  return { x: b.right + scrollX, y: b.top + scrollY + (b.height - 20) / 2 };
}
const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, right: r.right + scrollX, bottom: r.bottom + scrollY, shown: r.width > 0 }; };
function isChecked(c, k) {
  if (!c) return false;
  if (k.kind === "commentary") return !!(((c.commentary || {})[k.file] || {})[k.id] || []).includes(k.words);
  return ((c.sections || {})[k.id] || []).includes(k.fp);
}

function scan(cfile, checked) {
  const panel = document.querySelector("[data-tab-panel]");
  if (!panel) return null;
  const sections = [...panel.querySelectorAll("section[data-section]")].map((el) => ({ id: el.id, el, r: box(el) }));
  const filters = [...document.querySelectorAll(".filter[data-filter]")].map((el) => ({ name: el.dataset.filter, el, r: box(el) }));
  const pieces = [...panel.querySelectorAll("[data-piece]")].map((el) => ({ id: el.dataset.piece, el, r: box(el), source: el.dataset.source || "",
    file: el.dataset.file || cfile, item: el.dataset.item, bullets: el.dataset.bullets === "1" }));
  const sentences = [];
  panel.querySelectorAll("[data-dev-src]").forEach((el) => {
    const id = el.dataset.devId || (el.closest("[data-section]") || {}).id || "";
    const title = el.dataset.devKind === "title";
    sentences.push({ el, r: box(el), kind: el.querySelector("[data-fig-name]") ? "formula" : title ? "title" : "written", typed: typedRanges(el),
      key: { kind: "section", id, fp: el.dataset.devFp }, edit: el.dataset.devEdit === "1", attr: el.dataset.devAttr === "1" });
  });
  pieces.forEach((p) => p.el.querySelectorAll("li").forEach((li, index) => sentences.push({ el: li, r: box(li), kind: "written", typed: typedRanges(li),
    key: { kind: "commentary", file: p.file, id: p.id, words: li.textContent }, edit: !!p.file, index, piece: p.id, item: p.item })));
  sentences.forEach((s, i) => { s.i = i; s.end = s.r.shown ? endOf(s.el) : null; s.checked = isChecked(checked, s.key); s.needs = s.kind === "written" || s.typed.length > 0; });
  return { sections, filters, pieces, sentences };
}

function lineFor(sec, part) {
  const slug = sec.label.split(" · ")[1];
  return `${part ? `${part} · ${slug}` : sec.label}, ${window.__devInfo.kind || "dashboard"} ${window.__devInfo.folder}, file ${sec.file}, figure ${sec.figure} in ${sec.script_file}`;
}

function Card({ sid, sec, pinned, onClose }) {
  const el = document.getElementById(sid);
  const figs = el ? [...el.querySelectorAll("[data-fig-name]")].map((f) => ({ name: f.dataset.figName, format: f.dataset.figFormat, now: f.textContent })) : [];
  const parts = el ? [...new Set([...el.querySelectorAll("[data-part]")].map((p) => p.dataset.part))] : [];
  return (
    <div className="dev-card" data-dev-card={sid} onMouseDown={(e) => e.stopPropagation()}>
      <div className="dev-card-head"><b>{sec.label}</b>{pinned ? <button type="button" onClick={onClose} aria-label="Close">×</button> : null}</div>
      <div className="dev-h">Data</div>
      {sec.data.map((d) => <div key={d.file}>{d.file} <span className="dev-dim">changed {d.changed}</span></div>)}
      <div>figure <code>{sec.figure}</code></div>
      {pinned ? (
        <details open>
          <summary className="dev-h">Details</summary>
          <div>File <code>{sec.file}</code></div>
          <div>Figure <code>{sec.figure}</code> in <code>{sec.script_file}</code></div>
          <div>Library items: {sec.items.length ? sec.items.join(", ") : "none"}</div>
          <div>Filters it follows: {sec.follows.join(", ") || "none"}; does not: {sec.ignores.join(", ") || "none"}</div>
          <div>Figures:{figs.length ? null : " none"}</div>
          {figs.length ? <ul className="dev-figs">{figs.map((f, i) => <li key={i}><code>{f.name}</code> as <code>{f.format}</code>: {f.now}</li>)}</ul> : null}
          <div>Purpose: {sec.purpose}</div>
          <div>Built: section file last changed {sec.built}</div>
        </details>
      ) : null}
      {pinned ? (
        <div className="dev-parts">
          {parts.map((p) => <button type="button" key={p} data-dev-copy={p} onClick={() => copy(lineFor(sec, p))}>{p}</button>)}
        </div>
      ) : null}
    </div>
  );
}

function Editor({ s, info, cfile, onDone }) {
  const ref = useRef(null);
  const [msg, setMsg] = useState("");
  const parts = s.key.kind === "commentary" ? [{ t: s.el.textContent }] : JSON.parse(s.el.dataset.devText || "[]");
  const shown = [...s.el.querySelectorAll("[data-fig-name]")].map((f) => f.textContent);
  useEffect(() => {
    const ed = ref.current;
    let k = 0;
    parts.forEach((p, i) => {
      if (p.t != null) ed.appendChild(document.createTextNode(p.t));
      else { const c = document.createElement("span"); c.className = "dev-chip"; c.contentEditable = "false"; c.dataset.part = String(i); c.title = `${p.name} · ${p.f}`; c.textContent = shown[k++] || p.name; ed.appendChild(c); }
    });
    ed.focus();
    const sel = getSelection(); sel.selectAllChildren(ed); sel.collapseToEnd();
  }, []);
  const save = async () => {
    const out = [];
    const walk = (n) => n.childNodes.forEach((c) => {
      if (c.nodeType === 3) out.push({ t: c.data });
      else if (c.dataset && c.dataset.part != null && parts[+c.dataset.part] && parts[+c.dataset.part].fig) out.push({ fig: parts[+c.dataset.part].fig });
      else if (c.nodeName === "BR") out.push({ t: " " });
      else walk(c);
    });
    walk(ref.current);
    const r = s.key.kind === "commentary"
      ? await post("/api/dev/save", { kind: "commentary", file: s.key.file, id: s.piece, item: s.item, index: s.index, old: s.key.words, text: out.map((p) => p.t || "").join("") })
      : await post("/api/dev/save", { src: s.el.dataset.devSrc, parts: out, title: s.attr });
    if (!r.ok) { setMsg(r.error || "not saved"); window.__devLastRefusal = r.error; return; }
    window.__devLastSave = r.file;
    onDone(true, s.key.kind === "commentary");
  };
  return (
    <div className="dev-editor" style={{ left: s.r.x - 4, top: s.r.y - 4, width: Math.max(320, s.r.w + 8) }} onMouseDown={(e) => e.stopPropagation()}>
      <div ref={ref} className="dev-edit-text" contentEditable suppressContentEditableWarning
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } else if (e.key === "Escape") { e.preventDefault(); onDone(false); } else if (e.key === "Enter") e.preventDefault(); }} />
      <div className="dev-edit-bar">
        <button type="button" data-dev-save onClick={save}>Save</button>
        <button type="button" onClick={() => onDone(false)}>Cancel</button>
        <span className="dev-dim">Ctrl+Enter saves, Esc cancels; figures are locked: delete or drag them</span>
      </div>
      {msg ? <div className="dev-refused" role="alert">{msg}</div> : null}
    </div>
  );
}

function Dev() {
  const [info, setInfo] = useState(null);
  const [cfile, setCfile] = useState(null);
  const [view, setView] = useState(null);
  const [marks, setMarks] = useState(() => localStorage.getItem("dash-dev-marks") !== "off");
  const [pinned, setPinned] = useState(null);
  const [hoverLabel, setHoverLabel] = useState(null);
  const [hoverPart, setHoverPart] = useState(null);
  const [hoverS, setHoverS] = useState(null);
  const [hoverPiece, setHoverPiece] = useState(null);
  const [editing, setEditing] = useState(null);
  const [note, setNote] = useState("");
  const viewRef = useRef(null);

  const load = useCallback(async () => {
    if (!TOKEN) TOKEN = (await get("/api/dev/token")).token;
    const i = await get("/api/dev/info");
    window.__devInfo = i;
    setInfo(i);
    const c = await get(`/api/dev/commentary-file?f=${encodeURIComponent(JSON.stringify(chosenNow(i)))}`);
    setCfile(c.file);
  }, []);
  useEffect(() => { load(); const on = () => load(); window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, [load]);
  useEffect(() => {   /* where everything is, a few times a second (the page moves as figures arrive) */
    if (!info) return undefined;
    const tick = () => { const v = scan(cfile, info.checked); viewRef.current = v; setView(v); };
    tick();
    const t = setInterval(tick, 400);
    addEventListener("scroll", tick, { passive: true }); addEventListener("resize", tick);
    return () => { clearInterval(t); removeEventListener("scroll", tick); removeEventListener("resize", tick); };
  }, [info, cfile]);
  useEffect(() => {   /* marks on the page's own text: attributes and highlights only, never new elements in it */
    if (!view) return;
    const typed = [], typedOk = [];
    view.sentences.forEach((s) => {
      if (marks) { s.el.setAttribute("data-dev-mark", s.kind); s.typed.forEach((r) => (s.checked ? typedOk : typed).push(r)); if (s.checked) s.el.setAttribute("data-dev-checked", ""); else s.el.removeAttribute("data-dev-checked"); }
      else { s.el.removeAttribute("data-dev-mark"); s.el.removeAttribute("data-dev-checked"); }
      s.el.querySelectorAll("[data-fig-name]").forEach((f) => { f.title = `${f.dataset.figName} · ${f.dataset.figFormat}`; });
    });
    if (window.CSS && CSS.highlights) {
      if (typed.length) CSS.highlights.set("dev-typed", new Highlight(...typed)); else CSS.highlights.delete("dev-typed");
      if (typedOk.length) CSS.highlights.set("dev-typed-checked", new Highlight(...typedOk)); else CSS.highlights.delete("dev-typed-checked");
    }
    document.documentElement.toggleAttribute("data-dev-marks", marks);
    const written = view.sentences.filter((s) => s.kind === "written"), typedS = view.sentences.filter((s) => s.typed.length);
    window.__devState = { sections: view.sections.map((s) => s.id), written: written.length, writtenChecked: written.filter((s) => s.checked).length,
      typed: typedS.length, typedChecked: typedS.filter((s) => s.checked).length, formula: view.sentences.filter((s) => s.kind === "formula").length, marks };
  }, [view, marks]);
  useEffect(() => {   /* hover: the part under the pointer; the last text pointed at that needs a tick keeps it until another does */
    const move = (e) => {
      if (e.target.closest && e.target.closest("#dev-root")) return;
      const p = e.target.closest ? e.target.closest("[data-part]") : null;
      setHoverPart(p ? { name: p.dataset.part, x: e.pageX + 12, y: e.pageY + 14 } : null);
      const v = viewRef.current, el = e.target.closest ? e.target.closest("[data-dev-src], [data-piece] li") : null;
      const s = el && v ? v.sentences.find((x) => x.el === el) : null;
      if (s && s.needs) setHoverS(s);
    };
    const click = (e) => {
      if (!viewRef.current || (e.target.closest && e.target.closest("#dev-root, button, a, input, select, [role=option]"))) return;
      const el = e.target.closest ? e.target.closest("[data-dev-src], [data-piece] li") : null;
      const s = el && viewRef.current.sentences.find((x) => x.el === el);
      if (!s) return;
      if (!s.edit) { setNote(s.key.kind === "commentary" ? "No commentary file for this choice." : "This text holds code: reword it in its file."); return; }
      e.preventDefault(); e.stopPropagation();
      setEditing(s);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("click", click, true);
    return () => { document.removeEventListener("mousemove", move); document.removeEventListener("click", click, true); };
  }, []);

  if (!info || !view) return null;
  const sec = (id) => info.sections[id];
  const toggle = async (s) => {
    const r = await post("/api/dev/check", { ...s.key, on: !s.checked });
    if (!r.ok) { setNote(r.error); return; }
    setInfo({ ...info, checked: r.checked });
  };
  const written = view.sentences.filter((s) => s.kind === "written"), typed = view.sentences.filter((s) => s.typed.length);
  const jump = (list) => { const s = list.find((x) => !x.checked); if (!s) return; s.el.scrollIntoView({ block: "center" }); s.el.setAttribute("data-dev-flash", ""); setTimeout(() => s.el.removeAttribute("data-dev-flash"), 1200); };
  const count = (list, word, cls) => {
    const done = list.filter((s) => s.checked).length;
    return <button type="button" className={"dev-count" + (done === list.length ? " all" : "")} data-dev-count={cls} onClick={() => jump(list)}>{list.length} {word} ({done} checked)</button>;
  };
  return (
    <>
      {view.sections.filter((s) => s.r.shown && sec(s.id)).map((s) => (
        <button type="button" key={s.id} className={"dev-label" + (pinned === s.id ? " on" : "")} data-dev-label={s.id}
          style={{ left: s.r.right - 6, top: s.r.y + 6 }}
          onMouseEnter={() => setHoverLabel(s.id)} onMouseLeave={() => setHoverLabel(null)}
          onClick={() => { copy(lineFor(sec(s.id))); setPinned(s.id); setNote("Copied: " + lineFor(sec(s.id))); }}>
          {sec(s.id).label}
        </button>
      ))}
      {view.filters.map((f) => { const fi = info.filters.find((x) => x.name === f.name); return fi ? <span key={f.name} className="dev-tag" data-dev-filter={f.name} style={{ left: f.r.right, top: f.r.y - 2 }}>{fi.label}</span> : null; })}
      {view.pieces.filter((p) => p.r.shown).map((p) => <span key={p.id} className="dev-tag dev-piece" data-dev-piece={p.id} style={{ left: p.r.right - 4, top: p.r.y + 2 }}
        onMouseEnter={() => setHoverPiece(p.id)} onMouseLeave={() => setHoverPiece(null)}>{p.id}</span>)}
      {view.pieces.filter((p) => p.id === hoverPiece && p.r.shown).map((p) => (
        <div key={p.id} className="dev-card-at" style={{ left: p.r.right - 4, top: p.r.y + 22 }}>
          <div className="dev-card" data-dev-source={p.id}>
            <div><b>{p.id}: {p.source || "(no source given)"}</b></div>
            <div className="dev-dim">Words: {p.file || "no words file for this choice"}</div>
          </div>
        </div>
      ))}
      {[hoverLabel, pinned].filter((id, i, a) => id && a.indexOf(id) === i && sec(id)).map((id) => {
        const s = view.sections.find((x) => x.id === id);
        return s ? (
          <div key={id} className="dev-card-at" style={{ left: s.r.right - 6, top: s.r.y + 30 }} onMouseEnter={() => id === hoverLabel && setHoverLabel(id)}>
            <Card sid={id} sec={sec(id)} pinned={id === pinned} onClose={() => setPinned(null)} />
          </div>
        ) : null;
      })}
      {marks ? view.sentences.filter((s) => s.needs && (s.checked || (hoverS && s.el === hoverS.el)) && s.end).map((s) => (
        <button type="button" key={s.i} className={"dev-tick" + (s.checked ? " on" : "")} data-dev-tick={s.i} aria-pressed={s.checked}
          title={s.checked ? "Checked: click to uncheck" : "Click when you have checked these words"}
          style={{ left: s.end.x + 1, top: s.end.y }} onClick={() => toggle(s)}>✓</button>
      )) : null}
      {hoverPart ? <div className="dev-part-name" style={{ left: hoverPart.x, top: hoverPart.y }}>{hoverPart.name}</div> : null}
      {editing ? <Editor s={editing} info={info} cfile={cfile} onDone={(saved, reload) => { setEditing(null); if (saved) { setNote("Saved"); if (reload) location.reload(); else setTimeout(load, 800); } }} /> : null}
      <div className="dev-corner">
        <button type="button" data-dev-switch onClick={() => { localStorage.setItem("dash-dev-marks", marks ? "off" : "on"); setMarks(!marks); }}>Dev marks: {marks ? "on" : "off"}</button>
        {marks ? <>{count(written, "written", "written")}{count(typed, "typed", "typed")}</> : null}
        {info.damaged ? <span className="dev-refused">dev-checked.json is damaged: nothing shows as checked</span> : null}
        {note ? <span className="dev-note" onClick={() => setNote("")}>{note}</span> : null}
      </div>
    </>
  );
}
