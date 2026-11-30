// The page skeleton: the dashboard's copy of a library shell (Src/Shell/shell.jsx, npm run shell -- <SH id>). The
// copy holds the shell's CSS; this file draws its markup (the same elements, classes, spots and ARIA as the library
// item) and drives its navigation from React state instead of the item's own script:
//   tabs (SH-03)       one page at a time under a row of tabs; arrow keys, Home and End move between tabs; a page is
//                      drawn the first time it is shown (every page before printing, so print has them all)
//   readout (SH-01)    every page, one after the other, in one scrolling column
//   side-menu (SH-02)  every page in one scroll, a link per section down the left (grouped by page) that marks the
//                      section in view and scrolls to it; a scrolling strip at the top on narrow screens
// pages: [{ id, label, bar (the page's own filters), sections: [{ id, title }], render() (its sections) }].
import { Fragment, useEffect, useRef, useState } from 'react';
import * as copy from '../Shell/shell.jsx';

const KINDS = ['tabs', 'readout', 'side-menu'];
export const shellKind = KINDS.includes(copy.kind) ? copy.kind : 'tabs';

function Tabs({ masthead, top, pages, active, onSelect, footer }) {
  const [shown, setShown] = useState(() => new Set([active]));
  const list = useRef(null);
  useEffect(() => setShown((s) => (s.has(active) ? s : new Set([...s, active]))), [active]);
  useEffect(() => {   // print has every page (the shell's print CSS shows them all)
    const all = () => setShown(new Set(pages.map((p) => p.id)));
    window.addEventListener('beforeprint', all);
    return () => window.removeEventListener('beforeprint', all);
  }, [pages]);
  const many = pages.length > 1;
  const onKey = (e) => {
    const ids = pages.map((p) => p.id);
    const i = ids.indexOf(active);
    const last = ids.length - 1;
    const j = e.key === 'ArrowRight' ? (i === last ? 0 : i + 1) : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
    if (j < 0 || i < 0) return;
    e.preventDefault();
    onSelect(ids[j]);
    requestAnimationFrame(() => list.current?.querySelector(`#tab-${ids[j]}`)?.focus());
  };
  return (
    <div className="sh" data-shell="tabs">
      <div className="sh-mast" data-spot="masthead">{masthead}</div>
      {top}
      {many && (
        <div className="sh-tabbar" data-spot="nav">
          <div className="sh-tablist" role="tablist" aria-label="Pages" ref={list} onKeyDown={onKey}>
            {pages.map((p) => (
              <button key={p.id} type="button" role="tab" id={`tab-${p.id}`} aria-controls={`page-${p.id}`} aria-selected={p.id === active}
                tabIndex={p.id === active ? 0 : -1} onClick={() => onSelect(p.id)}>{p.label}</button>
            ))}
          </div>
        </div>
      )}
      <main className="sh-main" data-spot="sections">
        {pages.map((p) => (
          <section key={p.id} id={`page-${p.id}`} data-label={p.label} hidden={p.id !== active}
            {...(many ? { role: 'tabpanel', 'aria-labelledby': `tab-${p.id}`, tabIndex: 0 } : {})}>
            {shown.has(p.id) && <div className="page-body">{p.bar}{p.render()}</div>}
          </section>
        ))}
      </main>
      <footer className="sh-foot" data-spot="footer">{footer}</footer>
    </div>
  );
}

function Groups({ pages }) {
  const many = pages.length > 1;
  return pages.map((p) => (
    <section key={p.id} id={`page-${p.id}`} className="sh-group" data-label={p.label}>
      {many && <h2 className="sh-group-head">{p.label}</h2>}
      {p.bar}
      {p.render()}
    </section>
  ));
}

function Readout({ masthead, top, pages, footer }) {
  return (
    <div className="sh" data-shell="readout">
      <div className="sh-mast" data-spot="masthead">{masthead}</div>
      <div className="sh-col sh-top">{top}</div>
      <main className="sh-main sh-col" data-spot="sections"><Groups pages={pages} /></main>
      <footer className="sh-foot sh-col" data-spot="footer">{footer}</footer>
    </div>
  );
}

function SideMenu({ masthead, top, pages, footer }) {
  const nav = useRef(null);
  const aside = useRef(null);
  const ids = pages.flatMap((p) => p.sections.map((s) => s.id));
  const [current, setCurrent] = useState(ids[0]);
  const lock = useRef(0);
  const smooth = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {   // the section in view: the last one whose top has passed a line near the top of the window
    const update = () => {
      if (Date.now() < lock.current) return;
      const el = document.documentElement;
      const strip = aside.current && getComputedStyle(aside.current).position === 'sticky' ? aside.current.offsetHeight : 0;
      const line = strip + Math.min(160, el.clientHeight * 0.3);
      let cur = ids[0];
      for (const id of ids) {
        const s = document.getElementById(id);
        if (s && s.getBoundingClientRect().top <= line) cur = id;
      }
      if (el.scrollHeight > el.clientHeight + 4 && el.scrollTop + el.clientHeight >= el.scrollHeight - 4) cur = ids.at(-1);
      setCurrent(cur);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [ids.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {   // the narrow strip: keep the marked link in view
    const n = nav.current;
    const a = n?.querySelector('a[aria-current]');
    if (!n || !a || n.scrollWidth <= n.clientWidth + 2) return;
    const l = a.offsetLeft - n.offsetLeft;
    if (l < n.scrollLeft || l + a.offsetWidth > n.scrollLeft + n.clientWidth) n.scrollLeft = l - 12;
  }, [current]);

  const go = (e, id) => {
    e.preventDefault();
    setCurrent(id);
    lock.current = Date.now() + 900;
    const s = document.getElementById(id);
    if (!s) return;
    s.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    const h = s.querySelector('h2, h3') ?? s;
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
  };

  return (
    <div className="sh" data-shell="side-menu">
      <div className="sh-mast" data-spot="masthead">{masthead}</div>
      <div className="sh-body">
        <aside className="sh-aside" ref={aside}>
          <nav className="lib-rail sh-nav" data-spot="nav" aria-label="Sections" ref={nav}>
            {pages.map((p) => (
              <Fragment key={p.id}>
                <div className="sh-navlab">{pages.length > 1 ? p.label : 'On this page'}</div>
                {p.sections.map((s) => (
                  <a key={s.id} href={`#${s.id}`} aria-current={current === s.id ? 'location' : undefined} onClick={(e) => go(e, s.id)}>{s.title}</a>
                ))}
              </Fragment>
            ))}
          </nav>
        </aside>
        <div className="sh-page">
          {top}
          <main className="sh-main" data-spot="sections"><Groups pages={pages} /></main>
          <footer className="sh-foot" data-spot="footer">{footer}</footer>
        </div>
      </div>
    </div>
  );
}

/** props: masthead, top (filters and notices under the masthead), pages, active, onSelect, footer (its parts). */
export default function Shell(props) {
  const Kind = { tabs: Tabs, readout: Readout, 'side-menu': SideMenu }[shellKind];
  return (
    <div data-item={copy.use} className="shell">
      <style href={`shell-${copy.use}`} precedence="default">{copy.css}</style>
      <Kind {...props} />
    </div>
  );
}
