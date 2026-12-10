// CL-03 range-gate, copied from the design library. Edit freely.
// Use for narrowing a list or table by a measure: two sliders picking a low and a high bound that hide table rows outside the range, with a count of how many are shown.
// places: name; label
// kind: range
// settings: min, max, step (the slider bounds and step, 0, 100, 1 when absent); rows (sections whose table rows are matched by each row's data-value)
// sample: {"label":"Change","settings":{"min":-10,"max":15,"step":1,"rows":["sample_rows"]},"target_html":"<table class=\"lib-table\" id=\"sample_rows\"><thead><tr><th>Group</th><th>Change</th></tr></thead><tbody><tr data-value=\"-8\"><td>Group A</td><td>-8</td></tr><tr data-value=\"2\"><td>Group B</td><td>2</td></tr><tr data-value=\"9\"><td>Group C</td><td>9</td></tr><tr data-value=\"14\"><td>Group D</td><td>14</td></tr></tbody></table>"}
/* Range gate: two sliders between min and max (settings); the rows of the sections in settings.rows stay shown while their data-value is
   within the bounds (live as a slider moves), with a count of rows shown. When a slider is let go, item:change from the root
   with { low, high }. Any number per page. */
export const html = `
<div class="lib-gate" role="group" aria-label="{{label}}" data-control="range" data-name="{{name}}"><span class="cl-label" aria-hidden="true">{{label}}</span>
<div class="cl-row"><label><span>From</span><input type="range" class="cl-lo" step="1"><output class="cl-lo-o"></output></label>
<label><span>to</span><input type="range" class="cl-hi" step="1"><output class="cl-hi-o"></output></label>
<span aria-live="polite" class="cl-shown"></span></div></div>
`;

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.lib-gate { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .lib-gate { --cl-h: 44px; } }
.sh-controls .lib-gate { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.lib-gate:focus-visible, .lib-gate :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.lib-gate:disabled, .lib-gate :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .lib-gate, .lib-gate * { transition: none !important; } }
.lib-gate { display: flex; flex-direction: column; flex-wrap: nowrap; align-items: flex-start; gap: 6px; font-size: 14px; color: var(--cl-text); }
.cl-label { display: block; font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
.lib-gate .cl-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0 20px; min-height: var(--cl-h); }
.lib-gate label { display: inline-flex; align-items: center; gap: 10px; min-height: var(--cl-h); font-weight: 600; color: var(--cl-fg); }
.lib-gate input[type="range"] { width: 160px; height: var(--cl-h); margin: 0; accent-color: var(--cl-ring); cursor: pointer; border-radius: var(--radius); }
.lib-gate output { min-width: 3ch; font-weight: 700; color: var(--cl-fg); font-variant-numeric: tabular-nums; }
.lib-gate .cl-shown { font-size: 13px; color: var(--cl-muted); }
.lib-gate label:has(input:disabled) { opacity: .45; } .lib-gate input:disabled { opacity: 1; }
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
  ready('range', function (root, st) {
    var lo = root.querySelector('.cl-lo'), hi = root.querySelector('.cl-hi'), loO = root.querySelector('.cl-lo-o'), hiO = root.querySelector('.cl-hi-o'), shown = root.querySelector('.cl-shown');
    if (!lo || !hi) return;
    var min = st.min == null ? 0 : st.min, max = st.max == null ? 100 : st.max, step = st.step == null ? 1 : st.step;
    [lo, hi].forEach(function (r) { r.min = min; r.max = max; r.step = step; });
    lo.value = min; hi.value = max;
    function value() { return { low: Math.min(+lo.value, +hi.value), high: Math.max(+lo.value, +hi.value) }; }
    function apply() {
      var v = value(), n = itemShows(root, st, v, 'range');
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
