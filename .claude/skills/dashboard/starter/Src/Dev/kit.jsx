// Dev mode for the author's own page: npm run dev, address ending ?dev=1 (Src/main.jsx loads this file only then).
// Labels (S5 · paid-by-lob, F1 · region, C1), marks on text, the source card, the corner switch and counts.
// Nothing here is imported by the served or offline page: it sits behind `import.meta.env.DEV` in Src/main.jsx.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { filterLabel, sectionLabel, shortLabel } from '../Lib/labels.js';
import { parseBlocks, parseRefs, renderTemplate } from '../Lib/format.js';
import Commentary from '../Components/Commentary.jsx';
import { trackWords } from '../Lib/words.js';
import { ITEMS, NOTES, NOTE_TOKEN } from '../Lib/commentary.js';
import { fingerprint, markBlock, splitMarkers, strip, stripTags } from './marks.js';
import './dev.css';

// words.js tags the figures it prints only inside track(): around a section's headline, note and text item, whose
// words this page marks. Everywhere else (charts, tables, cards, tooltips) its helpers print plain text, as on any page.
const tracking = { on: false };
trackWords(tracking);
const track = (fn) => { const was = tracking.on; tracking.on = true; try { return fn(); } finally { tracking.on = was; } };
let filterOrder = [];

// ---- the card store: the source card follows the mouse over a label; a click pins it
const store = { card: null, subs: new Set() };
const setCard = (c) => { store.card = c; store.subs.forEach((f) => f()); };
const useCard = () => useSyncExternalStore((f) => { store.subs.add(f); return () => store.subs.delete(f); }, () => store.card);

const copy = (text) => {
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => {});
  else {
    const t = document.createElement('textarea');
    t.value = text; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch { /* no clipboard here */ }
    t.remove();
  }
};

// ---- the "Dev marks" switch: kept per browser (localStorage, as the report tool does); off also turns editing off
const sw = { on: (() => { try { return !localStorage.getItem('dv-off'); } catch { return true; } })(), subs: new Set() };
const setOn = (v) => { sw.on = v; try { localStorage.setItem('dv-off', v ? '' : '1'); } catch { /* not kept */ } sw.subs.forEach((f) => f()); };
const useOn = () => useSyncExternalStore((f) => { sw.subs.add(f); return () => sw.subs.delete(f); }, () => sw.on);

const shown = (v) => (typeof v === 'number' ? String(+v.toPrecision(6)) : String(v));

// What a click on a label copies: `S5 · paid-by-lob, dashboard <name>, file <path>`; a part button: `S5.chart · paid-by-lob, ...`
let refInfo = { name: '', base: '' };
const loadRef = fetch('/__dev/ref').then((r) => r.json()).then((r) => { if (r?.name) refInfo = r; }).catch(() => { /* the dev server only */ });
const refLine = (head, file) => `${head}, dashboard ${refInfo.name}, file ${refInfo.base ? `${refInfo.base}/` : ''}${file}`;
const partHead = (label, part) => { const [short, ...rest] = label.split(' · '); return `${short}.${part}${rest.length ? ` · ${rest.join(' · ')}` : ''}`; };

/** The label pill, top-right of its piece. lines(): the card's [name, text] rows, or a section's { lines, details } (async);
 *  file: the piece's file inside the dashboard folder; parts(): its part names, shown as buttons on the pinned card. */
let hover = null;   // the label under the mouse: a card whose lines arrive after the mouse has left is dropped
function Pill({ label, lines, file, parts }) {
  const [copied, setCopied] = useState(false);
  const card = useCard();
  const pinned = !!card?.pinned && card.label === label;
  const open = async (e, pinned) => {
    const base = { x: e.clientX, y: e.clientY, pinned: pinned || (store.card?.label === label && store.card.pinned), label, file, parts: base_parts() };
    const got = await lines();
    if (base.pinned || hover === label) setCard({ ...base, lines: got });
  };
  const base_parts = () => { try { return [...new Set(parts?.() ?? [])]; } catch { return []; } };
  return (
    <button type="button" className={`dv-pill${pinned ? ' on' : ''}`} data-dv-label=""
      onMouseEnter={(e) => { hover = label; if (!store.card?.pinned) open(e, false); }}
      onMouseMove={(e) => { if (store.card && !store.card.pinned && store.card.label === label) setCard({ ...store.card, x: e.clientX, y: e.clientY }); }}
      onMouseLeave={() => { hover = null; if (!store.card?.pinned) setCard(null); }}
      onClick={(e) => { e.stopPropagation(); copy(refLine(label, file)); setCopied(true); setTimeout(() => setCopied(false), 900); open(e, true); }}>
      {copied ? 'copied' : label}
    </button>
  );
}

