// CL-06 multi-select, copied from the design library. Edit freely.
const name  = "status";
const shows = {"open":["s2_open"],"closed":["s3_closed"]};   // value: [the section ids or text names it shows]; a target listed here shows only for its value
const rows  = ["s4_items"];   // sections whose table rows (tbody tr) are matched by each row's data-value

/* Multi-select: a button opens a group of checkboxes. Down arrow opens it and goes to the first option; arrows,
   Home and End move between options, Space ticks; Esc closes and returns to the button; a click outside or tabbing
   away closes it. The button sums up the choice (none chosen means every value: the data-all wording).
   Each change sends item:change from the root ([data-control="multiselect"]) with the chosen values, [] for none. */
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
    var btn = root.querySelector('.cl-trigger'), pop = root.querySelector('.cl-pop'), label = root.querySelector('.cl-label');
    var shown = btn.querySelector('.cl-value'), count = root.querySelector('.cl-n'), clear = root.querySelector('.cl-clear');
    var boxes = Array.prototype.slice.call(pop.querySelectorAll('input[type="checkbox"]'));
    var base = uid('cl-multi');
    pop.id = base + '-pop'; btn.setAttribute('aria-controls', pop.id);
    if (label) { label.id = base + '-label'; btn.setAttribute('aria-labelledby', label.id + ' ' + base + '-value'); shown.id = base + '-value'; pop.setAttribute('aria-labelledby', label.id); }
    function nameOf(b) { return b.parentNode.textContent.trim(); }
    function chosen() { return boxes.filter(function (b) { return b.checked; }); }
    function sum() {
      var c = chosen();
      shown.textContent = !c.length ? (root.getAttribute('data-all') || 'All') : c.length <= 2 ? c.map(nameOf).join(', ') : c.length + ' chosen';
      if (count) count.textContent = c.length + ' chosen';
      if (clear) clear.disabled = !c.length;
    }
    function send() { sum(); fire(root, chosen().map(function (b) { return b.value; })); }
    function isOpen() { return !pop.hidden; }
    function open(focusFirst) { pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); if (focusFirst) boxes[0].focus(); }
    function close(refocus) { if (!isOpen()) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (refocus) btn.focus(); }
    btn.addEventListener('click', function () { if (isOpen()) close(false); else open(false); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); open(true); }
      else if (e.key === 'Escape' && isOpen()) { e.preventDefault(); close(true); }
    });
    pop.addEventListener('keydown', function (e) {
      var i = boxes.indexOf(document.activeElement), last = boxes.length - 1, k = e.key;
      if (k === 'Escape') { e.preventDefault(); close(true); return; }
      if (k === 'Enter' && i >= 0) { e.preventDefault(); boxes[i].click(); return; }
      var j = k === 'ArrowDown' ? (i < 0 ? 0 : Math.min(last, i + 1)) : k === 'ArrowUp' ? (i < 0 ? last : Math.max(0, i - 1)) : k === 'Home' ? 0 : k === 'End' ? last : -1;
      if (j >= 0) { e.preventDefault(); boxes[j].focus(); }
    });
    boxes.forEach(function (b) { b.addEventListener('change', send); });
    if (clear) clear.addEventListener('click', function () { boxes.forEach(function (b) { b.checked = false; }); send(); boxes[0].focus(); });
    root.addEventListener('focusout', function (e) { if (e.relatedTarget && !root.contains(e.relatedTarget)) close(false); });
    document.addEventListener('pointerdown', function (e) { if (isOpen() && !root.contains(e.target)) close(false); });
    sum();
    root.addEventListener('item:change', function (e) { itemShows(root, e.detail.value, 'list'); });
    itemShows(root, chosen().map(function (b) { return b.value; }), 'list');
  });
})();
