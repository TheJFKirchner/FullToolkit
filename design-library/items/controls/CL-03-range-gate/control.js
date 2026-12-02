// CL-03 range-gate, copied from the design library. Edit freely.
const name  = "change";
const shows = {};   // value: [the section ids or text names it shows]; a target listed here shows only for its value
const rows  = ["s3_groups"];   // sections whose table rows (tbody tr) are matched by each row's data-value

/* Range gate: two sliders; the rows of the sections its shows lists under "rows" stay shown while their data-value is
   within the bounds (live as a slider moves), with a count of rows shown. When a slider is let go, item:change from the root
   ([data-control="range"]) with { low, high }. No element ids: any number per page. */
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
  Array.prototype.forEach.call(document.querySelectorAll('[data-control][data-name="' + name + '"]:not([data-ready])'), function (root) {
    root.setAttribute('data-ready', '');
    var lo = root.querySelector('.cl-lo'), hi = root.querySelector('.cl-hi'), loO = root.querySelector('.cl-lo-o'), hiO = root.querySelector('.cl-hi-o'), shown = root.querySelector('.cl-shown');
    if (!lo || !hi) return;
    function value() { return { low: Math.min(+lo.value, +hi.value), high: Math.max(+lo.value, +hi.value) }; }
    function apply() {
      var v = value(), n = itemShows(root, v, 'range');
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