function Card() {
  const c = useCard();
  const [done, setDone] = useState('');
  const box = useRef(null);
  useEffect(() => { if (done) { const t = setTimeout(() => setDone(''), 900); return () => clearTimeout(t); } return undefined; }, [done]);
  useEffect(() => {
    const away = (e) => { if (store.card?.pinned && !e.target.closest?.('.dv-card, .dv-pill')) setCard(null); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);
  // the card stays on screen and above the corner's counts: moved up when it would run off the bottom (also when Details
  // opens), and scrolling inside itself when it is taller than the room there is
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !c) return undefined;
    const place = () => {
      const corner = document.querySelector('[data-dv-corner]')?.getBoundingClientRect();
      const floor = (corner?.height ? corner.top : window.innerHeight) - 8;
      el.style.maxHeight = `${Math.max(80, floor - 8)}px`;
      el.style.top = `${Math.max(8, Math.min(c.y + 14, floor - el.offsetHeight))}px`;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    window.addEventListener('resize', place);   // a smaller window: placed again, so it stays on screen
    return () => { ro.disconnect(); window.removeEventListener('resize', place); };
  });
  if (!c) return null;
  const right = c.x > window.innerWidth * 0.5;
  const style = right ? { right: window.innerWidth - c.x + 16 } : { left: c.x + 16 };   // top: set above
  // a section's card: { lines (Data), details }; a filter's or commentary unit's: a plain list of rows
  const card = Array.isArray(c.lines) ? { lines: c.lines } : c.lines;
  const row = ([k, v], i) => <div className="dv-card-row" key={i}><b>{k}:</b> <span>{v}</span></div>;
  return (
    <div ref={box} className={`dv-card${c.pinned ? ' pinned' : ''}${Array.isArray(c.lines) ? '' : ' section-card'}`} style={style}>
      <div className="dv-card-head"><span>{c.label}</span>{c.pinned && <span className="dv-card-note">(pinned, click elsewhere to close)</span>}</div>
      {card.lines.length === 0 && <div className="dv-card-row">nothing to show</div>}
      {card.lines.map(row)}
      {c.pinned && c.parts?.length > 0 && (
        <div className="dv-card-row dv-parts"><b>Parts:</b>
          {c.parts.map((p) => (
            <button type="button" key={p} className="dv-part" onClick={(e) => { e.stopPropagation(); copy(refLine(partHead(c.label, p), ['chart', 'table', 'tiles'].includes(p) && card.visual ? card.visual : c.file)); setDone(p); }}>{done === p ? 'copied' : p}</button>
          ))}
        </div>
      )}
      {c.pinned && card.details?.length > 0 && (
        <details className="dv-details" key={c.label}>
          <summary>Details</summary>
          {card.details.map(row)}
        </details>
      )}
    </div>
  );
}

// ---- text marks
function Pieces({ pieces }) {
  return pieces.map((p, i) => (p.missing ? <mark key={i} className="missing">{p.text}</mark> : p.cls
    ? <span key={i} className={p.cls} title={p.title} {...(p.w ? { 'data-dv-w': '' } : {})} {...(p.t ? { 'data-dv-t': '' } : {})} {...(p.s ? { 'data-dv-s': p.s } : {})}>{p.text}</span>
    : <span key={i}>{p.text}</span>));
}
/** segments of one text: placeholders from the filler, marker-tagged words, the rest wording (code: made by code) */
const withMarkers = (segs, code = false) => segs.flatMap((s) => (s.calc || s.code || s.missing ? [s] : splitMarkers(s.text, code)));

/** renderTemplate's segments, each filled placeholder also carrying calc: { metric, format }. Its segments come in the
 *  template's order: the wording before a placeholder (when there is any), then one segment for the placeholder. */
function tracked(template, values) {
  const r = renderTemplate(template, values);
  let i = 0;
  let last = 0;
  for (const ref of parseRefs(template)) {
    const at = template.indexOf(ref.raw, last);
    if (at > last) i += 1;
    last = at + ref.raw.length;
    const seg = r.segments[i++];
    if (seg && !seg.missing) seg.calc = { metric: ref.metric, format: ref.arg ? `${ref.format}:${ref.arg}` : ref.format };
  }
  return r;
}
/** A text item's free text filled as on any page, each filled placeholder wrapped in markers for markHtml. */
const text = (t, metrics) => tracked(String(t ?? ''), metrics ?? {}).segments
  .map((x) => (x.calc ? `\uE000${x.calc.metric}|${x.calc.format}\uE001${x.text}\uE002` : x.text)).join('');

/** The section's heading, worked out again with words.js tagging (title: what SectionFrame shows; fallback: meta.title). */
function Title({ headline, metrics, values, title, fallback, label }) {
  let segs = [{ text: title }];
  if (metrics && title !== fallback) {
    try {
      segs = typeof headline === 'function' ? splitMarkers(String(track(() => headline(metrics, values)) ?? '').trim(), true)
        : withMarkers(tracked(String(headline), metrics).segments);
    } catch { /* SectionFrame has said so */ }
  }
  const [pieces] = markBlock([segs]);
  return <h2 data-dev-part={`${shortLabel(label)}.title`}><Pieces pieces={pieces} /></h2>;
}

/** A hand-written note inside a section's note: click to reword; Enter or Ctrl+Enter saves, Esc cancels. */
function WrittenNote({ note }) {
  const [draft, setDraft] = useState(null);
  const [msg, setMsg] = useState('');
  const on = useOn();
  const save = async () => {
    const words = draft.replace(/\s*\n\s*/g, ' ').trim();
    if (!words) { setMsg('A note cannot be empty'); return; }
    if (words === note.commentary) { setDraft(null); return; }
    try {
      const r = await fetch('/__dev/note', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: note.id, commentary: words, base: RAW }) });
      if (r.ok) { setMsg('Saved. The page reloads with the new words.'); setTimeout(() => window.location.reload(), 1500); }
      else setMsg(`Not saved: ${(await r.json().catch(() => ({}))).error ?? r.status}`);
    } catch (e) { setMsg(`Not saved: ${e.message}`); }
  };
  if (draft !== null && on) {
    return (
      <span className="dv-note-edit">
        <textarea className="dv-edit" rows={2} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setDraft(null); setMsg(''); } else if (e.key === 'Enter') { e.preventDefault(); save(); } }} />
        <span className="dv-edit-bar"><button type="button" onClick={save}>Save</button><button type="button" onClick={() => { setDraft(null); setMsg(''); }}>Cancel</button></span>
        {msg && <span className="dv-edit-msg">{msg}</span>}
      </span>
    );
  }
  return (
    <span className="dv-w dv-bullet dv-note" data-dv-w="" data-dv-note={note.id} data-dv-key={`commentary.json#${note.id}`} data-dv-s={noteFp(note.commentary)} title={`${note.id}: ${note.source ?? ''}`} onClick={() => { if (sw.on) { setMsg(''); setDraft(note.commentary); } }}>
      {note.commentary}{msg && <span className="dv-edit-msg"> {msg}</span>}
    </span>
  );
}

