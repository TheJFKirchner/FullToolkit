// CL-06 multi-select, copied from the design library. Edit freely.
// Use for filters that take several values at once: a dropdown of checkable options that sums up what is chosen on its button and has a Clear all, with arrow-key and Esc handling, on white or on the band.
// places: name; label
// kind: multi-select
// options: the checkable choices, in order; each lists the targets shown while it is checked (all shown when none is)
// settings: start (the labels checked first, none when absent); all (the button text when none is checked, "All" when absent); rows (sections whose table rows are matched by each row's data-value)
// sample: {"label":"Status","settings":{"options":{"Pending":["sample_pending"],"Settled":["sample_settled"],"Disputed":["sample_disputed"]},"start":["Pending"],"all":"All statuses"},"target_html":"<p id=\"sample_pending\">Pending section</p>\n<p id=\"sample_settled\">Settled section</p>\n<p id=\"sample_disputed\">Disputed section</p>"}
/* Multi-select: a button opens a group of checkboxes, one per settings.options label in order (those named by start are checked). Down arrow opens it and
   goes to the first option; arrows, Home and End move between options, Enter toggles, Esc closes. The button sums up what is chosen (settings.all when
   none is). A change sends item:change with the labels checked, then applies the options' targets (a list control). Any number per page. */
export const html = `
<div class="cl-multi" data-control="multi-select" data-name="{{name}}">
<span class="cl-label">{{label}}</span>
<button type="button" class="cl-trigger" aria-haspopup="true" aria-expanded="false"><span class="cl-value"></span><svg class="cl-chev" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8"></path></svg></button>
<div class="cl-pop" role="group" hidden>
<div class="cl-opts" data-options></div>
<div class="cl-popfoot"><span class="cl-n" aria-live="polite"></span><button type="button" class="cl-clear">Clear all</button></div>
</div>
</div>
`;

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-multi { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-multi { --cl-h: 44px; } }
.sh-controls .cl-multi { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-multi:focus-visible, .cl-multi :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-multi:disabled, .cl-multi :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-multi, .cl-multi * { transition: none !important; } }
.cl-multi { position: relative; display: flex; flex-direction: column; gap: 6px; width: 220px; max-width: 100%; }
.cl-label { display: block; font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
.cl-trigger { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: var(--cl-h); box-sizing: border-box; padding: 0 12px 0 14px; font: inherit; font-size: 14px; font-weight: 600; text-align: left; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); cursor: pointer; transition: background .12s; }
.cl-trigger:hover, .cl-trigger[aria-expanded="true"] { background: var(--cl-soft); }
.cl-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cl-chev { flex: none; width: 12px; height: 8px; transition: transform .15s; }
.cl-trigger[aria-expanded="true"] .cl-chev { transform: rotate(180deg); }
/* the list is always on paper, on the band too: it takes the plain colours back */
.cl-pop { --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); position: absolute; z-index: 30; top: 100%; left: 0; min-width: 100%; box-sizing: border-box; margin: 6px 0 0; background: var(--paper); color: var(--ink); border: 1.5px solid var(--navy); border-radius: var(--radius); box-shadow: 3px 3px 0 var(--shadow); }
.cl-pop[hidden] { display: none; }
.cl-opts { max-height: 240px; overflow-y: auto; padding: 4px 0; }
.cl-check { display: flex; align-items: center; gap: 12px; min-height: var(--cl-h); padding: 0 14px; font-size: 14px; cursor: pointer; }
.cl-check:hover { background: var(--tint); }
.cl-check input { flex: none; display: grid; place-content: center; width: 20px; height: 20px; margin: 0; background: var(--paper); border: 1.5px solid var(--navy); border-radius: var(--radius); cursor: pointer; -webkit-appearance: none; appearance: none; }
.cl-check input::after { content: ""; width: 5px; height: 10px; margin-top: -2px; border: solid var(--paper); border-width: 0 2px 2px 0; transform: rotate(45deg); opacity: 0; }
.cl-check input:checked { background: var(--navy); }
.cl-check input:checked::after { opacity: 1; }
.cl-check input:checked + span { font-weight: 600; color: var(--navy); }
.cl-popfoot { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 4px 4px 14px; font-size: 13px; color: var(--muted); border-top: 1px solid var(--rule); }
.cl-clear { min-height: var(--cl-h); padding: 0 12px; font: inherit; font-size: 13px; font-weight: 700; color: var(--navy); background: transparent; border: 0; border-radius: var(--radius); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.cl-clear:hover { background: var(--tint); }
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
  ready('multi-select', function (root, st) {
    var made = optionsOf(root), first = [].concat(st.start || []);
    Object.keys(st.options || {}).forEach(function (l) {
      var lab = document.createElement('label'), inp = document.createElement('input'), sp = document.createElement('span');
      lab.className = 'cl-check'; inp.type = 'checkbox'; inp.value = l; inp.checked = first.indexOf(l) !== -1; sp.textContent = l;
      lab.appendChild(inp); lab.appendChild(sp); made.appendChild(lab);
    });
    var btn = root.querySelector('.cl-trigger'), pop = root.querySelector('.cl-pop'), label = root.querySelector('.cl-label');
    var shown = btn.querySelector('.cl-value'), count = root.querySelector('.cl-n'), clear = root.querySelector('.cl-clear');
    var boxes = Array.prototype.slice.call(pop.querySelectorAll('input[type="checkbox"]'));
    var base = uid('cl-multi');
    pop.id = base + '-pop'; btn.setAttribute('aria-controls', pop.id);
    if (label) { label.id = base + '-label'; btn.setAttribute('aria-labelledby', label.id + ' ' + base + '-value'); shown.id = base + '-value'; pop.setAttribute('aria-labelledby', label.id); }
    function nameOf(b) { return b.parentNode.textContent.trim(); }
    function chosen() { return boxes.filter(function (b) { return b.checked; }); }
    function sum() {
      var c = chosen();
      shown.textContent = !c.length ? (st.all || 'All') : c.length <= 2 ? c.map(nameOf).join(', ') : c.length + ' chosen';
      if (count) count.textContent = c.length + ' chosen';
      if (clear) clear.disabled = !c.length;
    }
    function send() { sum(); fire(root, chosen().map(function (b) { return b.value; })); }
    function isOpen() { return !pop.hidden; }
    function open(focusFirst) { pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); if (focusFirst) boxes[0].focus(); }
    function close(refocus) { if (!isOpen()) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (refocus) btn.focus(); }
    btn.addEventListener('click', function () { if (isOpen()) close(false); else open(false); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); open(true); }
      else if (e.key === 'Escape' && isOpen()) { e.preventDefault(); close(true); }
    });
    pop.addEventListener('keydown', function (e) {
      var i = boxes.indexOf(document.activeElement), last = boxes.length - 1, k = e.key;
      if (k === 'Escape') { e.preventDefault(); close(true); return; }
      if (k === 'Enter' && i >= 0) { e.preventDefault(); boxes[i].click(); return; }
      var j = k === 'ArrowDown' ? (i < 0 ? 0 : Math.min(last, i + 1)) : k === 'ArrowUp' ? (i < 0 ? last : Math.max(0, i - 1)) : k === 'Home' ? 0 : k === 'End' ? last : -1;
      if (j >= 0) { e.preventDefault(); boxes[j].focus(); }
    });
    boxes.forEach(function (b) { b.addEventListener('change', send); });
    if (clear) clear.addEventListener('click', function () { boxes.forEach(function (b) { b.checked = false; }); send(); boxes[0].focus(); });
    root.addEventListener('focusout', function (e) { if (e.relatedTarget && !root.contains(e.relatedTarget)) close(false); });
    document.addEventListener('pointerdown', function (e) { if (isOpen() && !root.contains(e.target)) close(false); });
    sum();
    root.addEventListener('item:change', function (e) { itemShows(root, st, e.detail.value, 'list'); });
    itemShows(root, st, chosen().map(function (b) { return b.value; }), 'list');
  });

})();
