// CL-02 period-switch, copied from the design library. Edit freely.
// Use for choosing between a few views, here the time smoothing: a segmented switch where the section listed for the chosen view shows and the others hide.
// places: name; label
// kind: switch
// options: the switch buttons, in order; each lists the targets shown while it is pressed
// sample: {"label":"Period","settings":{"options":{"Monthly":["sample_monthly"],"Quarterly":["sample_quarterly"],"Yearly":["sample_yearly"]},"start":"Yearly"},"target_html":"<p id=\"sample_monthly\">Monthly view</p>\n<p id=\"sample_quarterly\">Quarterly view</p>\n<p id=\"sample_yearly\">Yearly view</p>"}
/* Segmented switch (one choice): one button per option, in order; the first is pressed unless start names another. A press sends item:change
   from the root with the option's label, then applies the options' targets (a one-value control). Any number per page. */
export const html = `
<div class="lib-seg" role="group" data-control="switch" data-name="{{name}}" aria-label="{{label}}" data-options></div>
`;

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.lib-seg { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .lib-seg { --cl-h: 44px; } }
.sh-controls .lib-seg { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.lib-seg:focus-visible, .lib-seg :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.lib-seg:disabled, .lib-seg :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .lib-seg, .lib-seg * { transition: none !important; } }
.lib-seg { display: inline-flex; flex-wrap: nowrap; max-width: 100%; }
.lib-seg button { position: relative; min-height: var(--cl-h); padding: 0 16px; font: inherit; font-size: 14px; font-weight: 600; white-space: nowrap; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: 0; cursor: pointer; transition: background .12s, color .12s; }
.lib-seg button:first-child { border-radius: var(--radius) 0 0 var(--radius); } .lib-seg button:last-child { border-radius: 0 var(--radius) var(--radius) 0; }
.lib-seg button + button { margin-left: -1.5px; }
.lib-seg button:hover { background: var(--cl-soft); }
.lib-seg button[aria-pressed="true"] { background: var(--cl-on); color: var(--cl-on-fg); cursor: default; }
.lib-seg button:focus-visible { z-index: 1; }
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
  ready('switch', function (root, st) {
    var labels = Object.keys(st.options || {}), start = labels.indexOf(st.start) !== -1 ? st.start : labels[0];
    var box = optionsOf(root);
    labels.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('data-k', l); b.setAttribute('aria-pressed', String(l === start)); b.textContent = l; box.appendChild(b);
    });
    var buttons = Array.prototype.slice.call(root.querySelectorAll('button[data-k]'));
    function chosen() { var b = buttons.filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; })[0]; return b ? b.getAttribute('data-k') : null; }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('aria-pressed') === 'true') return;
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        fire(root, b.getAttribute('data-k'));
      });
    });
    root.addEventListener('item:change', function (e) { itemShows(root, st, e.detail.value, 'one'); });
    itemShows(root, st, chosen(), 'one');
  });
})();
