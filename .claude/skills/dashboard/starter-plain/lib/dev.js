// Dev mode, the author's view: labels, marked text, source cards, checked text and click-to-edit words.
// Loaded by app.js only when the address has ?dev=1 (with lib/dev.css); never otherwise.
// Reads: what app.js hands it (page map, filters, notes, commentary units, masthead words) and the page as drawn;
//   GET /__dev/ref and /__dev/checked (server.py --dev only; without it labels and marks show, editing is off).
// Writes, through server.py --dev only: the commentary file in use (CTX.cfile, e.g. commentary/2026-09.json: a note's words,
//   a commentary unit's bullets; its written_for is left alone),
//   a section's entry in words/<topic>.json (headline, a note line, basis), dev-checked.json (checked text). Where a
//   section's parts are (words, picture, table) comes from app.js whereIs(), handed over in init: no path is built here.
// Labels: S2 · paid-by-month (a section), its parts S2.title .note .chart/.table/.tiles .basis .data, F1 · claim-type
//   (a filter), C1 (a commentary unit or a note). A click copies `S2 · paid-by-month, dashboard <name>, file <path>`; a
//   picture part names its block, `file <folder>/visuals/<topic>.visual.js#<id>`, and so does a text section's tick key.
import React from 'react';
import { createRoot } from 'react-dom/client';

const h = React.createElement;
const { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } = React;
let CTX = { map: {}, specs: [], notes: {}, units: [], cfile: null, meta: {}, choices: {}, whereIs: null };
/** app.js whereIs(id): { words, wordsKey, visual, calc, table, ... } (all null before init). */
const where = (id) => CTX.whereIs?.(id) ?? { words: null, wordsKey: null, visual: null, calc: null, table: null };
/** A section's words entry as a reference: words/<topic>.json, entry <id> (page-map.json when it draws no table). */
const wordsRef = (id) => { const w = where(id); return w.words ? `${w.words}, entry ${id}` : 'page-map.json (no "draws" line)'; };
/** A section's table as a reference: calculations/<topic>.py, table <name>. */
const tableRef = (id) => { const w = where(id); return w.calc ? `${w.calc}, table ${w.table}` : 'page-map.json (no "draws" line)'; };
const cfile = () => CTX.cfile ?? 'commentary/commentary.json';   // checked marks are kept per file, so per version

/* ---------- labels and reference lines ---------- */
export const sectionLabel = (id) => {
  const m = /^s(\d+)_(.+)$/.exec(String(id));
  return m ? `S${m[1]} · ${m[2].replace(/_/g, '-')}` : String(id);
};
const filterLabel = (name) => {
  const i = CTX.specs.findIndex((f) => f.name === name);
  return `F${i < 0 ? '?' : i + 1} · ${String(name).replace(/_/g, '-')}`;
};
const shortLabel = (label) => String(label).split(' ')[0];
const partHead = (label, part) => { const [s, ...rest] = label.split(' · '); return `${s}.${part}${rest.length ? ` · ${rest.join(' · ')}` : ''}`; };
let refInfo = { name: '', base: '' };
let canEdit = false;   // server.py --dev answers /__dev/ref
const ready = fetch('__dev/ref').then((r) => (r.ok ? r.json() : null)).then((r) => { if (r?.name) { refInfo = r; canEdit = true; } }).catch(() => {});
const refLine = (head, file) => `${head}, dashboard ${refInfo.name || CTX.map.title || 'dashboard'}, file ${refInfo.base ? `${refInfo.base}/` : ''}${file}`;
const copy = (text) => {
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => {});
  else {
    const t = document.createElement('textarea');
    t.value = text; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch { /* no clipboard */ }
    t.remove();
  }
};

/* ---------- the "Dev marks" switch (localStorage dv-off); off also turns editing off ---------- */
const sw = { on: (() => { try { return !localStorage.getItem('dv-off'); } catch { return true; } })(), subs: new Set() };
const setOn = (v) => { sw.on = v; try { localStorage.setItem('dv-off', v ? '' : '1'); } catch { /* not kept */ } sw.subs.forEach((f) => f()); };
const useOn = () => useSyncExternalStore((f) => { sw.subs.add(f); return () => sw.subs.delete(f); }, () => sw.on);

