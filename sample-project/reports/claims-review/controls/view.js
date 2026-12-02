// CL-05 dropdown, copied from the design library. Edit freely.
const name  = "view";
const shows = {"type": ["s2_paid_by_type"], "all": ["s2_paid_by_type", "s1_paid_by_month"], "month": ["s1_paid_by_month"]};   // value: [the section ids or text names it shows]; a target listed here shows only for its value
const rows  = [];   // sections whose table rows (tbody tr) are matched by each row's data-value

/* Dropdown (one choice): a button with role combobox and a listbox. Opens on click, Enter, Space or the arrow keys;
   arrows, Home, End and typing a letter move; Enter, Space or a click chooses; Esc, Tab or a click outside closes.
   A new choice sends item:change from the root ([data-control="select"]) with the option's data-value. */
(function () {
  function uid(p) { uid.n = (uid.n || 0) + 1; return p + '-' + uid.n + '-' + Math.random().toString(36).slice(2, 6); }
  /* shows: what this control shows and hides, from the consts at the top. Keys are values; targets are section ids
     or text names; rows lists sections whose table rows (tbody tr) are matched by each row's data-value (by its text for a
     search). how: 'one' (a listed target shows only while the value lists it), 'list' (while any chosen value lists it, or
     nothing is chosen), 'range', 'dates', 'search' (rows only). A target listed nowhere is always shown; an id not on the page
     is skipped. Sets hidden; when anything changed, fires item:layout from the control. */
  function itemShows(root, value, how) {
    var map = shows, changed = false, n = { shown: 0, total: 0 };
    var vals = value == null || value === '' || typeof value === 'object' && !Array.isArray(value) ? [] : [].concat(value).map(String), on = {}, listed = {};
    function set(el, hide) { if (el.hidden !== hide) { el.hidden = hide; changed = true; } }
    if (how === 'one' || how === 'list') Object.keys(map).forEach(function (k) {
      [].concat(map[k]).forEach(function (t) { listed[t] = 1; if (vals.indexOf(k) !== -1 || (how === 'list' && !vals.length)) on[t] = 1; });
    });
    Object.keys(listed).forEach(function (t) { var el = document.getElementById(t); if (el) set(el, !on[t]); });
    [].concat(rows).forEach(function (t) {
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
    if (changed) {
      root.dispatchEvent(new CustomEvent('item:layout', { bubbles: true }));
    }
    return n;
  }
  function fire(root, value) {   /* how a host wires the control: one bubbling event from its root */
    root.dispatchEvent(new CustomEvent('item:change', { bubbles: true, detail: { id: root.getAttribute('data-name') || root.id || root.getAttribute('data-control'), value: value } }));
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-control][data-name="' + name + '"]:not([data-ready])'), function (root) {
    root.setAttribute('data-ready', '');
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
    root.addEventListener('item:change', function (e) { itemShows(root, e.detail.value, 'one'); });
    itemShows(root, opts[chosen].getAttribute('data-value'), 'one');
  });
})();
