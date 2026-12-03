// The starter's own frame: a tab row under the masthead. Edit freely.
/* Tabs: one tab per shown section (the section's data-label, else its first heading); one section shown at a time
   (the others carry data-tab-hidden; [hidden] stays a control's, and a section hidden so gets no tab). Arrow keys, Home and
   End move between tabs; a #section-id in the address opens that tab. Rebuilt on item:layout (a section shown, hidden or
   added); a tab change fires item:tab ({ id }) from the shell and calls ItemHost.resize(). A host only fills the sections place; the nav element stays empty and is built here. */
(function () {
  function resize() { if (window.ItemHost && window.ItemHost.resize) window.ItemHost.resize(); else if (window.itemRedraw) window.itemRedraw(); }
  Array.prototype.forEach.call(document.querySelectorAll('[data-shell="tabs"]:not([data-ready])'), function (shell, n) {
    shell.setAttribute('data-ready', '');
    var holder = shell.querySelector('[data-spot="sections"]'), list = shell.querySelector('[data-nav]');
    if (!holder || !list) return;
    var secs = [], tabs = [], current = null;
    function fromHash() { var k = -1; secs.forEach(function (s, i) { if ('#' + s.id === location.hash) k = i; }); return k; }
    function show(i, focus) {
      if (!secs.length) return;
      tabs.forEach(function (t, j) { var on = i === j; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on) secs[j].removeAttribute('data-tab-hidden'); else secs[j].setAttribute('data-tab-hidden', ''); });
      if (focus) tabs[i].focus();
      if (secs[i].id !== current) {
        current = secs[i].id;
        resize();
        shell.dispatchEvent(new CustomEvent('item:tab', { bubbles: true, detail: { id: current } }));
      }
    }
    function build() {
      Array.prototype.forEach.call(holder.children, function (el) { if (el.tagName === 'SECTION' && el.hidden) el.removeAttribute('data-tab-hidden'); });
      secs = Array.prototype.filter.call(holder.children, function (el) { return el.tagName === 'SECTION' && !el.hidden; });
      list.textContent = '';
      tabs = secs.map(function (s, i) {
        if (!s.id) s.id = 'section-' + (n + 1) + '-' + (i + 1);
        var h = s.querySelector('h2, h3'), t = document.createElement('button');
        t.type = 'button'; t.id = s.id + '-tab';
        t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', s.id);
        t.textContent = s.getAttribute('data-label') || (h ? h.textContent : 'Section ' + (i + 1));
        s.setAttribute('role', 'tabpanel'); s.setAttribute('aria-labelledby', t.id); s.tabIndex = 0;
        t.addEventListener('click', function () { show(i, false); });
        list.appendChild(t);
        return t;
      });
      var k = -1;
      secs.forEach(function (s, i) { if (s.id === current) k = i; });
      show(k >= 0 ? k : Math.max(0, fromHash()), false);
    }
    list.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement), last = tabs.length - 1;
      if (i < 0) return;
      var j = e.key === 'ArrowRight' ? (i === last ? 0 : i + 1) : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
      if (j < 0) return;
      e.preventDefault(); show(j, true);
    });
    window.addEventListener('hashchange', function () { var k = fromHash(); if (k >= 0) show(k, false); });
    document.addEventListener('item:layout', build);
    build();
  });
})();