function Note({ markdown, metrics, code, label }) {
  const blocks = parseBlocks(markdown);
  const plain = (text) => {
    const segs = withMarkers(tracked(text, metrics ?? {}).segments, code);   // a note made by code may hold placeholders too
    return <Pieces pieces={markBlock([segs])[0]} />;
  };
  // [[C1]]: a hand-written note, marked as written (red), hover C1: source, click to reword (saved to commentary.json)
  const one = (text) => text.split(/(\[\[C\d+\]\])/).map((p, k) => {
    const id = /^\[\[(C\d+)\]\]$/.exec(p)?.[1];
    return id && NOTES[id] ? <WrittenNote key={k} note={NOTES[id]} /> : p ? <span key={k}>{plain(p)}</span> : null;
  });
  return (
    <div className="note" data-dev-part={`${shortLabel(label)}.note`}>
      {blocks.map((b, i) => (b.type === 'list'
        ? <ul key={i}>{b.items.map((t, j) => <li key={j}>{one(t)}</li>)}</ul>
        : <p key={i}>{one(b.text)}</p>))}
    </div>
  );
}

/** A text item's markup: its code run with words.js tagging, the markers kept out of tags and script blocks. */
const textMarkup = (html, metrics) => stripTags(typeof html === 'function' ? track(() => html(metrics)) : html);

/** A text item's filled block (fillHtml's result, filled with `text`): its headline, text and bullet sentences marked. */
function markFilled(filled) {
  const t = document.createElement('template');
  t.innerHTML = filled.html;
  markHtml(t.content);
  markNotes(t.content);
  return { ...filled, html: t.innerHTML };
}
// [[C2]] among a text item's sentences: fillNotes' words arrive between two private characters; marked as in a section's note
const NOTE_OPEN = '', NOTE_CLOSE = '';
const noteMarked = (t) => String(t ?? '').replace(NOTE_TOKEN, (m, id) => (NOTES[id] ? `${NOTE_OPEN}${id}${NOTE_CLOSE}${NOTES[id].commentary}${NOTE_OPEN}${NOTE_CLOSE}` : m));
// a text node holding [[C2]] (from a visual script's HTML): the token becomes the note's words, marked as above
function markNotesIn(node) {
  const t = document.createElement('template');
  t.content.append(node.nodeValue);
  const w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT);
  w.nextNode().nodeValue = noteMarked(node.nodeValue);
  markNotes(t.content);
  node.replaceWith(t.content);
}
function markNotes(root) {
  const re = new RegExp(`${NOTE_OPEN}(C[0-9]+)${NOTE_CLOSE}([^]*?)${NOTE_OPEN}${NOTE_CLOSE}`, 'g');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.nodeValue.includes(NOTE_OPEN)) hits.push(n);
  for (const n of hits) {
    const frag = document.createDocumentFragment();
    let last = 0;
    const v = n.nodeValue;
    for (const m of v.matchAll(re)) {
      if (m.index > last) frag.append(v.slice(last, m.index));
      const s = document.createElement('span');
      s.className = 'dv-w dv-bullet dv-note'; s.setAttribute('data-dv-w', ''); s.setAttribute('data-dv-note', m[1]);
      s.setAttribute('data-dv-key', `commentary.json#${m[1]}`); s.setAttribute('data-dv-s', noteFp(NOTES[m[1]]?.commentary ?? m[2]));   // a tick, kept by the note's id and words
      s.title = `${m[1]}: ${NOTES[m[1]]?.source ?? ''}`; s.textContent = m[2];
      frag.append(s);
      last = m.index + m[0].length;
    }
    frag.append(v.slice(last));
    n.replaceWith(frag);
  }
  const w2 = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);   // marks left over (a note split by a tag)
  for (let n = w2.nextNode(); n; n = w2.nextNode()) if (/[]/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/[]/g, '');
}
// a click on a note in a text item (drawn as markup, outside React): reword in place, saved to commentary.json
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const el = e.target?.closest?.('[data-dv-note]');
    if (!el || !sw.on || el.querySelector('textarea') || el.closest('.note')) return;
    const id = el.getAttribute('data-dv-note'), was = el.textContent;
    el.textContent = '';
    const ta = document.createElement('textarea');
    ta.className = 'dv-edit'; ta.rows = 2; ta.value = was;
    const msg = document.createElement('span'); msg.className = 'dv-edit-msg';
    const close = () => { el.textContent = was; };
    const save = async () => {
      const words = ta.value.replace(/\s*[\r\n]\s*/g, ' ').trim();
      if (!words) { msg.textContent = 'A note cannot be empty'; return; }
      if (words === was) { close(); return; }
      try {
        const r = await fetch('/__dev/note', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, commentary: words, base: RAW }) });
        if (r.ok) { msg.textContent = 'Saved. The page reloads with the new words.'; setTimeout(() => window.location.reload(), 1500); }
        else msg.textContent = `Not saved: ${(await r.json().catch(() => ({}))).error ?? r.status}`;
      } catch (err) { msg.textContent = `Not saved: ${err.message}`; }
    };
    ta.addEventListener('keydown', (k) => { if (k.key === 'Escape') { k.preventDefault(); close(); } else if (k.key === 'Enter') { k.preventDefault(); save(); } });
    el.append(ta, msg);
    ta.focus();
  });
}

