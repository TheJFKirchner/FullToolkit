// Dev mode for the author's own page: npm run dev, address ending ?dev=1 (Src/main.jsx loads this file only then).
// Labels (S5 · paid-by-lob, F1 · region, C1), marks on text, the source card, the corner switch and counts.
// Nothing here is imported by the served or offline page: it sits behind `import.meta.env.DEV` in Src/main.jsx.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import config from '../../dashboard.config.json';
import { filterLabel, sectionLabel, shortLabel } from '../Lib/labels.js';
import { parseBlocks, parseRefs, renderTemplate } from '../Lib/format.js';
import Commentary from '../Components/Commentary.jsx';
import { trackWords } from '../Lib/words.js';
import { ITEMS } from '../Lib/commentary.js';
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

const shown = (v) => (typeof v === 'number' ? String(+v.toPrecision(6)) : String(v));

// What a click on a label copies: `S5 · paid-by-lob, dashboard <name>, file <path>`; a part button: `S5.chart · paid-by-lob, ...`
let refInfo = { name: '', base: '' };
const loadRef = fetch('/__dev/ref').then((r) => r.json()).then((r) => { if (r?.name) refInfo = r; }).catch(() => { /* the dev server only */ });
const refLine = (head, file) => `${head}, dashboard ${refInfo.name}, file ${refInfo.base ? `${refInfo.base}/` : ''}${file}`;
const partHead = (label, part) => { const [short, ...rest] = label.split(' · '); return `${short}.${part}${rest.length ? ` · ${rest.join(' · ')}` : ''}`; };

/** The label pill, top-right of its piece. lines(): the card's [name, text] rows (may be async-filled by `load`);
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
      onClick={(e) => { e.stopPropagation(); loadRef.then(() => copy(refLine(label, file))); copy(refLine(label, file)); setCopied(true); setTimeout(() => setCopied(false), 900); open(e, true); }}>
      {copied ? 'copied' : label}
    </button>
  );
}

function Card() {
  const c = useCard();
  const [done, setDone] = useState('');
  useEffect(() => { if (done) { const t = setTimeout(() => setDone(''), 900); return () => clearTimeout(t); } return undefined; }, [done]);
  useEffect(() => {
    const away = (e) => { if (store.card?.pinned && !e.target.closest?.('.dv-card, .dv-pill')) setCard(null); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);
  if (!c) return null;
  const right = c.x > window.innerWidth * 0.5;
  const style = { top: Math.min(c.y + 14, window.innerHeight - 40), ...(right ? { right: window.innerWidth - c.x + 16 } : { left: c.x + 16 }) };
  return (
    <div className={`dv-card${c.pinned ? ' pinned' : ''}`} style={style}>
      <div className="dv-card-head">{c.label}{c.pinned ? ' (pinned, click elsewhere to close)' : ''}</div>
      {c.lines.length === 0 && <div className="dv-card-row">nothing to show</div>}
      {c.lines.map(([k, v], i) => <div className="dv-card-row" key={i}><b>{k}</b> <span>{v}</span></div>)}
      {c.pinned && c.parts?.length > 0 && (
        <div className="dv-card-row dv-parts"><b>Parts</b>
          {c.parts.map((p) => (
            <button type="button" key={p} className="dv-part" onClick={(e) => { e.stopPropagation(); copy(refLine(partHead(c.label, p), c.file)); setDone(p); }}>{done === p ? 'copied' : p}</button>
          ))}
        </div>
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

function Note({ markdown, metrics, code, label }) {
  const blocks = parseBlocks(markdown);
  const one = (text) => {
    const segs = withMarkers(tracked(text, metrics ?? {}).segments, code);   // a note made by code may hold placeholders too
    return <Pieces pieces={markBlock([segs])[0]} />;
  };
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
  return { ...filled, html: t.innerHTML };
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

// ---- the source card for a section
async function sectionLines({ meta, metrics, values, noteText, headline, note, filterMeta, filterNames }) {
  let info = {};
  try { info = await (await fetch(`/__dev/card?id=${encodeURIComponent(meta.id)}`)).json(); } catch { /* the dev server only */ }
  const lines = [];
  if (info.file) lines.push(['File', info.file]);
  if (meta.use || meta.library) lines.push(['Library item', meta.use ?? meta.library]);
  const tables = meta.tables ?? [];
  if (tables.length) {
    lines.push(['Data', tables.map((t) => {
      const e = info.tables?.[t] ?? {};
      return `${t}${e.source || e.path ? ` from ${e.source ?? e.path}` : ''}${info.loaded ? `, loaded ${String(info.loaded).slice(0, 16).replace('T', ' ')}` : ''}`;
    }).join('; ')]);
  }
  const setNow = Object.entries(values ?? {}).filter(([, v]) => v !== undefined && String(v) !== 'All' && String(v) !== '');
  const label = (k) => filterMeta?.[k]?.label ?? k;
  const reach = (k) => !filterNames || filterNames.includes(k);   // a filter the section ignores does not reach it
  const set = [...setNow.filter(([k]) => reach(k)).map(([k, v]) => `${label(k)} = ${v}`),
    ...setNow.filter(([k]) => !reach(k)).map(([k]) => `${label(k)} is set but does not apply here`)];
  const asOf = tables.map((t) => info.tables?.[t]?.as_of).filter(Boolean).sort().at(-1);
  const period = [config.period ? String(config.period).replace('{asOf}', asOf ?? 'the latest data') : null, set.length ? `filters now: ${set.join(', ')}` : null].filter(Boolean).join('; ');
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
  for (const f of info.findings ?? []) lines.push(['Findings', f]);
  for (const f of info.dashboardFindings ?? []) lines.push(["This dashboard's findings", f]);   // rows that name no section
  if (info.loaded) lines.push(['Built', `data loaded ${String(info.loaded).slice(0, 16).replace('T', ' ')}`]);
  return lines;
}

