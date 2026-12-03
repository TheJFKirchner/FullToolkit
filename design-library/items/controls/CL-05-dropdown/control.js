// CL-05 dropdown, copied from the design library. Edit freely.
/* Dropdown (one choice): a button with role combobox and a listbox, one option per settings.options label in order (the first is chosen unless
   start names another). Opens on click, Enter, Space or the arrow keys; arrows, Home, End and type-ahead move, Enter or a click chooses, Esc closes.
   A change sends item:change from the root with the option's label, then applies the options' targets. Any number per page. */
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
  ready('dropdown', function (root, st) {
    var labels = Object.keys(st.options || {}), start = labels.indexOf(st.start) !== -1 ? st.start : labels[0];
    var made = optionsOf(root);
    labels.forEach(function (l) {
      var li = document.createElement('li');
      li.setAttribute('role', 'option'); li.setAttribute('data-value', l); li.setAttribute('aria-selected', String(l === start)); li.textContent = l; made.appendChild(li);
    });
    root.querySelector('.cl-value').textContent = start || '';
    var btn = root.querySelector('[role="combobox"]'), list = root.querySelector('[role="listbox"]'), label = root.querySelector('.cl-label');
    var shown = btn.querySelector('.cl-value'), opts = Array.prototype.slice.call(list.querySelectorAll('[role="option"]'));
    var base = uid('cl-select');
    if (label) { label.id = base + '-label'; btn.setAttribute('aria-labelledby', label.id); list.setAttribute('aria-labelledby', label.id); }
    list.id = base + '-list'; btn.setAttribute('aria-controls', list.id);
    opts.forEach(function (o, i) { o.id = base + '-' + i; });
    var chosen = Math.max(0, opts.findIndex(function (o) { return o.getAttribute('aria-selected') === 'true'; })), active = chosen, typed = '', typedAt = 0;
    function isOpen() { return !list.hidden; }
    function setActive(i) {
      active = Math.max(0, Math.min(opts.length - 1, i));
      opts.forEach(function (o, j) { o.classList.toggle('is-active', j === active); });
      btn.setAttribute('aria-activedescendant', opts[active].id);
      var o = opts[active];
      if (o.offsetTop < list.scrollTop) list.scrollTop = o.offsetTop; else if (o.offsetTop + o.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = o.offsetTop + o.offsetHeight - list.clientHeight;
    }
    function open(i) { list.hidden = false; btn.setAttribute('aria-expanded', 'true'); setActive(i == null ? chosen : i); }
    function close() { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-activedescendant'); }
    function choose(i) {
      var changed = i !== chosen;
      chosen = i;
      opts.forEach(function (o, j) { o.setAttribute('aria-selected', String(j === i)); });
      shown.textContent = opts[i].textContent;
      close();
      if (changed) fire(root, opts[i].getAttribute('data-value'));
    }
    function match(ch) {
      var now = Date.now(); typed = now - typedAt < 600 ? typed + ch : ch; typedAt = now;
      var from = typed.length > 1 ? active : active + 1;
      for (var k = 0; k < opts.length; k++) { var i = (from + k) % opts.length; if (opts[i].textContent.trim().toLowerCase().indexOf(typed) === 0) return i; }
      return -1;
    }
    btn.addEventListener('click', function () { if (isOpen()) close(); else open(); });
    btn.addEventListener('keydown', function (e) {
      var k = e.key;
      if (!isOpen()) {
        if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') { e.preventDefault(); open(); }
        else if (k === 'Home' || k === 'End') { e.preventDefault(); open(k === 'Home' ? 0 : opts.length - 1); }
        else if (k.length === 1 && /\S/.test(k)) { var m = match(k.toLowerCase()); if (m >= 0) { e.preventDefault(); open(m); } }
        return;
      }
      if (k === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (k === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (k === 'Home' || k === 'PageUp') { e.preventDefault(); setActive(0); }
      else if (k === 'End' || k === 'PageDown') { e.preventDefault(); setActive(opts.length - 1); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active); }
      else if (k === 'Escape') { e.preventDefault(); close(); }
      else if (k === 'Tab') { choose(active); }
      else if (k.length === 1 && /\S/.test(k)) { var n = match(k.toLowerCase()); if (n >= 0) { e.preventDefault(); setActive(n); } }
    });
    opts.forEach(function (o, i) {
      o.addEventListener('mousedown', function (e) { e.preventDefault(); });   /* keep focus on the button */
      o.addEventListener('mousemove', function () { if (i !== active) setActive(i); });
      o.addEventListener('click', function () { choose(i); btn.focus(); });
    });
    document.addEventListener('pointerdown', function (e) { if (isOpen() && !root.contains(e.target)) close(); });
    root.addEventListener('item:change', function (e) { itemShows(root, st, e.detail.value, 'one'); });
    if (opts.length) itemShows(root, st, opts[chosen].getAttribute('data-value'), 'one');
  });

})();