function markHtml(root) {
  const blocks = [...root.querySelectorAll('[data-spot^="headline"], [data-spot^="text"], [data-spot^="lede"], [data-spot="bullets"] li')];
  for (const block of blocks) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const texts = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.nodeValue.trim() || n.nodeValue === ' ') texts.push(n);
    const nodes = texts.map((n) => {
      const spot = n.parentElement?.closest('[data-spot^="figure"], [data-slot]');
      if (spot && block.contains(spot)) {
        return [{ text: strip(n.nodeValue), calc: { metric: spot.getAttribute('data-spot') ?? spot.getAttribute('data-slot'), format: 'figure spot' } }];
      }
      return splitMarkers(n.nodeValue);
    });
    // a bold lead-in ("<b>Volume.</b> The data holds ...") belongs to the sentence after it
    const lead = block.querySelector(':scope > b:first-child, :scope > strong:first-child');
    const leads = lead && !(block.firstChild?.nodeType === 3 && block.firstChild.nodeValue.trim());
    let leadIn = -1;
    let pos = 0;
    nodes.forEach((segs, i) => { pos += segs.reduce((a, x) => a + x.text.length, 0); if (leads && lead.contains(texts[i])) leadIn = pos; });
    const marked = markBlock(nodes, leadIn);
    texts.forEach((n, i) => {
      const frag = document.createDocumentFragment();
      for (const p of marked[i]) {
        if (!p.cls) { frag.append(p.text); continue; }
        const s = document.createElement('span');
        s.className = p.cls; s.title = p.title ?? ''; s.textContent = p.text;
        if (p.w) s.setAttribute('data-dv-w', '');
        if (p.t) s.setAttribute('data-dv-t', '');
        if (p.s) s.setAttribute('data-dv-s', p.s);
        frag.append(s);
      }
      n.replaceWith(frag);
    });
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);   // marker characters left outside the blocks
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (/[-]/.test(n.nodeValue)) n.nodeValue = strip(n.nodeValue);
}

