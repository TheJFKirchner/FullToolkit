// CL-01 filter-chips, copied from the design library. Edit freely.
const name  = "filters";
const shows = {"Region: All":["s2_by_group"],"Last 6 months":["s3_trend"]};   // value: [the section ids or text names it shows]; a target listed here shows only for its value
const rows  = [];   // sections whose table rows (tbody tr) are matched by each row's data-value

/* Removing a chip: focus moves to the next chip's button (or the previous one), and the group sends item:change
   with the labels of the chips left, from its root ([data-control="chips"]), then applies its shows (a list control). */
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
    root.addEventListener('item:change', function (e) { itemShows(root, e.detail.value, 'list'); });
    itemShows(root, left(), 'list');
  });
})();