/* ---------- marks: per sentence, calculated (green), written (red), typed figure (stronger red) ---------- */
const TYPED = /(?:(?<!\w)[-+])?(?<![\w.,$]|[A-Za-z_]-)\$?\d+(?:,\d{3})*(?:\.\d+)?(?:%|[KMB]\b|\s(?:percent|points?|pts|bps|days?|weeks?|months?|years?)\b)?/g;
const YEAR = /^(?:19|20)\d\d$/;
const NOT_END = /(?:^|[\s(])(?:Dr|Mr|Mrs|Ms|Prof|St|No|vs|approx|(?:[A-Za-z]\.)+[A-Za-z])$/i;
/** A short fingerprint of a text (FNV-1a, 8 hex): what dev-checked.json keeps instead of the words. */
const fingerprint = (text) => {
  let x = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { x ^= text.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; }
  return x.toString(16).padStart(8, '0');
};
/** nodes: lists of segments { text, calc?: { metric, format }, missing? } -> a list of pieces per node
 *  { text, cls, title, w (first piece of a written sentence), t (typed figure), s (fingerprint when it can be checked) }. */
function markBlock(nodes, leadIn = -1) {
  const flat = [];
  nodes.forEach((segs, ni) => segs.forEach((s) => flat.push({ ...s, ni, start: 0 })));
  let whole = '';
  for (const s of flat) { s.start = whole.length; whole += s.text; }
  const ends = [];
  for (const m of whole.matchAll(/[.!?]+(?=\s|$)/g)) {
    const end = m.index + m[0].length;
    if (end === leadIn || NOT_END.test(whole.slice(0, m.index))) continue;
    ends.push(end);
  }
  const sentences = [];
  let from = 0;
  for (const to of [...ends, whole.length]) {
    const raw = whole.slice(from, to);
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim();
    if (body) sentences.push({ from: from + lead, to: from + lead + body.length });
    from = to;
  }
  for (const se of sentences) se.calc = flat.some((s) => s.calc && s.start < se.to && s.start + s.text.length > se.from);
  const typed = [];
  for (const s of flat) {
    if (s.calc || s.missing) continue;
    for (const m of s.text.matchAll(TYPED)) if (!YEAR.test(m[0])) typed.push({ from: s.start + m.index, to: s.start + m.index + m[0].length });
  }
  for (const se of sentences) {
    let words = '';
    for (const s of flat) {
      const a = Math.max(s.start, se.from), b = Math.min(s.start + s.text.length, se.to);
      if (a < b) words += s.calc ? `{${s.calc.metric}}` : whole.slice(a, b);
    }
    se.fp = fingerprint(words.replace(/\s+/g, ' ').trim());
    se.check = !se.calc || typed.some((x) => x.from >= se.from && x.to <= se.to);
  }
  const out = nodes.map(() => []);
  const firstDone = new Set();
  for (const s of flat) {
    if (s.missing) { out[s.ni].push({ text: s.text, missing: true }); continue; }
    const end = s.start + s.text.length;
    const cuts = new Set([s.start, end]);
    for (const x of [...sentences, ...typed]) for (const c of [x.from, x.to]) if (c > s.start && c < end) cuts.add(c);
    const pts = [...cuts].sort((a, b) => a - b);
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const se = sentences.find((x) => a >= x.from && b <= x.to);
      const cls = [];
      let title; let w = false; let t = false;
      const f = !!se?.calc;
      if (s.calc) {
        cls.push('dv-calc');
        if (f) cls.push('dv-f');
        title = s.calc.format === 'figure spot' ? `Calculated: ${s.calc.metric}, figure spot` : `Calculated: metric ${s.calc.metric}, format ${s.calc.format}`;
      } else {
        if (typed.some((x) => a >= x.from && b <= x.to)) { cls.push('dv-t'); title = 'Typed figure: a number typed into the words, not filled from data'; t = true; }
        if (se && !se.calc) {
          cls.push('dv-w');
          title = title ?? 'Written sentence: no calculated figure in it';
          if (!firstDone.has(se)) { firstDone.add(se); w = true; }
        }
        if (f && !t) cls.push('dv-f');
      }
      out[s.ni].push({ text: whole.slice(a, b), cls: cls.join(' '), title, w, t, s: se?.check ? se.fp : undefined });
    }
  }
  return out;
}
const pieceProps = (p, key) => ({ key, className: p.cls, title: p.title, 'data-dv-w': p.w ? '' : undefined, 'data-dv-t': p.t ? '' : undefined, 'data-dv-s': p.s });

