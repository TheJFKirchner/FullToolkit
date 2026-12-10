// CL-10 show-hide, copied from the design library. Edit freely.
// Use for a button that hides or reveals a table or other information, reading Show or Hide before its label, on white or on the band.
// places: name; label
// kind: show-hide
// sample: {"label":"detail table","settings":{"shows":["sample_detail"],"start":"closed"},"target_html":"<table class=\"lib-table\" id=\"sample_detail\"><thead><tr><th>Group</th><th>Paid</th></tr></thead><tbody><tr><td>Group A</td><td>1,284.6</td></tr><tr><td>Group B</td><td>987.1</td></tr></tbody></table>"}
/* Show or hide: a button with aria-expanded. A press flips open and closed, sends item:change from the button ("open" or "closed"),
   then shows settings.shows when open and hides them when closed. start is "closed" (when absent) or "open". The button reads Show or Hide before its
   label. Before printing every target is shown; afterwards the state comes back. Any number per page. */
export const html = `
<button type="button" class="cl-disclosure" data-control="show-hide" data-name="{{name}}" aria-expanded="false"><svg class="cl-chev" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8"></path></svg><span class="cl-text"><span class="cl-verb"></span> <span class="cl-what">{{label}}</span></span></button>
`;

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-disclosure { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-disclosure { --cl-h: 44px; } }
.sh-controls .cl-disclosure { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-disclosure:focus-visible, .cl-disclosure :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-disclosure:disabled, .cl-disclosure :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-disclosure, .cl-disclosure * { transition: none !important; } }
.cl-disclosure { display: inline-flex; align-items: center; gap: 10px; max-width: 100%; min-height: var(--cl-h); box-sizing: border-box; padding: 0 14px 0 12px; font: inherit; font-size: 14px; font-weight: 600; text-align: left; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); cursor: pointer; transition: background .12s; }
.cl-disclosure:hover { background: var(--cl-soft); }
.cl-disclosure:active { transform: translateY(1px); }
.cl-disclosure .cl-chev { flex: none; width: 12px; height: 8px; transform: rotate(-90deg); transition: transform .18s ease; }
.cl-disclosure[aria-expanded="true"] .cl-chev { transform: rotate(0deg); }
.cl-disclosure[aria-expanded="true"] { background: var(--cl-soft); }
.cl-disclosure .cl-text { min-width: 0; }
.cl-disclosure .cl-hint { flex: none; padding-left: 10px; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--cl-muted); border-left: 1px solid color-mix(in srgb, var(--cl-line) 40%, transparent); }
@media print { .cl-disclosure { display: none; } }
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
  /* a list of targets shown or hidden together; sets hidden, fires item:layout when anything changed */
  function setList(root, ids, show) {
    var changed = false;
    [].concat(ids || []).forEach(function (t) { var el = document.getElementById(t); if (el && el.hidden === show) { el.hidden = !show; changed = true; } });
    if (changed) root.dispatchEvent(new CustomEvent('item:layout', { bubbles: true }));
  }
  ready('show-hide', function (root, st) {
    var open = st.start === 'open', verb = root.querySelector('.cl-verb'), ids = [];
    [].concat(st.shows || []).forEach(function (t) { if (document.getElementById(t) && ids.indexOf(t) === -1) ids.push(t); });
    if (ids.length) root.setAttribute('aria-controls', ids.join(' '));
    function paint() {
      root.setAttribute('aria-expanded', String(open));
      if (verb) verb.textContent = open ? 'Hide' : 'Show';
      setList(root, st.shows, open);
    }
    root.addEventListener('click', function () { open = !open; paint(); fire(root, open ? 'open' : 'closed'); });
    window.addEventListener('beforeprint', function () { setList(root, st.shows, true); });
    window.addEventListener('afterprint', function () { setList(root, st.shows, open); });
    paint();
    fire(root, open ? 'open' : 'closed');
  });
})();
