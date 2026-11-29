/* The dev view of a deck: labels, source card, marks on text, click to reword. Read by deck.js dev and screenshot.js --dev; never part of a normal build. */
(function () {
  var META = JSON.parse(document.getElementById('dev-meta').textContent);
  var EXPORT = location.search.indexOf('export') !== -1;
  var INK = '#0b1f3a', LIGHT = '#e6edf5', MONO = 'Consolas, Menlo, "DejaVu Sans Mono", monospace';
  var css = [
    '.dev-pill{position:absolute;top:6px;right:6px;z-index:60;transform-origin:100% 0;transform:scale(var(--dev-inv,1));background:' + INK + ';color:' + LIGHT + ';font:13px ' + MONO + ';padding:2px 7px;border-radius:3px;cursor:pointer;opacity:.75;white-space:nowrap;line-height:1.3}',
    '.reveal .slides section:hover > .dev-pill,.dev-pill:hover{opacity:1}',
    'body.dev-off .dev-pill,body.dev-off #dev-tip{display:none!important}',
    '.dev-s{-webkit-box-decoration-break:clone;box-decoration-break:clone}',
    'body:not(.dev-off) .dev-w{background:rgba(220,38,38,0.13)}',
    'body:not(.dev-off) .dev-n{background:rgba(220,38,38,0.30);border-bottom:2px solid #dc2626}',
    'body:not(.dev-off) [data-dev-edit]{cursor:text}',
    'body:not(.dev-off) [data-dev-edit]:hover{outline:1px dashed rgba(220,38,38,.7);outline-offset:3px}',
    '.dev-editing{outline:2px solid #1d4ed8!important;outline-offset:3px!important}',
    '.dev-editing [contenteditable],.dev-editing[contenteditable]{outline:1px solid rgba(147,197,253,.55)!important;outline-offset:1px}',
    '.dev-flash{outline:3px solid #dc2626;outline-offset:3px;animation:devflash 1.4s ease-out 1}',
    '@keyframes devflash{from{outline-color:#dc2626}to{outline-color:transparent}}',
    '#dev-panel,#dev-tip,#dev-bar{font:12px/1.35 ' + MONO + ';color:' + LIGHT + ';background:' + INK + ';border-radius:4px;z-index:9999}',
    '#dev-panel{position:fixed;top:8px;left:50%;transform:translateX(-50%);padding:4px 8px;max-width:520px}',
    '#dev-panel .row{display:flex;gap:10px;align-items:center}',
    '#dev-panel button,#dev-bar button{font:inherit;color:inherit;background:transparent;border:1px solid #5b7189;border-radius:3px;padding:1px 7px;cursor:pointer}',
    '#dev-panel button:hover,#dev-bar button:hover{background:#1c3a63}',
    '#dev-panel .warn{margin-top:4px;border-top:1px solid #5b7189;padding-top:4px;max-height:180px;overflow:auto;white-space:normal}',
    '#dev-tip{position:fixed;display:none;padding:4px 8px;max-width:420px;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.35)}',
    '#dev-tip.pinned{pointer-events:auto;user-select:text;-webkit-user-select:text;cursor:text}',
    '#dev-tip b{color:#9fc5ff;font-weight:600}',
    '#dev-tip .ln{margin-top:2px;word-break:break-word}',
    '#dev-bar{position:fixed;display:none;padding:4px 8px;gap:4px 8px;align-items:center;flex-wrap:wrap;box-sizing:border-box;width:max-content}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'dev-style'; st.textContent = css; document.head.appendChild(st);

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function short(label) { return label.split(' ')[0]; }

  /* ---- marks: per sentence; a deck's words are all written (the tool ties no figure in the words to the data) ---- */
  var FIG = /(?<![\w.$]|(?:19|20)\d\d[-\u2013/])\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:\s?(?:K|M|B|bn|k|m)\b|%)?/g;
  function flat(node, bold, out) {
    Array.prototype.forEach.call(node.childNodes, function (c) {
      if (c.nodeType === 3) { var s = c.nodeValue; for (var i = 0; i < s.length; i++) out.push([s[i], bold]); }
      else if (c.nodeType === 1) { if (c.tagName === 'BR') out.push([' ', bold]); else flat(c, bold || c.tagName === 'STRONG' || c.tagName === 'B', out); }
    });
  }
  function markHtml(block) {
    var out = []; flat(block, false, out);
    var txt = out.map(function (x) { return x[0]; }).join('');
    if (!txt.trim()) return null;
    var sample = /^\s*WORD:/.test(txt), segs = [], start = 0, m, re = /[.!?]["')\]\u201d\u2019]*\s+(?=[A-Z0-9"'\u201c\u2018$\u00a3\u20ac(])/g;   // a sentence ends before a capital, a figure or a quote, so "e.g. the" stays one
    while ((m = re.exec(txt))) { segs.push([start, m.index + m[0].replace(/\s+$/, '').length]); start = m.index + m[0].length; }
    segs.push([start, txt.replace(/\s+$/, '').length]);
    var fig = []; while ((m = FIG.exec(txt))) { if (/^(19|20)\d\d$/.test(m[0])) continue; for (var k = m.index; k < m.index + m[0].length; k++) fig[k] = true; }
    var html = '', gap = 0;
    segs.forEach(function (sg, si) {
      if (sg[1] <= sg[0]) return;
      html += esc(txt.slice(gap, sg[0]));
      html += '<span class="dev-s dev-w' + (sample ? ' dev-sample' : '') + '">';
      var b = false, f = false;
      for (var i = sg[0]; i < sg[1]; i++) {
        var nb = out[i][1], nf = !!fig[i];
        if (nb !== b || nf !== f) { if (f) html += '</span>'; if (b) html += '</strong>'; b = nb; f = nf; if (b) html += '<strong>'; if (f) html += '<span class="dev-n">'; }
        html += esc(out[i][0]);
      }
      if (f) html += '</span>'; if (b) html += '</strong>';
      html += '</span>'; gap = sg[1];
    });
    return html + esc(txt.slice(gap));
  }
  function markBlock(b, readonly) {
    b._clean = b.innerHTML;
    if (readonly) { if (b.textContent.trim()) b.classList.add('dev-w'); return; }   // markup the editor cannot keep: the block is marked whole
    var h = markHtml(b); if (h !== null) b.innerHTML = h;
  }

  var sections = {};
  function setup() {
    Array.prototype.forEach.call(document.querySelectorAll('.reveal .slides > section'), function (sec) {
      var sm = META.slides.filter(function (s) { return s.file === sec.dataset.devFile; })[0]; if (!sm) return;   // by file: ids can be missing or repeated
      sections[sm.file] = sec; sec.dataset.devLabel = sm.label;
      var pill = el('div', 'dev-pill', sm.label); pill._slide = sm; sec.appendChild(pill);
      sm.spots.forEach(function (sp) {
        var node = sec.querySelectorAll('[data-spot="' + sp.name + '"]')[sp.nth]; if (!node) return;
        node.dataset.devKind = sp.kind;
        if (sp.reason) node.dataset.devReason = sp.reason;
        if (sp.kind === 'text') markBlock(node, !sp.editable);
        else if (/^figure/.test(sp.name) && sp.kind === 'other' && /\d/.test(node.textContent) && !node.matches('[data-slot]') && !node.querySelector('[data-slot]')) {   // a hero number typed into a figure spot: not tied to data, not editable here
          node._clean = node.innerHTML; node.classList.add('dev-n'); node.dataset.devReason = 'not editable here: ask for the change by label';
        } else if (sp.kind === 'list') Array.prototype.forEach.call(node.children, function (li, i) { li.dataset.i = i; markBlock(li, !sp.editable); });
        if (sp.editable && META.server) node.setAttribute('data-dev-edit', '1');
      });
    });
  }

  /* ---- scale: labels keep their size on screen whatever reveal.js scales the slide to ---- */
  function scale() { document.documentElement.style.setProperty('--dev-inv', String(1 / (Reveal.getScale() || 1))); }

  /* ---- hover: part names, and the source card on a label ---- */
  var tip = el('div'); tip.id = 'dev-tip'; document.body.appendChild(tip);
  var pinned = false;
  function place(e) {
    var w = tip.offsetWidth, h = tip.offsetHeight, x = e.clientX + 14, y = e.clientY + 16;
    if (x + w > innerWidth - 6) x = Math.max(6, e.clientX - w - 14);
    if (y + h > innerHeight - 6) y = Math.max(6, e.clientY - h - 14);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function showCard(sm) {
    tip.innerHTML = '';
    var t = el('div'); t.innerHTML = '<b>' + esc(sm.label) + '</b>'; tip.appendChild(t);
    sm.card.forEach(function (l) { var d = el('div', 'ln'); d.innerHTML = '<b>' + esc(l[0]) + '</b>: ' + esc(l[1]); tip.appendChild(d); });
    tip.style.display = 'block';
  }
  function showPart(e, spot, target) {
    var sec = spot.closest('section[data-dev-label]'); if (!sec) return false;
    var lines = [short(sec.dataset.devLabel) + '.' + spot.getAttribute('data-spot')];
    if (target.closest('.dev-n')) lines.push('typed figure: typed into the words, not tied to data');
    else if (target.closest('.dev-sample') || /^\s*WORD:/.test(spot.textContent)) lines.push('written sentence: sample wording');
    else if (target.closest('.dev-s') || spot.classList.contains('dev-w')) lines.push('written sentence');
    if (spot.dataset.devReason) lines.push(spot.dataset.devReason);
    else if (spot.hasAttribute('data-dev-edit') && !spot.classList.contains('dev-editing')) lines.push('click to edit');
    tip.innerHTML = ''; lines.forEach(function (l, i) { var d = el('div', i ? 'ln' : '', l); if (!i) d.innerHTML = '<b>' + esc(l) + '</b>'; tip.appendChild(d); });
    tip.style.display = 'block'; return true;
  }
  document.addEventListener('mousemove', function (e) {
    if (document.body.classList.contains('dev-off') || pinned) return;
    var t = e.target; if (!t.closest) return;
    var pill = t.closest('.dev-pill');
    if (pill) { showCard(pill._slide); place(e); return; }
    var spot = t.closest('[data-spot]');
    if (!spot || t.closest('#dev-panel,#dev-bar') || !showPart(e, spot, t)) { tip.style.display = 'none'; return; }
    place(e);
  });
  function copy(text) {
    try { navigator.clipboard.writeText(text).catch(function () { legacy(text); }); } catch (e) { legacy(text); }
  }
  function legacy(text) { var ta = el('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* no clipboard */ } ta.remove(); }
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest) return;
    var pill = t.closest('.dev-pill');
    if (pill) { copy(pill._slide.label); showCard(pill._slide); var d = el('div', 'ln'); d.innerHTML = '<b>copied</b>'; tip.appendChild(d); pinned = true; tip.classList.add('pinned'); place(e); e.stopPropagation(); return; }
    if (pinned && !t.closest('#dev-tip')) { pinned = false; tip.classList.remove('pinned'); tip.style.display = 'none'; }
    var spot = t.closest('[data-dev-edit]');
    if (spot && !document.body.classList.contains('dev-off')) startEdit(spot, e);
  }, true);

  /* ---- editing ---- */
  var editing = null, bar = el('div'); bar.id = 'dev-bar'; document.body.appendChild(bar);
  function ser(n) {
    var s = '';
    Array.prototype.forEach.call(n.childNodes, function (c) {
      if (c.nodeType === 3) s += esc(c.nodeValue.replace(/ /g, ' '));
      else if (c.nodeType === 1) {
        if (c.tagName === 'BR') s += ' ';
        else { var inner = ser(c); if (c.tagName === 'STRONG' || c.tagName === 'B') { if (inner.trim()) s += '<strong>' + inner + '</strong>'; } else s += /^(DIV|P|LI|UL|OL|H[1-6])$/.test(c.tagName) ? ' ' + inner + ' ' : inner; }
      }
    });
    return s;
  }
  function tidy(s) { return s.replace(/\s+/g, ' ').replace(/<\/strong><strong>/g, '').trim(); }
  function serBlock(node) { return tidy(ser(node)); }
  function cleanOf(html) { var d = el('div'); d.innerHTML = html; return serBlock(d); }
  /* the bar stays inside the slide, no wider than the edited box, and goes where it covers the least of the other spots: below, else above */
  function placeBar(sp) {
    var r = sp.getBoundingClientRect(), sec = sp.closest('section'), sr = sec ? sec.getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    var lo = Math.max(sr.left, 0) + 6, hi = Math.min(sr.right, innerWidth) - 6, top0 = Math.max(sr.top, 0) + 6, bot = Math.min(sr.bottom, innerHeight) - 6;
    bar.style.maxWidth = Math.max(200, Math.min(r.width, hi - lo)) + 'px'; bar.style.left = '0px'; bar.style.top = '0px';
    var w = bar.offsetWidth, h = bar.offsetHeight, left = Math.max(lo, Math.min(r.left, hi - w));
    var others = Array.prototype.filter.call(sec ? sec.querySelectorAll('[data-spot]') : [], function (o) { return o !== sp && !sp.contains(o) && !o.contains(sp); }).map(function (o) { return o.getBoundingClientRect(); });
    function cost(t) {
      var c = Math.max(0, top0 - t) + Math.max(0, t + h - bot);   // off the slide
      others.forEach(function (o) { var x = Math.min(left + w, o.right) - Math.max(left, o.left), y = Math.min(t + h, o.bottom) - Math.max(t, o.top); if (x > 0 && y > 0) c += x * y; });
      return c;
    }
    var col = Array.prototype.filter.call(sp.parentElement.querySelectorAll('[data-spot]'), function (o) { return o !== sp; }).map(function (o) { return o.getBoundingClientRect(); });   // the edited box's own column
    var cands = [r.bottom + 6, r.top - 6 - h,   // next to the box first; then past the neighbours in its column, below or above
      Math.max.apply(null, [r.bottom].concat(col.filter(function (o) { return o.top >= r.bottom - 1; }).map(function (o) { return o.bottom; }))) + 6,
      Math.min.apply(null, [r.top].concat(col.filter(function (o) { return o.bottom <= r.top + 1; }).map(function (o) { return o.top; }))) - 6 - h];
    var top = cands[0], best = cost(top);
    cands.slice(1).forEach(function (t) { var c = cost(t); if (c < best) { best = c; top = t; } });
    bar.style.left = left + 'px'; bar.style.top = Math.max(top0, Math.min(top, bot - h)) + 'px';
  }
  function setBar(msg) { bar.querySelector('.msg').textContent = msg || ''; }
  function startEdit(sp, e) {
    if (editing) { if (editing.sp === sp) return; return; }
    var list = sp.dataset.devKind === 'list';
    editing = { sp: sp, list: list, marked: sp.innerHTML };
    sp.classList.add('dev-editing');
    var blocks = list ? Array.prototype.slice.call(sp.children) : [sp];
    if (list) editing.cleans = blocks.map(function (b) { return b._clean; });
    blocks.forEach(function (b) { b.innerHTML = b._clean; b.contentEditable = 'true'; });
    var first = blocks[0]; if (e && e.target.closest) { var li = e.target.closest('li'); if (list && li && sp.contains(li)) first = li; }
    first.focus(); var r = document.createRange(); r.selectNodeContents(first); r.collapse(false); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    bar.innerHTML = '';
    var save = el('button', '', 'Save (Ctrl+Enter)'), cancel = el('button', '', 'Cancel (Esc)'), msg = el('span', 'msg');
    save.onclick = doSave; cancel.onclick = cancelEdit; bar.appendChild(save); bar.appendChild(cancel);
    bar.appendChild(el('span', '', list ? 'Enter adds a bullet; an emptied bullet is removed' : '')); bar.appendChild(msg);
    bar.style.display = 'flex'; placeBar(sp); tip.style.display = 'none';
    sp.addEventListener('keydown', onKey, true); sp.addEventListener('paste', onPaste, true); sp.addEventListener('drop', function (ev) { ev.preventDefault(); }, true);
  }
  function endEdit() {
    var sp = editing.sp; sp.removeEventListener('keydown', onKey, true); sp.removeEventListener('paste', onPaste, true);
    sp.classList.remove('dev-editing'); bar.style.display = 'none'; editing = null;
  }
  function cancelEdit() {
    var sp = editing.sp, m = editing.marked, cleans = editing.cleans; endEdit(); sp.removeAttribute('contenteditable'); sp.innerHTML = m;
    if (cleans) Array.prototype.forEach.call(sp.children, function (li, i) { li._clean = cleans[i]; });   // the bullets are new elements: keep their source text for the next edit
  }
  function onPaste(ev) { ev.preventDefault(); var t = (ev.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' '); document.execCommand('insertText', false, t); }
  function onKey(ev) {
    ev.stopPropagation();
    var k = ev.key, mod = ev.ctrlKey || ev.metaKey;
    if (k === 'Escape') { ev.preventDefault(); cancelEdit(); return; }
    if (k === 'Enter' && mod) { ev.preventDefault(); doSave(); return; }
    if (mod && (k === 'i' || k === 'u' || k === 'I' || k === 'U')) { ev.preventDefault(); return; }
    var li = editing.list ? (ev.target.closest && ev.target.closest('li')) : null;
    if (k === 'Enter') {
      ev.preventDefault();
      if (li) { var n = el('li'); n.contentEditable = 'true'; li.after(n); n.focus(); placeBar(editing.sp); }
    } else if ((k === 'Backspace' || k === 'Delete') && li && !li.textContent.trim() && editing.sp.children.length > 1) {
      ev.preventDefault(); var to = li.previousElementSibling || li.nextElementSibling; li.remove(); to.focus(); placeBar(editing.sp);
    }
  }
  function doSave() {
    var sp = editing.sp, slide = sp.closest('section[data-dev-file]'), sm = META.slides.filter(function (s) { return s.file === slide.dataset.devFile; })[0];
    var body = { file: sm.file, version: sm.version, name: sp.getAttribute('data-spot'), nth: Array.prototype.indexOf.call(slide.querySelectorAll('[data-spot="' + sp.getAttribute('data-spot') + '"]'), sp) };
    var changed;
    if (editing.list) {
      var lis = Array.prototype.slice.call(sp.children), kept = 0;
      body.items = lis.map(function (li) { return { i: li.dataset.i === undefined ? null : Number(li.dataset.i), html: serBlock(li) }; }).filter(function (x) { return x.html; });
      var origs = lis.filter(function (li) { return li._clean !== undefined; });
      if (!body.items.length) { setBar('A list needs at least one bullet.'); return; }
      body.items.forEach(function (x) { x.changed = x.i === null || x.html !== cleanOf(lis.filter(function (li) { return li.dataset.i !== undefined && Number(li.dataset.i) === x.i; })[0]._clean); if (x.i !== null) kept++; });
      changed = body.items.some(function (x) { return x.changed; }) || kept !== origs.length;
    } else {
      body.html = serBlock(sp); changed = body.html !== cleanOf(sp._clean);
      if (!body.html) { setBar('The text is empty: nothing saved.'); return; }
    }
    if (!changed) { cancelEdit(); return; }
    setBar('Saving...');
    fetch('/save', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dev-Mode': '1' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (!r.ok) { setBar('Not saved: ' + (r.error || 'unknown')); return; }
        sessionStorage.setItem('devSaved', JSON.stringify({ label: short(slide.dataset.devLabel) + '.' + body.name, warnings: r.warnings }));
        location.reload();
      }).catch(function (e) { setBar('Not saved: ' + e.message); });
  }

  /* ---- corner: switch, counts with jump-to-next, warnings after a save ---- */
  var panel = el('div'); panel.id = 'dev-panel';
  var last = { w: null, n: null }, counts = {};
  var flashed = null, flashTimer = null, flashClear = null;
  function clearFlash() { clearTimeout(flashTimer); clearTimeout(flashClear); Array.prototype.forEach.call(document.querySelectorAll('.dev-flash'), function (x) { x.classList.remove('dev-flash'); }); }
  function jump(kind) {
    var all = Array.prototype.slice.call(document.querySelectorAll('.reveal .slides ' + (kind === 'w' ? '.dev-w' : '.dev-n')));
    if (!all.length) return;
    var cur = Reveal.getCurrentSlide(), i;
    if (last[kind] && cur.contains(last[kind])) i = all.indexOf(last[kind]) + 1;
    else i = all.findIndex(function (x) { return cur.contains(x) || (cur.compareDocumentPosition(x) & 4); });
    if (i < 0 || i >= all.length) i = 0;
    var target = all[i], ix = Reveal.getIndices(target.closest('section')); last[kind] = target;
    Reveal.slide(ix.h, ix.v);
    clearFlash();   // the one flashed before goes quiet when the jump moves on; the last one goes quiet after a moment
    flashTimer = setTimeout(function () { target.classList.add('dev-flash'); flashClear = setTimeout(clearFlash, 1600); }, 450);
  }
  function panelSetup() {
    var row = el('div', 'row'), sw = el('button', '', 'Dev marks: on');
    sw.onclick = function () { var off = document.body.classList.toggle('dev-off'); sw.textContent = 'Dev marks: ' + (off ? 'off' : 'on'); };
    var w = el('button'), n = el('button');
    w.title = 'Written sentences: click to jump to the next'; n.title = 'Typed figures: click to jump to the next';
    w.onclick = function () { jump('w'); }; n.onclick = function () { jump('n'); };
    row.appendChild(sw); row.appendChild(w); row.appendChild(n); panel.appendChild(row);
    var nw = document.querySelectorAll('.reveal .slides .dev-w').length, nn = document.querySelectorAll('.reveal .slides .dev-n').length;
    w.textContent = 'Written sentences: ' + nw; n.textContent = 'Typed figures: ' + nn;
    var saved = null; try { saved = JSON.parse(sessionStorage.getItem('devSaved') || 'null'); sessionStorage.removeItem('devSaved'); } catch (e) { saved = null; }
    if (saved) {
      var wn = el('div', 'warn'), x = el('button', '', 'close'); x.style.float = 'right'; x.onclick = function () { wn.remove(); };
      wn.appendChild(x); wn.appendChild(el('div', '', 'Saved ' + saved.label + '. Build warnings for this slide: ' + (saved.warnings.length ? '' : 'none')));
      saved.warnings.forEach(function (l) { wn.appendChild(el('div', '', '- ' + l)); });
      panel.appendChild(wn);
    }
    document.body.appendChild(panel);
  }

  function init() {
    setup(); scale(); Reveal.on('resize', scale);
    if (!EXPORT) panelSetup();
  }
  if (Reveal.isReady()) init(); else Reveal.on('ready', init);
})();