/* ---------- saving through server.py --dev ---------- */
async function post(path, body) {
  try {
    const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const out = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, out } : { error: r.status === 404 ? 'editing is off (start the server with python server.py --dev)' : out.error ?? String(r.status) };
  } catch (e) { return { error: e.message }; }
}
const SAVED = 'Saved. The page reloads with the new words.';
const reloadSoon = () => setTimeout(() => window.location.reload(), 1200);

/** An edit box: Enter saves (Ctrl+Enter when many lines), Esc cancels. save(text) -> { error } or { ok }. */
function EditBox({ start, save, cancel, many = false, hint }) {
  const [draft, setDraft] = useState(start);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    const r = await save(draft);
    setBusy(false);
    if (r?.error) setMsg(`Not saved: ${r.error}`);
    else if (r?.same) cancel();
    else { setMsg(SAVED); reloadSoon(); }
  };
  return h('span', { className: 'dv-note-edit', onClick: (e) => e.stopPropagation() },
    h('textarea', {
      className: 'dv-edit', rows: many ? Math.max(2, draft.split('\n').length) : 2, autoFocus: true, value: draft,
      onChange: (e) => setDraft(e.target.value),
      onKeyDown: (e) => {
        if (e.key === 'Escape') { e.preventDefault(); cancel(); }
        else if (e.key === 'Enter' && (!many || e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); }
      },
    }),
    h('span', { className: 'dv-edit-bar' },
      h('button', { type: 'button', disabled: busy, onClick: go }, 'Save'),
      h('button', { type: 'button', onClick: cancel }, 'Cancel'),
      hint ? h('span', null, hint) : null),
    msg ? h('span', { className: 'dv-edit-msg' }, msg) : null);
}

/** A hand-written note ([[C2]], from the commentary file in use): marked as written; hover C2: source; click to reword. */
function NoteWords({ id, text }) {
  const [edit, setEdit] = useState(false);
  const on = useOn();
  const note = CTX.notes[id] ?? { commentary: text };
  if (edit && on) {
    return h(EditBox, {
      start: note.commentary, cancel: () => setEdit(false),
      save: (t) => {
        const words = t.replace(/\s*\n\s*/g, ' ').trim();
        if (!words) return { error: 'a note cannot be empty' };
        if (words === note.commentary) return { same: true };
        return post('__dev/note', { file: cfile(), id, commentary: words, was: note.commentary });
      },
    });
  }
  return h('span', {
    className: 'dv-w dv-bullet dv-note', 'data-dv-note': id, 'data-dv-w': '', 'data-dv-key': `${cfile()}#${id}`,
    'data-dv-s': fingerprint(String(text).replace(/\s+/g, ' ').trim()), title: `${id}: ${note.source ?? ''}`,
    onClick: (e) => { e.stopPropagation(); if (sw.on && canEdit) setEdit(true); },
  }, text);
}

/** A section's headline, note line or basis in dev mode: its words marked (not the basis), a click edits the template in
 *  its words entry (words/<topic>.json). segs: app.js segmentsOf() ({ text, calc?, note?, missing? }). field: headline | note | basis. */
export function Text({ sid, field, index, template, segs, marks = true }) {
  const [edit, setEdit] = useState(false);
  const on = useOn();
  if (edit && on) {
    return h(EditBox, {
      start: String(template ?? ''), cancel: () => setEdit(false),
      hint: 'figures stay as {name|format}; Enter saves, Esc cancels',
      save: (t) => {
        const words = t.replace(/\s*\n\s*/g, ' ').trim();
        if (!words && field !== 'basis') return { error: `the ${field} cannot be empty` };
        if (words === template) return { same: true };
        return post('__dev/section', { id: sid, field, index, text: words, was: template });
      },
    });
  }
  // notes ([[C2]]) are their own pieces; the rest is marked as one block
  const groups = [];
  for (const s of segs) {
    if (s.note) groups.push({ note: s });
    else if (groups.length && groups.at(-1).segs) groups.at(-1).segs.push(s);
    else groups.push({ segs: [s] });
  }
  const kids = groups.map((g, gi) => {
    if (g.note) return h(NoteWords, { key: gi, id: g.note.note, text: g.note.text });
    if (!marks) return h('span', { key: gi }, g.segs.map((s) => s.text).join(''));
    const [pieces] = markBlock([g.segs]);
    return h('span', { key: gi }, pieces.map((p, i) => (p.missing ? h('mark', { key: i, className: 'missing' }, p.text)
      : p.cls ? h('span', pieceProps(p, i), p.text) : h('span', { key: i }, p.text))));
  });
  const words = field === 'headline' ? 'headline' : field === 'basis' ? 'source line' : 'note line';
  return h('span', {
    className: 'dv-text', 'data-dv-key': where(sid).wordsKey ?? undefined,
    title: canEdit ? `Click to edit this ${words} (${where(sid).words ?? 'no words file'})` : undefined,
    onClick: () => { if (sw.on && canEdit) setEdit(true); },
  }, kids);
}

