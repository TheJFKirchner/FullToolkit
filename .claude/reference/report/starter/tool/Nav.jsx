// The page's tabs, as the map's "nav" says: "tabs" (the default), a row across the top; "rail", a rail of links down the left
// (the design library's NV-02 rail, built in here), folding to a scrolling row on a narrow screen. Both keep the tab in the
// address (#tab=<id>); in the rail, arrow keys, Home and End move between them. A one-page map has neither. Never edited per output.
import { useRef } from "react";

export function navKind(map) {
  return map && map.nav === "rail" ? "rail" : "tabs";
}

export function Nav({ kind, tabs, tab, onPick }) {
  const list = useRef(null);
  const keys = (e) => {
    const i = tabs.findIndex((t) => t.id === tab), last = tabs.length - 1;
    const j = (e.key === "ArrowRight" || e.key === "ArrowDown") ? (i === last ? 0 : i + 1) : (e.key === "ArrowLeft" || e.key === "ArrowUp") ? (i <= 0 ? last : i - 1)
      : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (j < 0) return;
    e.preventDefault();
    onPick(tabs[j].id);
    requestAnimationFrame(() => { const el = list.current && list.current.querySelector(`[data-tab="${tabs[j].id}"]`); if (el) el.focus(); });
  };
  if (kind === "rail") {
    return (
      <nav className="nv" data-nav-kind="rail" aria-label="Sections">
        <div className="nv-list" ref={list} onKeyDown={keys}>
          {tabs.map((t) => (
            <a key={t.id} href={`#tab=${encodeURIComponent(t.id)}`} data-tab={t.id} aria-current={t.id === tab ? "page" : undefined}
              onClick={(e) => { e.preventDefault(); onPick(t.id); }}>{t.label || t.id}</a>
          ))}
        </div>
      </nav>
    );
  }
  return (
    <nav className="tab-bar">
      <div className="page-col tab-list" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === tab} data-tab={t.id} onClick={() => onPick(t.id)}>{t.label || t.id}</button>
        ))}
      </div>
    </nav>
  );
}
