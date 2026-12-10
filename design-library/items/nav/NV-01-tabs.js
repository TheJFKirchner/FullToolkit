// NV-01 tabs, copied from the design library. Edit freely.
// Use for a row of tabs across the top of the content, under the masthead and controls, each tab showing its own sections and hiding the rest.
// sits: top
// sample: {"tabs":[{"label":"Overview","sections":["s1","s3"]},{"label":"Detail","sections":["s2"]},{"label":"Notes","sections":["s4"]}],"sections":"<section class=\"lib-panel\" id=\"s1\"><h2>Measure A by period</h2><p class=\"cap\">One line saying what this section shows.</p></section>\n<section class=\"lib-panel\" id=\"s2\"><h2>Measure B by group</h2><p class=\"cap\">One line saying what this section shows.</p></section>\n<section class=\"lib-panel\" id=\"s3\"><h2>Measure A by group</h2><p class=\"cap\">One line saying what this section shows.</p></section>\n<section class=\"lib-panel\" id=\"s4\"><h2>Measure C by band</h2><p class=\"cap\">One line saying what this section shows.</p></section>"}
/* Tabs: the page hands over its tabs as data: window.__tabs = [ { "label": "Overview", "sections": ["s1", "s3"] }, ... ] (set before this script runs).
   One tab per entry; choosing one shows that entry's sections and hides the sections of the others (the data-tab-hidden attribute, by id; a section
   in no entry is never touched). The current one is marked (role tab, aria-selected); arrow keys, Home and End move between them; the choice is kept in the
   address as #tab=<label slug>. After a switch it fires item:tab ({ id, label }) and item:layout from the nav's root and calls ItemHost.resize(); before
   printing every section shows. The list is rebuilt on item:layout (the current one is marked again), so a page may change window.__tabs and fire item:layout. */
export const html = `
<div class="nv" data-nav-kind="tabs">
<div class="nv-list" role="tablist" aria-label="Sections" data-nav></div>
</div>
`;

export const css = `
.nv[data-nav-kind="tabs"] { position: sticky; top: 0; z-index: 3; background: var(--paper); border-bottom: 1px solid var(--rule); font-family: var(--body-font); }
.nv[data-nav-kind="tabs"] .nv-list { display: flex; gap: 4px; padding: 0 24px; overflow-x: auto; }
.nv[data-nav-kind="tabs"] [role="tab"] { flex: none; min-height: 48px; margin-bottom: -1px; padding: 12px 16px 9px; font: inherit; font-size: 15px; font-weight: 600; white-space: nowrap; color: var(--muted); background: transparent; border: 0; border-bottom: 3px solid transparent; cursor: pointer; transition: color .12s, background .12s; }
.nv[data-nav-kind="tabs"] [role="tab"]:hover { color: var(--navy); background: var(--tint); }
.nv[data-nav-kind="tabs"] [role="tab"][aria-selected="true"] { color: var(--navy); border-bottom-color: var(--blue); }
.nv[data-nav-kind="tabs"] [role="tab"]:focus-visible { outline: 3px solid var(--ink); outline-offset: -3px; }
@media (max-width: 640px) {
  .nv[data-nav-kind="tabs"] .nv-list { padding: 0 8px; }
  .nv[data-nav-kind="tabs"] [role="tab"] { padding: 12px 12px 9px; font-size: 14px; }
}
@media print { .nv[data-nav-kind="tabs"] { display: none; } }
[data-tab-hidden] { display: none !important; }
@media print { [data-tab-hidden] { display: block !important; } }
`;

