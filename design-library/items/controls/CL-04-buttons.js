// CL-04 buttons, copied from the design library. Edit freely.
// Use for page actions: primary and secondary buttons on white, solid and outline on the band, and a small CSV button that downloads its rows.
// places: name; label
// kind: buttons
// options: the buttons, in order; each lists the targets shown after it is pressed
// sample: {"label":"Actions","settings":{"options":{"Show detail":["sample_detail"],"Show summary":["sample_summary"]}},"target_html":"<p id=\"sample_detail\">Detail section</p>\n<p id=\"sample_summary\">Summary section</p>"}
/* Buttons: one button per option, in order (the first is the main action, the others secondary). A press sends item:change from the row with
   the option's label, then applies the options' targets (a one-value control). No option is chosen until one is pressed, unless start names one. */
export const html = `
<div class="lib-btnrow" role="group" data-control="buttons" data-name="{{name}}" aria-label="{{label}}" data-options></div>
`;

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.lib-btnrow { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .lib-btnrow { --cl-h: 44px; } }
.sh-controls .lib-btnrow { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.lib-btnrow:focus-visible, .lib-btnrow :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.lib-btnrow:disabled, .lib-btnrow :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .lib-btnrow, .lib-btnrow * { transition: none !important; } }
.lib-btnrow { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.lib-btnrow .lib-btn, .lib-btnrow .lib-mini { min-height: var(--cl-h); box-sizing: border-box; margin: 0; padding: 0 18px; font: inherit; font-size: 14px; font-weight: 600; white-space: nowrap; border: 1.5px solid var(--cl-line); border-radius: var(--radius); cursor: pointer; transition: background .12s, color .12s, border-color .12s; }
.lib-btnrow .lib-btn.pri { color: var(--cl-on-fg); background: var(--cl-on); border-color: var(--cl-on); }
.lib-btnrow .lib-btn.pri:hover { background: color-mix(in srgb, var(--cl-on) 82%, var(--cl-on-fg)); border-color: color-mix(in srgb, var(--cl-on) 82%, var(--cl-on-fg)); }
.lib-btnrow .lib-btn.sec, .lib-btnrow .lib-mini { color: var(--cl-fg); background: var(--cl-bg); }
.lib-btnrow .lib-btn.sec:hover, .lib-btnrow .lib-mini:hover { color: var(--cl-fg); background: var(--cl-soft); }
.lib-btnrow .lib-mini { padding: 0 12px; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.lib-btnrow button:active { transform: translateY(1px); }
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
  ready('buttons', function (root, st) {
    var box = optionsOf(root);
    Object.keys(st.options || {}).forEach(function (l, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = i ? 'lib-btn sec' : 'lib-btn pri'; b.setAttribute('data-value', l); b.textContent = l; box.appendChild(b);
    });
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (b && root.contains(b)) fire(root, b.getAttribute('data-value'));
    });
    root.addEventListener('item:change', function (e) { itemShows(root, st, e.detail.value, 'one'); });
    itemShows(root, st, st.start == null ? null : st.start, 'one');
  });
})();