/** An HTML visual's words (a summary band's headline, its text spots, bullets): marked as written or calculated
 *  (figure spots); [[C2]] notes (app.js put them in data-note spans) marked as notes. Not editable here. */
export function markHtml(root, sid) {
  root.setAttribute('data-dv-key', where(sid).visual);
  for (const sp of root.querySelectorAll('span[data-note]')) {
    const id = sp.getAttribute('data-note');
    sp.className = 'dv-w dv-bullet dv-note';
    sp.setAttribute('data-dv-w', ''); sp.setAttribute('data-dv-note', id); sp.setAttribute('data-dv-key', `${cfile()}#${id}`);
    sp.setAttribute('data-dv-s', fingerprint(sp.textContent.replace(/\s+/g, ' ').trim()));
    sp.title = `${id}: ${CTX.notes[id]?.source ?? ''}`;
  }
  const blocks = [...root.querySelectorAll('[data-spot^="headline"], [data-spot^="text"], [data-spot^="lede"], [data-spot="bullets"] li')];
  for (const block of blocks) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const texts = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n.nodeValue.trim() || n.nodeValue === ' ') && !n.parentElement.closest('[data-note]')) texts.push(n);
    const nodes = texts.map((n) => {
      const spot = n.parentElement?.closest('[data-spot^="figure"], [data-slot]');
      return spot && block.contains(spot)
        ? [{ text: n.nodeValue, calc: { metric: spot.getAttribute('data-spot') ?? spot.getAttribute('data-slot'), format: 'figure spot' } }]
        : [{ text: n.nodeValue }];
    });
    const lead = block.querySelector(':scope > b:first-child, :scope > strong:first-child');
    const leads = lead && !(block.firstChild?.nodeType === 3 && block.firstChild.nodeValue.trim());
    let leadIn = -1, pos = 0;
    nodes.forEach((segs, i) => { pos += segs[0].text.length; if (leads && lead.contains(texts[i])) leadIn = pos; });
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
  syncTitles(sw.on);
}

/* ---------- the card: follows the mouse over a label; a click pins it ---------- */
const store = { card: null, subs: new Set() };
const setCard = (c) => { store.card = c; store.subs.forEach((f) => f()); };
const useCard = () => useSyncExternalStore((f) => { store.subs.add(f); return () => store.subs.delete(f); }, () => store.card);
let hover = null;
/** The label pill, top-right of its piece. lines(): [[name, text], ...] or { lines, details };
 *  parts(): [[part, file], ...] shown as buttons on the pinned card. */
