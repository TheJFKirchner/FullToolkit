// CL-10 show-hide, copied from the design library. Edit freely.
/* Show or hide: a button with aria-expanded. A press flips open and closed, sends item:change from the button ("open" or "closed"),
   then shows settings.shows when open and hides them when closed. start is "closed" (when absent) or "open". The button reads Show or Hide before its
   label. Before printing every target is shown; afterwards the state comes back. Any number per page. */
(function () {
  /* settings: the page map line's settings, written by the host in each instance as script[data-settings]:
     { options: { "<option label>": ["<target id>", ...] }, shows: [...], start: "...", rows: [...], label: "..." } (only the keys that line has). */
  function settingsOf(root) {
    var s = root.querySelector('script[data-settings]'), v = {};
    try { v = JSON.parse(s ? s.textContent : '{}') || {}; } catch (e) { v = {}; }
    return v;
  }
  function optionsOf(root) { return root.hasAttribute('data-options') ? root : root.querySelector('[data-options]'); }
  function uid(p) { uid.n = (uid.n || 0) + 1; return p + '-' + uid.n + '-' + Math.random().toString(36).slice(2, 6); }
  function fire(root, value) {   /* one bubbling event from the instance's root */
    root.dispatchEvent(new CustomEvent('item:change', { bubbles: true, detail: { id: root.getAttribute('data-name') || root.id || root.getAttribute('data-control'), value: value } }));
  }
  function ready(kind, make) {   /* every instance of this kind on the page, once each */
    Array.prototype.forEach.call(document.querySelectorAll('[data-control="' + kind + '"]:not([data-ready])'), function (root) {
      root.setAttribute('data-ready', '');
      make(root, settingsOf(root));
    });
  }
  /* a list of targets shown or hidden together; sets hidden, fires item:layout when anything changed */
  function setList(root, ids, show) {
    var changed = false;
    [].concat(ids || []).forEach(function (t) { var el = document.getElementById(t); if (el && el.hidden === show) { el.hidden = !show; changed = true; } });
    if (changed) root.dispatchEvent(new CustomEvent('item:layout', { bubbles: true }));
  }
  ready('show-hide', function (root, st) {
    var open = st.start === 'open', verb = root.querySelector('.cl-verb'), ids = [];
    [].concat(st.shows || []).forEach(function (t) { if (document.getElementById(t) && ids.indexOf(t) === -1) ids.push(t); });
    if (ids.length) root.setAttribute('aria-controls', ids.join(' '));
    function paint() {
      root.setAttribute('aria-expanded', String(open));
      if (verb) verb.textContent = open ? 'Hide' : 'Show';
      setList(root, st.shows, open);
    }
    root.addEventListener('click', function () { open = !open; paint(); fire(root, open ? 'open' : 'closed'); });
    window.addEventListener('beforeprint', function () { setList(root, st.shows, true); });
    window.addEventListener('afterprint', function () { setList(root, st.shows, open); });
    paint();
    fire(root, open ? 'open' : 'closed');
  });
})();