// ---- the corner: switch, counts, jump
const KINDS = [['w', 'Written sentences', '[data-dv-w]'], ['t', 'Typed figures', '[data-dv-t]'], ['c', 'Generated commentary', '[data-dv-c]']];
const visible = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent !== null);

function tagParts() {
  for (const s of document.querySelectorAll('section.section[id]')) {
    const short = shortLabel(sectionLabel(s.id));
    const set = (el, part) => el && el.setAttribute('data-dev-part', `${short}.${part}`);
    const h2 = s.querySelector('.section-head h2');
    if (h2 && !h2.hasAttribute('data-dev-part')) set(h2, 'title');
    set(s.querySelector('[data-spot^="headline"]'), 'title');
    set(s.querySelector('.note'), 'note');
    set(s.querySelector('.chart[data-echart], .chart[data-draw]'), 'chart');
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

function Layer() {
  const [on, setOn] = useState(true);
  const onNow = useRef(true);
  const [counts, setCounts] = useState({ w: 0, t: 0, c: 0 });
  const at = useState(() => ({ w: -1, t: -1, c: -1 }))[0];
  useEffect(() => { onNow.current = on; document.documentElement.classList.toggle('dv-off', !on); syncTitles(on); }, [on]);
  useEffect(() => {
    let timer = 0;
    const run = () => {
      tagParts();
      syncTitles(onNow.current);
      const next = Object.fromEntries(KINDS.map(([k, , sel]) => [k, visible(sel).length]));
      setCounts((c) => (KINDS.every(([k]) => c[k] === next[k]) ? c : next));
    };
    const schedule = () => { clearTimeout(timer); timer = setTimeout(run, 120); };
    const obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'title'] });
    run();
    return () => { obs.disconnect(); clearTimeout(timer); };
  }, []);
  const jump = (k, sel) => {
    const list = visible(sel);
    if (!list.length) return;
    at[k] = (at[k] + 1) % list.length;
    const el = list[at[k]];
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('dv-flash');
    setTimeout(() => el.classList.remove('dv-flash'), 1200);
  };
  return (
    <>
      <div className="dv-corner" data-dv-corner="">
        <button type="button" className="dv-switch" aria-pressed={on} onClick={() => setOn((v) => !v)}>Dev marks: {on ? 'on' : 'off'}</button>
        {on && KINDS.map(([k, name, sel]) => (
          <button type="button" key={k} className="dv-count" title={`${name} on this tab: click to jump to the next`} onClick={() => jump(k, sel)}>
            {counts[k]} {name.toLowerCase()}
          </button>
        ))}
      </div>
      <Card />
    </>
  );
}

/** A section's commentary: a unit with items is marked whole, with its C id (Components/Commentary.jsx draws it). */
function CommentaryUnit({ match }) {
  const has = match?.hasItems && (match.item?.commentary ?? []).some((l) => typeof l === 'string' && l.trim());
  return has ? <Unit item={match.item}><Commentary match={match} /></Unit> : <Commentary match={match} />;
}
const Unit = ({ item, children }) => (
  <div className="dv-unit" data-dv-c="">
    <Pill label={item.id} lines={async () => [['File', 'commentary.json'], ['Filters', Object.entries(item.filters ?? {}).map(([k, v]) => `${k} = ${v}`).join(', ') || 'none (all)'], ['Source', item.source ?? 'none']]} />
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
  text,
  textMarkup,
  track,
  strip,
  sectionLabel,
  setFilters: (names) => { filterOrder = names; },
  /** the label pill for a section */
  SectionPill: ({ live }) => <Pill label={sectionLabel(live.meta.id)} lines={() => sectionLines(live)} />,
  /** a filter's control with its label */
  Filter: ({ name, spec, children }) => (!filterOrder.includes(name) ? children : (
    <span className="dv-host">
      <Pill label={filterLabel(name, filterOrder)} lines={async () => [['Filter', name], ['Column', spec?.column ?? name], ['Shown as', spec?.label ?? name], ['Type', spec?.type ?? 'choice'],
        ...((spec?.options?.length ?? 0) ? [['Values', `${spec.options.length}`]] : [])]} />
      {children}
    </span>
  )),
  /** a section's commentary, the unit marked */
  Commentary: CommentaryUnit,
};