function Pill({ label, file, lines, parts }) {
  const [copied, setCopied] = useState(false);
  const card = useCard();
  const pinned = !!card?.pinned && card.label === label;
  const open = (e, pin) => {
    const got = lines();
    let p = [];
    try { p = parts?.() ?? []; } catch { /* none */ }
    if (pin || hover === label) setCard({ x: e.clientX, y: e.clientY, pinned: pin || (store.card?.label === label && store.card.pinned), label, file, parts: p, lines: got });
  };
  return h('button', {
    type: 'button', className: `dv-pill${pinned ? ' on' : ''}`, 'data-dv-label': '',
    onMouseEnter: (e) => { hover = label; if (!store.card?.pinned) open(e, false); },
    onMouseMove: (e) => { if (store.card && !store.card.pinned && store.card.label === label) setCard({ ...store.card, x: e.clientX, y: e.clientY }); },
    onMouseLeave: () => { hover = null; if (!store.card?.pinned) setCard(null); },
    onClick: (e) => { e.stopPropagation(); copy(refLine(label, file)); setCopied(true); setTimeout(() => setCopied(false), 900); open(e, true); },
  }, copied ? 'copied' : label);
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
    return () => ro.disconnect();
  });
  if (!c) return null;
  const right = c.x > window.innerWidth * 0.5;
  const style = right ? { right: window.innerWidth - c.x + 16 } : { left: c.x + 16 };
  const card = Array.isArray(c.lines) ? { lines: c.lines } : c.lines;
  const row = ([k, v], i) => h('div', { className: 'dv-card-row', key: i }, h('b', null, `${k}:`), ' ', h('span', null, v));
  return h('div', { ref: box, className: `dv-card${c.pinned ? ' pinned' : ''}${card.details ? ' section-card' : ''}`, style },
    h('div', { className: 'dv-card-head' }, h('span', null, c.label), c.pinned ? h('span', { className: 'dv-card-note' }, '(pinned, click elsewhere to close)') : null),
    card.lines.length ? card.lines.map(row) : h('div', { className: 'dv-card-row' }, 'nothing to show'),
    c.pinned && c.parts?.length ? h('div', { className: 'dv-card-row dv-parts' }, h('b', null, 'Parts:'),
      c.parts.map(([p, file]) => h('button', {
        type: 'button', key: p, className: 'dv-part', title: file,
        onClick: (e) => { e.stopPropagation(); copy(refLine(partHead(c.label, p), file)); setDone(p); },
      }, done === p ? 'copied' : p))) : null,
    c.pinned && card.details?.length ? h('details', { className: 'dv-details', key: c.label }, h('summary', null, 'Details'), card.details.map(row)) : null);
}

/* ---------- a section's label and source card ---------- */
const shown = (v) => (typeof v === 'number' ? String(+v.toPrecision(6)) : v === null || v === undefined ? 'none' : String(v));
const valueText = (v) => (Array.isArray(v) ? v.join(' or ') : v && typeof v === 'object' ? `${v.from} to ${v.to}` : v === true ? 'on' : String(v));
function placeOf(id) {
  for (const t of CTX.map.tabs ?? []) {
    const list = Array.isArray(t.sections) ? t.sections : [];
    for (const [i, e] of list.entries()) {
      const names = (Array.isArray(e) ? e : [e]).map((x) => String(x).split(':')[0]);
      if (names.includes(id)) return `page-map.json, tab ${t.id}${Array.isArray(e) ? `, row ${i + 1} beside ${names.filter((n) => n !== id).join(', ') || 'nothing'}` : `, place ${i + 1}`}`;
    }
  }
  return 'page-map.json: not on a tab';
}
const visualKind = (el) => (!el ? null : el.classList.contains('chart') ? 'chart' : el.querySelector('table') ? 'table' : 'tiles');
/** live: { id, settings, script, result, filters (all set), ignores, figuresUsed } */
function sectionLines(live) {
  const { id, settings, script, result, filters, ignores } = live;
  const rows = result?.rows ?? [];
  const figs = result?.figures ?? {};
  const set = Object.entries(filters ?? {}).filter(([, v]) => v !== undefined);
  const label = (k) => CTX.specs.find((f) => f.name === k)?.label ?? k;
  const applied = set.filter(([k]) => !ignores.includes(k)).map(([k, v]) => `${label(k)} = ${valueText(v)}`);
  const ignored = set.filter(([k]) => ignores.includes(k)).map(([k]) => `${label(k)} is set but does not apply here`);
  const lines = [['Data', `${tableRef(id)}, ${rows.length} row${rows.length === 1 ? '' : 's'}; filters applied: ${applied.join(', ') || 'none'}${ignores.length ? `; ignored: ${ignores.map(label).join(', ')}` : ''}`]];
  const details = [['Words', wordsRef(id)], ['Place', placeOf(id)]];
  const hd = script && window.ItemHost ? window.ItemHost.header(script) : null;   // the block's line 1 (a same-as: the reused block's)
  const pic = where(id).picture;
  if (hd?.from) details.push(['Library item', `${hd.from}${pic?.same_as ? `, same as ${pic.same_as}` : ''}`]);
  const period = [CTX.meta.data_through ? `data through ${CTX.meta.data_through}` : null, [...applied, ...ignored].length ? `filters now: ${[...applied, ...ignored].join(', ')}` : 'filters now: none'].filter(Boolean).join('; ');
  details.push(['Period', period]);
  const basis = document.getElementById(id)?.querySelector('.basis')?.textContent;
  if (basis) details.push(['Source line', basis]);
  const used = new Set(live.figuresUsed ?? []);
  const figLine = Object.keys(figs).map((k) => `${k} = ${shown(figs[k])}${used.has(k) ? ' (in the words)' : ''}`);
  details.push(['Figures', figLine.join('; ') || 'none returned']);
  if (CTX.meta.updated) details.push(['Built', CTX.meta.updated]);
  if (script) {
    const cols = /^\/\/\s*data:\s*(.+)$/m.exec(script)?.[1];
    const shares = pic?.same_as ? ` (same picture as ${pic.same_as})` : pic?.drawn_by?.length ? ` (also drawn by ${pic.drawn_by.join(', ')})` : '';
    details.push(['Visual', `${where(id).visual}${shares}${cols ? ` (columns: ${cols})` : ''}`]);
  }
  const checks = document.getElementById(id)?.querySelector('[data-visual]')?.dataset.checks;
  if (checks) details.push(['Checks', checks.split('\n').join('; ')]);
  return { lines, details };
}
export function SectionPill({ live }) {
  const id = live.id;
  return h(Pill, {
    label: sectionLabel(id), file: wordsRef(id), lines: () => sectionLines(live),
    parts: () => {
      const sec = document.getElementById(id);
      const found = [...(sec?.querySelectorAll('[data-dev-part]') ?? [])].map((e) => e.getAttribute('data-dev-part').split('.').slice(1).join('.'));
      const fileOf = (p) => (['chart', 'table', 'tiles'].includes(p) ? where(id).visual : wordsRef(id));
      return [...new Set(found)].map((p) => [p, fileOf(p)]).concat([['data', tableRef(id)]]);
    },
  });
}

