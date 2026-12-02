// SH-02 side-menu, copied from the design library. Edit freely.
/* Side menu: one link per shown section (the section's data-label, else its first heading), the section in view marked,
   a click scrolls to it. Rebuilt on item:layout (a section shown, hidden or added); the marked section changing fires
   item:tab ({ id }) from the shell. A host only fills the sections place; the nav element stays empty and is built here. Works whether the page or a box scrolls. */
(function () {
  var smooth = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  Array.prototype.forEach.call(document.querySelectorAll('[data-shell="side-menu"]:not([data-ready])'), function (shell, n) {
    shell.setAttribute('data-ready', '');
    var nav = shell.querySelector('[data-nav]'), holder = shell.querySelector('[data-spot="sections"]');
    if (!nav || !holder) return;
    var aside = nav.closest('aside') || nav;
    var secs = [], links = [], lockUntil = 0, scroller = null, current = null;
    function build() {
      secs = Array.prototype.filter.call(holder.children, function (el) { return el.tagName === 'SECTION' && !el.hidden; });
      nav.textContent = '';
      var title = nav.getAttribute('data-nav-title');
      if (title) { var lab = document.createElement('div'); lab.className = 'sh-navlab'; lab.textContent = title; nav.appendChild(lab); }
      links = secs.map(function (s, i) {
        if (!s.id) s.id = 'section-' + (n + 1) + '-' + (i + 1);
        var h = s.querySelector('h2, h3'), a = document.createElement('a');
        a.href = '#' + s.id;
        a.textContent = s.getAttribute('data-label') || (h ? h.textContent : 'Section ' + (i + 1));
        a.addEventListener('click', function (e) {
          e.preventDefault();
          mark(i); lockUntil = Date.now() + 900;
          s.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
          var target = h || s;
          if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
        });
        nav.appendChild(a);
        return a;
      });
      /* a rebuild (the page fires item:layout after item:tab) made fresh links: mark the current one again */
      var at = secs.findIndex(function (s) { return s.id === current; });
      if (at >= 0) mark(at);
    }
    function mark(i) {
      if (!links[i]) return;
      links.forEach(function (a, j) { if (i === j) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
      if (nav.scrollWidth > nav.clientWidth + 2) {   /* the narrow strip: keep the marked link in view */
        var a = links[i], l = a.offsetLeft - nav.offsetLeft;
        if (l < nav.scrollLeft || l + a.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = l - 12;
      }
      if (secs[i].id !== current) { current = secs[i].id; shell.dispatchEvent(new CustomEvent('item:tab', { bubbles: true, detail: { id: current } })); }
    }
    function findScroller() {
      for (var p = shell; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
        var o = getComputedStyle(p).overflowY;
        if (o === 'auto' || o === 'scroll') return p;
      }
      return null;
    }
    function update() {
      if (Date.now() < lockUntil || !secs.length) return;
      var el = scroller || document.documentElement;
      var top = scroller ? scroller.getBoundingClientRect().top : 0;
      var strip = getComputedStyle(aside).position === 'sticky' ? aside.offsetHeight : 0;
      var line = top + strip + Math.min(160, el.clientHeight * 0.3), cur = 0;
      secs.forEach(function (s, i) { if (s.getBoundingClientRect().top <= line) cur = i; });
      if (el.scrollHeight > el.clientHeight + 4 && el.scrollTop + el.clientHeight >= el.scrollHeight - 4) cur = secs.length - 1;
      mark(cur);
    }
    function listen() {
      var next = findScroller();
      if (next === scroller && listen.done) return update();
      (scroller || window).removeEventListener('scroll', update);
      scroller = next; listen.done = true;
      (scroller || window).addEventListener('scroll', update, { passive: true });
      update();
    }
    build(); listen();
    document.addEventListener('item:layout', function () { build(); listen(); });
    window.addEventListener('resize', listen);
  });
})();
