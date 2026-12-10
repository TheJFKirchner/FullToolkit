// CL-08 toggle, copied from the design library. Edit freely.
// Use for showing or hiding one thing on a page such as last year's line or estimates: an on and off switch with its label and state written beside it, on white or on the band.
// places: name; label
// kind: toggle
// settings: shows (targets shown while it is on); shows_off (targets shown while it is off); start ("on" when absent, or "off")
// sample: {"label":"Show last year","settings":{"shows":["sample_last_year"],"shows_off":["sample_this_year"]},"target_html":"<p id=\"sample_last_year\">Last year's line</p>\n<p id=\"sample_this_year\">This year only</p>"}
/* Toggle: a button with role switch; a click, Space or Enter turns it over. Each change sends item:change from the button (true or false), then
   shows settings.shows while it is on and settings.shows_off while it is off. start is "on" (when absent) or "off". Any number per page. */
export const html = `
<button type="button" class="cl-switch" role="switch" aria-checked="true" data-control="toggle" data-name="{{name}}"><span class="cl-track" aria-hidden="true"></span><span class="cl-text">{{label}}</span><span class="cl-state" aria-hidden="true">On</span></button>
`;

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-switch { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-switch { --cl-h: 44px; } }
.sh-controls .cl-switch { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-switch:focus-visible, .cl-switch :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-switch:disabled, .cl-switch :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-switch, .cl-switch * { transition: none !important; } }
.cl-switches { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.cl-switch { display: inline-flex; align-items: center; gap: 10px; min-height: var(--cl-h); padding: 0 8px 0 4px; font: inherit; font-size: 14px; font-weight: 600; text-align: left; color: var(--cl-text); background: transparent; border: 0; border-radius: var(--radius); cursor: pointer; }
.cl-track { position: relative; flex: none; width: 44px; height: 24px; box-sizing: border-box; background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); transition: background .15s, box-shadow .15s; }
.cl-track::after { content: ""; position: absolute; top: 3px; left: 3px; width: 15px; height: 15px; background: var(--cl-fg); border-radius: var(--radius); transition: transform .15s, background .15s; }
.cl-switch[aria-checked="true"] .cl-track { background: var(--cl-on); }
.cl-switch[aria-checked="true"] .cl-track::after { background: var(--cl-on-fg); transform: translateX(20px); }
.cl-switch:hover .cl-track { box-shadow: 0 0 0 4px var(--cl-soft); }
.cl-state { min-width: 2.2em; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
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
  ready('toggle', function (root, st) {
    var state = root.querySelector('.cl-state'), on = st.start !== 'off';
    function paint() {
      root.setAttribute('aria-checked', String(on));
      if (state) state.textContent = on ? 'On' : 'Off';
      setList(root, st.shows, on); setList(root, st.shows_off, !on);
    }
    root.addEventListener('click', function () { on = !on; paint(); fire(root, on); });
    paint();
  });
})();
