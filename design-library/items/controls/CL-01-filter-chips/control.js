// CL-01 filter-chips, copied from the design library. Edit freely.
/* Filter chips: one chip per option, in order, each with a remove button. Removing a chip moves focus to the next chip's button
   (or the previous one) and sends item:change with the labels of the chips left, then applies the options' targets (a list control). Any number per page. */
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
  ready('chips', function (root, st) {
    var box = optionsOf(root);
    Object.keys(st.options || {}).forEach(function (label) {
      var chip = document.createElement('span'), b = document.createElement('button');
      chip.className = 'lib-chip'; chip.appendChild(document.createTextNode(label));
      b.type = 'button'; b.setAttribute('aria-label', 'Remove filter ' + label); b.innerHTML = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" stroke-width="1.8"></path></svg>';
      chip.appendChild(b); box.appendChild(chip);
    });
    function chips() { return Array.prototype.slice.call(root.querySelectorAll('.lib-chip')); }
    function left() { return chips().map(function (c) { return c.firstChild.textContent.trim(); }); }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('.lib-chip button');
      if (!b || !root.contains(b)) return;
      var chip = b.parentNode, all = chips(), k = all.indexOf(chip), next = all[k + 1] || all[k - 1];
      chip.remove();
      if (next && next.querySelector('button')) next.querySelector('button').focus();
      fire(root, left());
    });
    root.addEventListener('item:change', function (e) { itemShows(root, st, e.detail.value, 'list'); });
    itemShows(root, st, left(), 'list');
  });
})();
