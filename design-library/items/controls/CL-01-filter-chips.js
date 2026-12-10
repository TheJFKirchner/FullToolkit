// CL-01 filter-chips, copied from the design library. Edit freely.
// Use for showing and clearing the filters in force: removable chips naming the filters a page reflects, each with its own remove button, on white or on the band.
// places: name; label
// kind: chips
// options: the chips, in order; each lists the targets it keeps shown while it stays
// sample: {"label":"Filters","settings":{"options":{"Region: East":["sample_east"],"Product: Type 1":["sample_type"]}},"target_html":"<p id=\"sample_east\">East region section</p>\n<p id=\"sample_type\">Product type section</p>"}
/* Filter chips: one chip per option, in order, each with a remove button. Removing a chip moves focus to the next chip's button
   (or the previous one) and sends item:change with the labels of the chips left, then applies the options' targets (a list control). Any number per page. */
export const html = `
<div class="lib-chips" role="group" data-control="chips" data-name="{{name}}" aria-label="{{label}}" data-options></div>
`;

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.lib-chips { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .lib-chips { --cl-h: 44px; } }
.sh-controls .lib-chips { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.lib-chips:focus-visible, .lib-chips :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.lib-chips:disabled, .lib-chips :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .lib-chips, .lib-chips * { transition: none !important; } }
.lib-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.lib-chip { display: inline-flex; align-items: stretch; gap: 0; min-height: var(--cl-h); box-sizing: border-box; padding: 0 0 0 12px; font-size: 14px; font-weight: 600; line-height: calc(var(--cl-h) - 3px); white-space: nowrap; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); overflow: visible; }
.lib-chip button { display: grid; place-items: center; width: calc(var(--cl-h) - 4px); height: auto; margin-left: 10px; padding: 0; font: inherit; color: inherit; background: transparent; border: 0; border-left: 1px solid color-mix(in srgb, var(--cl-line) 40%, transparent); border-radius: 0; cursor: pointer; transition: background .12s, color .12s; }
.lib-chip button:hover, .lib-chip button:active { background: var(--cl-on); color: var(--cl-on-fg); }
.lib-chip:has(button:disabled) { opacity: .45; } .lib-chip button:disabled { opacity: 1; background: transparent; color: inherit; }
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
  ready('chips', function (root, st) {
    var box = optionsOf(root);
    Object.keys(st.options || {}).forEach(function (label) {
      var chip = document.createElement('span'), b = document.createElement('button');
      chip.className = 'lib-chip'; chip.appendChild(document.createTextNode(label));
      b.type = 'button'; b.setAttribute('aria-label', 'Remove filter ' + label); b.innerHTML = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" stroke-width="1.8"></path></svg>';
      chip.appendChild(b); box.appendChild(chip);
    });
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
    root.addEventListener('item:change', function (e) { itemShows(root, st, e.detail.value, 'list'); });
    itemShows(root, st, left(), 'list');
  });
})();