/** a time as YYYY-MM-DD HH:MM in this machine's time: the manifest writes local time; one with a zone is converted */
const localTime = (s) => {
  const t = String(s);
  if (!/(?:Z|[+-]\d\d:?\d\d)$/.test(t)) return t.slice(0, 16).replace('T', ' ');
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return t;
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

// ---- the source card for a section: { lines: [Data], details: [rows
// shown on the pinned card behind a closed "Details"] }
async function sectionLines({ meta, metrics, values, noteText, headline, note, filterMeta, filterNames }) {
  let info = {};
  try { info = await (await fetch(`/__dev/card?id=${encodeURIComponent(meta.id)}`)).json(); } catch { /* the dev server only */ }
  const short = [];
  const lines = [];   // the details
  const tables = meta.tables ?? [];
  // Data: each table's input file and its last-changed date, then the table name
  if (tables.length) {
    short.push(['Data', tables.map((t) => {
      const i = info.inputs?.[t];
      return `${i?.file ? `${i.file}${i.changed ? ` (${i.changed})` : ''}, ` : ''}table ${t}`;
    }).join('; ')]);
  }
  if (info.file) lines.push(['File', info.file]);
  if (meta.use || meta.library) lines.push(['Library item', meta.use ?? meta.library]);
  const setNow = Object.entries(values ?? {}).filter(([, v]) => v !== undefined && String(v) !== 'All' && String(v) !== '');
  const label = (k) => filterMeta?.[k]?.label ?? k;
  const reach = (k) => !filterNames || filterNames.includes(k);   // a filter the section ignores does not reach it
  const set = [...setNow.filter(([k]) => reach(k)).map(([k, v]) => `${label(k)} = ${v}`),
    ...setNow.filter(([k]) => !reach(k)).map(([k]) => `${label(k)} is set but does not apply here`)];
  const asOf = tables.map((t) => info.tables?.[t]?.as_of).filter(Boolean).sort().at(-1);
  const period = [asOf ? `data through ${asOf}` : null, set.length ? `filters now: ${set.join(', ')}` : null].filter(Boolean).join('; ');
  if (period) lines.push(['Period', period]);
  const basis = document.getElementById(meta.id)?.querySelector('.basis')?.textContent;
  if (basis) lines.push(['Source line', basis]);
  const made = typeof headline === 'function' || typeof note === 'function';
  // each figure: metric = the value as the page prints it (format); no format of its own: the raw value only
  const figs = [];
  if (made) Object.keys(metrics ?? {}).forEach((n) => figs.push(`${n} = ${shown(metrics[n])}`));
  else {
    for (const t of [headline, noteText]) {
      if (typeof t !== 'string') continue;
      for (const r of parseRefs(t)) {
        const seg = r.format ? renderTemplate(r.raw, metrics ?? {}).segments[0] : null;
        const f = `${r.metric} = ${seg && !seg.missing ? `${seg.text} (${r.arg ? `${r.format}:${r.arg}` : r.format})` : shown(metrics?.[r.metric])}`;
        if (!figs.includes(f)) figs.push(f);
      }
    }
  }
  for (const e of document.getElementById(meta.id)?.querySelectorAll('[data-spot^="figure"]') ?? []) {   // a summary's fixed figure spots
    const f = `${e.getAttribute('data-spot')} = ${e.textContent.trim()} (figure spot)`;
    if (!figs.includes(f)) figs.push(f);
  }
  if (figs.length) lines.push(['Figures', `${made ? '(title or note made by code: every metric) ' : ''}${figs.join('; ')}`]);
  if (info.loaded) lines.push(['Built', localTime(info.loaded)]);   // when the data was last loaded
  // the section's visual script: its file and the columns its header names; its checks as the runtime found them
  if (info.visual) lines.push(['Visual', `${info.visual}${info.columns ? ` (columns: ${info.columns})` : ''}`]);
  const vchecks = document.getElementById(meta.id)?.querySelector('[data-visual]')?.dataset.checks;
  if (vchecks) lines.push(['Checks', vchecks.split('\n').join('; ')]);
  return { lines: short, details: lines, visual: info.visual ?? null };
}

// ---- checked marks: dev-checked.json, kept through the dev server. The server sends its entries
// { "Src/Sections/s1_x.jsx": { checked: [fingerprint, ...] }, ... }
let checked = {};
const takeChecked = (o) => {
  checked = o?.checked && typeof o.checked === 'object' ? o.checked : {};
};
const isChecked = (label, fp) => !!checked[label]?.checked?.includes(fp);
const loadChecked = fetch('/__dev/checked').then((r) => r.json()).then(takeChecked).catch(() => { /* the dev server only */ });
const canon = (filters) => Object.entries(filters ?? {}).filter(([, v]) => String(v) !== 'All').map(([k, v]) => `${k}=${v}`).sort().join('&');
/** A commentary bullet's fingerprint: its scenario's filters, the item's "generated" stamp when it has one (so a regenerated
 *  item is red again, identical words or not) and its words. */
const bulletFp = (item, line) => fingerprint(`${canon(item.filters)}\n${typeof item.generated === 'string' && item.generated ? `generated ${item.generated}\n` : ''}${line.replace(/\s+/g, ' ').trim()}`);
/** every commentary bullet in commentary.json, by unit: the server drops a C check whose bullet is gone. A section's
 *  checks are kept whatever this page has drawn (a sentence may show only under a filter not chosen this session). */
const liveBullets = () => {
  const out = {};
  for (const it of ITEMS) for (const l of it.commentary) if (typeof l === 'string' && l.trim()) (out[it.id] ??= []).push(bulletFp(it, l));
  for (const [id, n] of Object.entries(NOTES)) if (typeof n?.commentary === 'string') (out[id] ??= []).push(noteFp(n.commentary));   // a note: kept while its words stay
  return out;
};
/** A hand-written note's fingerprint: its words (its id is in the key, commentary.json#C1), so rewording it unchecks it; shown twice, one check */
function noteFp(words) { return fingerprint(String(words ?? '').replace(/\s+/g, ' ').trim()); }
let saving = Promise.resolve();
/** one check or uncheck, applied by the server to the file as it is now; the reply is the whole file.
 *  present: the piece's fingerprints on the page now (a section's others are dropped). */
const saveChecked = (label, fp, on, present) => {
  saving = saving.then(() => fetch('/__dev/save-checked', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: label, fp, on, present, live: liveBullets() }) })
    .then((r) => r.json()).then((o) => {
      if (o && typeof o === 'object' && !o.error) { takeChecked(o); return; }
      window.alert(`Not saved: ${o?.error ?? 'no reply'}`);   // the click is undone: the page shows the file as it is
      return fetch('/__dev/checked').then((r) => r.json()).then(takeChecked);
    }).catch(() => {}));
  return saving;
};
/** what a marked text's check is kept under: its piece's file (a commentary unit: commentary.json#C1), so a renumbered label keeps it */
const labelOf = (el) => el.closest('[data-dv-key]')?.getAttribute('data-dv-key') ?? (el.closest('section.section[id]') ? `Src/Sections/${el.closest('section.section[id]').id}.jsx` : null);
/** the fingerprints of a piece's text on the page now */
const presentFps = (label) => [...new Set([...document.querySelectorAll('[data-dv-s]')].filter((el) => labelOf(el) === label).map((el) => el.getAttribute('data-dv-s')))];
function applyChecks() {
  for (const el of document.querySelectorAll('[data-dv-s]')) {
    const label = labelOf(el);
    if (!label) continue;
    const fp = el.getAttribute('data-dv-s');
    el.toggleAttribute('data-dv-ck', isChecked(label, fp));
  }
}

// ---- the corner: switch, counts, jump
const KINDS = [['w', 'Written sentences', '[data-dv-w]'], ['t', 'Typed figures', '[data-dv-t]'], ['c', 'Generated commentary', '[data-dv-c]']];
// a bullet of a unit open for editing is not drawn: its hidden stand-in (data-dv-ghost) still counts, as last saved
const visible = (sel) => [...document.querySelectorAll(sel)].filter((e) => (e.hasAttribute('data-dv-ghost') ? e.closest('.dv-unit')?.offsetParent !== null : e.offsetParent !== null));

