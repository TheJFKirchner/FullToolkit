// CL-07 date-range, copied from the design library. Edit freely.
// Use for choosing the period a page shows: a from and to date pair with quick ranges counted back from the data's latest date, flagging a start after the end, on white or on the band.
// places: name; label
// kind: date-range
// settings: latest (the data's last date, YYYY-MM-DD, today when absent); earliest (the first allowed date); start (the quick range shown first: 3, 6, 12 or ytd, 3 when absent); rows (sections whose table rows are matched by each row's data-value, a YYYY-MM or YYYY-MM-DD date)
// sample: {"label":"Period","settings":{"latest":"2026-08-31","earliest":"2024-01-01","start":"6","rows":["sample_rows"]},"target_html":"<table class=\"lib-table\" id=\"sample_rows\"><thead><tr><th>Month</th><th>Group</th></tr></thead><tbody><tr data-value=\"2024-05\"><td>May</td><td>Group A</td></tr><tr data-value=\"2025-11\"><td>November</td><td>Group B</td></tr><tr data-value=\"2026-04\"><td>April</td><td>Group C</td></tr><tr data-value=\"2026-07\"><td>July</td><td>Group D</td></tr></tbody></table>"}
/* Date range: two native date inputs and quick ranges counted back in whole months from settings.latest (the data's
   last date; today when absent), ending on it; settings.earliest is the first allowed day; settings.start picks the range
   shown first. A start after the end is flagged and sends nothing. Each valid change sends item:change from the root
   with { from, to, preset } (ISO dates; preset is the quick range's key or null). Any number per page. */
export const html = `
<div class="cl-dates" data-control="date-range" data-name="{{name}}" role="group">
<span class="cl-label">{{label}}</span>
<div class="cl-line"><div class="cl-quick" role="group" aria-label="Quick ranges"><button type="button" data-range="3" aria-pressed="false">Last 3 months</button><button type="button" data-range="6" aria-pressed="false">Last 6 months</button><button type="button" data-range="ytd" aria-pressed="false">Year to date</button><button type="button" data-range="12" aria-pressed="false">Last 12 months</button></div>
<div class="cl-fields"><label class="cl-field"><span>From</span><input type="date" class="cl-from"></label><label class="cl-field"><span>To</span><input type="date" class="cl-to"></label></div></div>
<p class="cl-err" role="alert"></p>
</div>
`;

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-dates { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-dates { --cl-h: 44px; } }
.sh-controls .cl-dates { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-dates:focus-visible, .cl-dates :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-dates:disabled, .cl-dates :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-dates, .cl-dates * { transition: none !important; } }
.cl-dates { display: flex; flex-direction: column; gap: 6px; min-width: 0; max-width: 100%; }
.cl-label { display: block; font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
.cl-dates .cl-line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; }
.cl-quick { display: flex; flex-wrap: wrap; gap: 8px; }
.cl-quick button { min-height: var(--cl-h); padding: 0 12px; font: inherit; font-size: 14px; font-weight: 600; white-space: nowrap; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); cursor: pointer; transition: background .12s, color .12s; }
.cl-quick button:hover { background: var(--cl-soft); }
.cl-quick button[aria-pressed="true"] { color: var(--cl-on-fg); background: var(--cl-on); }
.cl-fields { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
.cl-field { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--cl-muted); }
.cl-field input { min-height: var(--cl-h); box-sizing: border-box; padding: 0 10px; font: inherit; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); }
.cl-field input:hover { background: var(--cl-soft); }
.cl-field input[aria-invalid="true"] { border-style: dashed; border-width: 2px; }
.cl-err { margin: 0; font-size: 13px; font-weight: 600; color: var(--bad); }
.sh-controls .cl-err { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-err:not(:empty)::before { content: "! "; font-weight: 700; }
.cl-err:empty { display: none; }
`;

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
  ready('date-range', function (root, st) {
    var from = root.querySelector('.cl-from'), to = root.querySelector('.cl-to'), err = root.querySelector('.cl-err'), label = root.querySelector('.cl-label');
    var quick = Array.prototype.slice.call(root.querySelectorAll('[data-range]'));
    var latest = day(st.latest) || new Date(), earliest = day(st.earliest);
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
    picked = String(st.start || '3'); var first = range(picked); from.value = first[0]; to.value = first[1]; mark(); scheme();
    window.addEventListener('item:draw', scheme);
    window.addEventListener('message', function () { setTimeout(scheme, 60); });   /* the library's theme switch */
    root.addEventListener('item:change', function (e) { itemShows(root, st, e.detail.value, 'dates'); });
    itemShows(root, st, { from: from.value, to: to.value }, 'dates');
  });

})();
