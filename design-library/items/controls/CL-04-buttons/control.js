// CL-04 buttons, copied from the design library. Edit freely.
const name  = "actions";
const shows = {"primary":["s2_detail"],"secondary":["s3_summary"]};   // value: [the section ids or text names it shows]; a target listed here shows only for its value
const rows  = [];   // sections whose table rows (tbody tr) are matched by each row's data-value

/* A press sends one bubbling event from the row ([data-control="buttons"]), value = the button's data-value, then the row
   applies its shows (a one-value control: nothing pressed yet shows none of its listed targets). */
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
  Array.prototype.forEach.call(document.querySelectorAll('[data-control][data-name="' + name + '"]:not([data-ready])'), function (row) {
    row.setAttribute('data-ready', '');
    row.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (b && row.contains(b)) fire(row, b.getAttribute('data-value'));
    });
    row.addEventListener('item:change', function (e) { itemShows(row, e.detail.value, 'one'); });
    itemShows(row, null, 'one');
  });
})();