function tagParts() {
  for (const s of document.querySelectorAll('section.section[id]')) {
    const short = shortLabel(sectionLabel(s.id));
    const set = (el, part) => el && el.setAttribute('data-dev-part', `${short}.${part}`);
    const h2 = s.querySelector('.section-head h2');
    if (h2 && !h2.hasAttribute('data-dev-part')) set(h2, 'title');
    set(s.querySelector('[data-spot^="headline"]'), 'title');
    set(s.querySelector('.note'), 'note');
    set(s.querySelector('.chart[data-visual], .chart[data-echart]'), 'chart');
    const box = s.querySelector('[data-visual]:not(.chart)');   // a visual that returned HTML: a table or tiles
    if (box) set(box, box.querySelector('table') ? 'table' : 'tiles');
    const html = s.querySelector('.item-html');
    if (html) {
      const kind = html.querySelector('table') ? 'table' : /^LY-/.test(html.closest('[data-item]')?.getAttribute('data-item') ?? '') ? 'text' : 'tiles';
      // .item-html has no box (display: contents): a text item's part sits on its visible body instead
      if (kind === 'text') set(html.querySelector('[data-spot^="text"], [data-spot^="lede"]') ?? html.querySelector('[data-spot="bullets"]'), 'text');
      else set(html, kind);
    }
    set(s.querySelector('.basis'), 'basis');
  }
}

// with the switch off no dev tooltip may show: the marks' titles wait in data-dv-title until it is switched on again
const MARKED = '.dv-calc, .dv-code, .dv-t, .dv-w';
function syncTitles(on) {
  for (const e of document.querySelectorAll(MARKED)) {
    if (!on && e.hasAttribute('title')) { e.setAttribute('data-dv-title', e.getAttribute('title')); e.removeAttribute('title'); }
    else if (on && e.hasAttribute('data-dv-title')) { e.setAttribute('title', e.getAttribute('data-dv-title')); e.removeAttribute('data-dv-title'); }
  }
}

/** where the tick goes: just after the last line of the sentence (the pieces of one sentence in one block, or a bullet's text) */
function tickAt(el) {
  const fp = el.getAttribute('data-dv-s');
  let last;
  if (el.hasAttribute('data-dv-cb')) { const r = document.createRange(); r.selectNodeContents(el); last = [...r.getClientRects()].at(-1); }
  else {
    const block = el.closest('li, p, h2, [data-spot]') ?? el.parentElement;
    const pieces = [...block.querySelectorAll(`[data-dv-s="${fp}"]`)];
    last = [...(pieces.at(-1)?.getClientRects() ?? [])].at(-1);
  }
  return last ? { x: last.right + 3, y: last.top + (last.height - 18) / 2 } : null;
}

function Layer() {
  const on = useOn();
  const onNow = useRef(on);
  const [counts, setCounts] = useState({ w: 0, t: 0, c: 0, wk: 0, tk: 0, ck: 0 });
  const at = useState(() => ({ w: -1, t: -1, c: -1 }))[0];
  const [tick, setTick] = useState(null);   // { x, y, label, fp }
  const [, redraw] = useState(0);
  const hide = useRef(0);
  const tickEl = useRef(null);
  const runNow = useRef(() => {});
  useEffect(() => { onNow.current = on; document.documentElement.classList.toggle('dv-off', !on); syncTitles(on); if (!on) setTick(null); }, [on]);
  useEffect(() => {
    let timer = 0;
    const run = () => {
      tagParts();
      syncTitles(onNow.current);
      applyChecks();
      if (tickEl.current && (!tickEl.current.isConnected || !tickEl.current.hasAttribute('data-dv-s'))) { tickEl.current = null; setTick(null); }   // its text was redrawn or opened for editing
      const next = {};
      for (const [k, , sel] of KINDS) { const list = visible(sel); next[k] = list.length; next[`${k}k`] = list.filter((e) => e.hasAttribute('data-dv-ck')).length; }
      setCounts((c) => (Object.keys(next).every((k) => c[k] === next[k]) ? c : next));
    };
    runNow.current = run;
    const schedule = () => { clearTimeout(timer); timer = setTimeout(run, 120); };
    const obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'title', 'data-dv-s'] });
    loadChecked.then(run);
    run();
    // the tick lives in this layer's own root, where React's onMouseEnter does not fire for a mouse coming from the page:
    // the page's own events keep it, so it stays while the mouse rests on it
    const over = (e) => {
      if (e.target.closest?.('.dv-tick')) { clearTimeout(hide.current); return; }
      const el = e.target.closest?.('[data-dv-s]');
      if (!el || !onNow.current || el.querySelector('textarea') || e.target.closest('textarea')) return;
      const label = labelOf(el);
      const pos = tickAt(el);
      clearTimeout(hide.current);
      if (label && pos) { tickEl.current = el; setTick({ ...pos, label, fp: el.getAttribute('data-dv-s') }); }
    };
    const out = (e) => { if (e.target.closest?.('[data-dv-s], .dv-tick')) { clearTimeout(hide.current); hide.current = setTimeout(() => setTick(null), 300); } };
    const away = () => {   // the sentence moved with the scroll: the tick follows it
      const el = tickEl.current;
      const pos = el?.isConnected ? tickAt(el) : null;
      setTick((t) => (t && pos ? { ...t, ...pos } : null));
    };
    document.addEventListener('mouseover', over);
    document.addEventListener('mouseout', out);
    window.addEventListener('scroll', away, true);
    return () => { obs.disconnect(); clearTimeout(timer); document.removeEventListener('mouseover', over); document.removeEventListener('mouseout', out); window.removeEventListener('scroll', away, true); };
  }, []);
  const toggle = () => {
    const { label, fp } = tick;
    const on = !isChecked(label, fp);
    // as the server does it: a section's fingerprints not on the page now go
    const present = presentFps(label);
    const keep = checked[label]?.checked ?? [];
    const list = keep.filter((f) => f !== fp && (!label.startsWith('Src/') || present.includes(f)));
    checked = { ...checked, [label]: { checked: on ? [...list, fp] : list } };   // shown at once; the server's reply then replaces it
    runNow.current();
    redraw((n) => n + 1);
    saveChecked(label, fp, on, present).then(() => { runNow.current(); redraw((n) => n + 1); });
  };
  const jump = (k, sel) => {
    const list = visible(sel).filter((e) => !e.hasAttribute('data-dv-ck') && !e.hasAttribute('data-dv-ghost'));
    if (!list.length) return;
    at[k] = (at[k] + 1) % list.length;
    const el = list[at[k]];
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('dv-flash');
    setTimeout(() => el.classList.remove('dv-flash'), 1200);
  };
  const ticked = tick && isChecked(tick.label, tick.fp);
  return (
    <>
      <div className="dv-corner" data-dv-corner="">
        <button type="button" className="dv-switch" aria-pressed={on} onClick={() => setOn(!sw.on)}>Dev marks: {on ? 'on' : 'off'}</button>
        {on && KINDS.map(([k, name, sel]) => {
          const done = counts[k] > 0 && counts[`${k}k`] === counts[k];   // green: every one on this tab checked
          return (
            <button type="button" key={k} className={`dv-count${done ? ' done' : counts[k] === 0 ? ' zero' : ''}`} title={done ? `${name} on this tab: all checked` : counts[k] === 0 ? `${name} on this tab: none` : `${name} on this tab: click to jump to the next one not checked`}
              onClick={() => { if (!done) jump(k, sel); }}>
              {counts[k]} {name.toLowerCase()} ({counts[`${k}k`]} checked)
            </button>
          );
        })}
      </div>
      {on && tick && (
        <button type="button" className={`dv-tick${ticked ? ' checked' : ''}`} style={{ left: tick.x, top: tick.y }} title={ticked ? 'Checked: click to uncheck' : 'Mark as checked'}
          onClick={toggle}>
          {'✓'}
        </button>
      )}
      <Card />
    </>
  );
}