(function () {
  function resize() { if (window.ItemHost && window.ItemHost.resize) window.ItemHost.resize(); else if (window.itemRedraw) window.itemRedraw(); }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function tabsOf() { return Array.isArray(window.__tabs) ? window.__tabs.filter(function (t) { return t && t.label; }) : []; }
  Array.prototype.forEach.call(document.querySelectorAll('[data-nav-kind="tabs"]:not([data-ready])'), function (root, n) {
    root.setAttribute('data-ready', '');
    var list = root.querySelector('[data-nav]');
    if (!list) return;
    var tabs = [], links = [], current = null, mine = [], firing = false;
    function fromHash() {
      var m = /^#tab=(.+)$/.exec(location.hash), want = '', k = -1;
      if (!m) return -1;
      try { want = decodeURIComponent(m[1]); } catch (e) { want = m[1]; }
      tabs.forEach(function (t, i) { if (slug(t.label) === want) k = i; });
      return k;
    }
    /* show the chosen entry's sections, hide the others' (the ones this nav hid before are the only ones it shows again) */
    function apply(i) {
      var keep = {}, before = mine;
      (tabs[i].sections || []).forEach(function (id) { keep[id] = true; });
      mine = [];
      tabs.forEach(function (t) {
        (t.sections || []).forEach(function (id) {
          var el = document.getElementById(id);
          if (!el) return;
          if (keep[id]) { if (before.indexOf(el) >= 0) el.removeAttribute('data-tab-hidden'); }
          else { el.setAttribute('data-tab-hidden', ''); if (mine.indexOf(el) < 0) mine.push(el); }
        });
      });
    }
    function mark(i) {
      links.forEach(function (a, j) {
        var on = i === j;
        a.setAttribute('aria-selected', String(on)); a.tabIndex = on ? 0 : -1;
      });
      if (list.scrollWidth > list.clientWidth + 2) {   /* a narrow row: keep the current one in view */
        var a = links[i], l = a.offsetLeft - list.offsetLeft;
        if (l < list.scrollLeft || l + a.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = Math.max(0, l - 12);
      }
    }
    function show(i, focus, user) {
      if (!tabs.length) return;
      var label = tabs[i].label, changed = label !== current;
      mark(i); apply(i);
      if (focus) links[i].focus();
      if (user) { try { history.replaceState(null, '', '#tab=' + slug(label)); } catch (e) { location.hash = 'tab=' + slug(label); } }
      if (changed) {
        current = label;
        resize();
        firing = true;
        root.dispatchEvent(new CustomEvent('item:tab', { bubbles: true, detail: { id: slug(label), label: label } }));
        root.dispatchEvent(new CustomEvent('item:layout', { bubbles: true }));
        firing = false;
      }
    }
    function build() {
      tabs = tabsOf();
      list.textContent = '';
      links = tabs.map(function (t, i) {
        var a = document.createElement('button');
        a.type = 'button'; a.id = 'nav-' + (n + 1) + '-tab-' + (i + 1);
        a.setAttribute('role', 'tab'); a.setAttribute('aria-controls', (t.sections || []).join(' '));
        a.textContent = t.label;
        a.addEventListener('click', function (e) { e.preventDefault(); show(i, false, true); });
        list.appendChild(a);
        return a;
      });
      /* a rebuild made fresh links: mark the current one again */
      var k = -1;
      tabs.forEach(function (t, i) { if (t.label === current) k = i; });
      if (k < 0) k = Math.max(0, fromHash());
      show(k, false, false);
    }
    list.addEventListener('keydown', function (e) {
      var i = links.indexOf(document.activeElement), last = links.length - 1;
      if (i < 0) return;
      var j = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? (i === last ? 0 : i + 1) : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? (i === 0 ? last : i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
      if (j < 0) return;
      e.preventDefault(); show(j, true, true);
    });
    window.addEventListener('hashchange', function () { var k = fromHash(); if (k >= 0) show(k, false, false); });
    document.addEventListener('item:layout', function () { if (!firing) build(); });
    window.addEventListener('beforeprint', function () { mine.forEach(function (el) { el.removeAttribute('data-tab-hidden'); }); });
    window.addEventListener('afterprint', function () { mine.forEach(function (el) { el.setAttribute('data-tab-hidden', ''); }); });
    build();
  });
})();
