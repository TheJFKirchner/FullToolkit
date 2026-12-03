// CL-08 toggle, copied from the design library. Edit freely.
/* Toggle: a button with role switch; a click, Space or Enter turns it over. Each change sends item:change from the button (true or false), then
   shows settings.shows while it is on and settings.shows_off while it is off. start is "on" (when absent) or "off". Any number per page. */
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
  ready('toggle', function (root, st) {
    var state = root.querySelector('.cl-state'), on = st.start !== 'off';
    function paint() {
      root.setAttribute('aria-checked', String(on));
      if (state) state.textContent = on ? 'On' : 'Off';
      setList(root, st.shows, on); setList(root, st.shows_off, !on);
    }
    root.addEventListener('click', function () { on = !on; paint(); fire(root, on); });
    paint();
  });
})();