// the commentary.json text as this page read it: a save is refused when the file on disk is no longer this
const rawFound = import.meta.glob('../../commentary.json', { query: '?raw', import: 'default', eager: true });
const RAW = Object.values(rawFound)[0] ?? '';

// an open edit belongs to its unit and scenario: another filter choice shows that scenario's bullets, and coming back
// shows the edit again (this session only)
const scenario = (item) => `${item.id}\n${canon(item.filters)}`;
const drafts = new Map();
// commentary.json changed on disk: the dev server sends a message instead of reloading the page. An open edit (also one
// hidden by the switch or by another filter choice) keeps its words and is told; with none open the page reloads at once.
const disk = { stale: false, saving: null, during: false, subs: new Set() };
const useStale = () => useSyncExternalStore((f) => { disk.subs.add(f); return () => disk.subs.delete(f); }, () => disk.stale);
const markStale = () => { disk.stale = true; disk.subs.forEach((f) => f()); };
import.meta.hot?.on('dev:commentary-changed', () => {
  if (disk.saving) { disk.during = true; return; }   // our own save: its reply decides
  if (drafts.size) markStale(); else window.location.reload();
});

const STALE = 'commentary.json changed on disk since this page read it, so nothing can be saved. The words you typed are still in the box: copy them, then reload the page.';

/** A commentary unit's bullets: click one to edit in place; Enter adds a bullet, an emptied one goes; Save / Ctrl+Enter; Esc cancels.
 *  Drawn with key={scenario(item)}, so an edit is never saved into another scenario's item. */
