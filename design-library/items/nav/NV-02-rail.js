// NV-02 rail, copied from the design library. Edit freely.
// Use for the same list of tabs as a rail of links down the left side, the current one filled, folding to a scrolling row on a narrow screen.
// sits: side
// sample: {"tabs":[{"label":"Overview","sections":["s1","s3"]},{"label":"Detail","sections":["s2"]},{"label":"Notes","sections":["s4"]}],"sections":"<section class=\"lib-panel\" id=\"s1\"><h2>Measure A by period</h2><p class=\"cap\">One line saying what this section shows.</p></section>\n<section class=\"lib-panel\" id=\"s2\"><h2>Measure B by group</h2><p class=\"cap\">One line saying what this section shows.</p></section>\n<section class=\"lib-panel\" id=\"s3\"><h2>Measure A by group</h2><p class=\"cap\">One line saying what this section shows.</p></section>\n<section class=\"lib-panel\" id=\"s4\"><h2>Measure C by band</h2><p class=\"cap\">One line saying what this section shows.</p></section>"}
/* Rail: the page hands over its tabs as data: window.__tabs = [ { "label": "Overview", "sections": ["s1", "s3"] }, ... ] (set before this script runs).
   One link per entry; choosing one shows that entry's sections and hides the sections of the others (the data-tab-hidden attribute, by id; a section
   in no entry is never touched). The current one is marked (aria-current="page"); arrow keys, Home and End move between them; the choice is kept in the
   address as #tab=<label slug>. After a switch it fires item:tab ({ id, label }) and item:layout from the nav's root and calls ItemHost.resize(); before
   printing every section shows. The list is rebuilt on item:layout (the current one is marked again), so a page may change window.__tabs and fire item:layout. */
export const html = `
<nav class="nv" data-nav-kind="rail" aria-label="Sections">
<div class="nv-list" data-nav></div>
</nav>
`;

export const css = `
.nv[data-nav-kind="rail"] { position: sticky; top: 0; box-sizing: border-box; max-height: 100vh; overflow-y: auto; background: var(--menu); color: var(--on-menu); border-right: 1px solid var(--rule); font-family: var(--body-font); }
.nv[data-nav-kind="rail"] .nv-list { display: flex; flex-direction: column; gap: 4px; padding: 24px 12px; }
.nv[data-nav-kind="rail"] a { box-sizing: border-box; display: flex; align-items: center; flex: none; min-height: 44px; padding: 0 12px; border-radius: var(--radius); font-size: 15px; font-weight: 600; line-height: 1.25; text-decoration: none; color: var(--on-menu); transition: background .15s, padding-left .15s; }
.nv[data-nav-kind="rail"] a:not([aria-current]):hover { background: var(--tint); color: var(--navy); padding-left: 20px; }
.nv[data-nav-kind="rail"] a[aria-current="page"] { background: var(--on-menu); color: var(--menu); }
.nv[data-nav-kind="rail"] a:focus-visible { outline: 3px solid var(--on-menu); outline-offset: 2px; }
/* narrow screen: the rail folds to one scrolling row across the top */
@media (max-width: 760px) {
  .nv[data-nav-kind="rail"] { z-index: 3; max-height: none; overflow-y: visible; border-right: 0; border-bottom: 1px solid var(--rule); }
  .nv[data-nav-kind="rail"] .nv-list { flex-direction: row; gap: 6px; padding: 8px 12px; overflow-x: auto; }
  .nv[data-nav-kind="rail"] a { padding: 0 14px; white-space: nowrap; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--on-menu) 35%, var(--menu)); }
  .nv[data-nav-kind="rail"] a:not([aria-current]):hover { padding-left: 14px; }
  .nv[data-nav-kind="rail"] a[aria-current="page"] { box-shadow: none; }
}
@media print { .nv[data-nav-kind="rail"] { display: none; } }
[data-tab-hidden] { display: none !important; }
@media print { [data-tab-hidden] { display: block !important; } }
`;

(function () {
  function resize() { if (window.ItemHost && window.ItemHost.resize) window.ItemHost.resize(); else if (window.itemRedraw) window.itemRedraw(); }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function tabsOf() { return Array.isArray(window.__tabs) ? window.__tabs.filter(function (t) { return t && t.label; }) : []; }
  Array.prototype.forEach.call(document.querySelectorAll('[data-nav-kind="rail"]:not([data-ready])'), function (root, n) {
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
        if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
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
        var a = document.createElement('a');
        a.href = '#tab=' + slug(t.label);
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