/** A filter's control with its label (F1 · claim-type). */
export function Filter({ spec, children }) {
  const choice = CTX.choices[spec.name] ?? {};
  return h('span', { className: 'dv-host' },
    h(Pill, {
      label: filterLabel(spec.name), file: 'page-map.json',
      lines: () => [['Filter', spec.name], ['Column', spec.column ?? spec.name], ['Shown as', spec.label ?? spec.name], ['Type', spec.kind ?? 'dropdown'],
        ['Place', spec.place ?? 'dashboard'], ...(choice.choices ? [['Values', `${choice.choices.length}`]] : []), ['Control', `controls/${spec.kind ?? 'dropdown'}.js`]],
      parts: () => [['control', `controls/${spec.kind ?? 'dropdown'}.js`]],
    }),
    children);
}

/* ---------- a commentary unit (C1): its bullets marked as generated commentary; a click edits them ---------- */
const canon = (filters) => Object.entries(filters ?? {}).filter(([, v]) => String(v) !== 'All').map(([k, v]) => `${k}=${v}`).sort().join('&');
const bulletFp = (item, line) => fingerprint(`${canon(item.filters)}\n${typeof item.generated === 'string' && item.generated ? `generated ${item.generated}\n` : ''}${line.replace(/\s+/g, ' ').trim()}`);
export function Unit({ item }) {
  const lines = (item.commentary ?? []).filter((l) => typeof l === 'string' && l.trim());
  const [edit, setEdit] = useState(false);
  const on = useOn();
  const key = `${cfile()}#${item.id}`;
  return h('div', { className: 'dv-unit' },
    h(Pill, {
      label: item.id, file: cfile(),
      lines: () => [['File', cfile()], ['Filters', Object.entries(item.filters ?? {}).map(([k, v]) => `${k} = ${v}`).join(', ') || 'none (all)'], ['Source', item.source ?? 'none']],
    }),
    h('div', { className: 'commentary' },
      edit && on
        ? h(EditBox, {
          start: lines.join('\n'), many: true, cancel: () => setEdit(false), hint: 'one bullet per line; Ctrl+Enter saves, Esc cancels',
          save: (t) => {
            const out = t.split('\n').map((l) => l.trim()).filter(Boolean);
            if (out.join('\n') === lines.join('\n')) return { same: true };
            return post('__dev/commentary', { file: cfile(), id: item.id, filters: item.filters ?? null, commentary: out, was: lines });
          },
        })
        : h('ul', null, lines.map((l, i) => h('li', {
          key: i, className: 'dv-w dv-bullet', 'data-dv-c': '', 'data-dv-cb': '', 'data-dv-key': key, 'data-dv-s': bulletFp(item, l),
          title: canEdit ? 'Click to edit this commentary' : `${item.id}: generated commentary`, onClick: () => { if (sw.on && canEdit) setEdit(true); },
        }, l))),
      item.source ? h('details', { className: 'commentary-source' }, h('summary', null, 'Source'), item.source) : null));
}