function Bullets({ item }) {
  const lines = item.commentary.filter((l) => typeof l === 'string' && l.trim());
  const [draft, setDraftNow] = useState(() => drafts.get(scenario(item)) ?? null);
  const setDraft = (f) => setDraftNow((d) => { const n = typeof f === 'function' ? f(d) : f; if (n) drafts.set(scenario(item), n); else drafts.delete(scenario(item)); return n; });
  const box = useRef(null);
  const [msg, setMsg] = useState('');
  const on = useOn();
  const stale = useStale();
  const [busy, setBusy] = useState(false);
  const refs = useRef([]);
  const focus = useRef(null);   // { i, caret } to apply after the next draw
  useEffect(() => {
    if (draft && focus.current) { const { i, caret } = focus.current; focus.current = null; const t = refs.current[i]; if (t) { t.focus(); t.setSelectionRange(caret, caret); } }
  });
  const start = (i) => { setMsg(''); focus.current = { i, caret: lines[i].length }; setDraft([...lines]); };
  const put = (i, v) => setDraft((d) => d.map((x, j) => (j === i ? v : x)));
  const cancel = () => { setDraft(null); setMsg(''); };
  const sent = useRef(false);   // one save per page load: the next one waits for the reload (the page's copy of the file is old)
  const save = async () => {
    if (busy || sent.current) return;
    if (disk.stale) { setMsg(STALE); return; }
    const out = draft.map((l) => l.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
    setBusy(true);
    disk.saving = scenario(item); disk.during = false;
    try {
      const r = await fetch('/__dev/commentary', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: item.id, filters: item.filters ?? null, commentary: out, base: RAW }) });
      if (r.status === 409) { markStale(); setMsg(STALE); }
      else if (!r.ok) setMsg(`Not saved: ${(await r.json().catch(() => ({}))).error ?? r.status}`);
      else {
        sent.current = true;
        drafts.delete(scenario(item));
        setMsg('Saved. The page reloads with the new text.');
        // the file's change reloads the page at once; this is the fallback, never while another unit is open for editing
        setTimeout(() => {
          if (drafts.size) setMsg('Saved. Reload the page to see it (another commentary is open for editing).');
          else window.location.reload();
        }, 1500);
      }
    } catch (e) { setMsg(`Not saved: ${e.message}`); }
    if (disk.during && !sent.current) markStale();   // the file changed while a save that did not go through was out
    disk.saving = null;
    setBusy(false);
  };
  const keys = (i) => (e) => {
    if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const at = e.target.selectionStart;
      focus.current = { i: i + 1, caret: 0 };
      setDraft((d) => [...d.slice(0, i), d[i].slice(0, at), d[i].slice(e.target.selectionEnd), ...d.slice(i + 1)]);
    } else if ((e.key === 'Backspace' || e.key === 'Delete') && draft[i] === '') {
      e.preventDefault();
      focus.current = { i: Math.max(0, i - 1), caret: (draft[i - 1] ?? '').length };
      setDraft((d) => d.filter((_, j) => j !== i));
    }
  };
  return (
    <div className="commentary" ref={box}>
      {draft && on ? (
        <>
          <ul>{draft.map((l, i) => (
            <li key={i}><textarea className="dv-edit" rows={1} value={l} ref={(el) => { refs.current[i] = el; }} onChange={(e) => put(i, e.target.value)} onKeyDown={keys(i)} /></li>
          ))}</ul>
          <div className="dv-edit-bar">
            <button type="button" disabled={busy} onClick={save}>Save</button>
            <button type="button" onClick={cancel}>Cancel</button>
            <span>Enter adds a bullet, Ctrl+Enter saves, Esc cancels</span>
          </div>
        </>
      ) : (
        <ul>{lines.map((l, i) => (
          <li key={i} className="dv-w dv-bullet" data-dv-c="" data-dv-cb="" data-dv-key={`commentary.json#${item.id}`} data-dv-s={bulletFp(item, l)} title="Click to edit this commentary" onClick={() => { if (sw.on) start(i); }}>{l}</li>
        ))}</ul>
      )}
      {draft && on && <ul hidden>{lines.map((l, i) => <li key={i} data-dv-ghost="" data-dv-c="" data-dv-cb="" data-dv-key={`commentary.json#${item.id}`} data-dv-s={bulletFp(item, l)} />)}</ul>}
      {on && (msg || (draft && stale)) && <div className="dv-edit-msg">{draft && stale ? STALE : msg}</div>}
      {item.source && (
        <details className="commentary-source">
          <summary>Source</summary>
          {item.source}
        </details>
      )}
    </div>
  );
}

/** A section's commentary: a unit with items is marked whole, with its C id (Components/Commentary.jsx draws it when there are none). */
function CommentaryUnit({ match }) {
  const has = match?.hasItems && (match.item?.commentary ?? []).some((l) => typeof l === 'string' && l.trim());
  return has ? <Unit item={match.item}><Bullets key={scenario(match.item)} item={match.item} /></Unit> : <Commentary match={match} />;
}
const Unit = ({ item, children }) => (
  <div className="dv-unit">
    <Pill label={item.id} file="commentary.json" lines={async () => [['File', 'commentary.json'], ['Filters', Object.entries(item.filters ?? {}).map(([k, v]) => `${k} = ${v}`).join(', ') || 'none (all)'], ['Source', item.source ?? 'none']]} />
    {children}
  </div>
);

export default {
  /** the corner and the card, in a root of their own beside the page */
  mountLayer: () => {
    const el = document.createElement('div');
    el.setAttribute('data-dv-layer', '');
    document.body.appendChild(el);
    createRoot(el).render(<Layer />);
  },
  Title,
  Note,
  markFilled,
  noteMarked,
  markNotesIn,
  text,
  textMarkup,
  track,
  strip,
  sectionLabel,
  setFilters: (names) => { filterOrder = names; },
  /** the label pill for a section */
  SectionPill: ({ live }) => <Pill label={sectionLabel(live.meta.id)} file={`Src/Sections/${live.meta.id}.jsx`} lines={() => sectionLines(live)}
    parts={() => [...(document.getElementById(live.meta.id)?.querySelectorAll('[data-dev-part]') ?? [])].map((e) => e.getAttribute('data-dev-part').split('.').slice(1).join('.'))} />,
  /** a filter's control with its label */
  Filter: ({ name, spec, children }) => (!filterOrder.includes(name) ? children : (
    <span className="dv-host">
      <Pill label={filterLabel(name, filterOrder)} file={`Src/Filters/${name}.filter.jsx`} lines={async () => [['Filter', name], ['Column', spec?.column ?? name], ['Shown as', spec?.label ?? name], ['Type', spec?.type ?? 'choice'],
        ...((spec?.options?.length ?? 0) ? [['Values', `${spec.options.length}`]] : [])]} />
      {children}
    </span>
  )),
  /** a section's commentary, the unit marked */
  Commentary: CommentaryUnit,
};
