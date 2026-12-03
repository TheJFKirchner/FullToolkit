// The fixed mount for the page frame, Src/Shell/frame.html (the dashboard's own copy of a library shell and masthead:
// edit that file, not this one; the masthead's words come from page-map.json). It puts the frame in once, adds one <section id data-label> per tab to the sections
// spot and a place for the filters just under the masthead, then runs the frame's own script, which builds the tabs or
// the menu from those sections. React fills them through portals: the dashboard-level filters, each tab's sections,
// the footer's source line, the filter chips (a masthead with a data-chips place). It fires item:layout after they
// render and follows the frame for the current tab (item:tab, or the section shown). Boxes in the frame with
// data-visual-file (the masthead's period box) are drawn with ItemHost.drawVisual on the "meta" row.
// pages: [{ id, label, bar (the page's own filters), render() (its sections) }].
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { pageMap as words, frameHtml, frameCss, frameJs, mastheadHtml, mastheadCss, navHtml, navCss } from 'virtual:page-files';
import { fillPlaces, mastheadValues } from '../Lib/places.js';
import { metaRow } from '../Lib/dates.js';
import { giveEcharts } from './Item.jsx';

// The page's files come from the page map (Tools/pagefiles.mjs): the frame (frame.html, .css, .js) and the masthead
// (masthead.html, .css). The masthead's places are filled from the map's words; an empty optional place closes up.
const visuals = import.meta.glob('../Shell/*.visual.js', { eager: true, query: '?raw', import: 'default' });
const boxes = Object.keys(visuals).map((k) => /([\w-]+)\.visual\.js$/.exec(k)?.[1]).filter(Boolean).map((n) => (n === 'masthead' ? 'period' : n));
const mast = fillPlaces(mastheadHtml, mastheadValues(words, boxes)).html.replace(/^\s*<!--[\s\S]*?-->/, '').trim();
// The nav piece (page map "nav", npm run nav): the tab links' markup and look. The page owns the tab state; the links are drawn
// into the nav's data-nav element with the piece's own classes (buttons with role=tab when its css styles tabs, else links).
const navTpl = navHtml.replace(/^\s*<!--[\s\S]*?-->/, '').trim();
const navOn = !!navTpl;
const navSide = navOn && words.nav_sits === 'side';
const navTabs = /role="tab"/.test(navCss);
const NAV_GRID = '.dash-navwrap{display:grid;grid-template-columns:220px minmax(0,1fr);align-items:start}.dash-navwrap>[data-spot="sections"]{min-width:0}@media (max-width:760px){.dash-navwrap{grid-template-columns:minmax(0,1fr)}}';
const css = [frameCss, mastheadCss, navOn ? navCss : '', navSide ? NAV_GRID : ''].filter(Boolean).join('\n');
const scripts = navOn ? [] : [frameJs].filter(Boolean);   // with a nav, the page draws the tabs: the frame's own tab script stays out
const markup = frameHtml.replace(/^\s*<!--[\s\S]*?-->/, '').trim()
  .split('{{masthead}}').join(mast).split('{{controls}}').join('<div class="dash-top"></div>').split('{{sections}}').join('').split('{{footer}}').join('').split('{{nav}}').join(navTpl);
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
/** The dashboard's title: page-map.json's. */
export const frameTitle = String(words.title ?? '').trim();
/** The shell's kind: tabs (a nav piece or the starter's own tab row) or readout; an older dashboard's own frame may say side-menu. */
export const shellKind = navOn ? 'tabs' : (/data-shell="([\w-]+)"/.exec(markup)?.[1] ?? 'tabs');
export const hasChipsPlace = /data-chips|lib-chips/.test(markup);
const pageId = (id) => `page-${id}`;
/** A tab the frame's script is not showing (tabs shells mark it data-tab-hidden; older ones hidden). */
const off = (s) => s.hidden || s.hasAttribute('data-tab-hidden');

/** props: top (filters and notices under the masthead), pages, active, onActive(id), footer, chips, meta ({ as_of,
 *  updated, as_of_date, updated_date, as_of_month }: the period box's row, Lib/dates.js metaRow), title / description (an offline report's own, typed over the frame's). */
/** The section ids the masthead's boxes name in their header (const file = "<section id>"); "meta" is the period box's. */
export const boxSections = [...new Set(Object.values(visuals).map((t) => /^\s*const\s+file\s*=\s*["']([^"']+)["']/m.exec(t)?.[1]).filter((f) => f && f !== 'meta'))];

