// CL-09 search-box, copied from the design library. Edit freely.
const name  = "search";
const shows = {};   // value: [the section ids or text names it shows]; a target listed here shows only for its value
const rows  = ["s4_groups"];   // sections whose table rows (tbody tr) are matched by each row's data-value

/* Search box: typing sends what is typed after a short pause; Enter sends at once; Esc or the clear button empties
   it and keeps the focus in the box. Each change sends item:change from the root ([data-control="search"]) with the
   trimmed text ('' when cleared). */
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
    var input = root.querySelector('input'), x = root.querySelector('.cl-x'), label = root.querySelector('label');
    if (label) { input.id = uid('cl-search'); label.htmlFor = input.id; }
    var timer = null, last = input.value.trim();
    function send() { clearTimeout(timer); var v = input.value.trim(); if (v !== last) { last = v; fire(root, v); } }
    function clear() { input.value = ''; x.hidden = true; send(); input.focus(); }
    input.addEventListener('input', function () { x.hidden = !input.value; clearTimeout(timer); timer = setTimeout(send, 250); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); send(); }
      else if (e.key === 'Escape' && input.value) { e.preventDefault(); clear(); }
    });
    x.addEventListener('click', clear);
    x.hidden = !input.value;
    root.addEventListener('item:change', function (e) { itemShows(root, e.detail.value, 'search'); });
    itemShows(root, input.value.trim(), 'search');
  });
})();