/* ---------- checked text: dev-checked.json through server.py --dev ---------- */
let checked = {};
const takeChecked = (o) => { checked = o?.checked && typeof o.checked === 'object' ? o.checked : {}; };
/** A text section's picture key as the earlier form kept it (visuals/paid.visual.js#s1_x was sections/s1_x.visual.js): still read. */
const olderKey = (key) => { const m = /^visuals\/[^#]+#([A-Za-z0-9_-]+)$/.exec(String(key)); return m ? `sections/${m[1]}.visual.js` : null; };
const isChecked = (key, fp) => !!checked[key]?.checked?.includes(fp) || !!checked[olderKey(key)]?.checked?.includes(fp);
const loadChecked = ready.then(() => (canEdit ? fetch('__dev/checked').then((r) => r.json()).then(takeChecked) : null)).catch(() => {});
const keyOf = (el) => el.closest('[data-dv-key]')?.getAttribute('data-dv-key') ?? null;
function applyChecks() {
  for (const el of document.querySelectorAll('[data-dv-s]')) { const k = keyOf(el); if (k) el.toggleAttribute('data-dv-ck', isChecked(k, el.getAttribute('data-dv-s'))); }
}

/* ---------- the parts' names (S2.title, S2.note, S2.chart, S2.basis) ---------- */
function tagParts() {
  for (const s of document.querySelectorAll('section.section[id]')) {
    const short = shortLabel(sectionLabel(s.id));
    const set = (el, part) => el && el.getAttribute('data-dev-part') !== `${short}.${part}` && el.setAttribute('data-dev-part', `${short}.${part}`);
    set(s.querySelector('.section-head h2'), 'title');
    set(s.querySelector('[data-spot^="headline"]'), 'title');
    set(s.querySelector('.note'), 'note');
    const v = s.querySelector('[data-visual]');
    if (v && v.childElementCount) set(v, visualKind(v));
    set(s.querySelector('.basis'), 'basis');
  }
}
const MARKED = '.dv-calc, .dv-t, .dv-w, .dv-text';
function syncTitles(on) {
  for (const e of document.querySelectorAll(MARKED)) {
    if (!on && e.hasAttribute('title')) { e.setAttribute('data-dv-title', e.getAttribute('title')); e.removeAttribute('title'); }
    else if (on && e.hasAttribute('data-dv-title')) { e.setAttribute('title', e.getAttribute('data-dv-title')); e.removeAttribute('data-dv-title'); }
  }
}
function tickAt(el) {
  const fp = el.getAttribute('data-dv-s');
  let last;
  if (el.hasAttribute('data-dv-cb') || el.hasAttribute('data-dv-note')) { const r = document.createRange(); r.selectNodeContents(el); last = [...r.getClientRects()].at(-1); }
  else {
    const block = el.closest('li, p, h2, [data-spot]') ?? el.parentElement;
    last = [...([...block.querySelectorAll(`[data-dv-s="${fp}"]`)].at(-1)?.getClientRects() ?? [])].at(-1);
  }
  return last ? { x: last.right + 3, y: last.top + (last.height - 18) / 2 } : null;
}

/* ---------- the corner: switch, counts, jump; the tick; the card ---------- */
const KINDS = [['w', 'Written sentences', '[data-dv-w]'], ['t', 'Typed figures', '[data-dv-t]'], ['c', 'Generated commentary', '[data-dv-c]']];
const visible = (sel) => [...document.querySelectorAll(sel)].filter((e) => !e.closest('[data-tab-hidden]') && e.offsetParent !== null);
function Layer() {
  const on = useOn();
  const onNow = useRef(on);
  const [counts, setCounts] = useState({ w: 0, t: 0, c: 0, wk: 0, tk: 0, ck: 0 });
  const at = useState(() => ({ w: -1, t: -1, c: -1 }))[0];
  const [tick, setTick] = useState(null);
  const [edits, setEdits] = useState(canEdit);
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
      if (tickEl.current && !tickEl.current.isConnected) { tickEl.current = null; setTick(null); }
      const next = {};
      for (const [k, , sel] of KINDS) { const list = visible(sel); next[k] = list.length; next[`${k}k`] = list.filter((e) => e.hasAttribute('data-dv-ck')).length; }
      setCounts((c) => (Object.keys(next).every((k) => c[k] === next[k]) ? c : next));
    };
    runNow.current = run;
    const schedule = () => { clearTimeout(timer); timer = setTimeout(run, 120); };
    const obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-tab-hidden', 'data-dv-s', 'class'] });
    ready.then(() => setEdits(canEdit));
    loadChecked.then(run);
    run();
    const over = (e) => {
      if (e.target.closest?.('.dv-tick')) { clearTimeout(hide.current); return; }
      const el = e.target.closest?.('[data-dv-s]');
      if (!el || !onNow.current || !canEdit || e.target.closest('textarea')) return;
      const key = keyOf(el);
      const pos = tickAt(el);
      clearTimeout(hide.current);
      if (key && pos) { tickEl.current = el; setTick({ ...pos, key, fp: el.getAttribute('data-dv-s') }); }
    };
    const out = (e) => { if (e.target.closest?.('[data-dv-s], .dv-tick')) { clearTimeout(hide.current); hide.current = setTimeout(() => setTick(null), 300); } };
    const away = () => { const el = tickEl.current; const pos = el?.isConnected ? tickAt(el) : null; setTick((t) => (t && pos ? { ...t, ...pos } : null)); };
    document.addEventListener('mouseover', over);
    document.addEventListener('mouseout', out);
    window.addEventListener('scroll', away, true);
    return () => { obs.disconnect(); clearTimeout(timer); document.removeEventListener('mouseover', over); document.removeEventListener('mouseout', out); window.removeEventListener('scroll', away, true); };
  }, []);
  const toggle = async () => {
    const { key, fp } = tick;
    const now = !isChecked(key, fp);
    const keep = (checked[key]?.checked ?? []).filter((f) => f !== fp);
    checked = { ...checked, [key]: { checked: now ? [...keep, fp] : keep } };
    runNow.current(); redraw((n) => n + 1);
    const r = await post('__dev/save-checked', { key, fp, on: now });
    if (r.ok) takeChecked(r.out);
    else { window.alert(`Not saved: ${r.error}`); await fetch('__dev/checked').then((x) => x.json()).then(takeChecked).catch(() => {}); }
    runNow.current(); redraw((n) => n + 1);
  };
  const jump = (k, sel) => {
    const list = visible(sel).filter((e) => !e.hasAttribute('data-dv-ck'));
    if (!list.length) return;
    at[k] = (at[k] + 1) % list.length;
    const el = list[at[k]];
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('dv-flash');
    setTimeout(() => el.classList.remove('dv-flash'), 1200);
  };
  const ticked = tick && isChecked(tick.key, tick.fp);
  return h(React.Fragment, null,
    h('div', { className: 'dv-corner', 'data-dv-corner': '' },
      h('button', { type: 'button', className: 'dv-switch', 'aria-pressed': on, onClick: () => setOn(!sw.on) }, `Dev marks: ${on ? 'on' : 'off'}`),
      on ? KINDS.map(([k, name, sel]) => {
        const done = counts[k] > 0 && counts[`${k}k`] === counts[k];
        return h('button', {
          type: 'button', key: k, className: `dv-count${done ? ' done' : counts[k] === 0 ? ' zero' : ''}`,
          title: done ? `${name} on this tab: all checked` : counts[k] === 0 ? `${name} on this tab: none` : `${name} on this tab: click to jump to the next one not checked`,
          onClick: () => { if (!done) jump(k, sel); },
        }, `${counts[k]} ${name.toLowerCase()} (${counts[`${k}k`]} checked)`);
      }) : null,
      on && !edits ? h('span', { className: 'dv-noedit', 'data-dv-noedit': '' }, 'Editing is off: start the server with python server.py --dev') : null),
    on && tick ? h('button', {
      type: 'button', className: `dv-tick${ticked ? ' checked' : ''}`, style: { left: tick.x, top: tick.y },
      title: ticked ? 'Checked: click to uncheck' : 'Mark as checked', onClick: toggle,
    }, '✓') : null,
    h(Card));
}

/** app.js hands over what it read; called before the page is drawn. */
export function init(ctx) {
  CTX = { ...CTX, ...ctx };
  if (/[?&]shot=/.test(window.location.search)) document.documentElement.classList.add('dv-shot');   // a picture: every label shown
}
export function mountLayer() {
  const el = document.createElement('div');
  el.setAttribute('data-dv-layer', '');
  document.body.appendChild(el);
  createRoot(el).render(h(Layer));
}