export default function Shell({ top, pages, active, onActive, footer, chips, meta, title, description, boxRows = {} }) {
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
    const mastEl = el.querySelector('[data-spot="masthead"]');
    const sections = {};
    for (const p of pages) {
      const s = document.createElement('section');
      s.id = pageId(p.id);
      s.setAttribute('data-label', p.label);
      holder?.appendChild(s);
      sections[p.id] = s;
    }
    if (navOn) {   // the nav piece: the frame's own tab row goes; the nav sits at its {{nav}} place, else above the sections (side: a column beside them)
      for (const own of [...el.querySelectorAll('[data-nav]')].filter((n) => !n.closest('.nv'))) {
        const up = own.parentElement;
        own.remove();
        if (up && up.children.length === 0 && !up.hasAttribute('data-shell')) up.remove();
      }
      let navEl = el.querySelector('.nv');
      if (!navEl) {
        const tmp = document.createElement('div');
        tmp.innerHTML = navTpl;
        navEl = tmp.firstElementChild;
        const controls = el.querySelector('[data-spot="controls"]');
        if (navSide && holder) {
          const wrap = document.createElement('div');
          wrap.className = 'dash-navwrap';
          holder.before(wrap);
          wrap.append(navEl, holder);
        } else (controls ?? holder)?.before(navEl);
      } else if (navSide) el.querySelector('[data-shell]')?.setAttribute('data-nav-sits', 'side');
    }
    let place = el.querySelector('.dash-top');   // the frame's {{controls}} place; a frame without one gets it under the masthead
    if (!place) {
      place = document.createElement('div');
      place.className = 'dash-top';
      if (mastEl) mastEl.after(place);
      else el.querySelector('[data-shell]')?.prepend(place);
    }
    const chipsEl = el.querySelector('[data-chips], .lib-chips');   // the masthead's own chips place: the page draws its chips there
    if (chipsEl) chipsEl.textContent = '';
    if (title) el.querySelectorAll('[data-spot="title"]').forEach((t) => { t.textContent = title; });
    if (description !== undefined && description !== null) el.querySelectorAll('[data-spot="description"]').forEach((t) => { t.textContent = description; });
    document.title = decode(el.querySelector('[data-spot="title"]')?.innerHTML ?? '') || frameTitle || document.title;
    // the frame's script: tabs and menus redraw through ItemHost.resize (older shells call window.itemRedraw)
    const H = window.ItemHost;
    if (H?.resize) window.itemRedraw = () => H.resize();
    for (const js of scripts) {
      try { new Function(js)(); } catch (e) { console.warn(`the frame's script (frame.js) failed: ${e.message}`); }   // eslint-disable-line no-new-func
    }
    let navItems = [];
    if (navOn) {
      const list = el.querySelector('.nv [data-nav]');
      navItems = pages.map((p) => {
        const a = document.createElement(navTabs ? 'button' : 'a');
        a.textContent = p.label;
        if (navTabs) { a.type = 'button'; a.setAttribute('role', 'tab'); a.setAttribute('aria-controls', pageId(p.id)); } else a.href = `#tab=${encodeURIComponent(p.id)}`;
        a.addEventListener('click', (e) => { e.preventDefault(); latest.current.onActive?.(p.id); });
        list?.appendChild(a);
        sections[p.id].setAttribute('aria-label', p.label);
        return a;
      });
      list?.addEventListener('keydown', (e) => {
        const i = navItems.indexOf(document.activeElement), last = navItems.length - 1;
        if (i < 0) return;
        const j = { ArrowRight: i === last ? 0 : i + 1, ArrowDown: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, ArrowUp: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
        if (j === undefined) return;
        e.preventDefault();
        navItems[j].focus();
        latest.current.onActive?.(pages[j].id);
      });
    }
    el.__navItems = navItems;
    const visible = () => pages.find((p) => !off(sections[p.id]))?.id ?? pages[0]?.id;
    const follow = () => {
      const id = visible();
      setShown((s) => (pages.every((p) => !off(sections[p.id])) ? new Set(pages.map((p) => p.id)) : s.has(id) ? s : new Set([...s, id])));
      latest.current.onActive?.(id);
    };
    const mo = new MutationObserver(follow);
    if (!navOn) for (const s of Object.values(sections)) mo.observe(s, { attributes: true, attributeFilter: ['hidden', 'data-tab-hidden'] });
    const onTab = (e) => { if (e.detail?.id) follow(); };
    if (!navOn) window.addEventListener('item:tab', onTab);
    const all = () => setShown(new Set(pages.map((p) => p.id)));   // print has every page
    window.addEventListener('beforeprint', all);
    setParts({ top: place, sections, footer: el.querySelector('[data-spot="footer"]'), chips: chipsEl });
    if (!navOn && active && sections[active] && off(sections[active])) (document.getElementById(`${pageId(active)}-tab`) ?? el.querySelector(`[aria-controls="${pageId(active)}"]`))?.click();
    if (!navOn) follow();
    return () => { mo.disconnect(); window.removeEventListener('item:tab', onTab); window.removeEventListener('beforeprint', all); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {   // with a nav: the page shows the current tab's sections and marks its link
    if (!navOn || !parts || !active) return;
    pages.forEach((p, i) => {
      const on = p.id === active;
      parts.sections[p.id].toggleAttribute('data-tab-hidden', !on);
      const a = host.current.__navItems?.[i];
      if (!a) return;
      if (navTabs) { a.setAttribute('aria-selected', String(on)); a.tabIndex = on ? 0 : -1; } else if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    setShown((s) => (s.has(active) ? s : new Set([...s, active])));
  }, [parts, active, key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {   // the address or the page asks for a tab: the frame's own tab button shows it
    if (navOn || !parts || !active || !parts.sections[active] || !off(parts.sections[active])) return;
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
        console.warn(`the masthead names Src/Shell/${box.getAttribute('data-visual-file')} for a box; it is not there`);
        continue;
      }
      box.setAttribute('data-visual', '');
      const file = H.header ? H.header(text).file : 'meta';
      if (file !== 'meta') {   // a section's rows, filtered like the section; drawn again when they change
        if (!Array.isArray(boxRows[file])) continue;
        giveEcharts(H);   // sets the host's ECharts
        const pre = H.run(text, { [file]: boxRows[file] });
        const kind = pre.error ? 'fail' : H.core.kindOf(pre.out);
        box.classList.toggle('chart', kind === 'option' || kind === 'draw');   // as a section's box: a chart gets its room
        H.drawVisual(box, text, { [file]: boxRows[file] });
      } else H.drawVisual(box, text, { meta: [meta ?? metaRow(null, null)] });
    }
  }, [parts, meta?.as_of, meta?.updated, boxRows]); // eslint-disable-line react-hooks/exhaustive-deps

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
