// CL-03 range-gate, copied from the design library. Edit freely.
/* Range gate: two sliders between min and max (settings); the rows of the sections in settings.rows stay shown while their data-value is
   within the bounds (live as a slider moves), with a count of rows shown. When a slider is let go, item:change from the root
   with { low, high }. Any number per page. */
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
  /* shows: targets are listed by the settings (options, or rows for table rows matched by each row's data-value). how: 'one' (a listed
     target shows only while the value lists it), 'list' (while any chosen value lists it, or nothing is chosen), 'range', 'dates',
     'search' (rows only). A target listed nowhere is always shown; an id not on the page is skipped. Sets hidden (a control owns it;
     tabs use data-tab-hidden); when anything changed, fires item:layout from the control. */
  function itemShows(root, st, value, how) {
    var map = st.options || {}, changed = false, n = { shown: 0, total: 0 };
    var vals = value == null || value === '' || typeof value === 'object' && !Array.isArray(value) ? [] : [].concat(value).map(String), on = {}, listed = {};
    function set(el, hide) { if (el.hidden !== hide) { el.hidden = hide; changed = true; } }
    if (how === 'one' || how === 'list') Object.keys(map).forEach(function (k) {
      [].concat(map[k]).forEach(function (t) { listed[t] = 1; if (vals.indexOf(k) !== -1 || (how === 'list' && !vals.length)) on[t] = 1; });
    });
    Object.keys(listed).forEach(function (t) { var el = document.getElementById(t); if (el) set(el, !on[t]); });
    [].concat(st.rows || []).forEach(function (t) {
      var el = document.getElementById(t);
      if (el) Array.prototype.forEach.call(el.querySelectorAll('tbody tr'), function (tr) {
        var v = tr.getAttribute('data-value'), show = true;
        if (how === 'search') show = !vals.length || tr.textContent.toLowerCase().indexOf(vals[0].toLowerCase()) !== -1;
        else if (v == null) show = true;
        else if (how === 'range') show = +v >= value.low && +v <= value.high;
        else if (how === 'dates') show = v >= String(value.from).slice(0, v.length) && v <= String(value.to).slice(0, v.length);
        else show = !vals.length || vals.indexOf(v) !== -1;
        set(tr, !show); n.total++; if (show) n.shown++;
      });
    });
    if (changed) root.dispatchEvent(new CustomEvent('item:layout', { bubbles: true }));
    return n;
  }
  ready('range', function (root, st) {
    var lo = root.querySelector('.cl-lo'), hi = root.querySelector('.cl-hi'), loO = root.querySelector('.cl-lo-o'), hiO = root.querySelector('.cl-hi-o'), shown = root.querySelector('.cl-shown');
    if (!lo || !hi) return;
    var min = st.min == null ? 0 : st.min, max = st.max == null ? 100 : st.max, step = st.step == null ? 1 : st.step;
    [lo, hi].forEach(function (r) { r.min = min; r.max = max; r.step = step; });
    lo.value = min; hi.value = max;
    function value() { return { low: Math.min(+lo.value, +hi.value), high: Math.max(+lo.value, +hi.value) }; }
    function apply() {
      var v = value(), n = itemShows(root, st, v, 'range');
      if (loO) loO.textContent = v.low;
      if (hiO) hiO.textContent = v.high;
      if (shown) shown.textContent = n.total ? n.shown + ' of ' + n.total + ' shown' : '';
    }
    lo.addEventListener('input', apply); hi.addEventListener('input', apply);
    function send() { apply(); fire(root, value()); }
    lo.addEventListener('change', send); hi.addEventListener('change', send);
    apply();
  });
})();
