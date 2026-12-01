// The fixed mount for the page frame, Src/Shell/frame.html (the dashboard's own copy of a library shell and masthead:
// edit that file, not this one). It puts the frame in once, adds one <section id data-label> per tab to the sections
// spot and a place for the filters just under the masthead, then runs the frame's own script, which builds the tabs or
// the menu from those sections. React fills them through portals: the dashboard-level filters, each tab's sections,
// the footer's source line, the filter chips (a masthead with a data-chips place). It fires item:layout after they
// render and follows the frame for the current tab (item:tab, or the section shown). Boxes in the frame with
// data-visual-file (the masthead's period box) are drawn with ItemHost.drawVisual on the "meta" row.
// pages: [{ id, label, bar (the page's own filters), render() (its sections) }].
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import frameHtml from '../Shell/frame.html?raw';
import { metaRow } from '../Lib/dates.js';

const visuals = import.meta.glob('../Shell/*.visual.js', { eager: true, query: '?raw', import: 'default' });
const STYLE = /<style\b[^>]*>([\s\S]*?)<\/style>/g;
const SCRIPT = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
const css = [...frameHtml.matchAll(STYLE)].map((m) => m[1]).join('\n');
const scripts = [...frameHtml.matchAll(SCRIPT)].map((m) => m[1]);
const markup = frameHtml.replace(/^\s*<!--[\s\S]*?-->/, '').replace(STYLE, '').replace(SCRIPT, '').trim();
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
/** The title typed in the frame's title spot. */
export const frameTitle = decode(/<(\w+)[^>]*\bdata-spot="title"[^>]*>([\s\S]*?)<\/\1>/.exec(markup)?.[2] ?? '');
/** The shell's kind (tabs, readout, side-menu). */
export const shellKind = /data-shell="([\w-]+)"/.exec(markup)?.[1] ?? 'tabs';
export const hasChipsPlace = /data-chips/.test(markup);
const pageId = (id) => `page-${id}`;
/** A tab the frame's script is not showing (tabs shells mark it data-tab-hidden; older ones hidden). */
const off = (s) => s.hidden || s.hasAttribute('data-tab-hidden');

/** props: top (filters and notices under the masthead), pages, active, onActive(id), footer, chips, meta ({ as_of,
 *  updated, as_of_date, updated_date, as_of_month }: the period box's row, Lib/dates.js metaRow), title / description (an offline report's own, typed over the frame's). */
export default function Shell({ top, pages, active, onActive, footer, chips, meta, title, description }) {
  const host = useRef(null);
  const [parts, setParts] = useState(null);   // { top, sections: {id: el}, footer, chips }
  const [shown, setShown] = useState(() => new Set([active]));
  const latest = useRef({ onActive });
  latest.current = { onActive };
  const key = pages.map((p) => `${p.id}:${p.label}`).join('|');

  useLayoutEffect(() => {   // once: the frame, the sections, the place for the filters, then the frame's script
    const el = host.current;
    if (!el || el.dataset.ready) return undefined;
    el.dataset.ready = '1';
    if (!document.getElementById('frame-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'frame-css', textContent: css }));
    el.innerHTML = markup;
    const holder = el.querySelector('[data-spot="sections"]');
    const mast = el.querySelector('[data-spot="masthead"]');
    const sections = {};
    for (const p of pages) {
      const s = document.createElement('section');
      s.id = pageId(p.id);
      s.setAttribute('data-label', p.label);
      holder?.appendChild(s);
      sections[p.id] = s;
    }
    const place = document.createElement('div');
    place.className = 'dash-top';
    if (mast) mast.after(place);
    else el.querySelector('[data-shell]')?.prepend(place);
    if (title) el.querySelectorAll('[data-spot="title"]').forEach((t) => { t.textContent = title; });
    if (description !== undefined && description !== null) el.querySelectorAll('[data-spot="description"]').forEach((t) => { t.textContent = description; });
    document.title = decode(el.querySelector('[data-spot="title"]')?.innerHTML ?? '') || frameTitle || document.title;
    // the frame's script: tabs and menus redraw through ItemHost.resize (older shells call window.itemRedraw)
    const H = window.ItemHost;
    if (H?.resize) window.itemRedraw = () => H.resize();
    for (const js of scripts) {
      try { new Function(js)(); } catch (e) { console.warn(`Src/Shell/frame.html: its script failed: ${e.message}`); }   // eslint-disable-line no-new-func
    }
    const visible = () => pages.find((p) => !off(sections[p.id]))?.id ?? pages[0]?.id;
    const follow = () => {
      const id = visible();
      setShown((s) => (pages.every((p) => !off(sections[p.id])) ? new Set(pages.map((p) => p.id)) : s.has(id) ? s : new Set([...s, id])));
      latest.current.onActive?.(id);
    };
    const mo = new MutationObserver(follow);
    for (const s of Object.values(sections)) mo.observe(s, { attributes: true, attributeFilter: ['hidden', 'data-tab-hidden'] });
    const onTab = (e) => { if (e.detail?.id) follow(); };
    window.addEventListener('item:tab', onTab);
    const all = () => setShown(new Set(pages.map((p) => p.id)));   // print has every page
    window.addEventListener('beforeprint', all);
    setParts({ top: place, sections, footer: el.querySelector('[data-spot="footer"]'), chips: el.querySelector('[data-chips]') });
    if (active && sections[active] && off(sections[active])) (document.getElementById(`${pageId(active)}-tab`) ?? el.querySelector(`[aria-controls="${pageId(active)}"]`))?.click();
    follow();
    return () => { mo.disconnect(); window.removeEventListener('item:tab', onTab); window.removeEventListener('beforeprint', all); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {   // the address or the page asks for a tab: the frame's own tab button shows it
    if (!parts || !active || !parts.sections[active] || !off(parts.sections[active])) return;
    const id = pageId(active);
    const tab = document.getElementById(`${id}-tab`) ?? document.querySelector(`[aria-controls="${id}"]`);
    if (tab) tab.click();
  }, [parts, active]);

  useEffect(() => {   // after the sections render: the frame's script rebuilds its tabs or menu
    if (!parts) return;
    host.current?.querySelector('[data-spot="sections"]')?.dispatchEvent(new CustomEvent('item:layout', { bubbles: true }));
  }, [parts, shown]);

  useEffect(() => {   // the frame's boxes (the period box): drawn on the meta row
    const H = window.ItemHost;
    if (!parts || !H?.drawVisual) return;
    for (const box of host.current.querySelectorAll('[data-visual-file]')) {
      const text = visuals[`../Shell/${box.getAttribute('data-visual-file')}`];
      if (typeof text !== 'string') {
        console.warn(`Src/Shell/frame.html: no Src/Shell/${box.getAttribute('data-visual-file')} for its box`);
        continue;
      }
      box.setAttribute('data-visual', '');
      H.drawVisual(box, text, { meta: [meta ?? metaRow(null, null)] });
    }
  }, [parts, meta?.as_of, meta?.updated]); // eslint-disable-line react-hooks/exhaustive-deps

  const many = pages.length > 1 && shellKind !== 'tabs';
  return (
    <div className="shell" ref={host}>
      {parts && createPortal(top, parts.top)}
      {parts && pages.map((p) => createPortal(
        shown.has(p.id) ? <div className="page-body">{many && <h2 className="sh-group-head">{p.label}</h2>}{p.bar}{p.render()}</div> : null,
        parts.sections[p.id],
        p.id,
      ))}
      {parts?.footer && createPortal(footer, parts.footer)}
      {parts?.chips && chips && createPortal(chips, parts.chips)}
    </div>
  );
}
