// CL-10 show-hide, copied from the design library. Edit freely.
const name  = "detail";
const shows = {"open":["sample_detail"],"closed":[]};   // value: [the section ids or text names it shows]; a target listed here shows only for its value
const rows  = [];   // sections whose table rows (tbody tr) are matched by each row's data-value
const start = 'closed';   // the state the page opens in: 'open' or 'closed'
const verbOpen = 'Hide', verbClosed = 'Show';   // the button reads the verb for the next press, then its label

/* A button with aria-expanded. A press flips open and closed, sends item:change from the button ([data-control="show-hide"])
   with 'open' or 'closed', then shows what shows lists for that state and hides the rest. Sets hidden; when anything
   changed, fires item:layout. Before printing every target is shown; afterwards the state comes back. */
(function () {
  function itemShows(root, value) {
    var changed = false, on = {}, listed = {};
    function set(el, hide) { if (el.hidden !== hide) { el.hidden = hide; changed = true; } }
    Object.keys(shows).forEach(function (k) {
      [].concat(shows[k]).forEach(function (t) { listed[t] = 1; if (k === value) on[t] = 1; });
    });
    Object.keys(listed).forEach(function (t) { var el = document.getElementById(t); if (el) set(el, !on[t]); });
    if (changed) root.dispatchEvent(new CustomEvent('item:layout', { bubbles: true }));
  }
  function fire(root, value) {
    root.dispatchEvent(new CustomEvent('item:change', { bubbles: true, detail: { id: root.getAttribute('data-name') || root.id || root.getAttribute('data-control'), value: value } }));
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-control][data-name="' + name + '"]:not([data-ready])'), function (root) {
    root.setAttribute('data-ready', '');
    var state = start === 'open' ? 'open' : 'closed', verb = root.querySelector('.cl-verb'), ids = [];
    Object.keys(shows).forEach(function (k) { [].concat(shows[k]).forEach(function (t) { if (document.getElementById(t) && ids.indexOf(t) === -1) ids.push(t); }); });
    if (ids.length) root.setAttribute('aria-controls', ids.join(' '));
    function paint() {
      root.setAttribute('aria-expanded', String(state === 'open'));
      if (verb) verb.textContent = state === 'open' ? verbOpen : verbClosed;
    }
    root.addEventListener('click', function () { state = state === 'open' ? 'closed' : 'open'; paint(); fire(root, state); });
    root.addEventListener('item:change', function (e) { itemShows(root, e.detail.value); });
    window.addEventListener('beforeprint', function () { itemShows(root, 'open'); });
    window.addEventListener('afterprint', function () { itemShows(root, state); });
    paint();
    itemShows(root, state);
    fire(root, state);
  });
})();
