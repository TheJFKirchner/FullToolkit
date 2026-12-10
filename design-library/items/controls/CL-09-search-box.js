// CL-09 search-box, copied from the design library. Edit freely.
// Use for narrowing a long list or table by name: a search box with a magnifier and a clear button that sends what is typed after a short pause, with Esc to clear, on white or on the band.
// places: name; label
// kind: search
// settings: placeholder (the hint in the box, "Search" when absent); rows (sections whose table rows are shown while their text contains what is typed)
// sample: {"label":"Find a group","settings":{"placeholder":"Type a name","rows":["sample_rows"]},"target_html":"<table class=\"lib-table\" id=\"sample_rows\"><thead><tr><th>Group</th><th>Region</th></tr></thead><tbody><tr><td>Alder</td><td>East</td></tr><tr><td>Birch</td><td>West</td></tr><tr><td>Cedar</td><td>East</td></tr></tbody></table>"}
/* Search box: typing sends what is typed after a short pause; Enter sends at once; Esc or the clear button empties
   it. A send is item:change from the root with the text; the rows of the sections in settings.rows stay shown while their text contains it. Any number per page. */
export const html = `
<div class="cl-search" data-control="search" data-name="{{name}}" role="search">
<label class="cl-label">{{label}}</label>
<div class="cl-box"><svg class="cl-mag" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.8"></circle><path d="M10.8 10.8L15 15" stroke="currentColor" stroke-width="1.8"></path></svg><input type="search" autocomplete="off" spellcheck="false" enterkeyhint="search"><button type="button" class="cl-x" aria-label="Clear search" hidden><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" stroke-width="1.8"></path></svg></button></div>
</div>
`;

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-search { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-search { --cl-h: 44px; } }
.sh-controls .cl-search { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-search:focus-visible, .cl-search :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-search:disabled, .cl-search :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-search, .cl-search * { transition: none !important; } }
.cl-search { display: flex; flex-direction: column; gap: 6px; width: 260px; max-width: 100%; }
.cl-label { display: block; font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
.cl-box { position: relative; display: flex; align-items: center; }
.cl-mag { position: absolute; left: 13px; width: 16px; height: 16px; color: var(--cl-fg); pointer-events: none; }
.cl-box input { width: 100%; min-height: var(--cl-h); box-sizing: border-box; padding: 0 calc(var(--cl-h) + 2px) 0 38px; font: inherit; font-size: 14px; color: var(--cl-text); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); transition: background .12s; }
.cl-box input:hover { background: var(--cl-soft); }
.cl-box input::placeholder { color: var(--cl-muted); opacity: 1; }
.cl-box input::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; }
.cl-x { position: absolute; right: 2px; top: 2px; bottom: 2px; display: grid; place-items: center; width: calc(var(--cl-h) - 4px); padding: 0; color: var(--cl-fg); background: transparent; border: 0; border-radius: var(--radius); cursor: pointer; }
.cl-x:hover { color: var(--cl-on-fg); background: var(--cl-on); }
.cl-x[hidden] { display: none; }
.cl-box:has(input:disabled) .cl-mag { opacity: .45; }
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
  ready('search', function (root, st) {
    var input = root.querySelector('input'), x = root.querySelector('.cl-x'), label = root.querySelector('label');
    input.placeholder = st.placeholder || 'Search';
    if (label) { input.id = uid('cl-search'); label.htmlFor = input.id; }
    var timer = null, last = input.value.trim();
    function send() { clearTimeout(timer); var v = input.value.trim(); if (v !== last) { last = v; fire(root, v); } }
    function clear() { input.value = ''; x.hidden = true; send(); input.focus(); }
    input.addEventListener('input', function () { x.hidden = !input.value; clearTimeout(timer); timer = setTimeout(send, 250); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); send(); }
      else if (e.key === 'Escape' && input.value) { e.preventDefault(); clear(); }
    });
    x.addEventListener('click', clear);
    x.hidden = !input.value;
    root.addEventListener('item:change', function (e) { itemShows(root, st, e.detail.value, 'search'); });
    itemShows(root, st, input.value.trim(), 'search');
  });
})();
