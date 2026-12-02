// CL-07 date-range, copied from the design library. Edit freely.
const name  = "period";
const shows = {};   // value: [the section ids or text names it shows]; a target listed here shows only for its value
const rows  = ["s3_by_date"];   // sections whose table rows (tbody tr) are matched by each row's data-value

/* Date range: two native date inputs and quick ranges counted back in whole months from data-latest (the data's
   last date; today when absent), ending on it; data-earliest is the first allowed day; data-preset picks the range
   shown first. A start after the end is flagged and sends nothing. Each valid change sends item:change from the root
   ([data-control="daterange"]) with { from, to, preset } (ISO dates; preset is the quick range's key or null). */
(function () {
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
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function day(s) { var p = String(s || '').split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null; }
  function dark(el) {   /* the native calendar icon follows the ground the input sits on, so it shows in dark themes */
    for (; el && el.nodeType === 1; el = el.parentElement) {
      var c = getComputedStyle(el).backgroundColor, n = (c.match(/[\d.]+/g) || []).map(Number);
      if (/srgb/.test(c)) n = n.map(function (v, i) { return i < 3 ? v * 255 : v; });
      if (n.length >= 3 && (n.length < 4 || n[3] > 0.5)) return 0.299 * n[0] + 0.587 * n[1] + 0.114 * n[2] < 128;
    }
    return false;
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-control][data-name="' + name + '"]:not([data-ready])'), function (root) {
    root.setAttribute('data-ready', '');
    var from = root.querySelector('.cl-from'), to = root.querySelector('.cl-to'), err = root.querySelector('.cl-err'), label = root.querySelector('.cl-label');
    var quick = Array.prototype.slice.call(root.querySelectorAll('[data-range]'));
    var latest = day(root.getAttribute('data-latest')) || new Date(), earliest = day(root.getAttribute('data-earliest'));
    if (label) { label.id = 'cl-dates-' + Math.random().toString(36).slice(2, 8); root.setAttribute('aria-labelledby', label.id); }
    [from, to].forEach(function (inp) { inp.max = iso(latest); if (earliest) inp.min = iso(earliest); });
    function range(key) {
      var start = key === 'ytd' ? new Date(latest.getFullYear(), 0, 1) : new Date(latest.getFullYear(), latest.getMonth() - (+key) + 1, 1);
      if (earliest && start < earliest) start = earliest;
      return [iso(start), iso(latest)];
    }
    var picked = null;   /* the quick range last asked for wins when two give the same dates */
    function fits(k) { var r = range(k); return r[0] === from.value && r[1] === to.value; }
    function preset() { if (picked && fits(picked)) return picked; var k = null; quick.forEach(function (b) { if (k === null && fits(b.getAttribute('data-range'))) k = b.getAttribute('data-range'); }); return k; }
    function mark() { var k = preset(); quick.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-range') === k)); }); return k; }
    function valid() {
      var bad = from.value && to.value && from.value > to.value;
      [from, to].forEach(function (inp) { if (bad) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); });
      err.textContent = bad ? 'The start date is after the end date.' : '';
      return !bad && !!from.value && !!to.value;
    }
    function send() { var k = mark(); if (valid()) fire(root, { from: from.value, to: to.value, preset: k }); }
    quick.forEach(function (b) { b.addEventListener('click', function () { picked = b.getAttribute('data-range'); var r = range(picked); from.value = r[0]; to.value = r[1]; send(); }); });
    from.addEventListener('change', send); to.addEventListener('change', send);
    function scheme() { [from, to].forEach(function (inp) { inp.style.colorScheme = dark(inp) ? 'dark' : 'light'; }); }
    picked = root.getAttribute('data-preset') || '3'; var first = range(picked); from.value = first[0]; to.value = first[1]; mark(); scheme();
    window.addEventListener('item:draw', scheme);
    window.addEventListener('message', function () { setTimeout(scheme, 60); });   /* the library's theme switch */
    root.addEventListener('item:change', function (e) { itemShows(root, e.detail.value, 'dates'); });
    itemShows(root, { from: from.value, to: to.value }, 'dates');
  });
})();
