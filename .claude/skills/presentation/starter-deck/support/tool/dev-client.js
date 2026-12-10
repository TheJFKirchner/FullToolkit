/* The dev view of a deck: labels, source card, marks on text, calculated figures as locked chips, click to reword. Read by deck.js dev and screenshot.js --dev; never part of a normal build. */
(function () {
  var META = JSON.parse(document.getElementById('dev-meta').textContent);
  var EXPORT = location.search.indexOf('export') !== -1;
  if (EXPORT) document.body.classList.add('dev-export');   // a contact sheet has no mouse: its labels stay shown
  var INK = '#0b1f3a', LIGHT = '#e6edf5', MONO = 'Consolas, Menlo, "DejaVu Sans Mono", monospace';
  var css = [
    '.dev-pill{position:absolute;top:6px;right:6px;z-index:60;transform-origin:100% 0;transform:scale(var(--dev-inv,1));background:' + INK + ';color:' + LIGHT + ';font:13px ' + MONO + ';padding:2px 7px;border-radius:3px;cursor:pointer;opacity:.75;white-space:nowrap;line-height:1.3}',   // always shown in dev mode; it sits over the corner, nothing moves
    '.reveal .slides section > .dev-pill:hover,.dev-pill.dev-pin{opacity:1}',
    'body.dev-off .dev-pill,body.dev-off #dev-tip{display:none!important}',
    '.dev-s{-webkit-box-decoration-break:clone;box-decoration-break:clone}',
    'body:not(.dev-off) .dev-f{background:rgba(22,163,74,0.12)}',
    'body:not(.dev-off) .dev-k,body:not(.dev-off) .dev-kh{background:rgba(22,163,74,0.30)}',   // a calculated figure: a stronger green than its sentence; marks are highlights only, never underlines
    '.dev-chip{background:#d1d5db!important;color:#0b1f3a;border-radius:10px;padding:0 7px;margin:0 1px;border-bottom:none!important;cursor:default;white-space:nowrap}',
    'body:not(.dev-off) .dev-w{background:rgba(220,38,38,0.13)}',
    'body:not(.dev-off) .dev-n{background:rgba(220,38,38,0.30)}',
    'body:not(.dev-off) .dev-c{background:rgba(245,158,11,0.20)}',
    'body:not(.dev-off) .dev-c .dev-n,body:not(.dev-off) .dev-n.dev-c{background:rgba(245,158,11,0.45)}',
    '#dev-tick{position:fixed;display:none;z-index:9998;width:22px;height:22px;padding:0;box-sizing:border-box;font:13px/20px ' + MONO + ';text-align:center;color:' + LIGHT + ';background:' + INK + ';border:1px solid #5b7189;border-radius:3px;cursor:pointer}',
    '#dev-tick:hover{background:#1c3a63}#dev-tick.on{background:#d97706;border-color:#d97706;color:#fff}',
    'body.dev-off #dev-tick{display:none!important}',
    'body:not(.dev-off) [data-dev-edit]{cursor:text}',
    'body:not(.dev-off) [data-dev-edit]:hover{outline:1px dashed rgba(220,38,38,.7);outline-offset:3px}',
    '.dev-editing{outline:2px solid #1d4ed8!important;outline-offset:3px!important}',
    '.dev-editing [contenteditable],.dev-editing[contenteditable]{outline:1px solid rgba(147,197,253,.55)!important;outline-offset:1px}',
    '.dev-flash{outline:3px solid #dc2626;outline-offset:3px;animation:devflash 1.4s ease-out 1}',
    '@keyframes devflash{from{outline-color:#dc2626}to{outline-color:transparent}}',
    '#dev-panel,#dev-tip,#dev-bar{font:12px/1.35 ' + MONO + ';color:' + LIGHT + ';background:' + INK + ';border-radius:4px;z-index:9999}',
    '#dev-panel{position:fixed;top:8px;left:50%;transform:translateX(-50%);padding:4px 8px;max-width:calc(100vw - 16px);box-sizing:border-box}',
    '#dev-panel .row{display:flex;gap:10px;align-items:center;white-space:nowrap}',
    '#dev-panel button,#dev-bar button{font:inherit;color:inherit;background:transparent;border:1px solid #5b7189;border-radius:3px;padding:1px 7px;cursor:pointer}',
    '#dev-panel button:hover,#dev-bar button:hover{background:#1c3a63}',
    '#dev-panel button.dev-done,#dev-panel button.dev-done:hover{background:#166534;border-color:#22c55e;color:#dcfce7;cursor:default}',   // every item of the count checked
    '#dev-panel .warn{max-width:520px;margin-top:4px;border-top:1px solid #5b7189;padding-top:4px;max-height:180px;overflow:auto;white-space:normal}',
    '#dev-tip{position:fixed;display:none;padding:4px 8px;max-width:420px;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.35)}',
    '#dev-tip.pinned{pointer-events:auto;user-select:text;-webkit-user-select:text;cursor:text}',
    '#dev-tip .dev-spotbtn{font:inherit;color:inherit;background:transparent;border:1px solid #5b7189;border-radius:3px;padding:0 5px;margin:2px 2px 0 0;cursor:pointer}#dev-tip .dev-spotbtn:hover{background:#1c3a63}',
    '#dev-tip summary{cursor:pointer;color:#9fc5ff}#dev-tip details{margin-top:3px}',
    '#dev-tip b{color:#9fc5ff;font-weight:600}',
    '#dev-tip .ln{margin-top:2px;word-break:break-word}',
    '#dev-bar{position:fixed;display:none;padding:4px 8px;gap:4px 8px;align-items:center;flex-wrap:wrap;box-sizing:border-box;width:max-content}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'dev-style'; st.textContent = css; document.head.appendChild(st);

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function escA(t) { return esc(t).replace(/"/g, '&quot;'); }
  function short(label) { return label.split(' ')[0]; }

  /* ---- marks: per sentence; a sentence holding a figure the data fills is a formula sentence, any other is written ---- */
  var FIG = /(?<![\w.$]|(?:19|20)\d\d[-\u2013/])\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:\s?(?:K|M|B|bn|k|m)\b|%)?/g;
  /* a figure the data fills is an element with data-calc (its placeholder; the build writes it only into the dev page): its sentence is a formula sentence.
     Each character carries that element (or null) so the figure can be marked, named on hover and kept whole while editing. */
  function flat(node, bold, out, calc, note) {
    Array.prototype.forEach.call(node.childNodes, function (c) {
      if (c.nodeType === 3) { var s = c.nodeValue; for (var i = 0; i < s.length; i++) out.push([s[i], bold, calc || null, note || null]); }
      else if (c.nodeType === 1) { if (c.tagName === 'BR') out.push([' ', bold, calc || null, note || null]); else flat(c, bold || c.tagName === 'STRONG' || c.tagName === 'B', out, calc || (c.hasAttribute('data-calc') ? c : null), note || (c.hasAttribute('data-note') ? c : null)); }
    });
  }
  function calcOpen(c) { return '<span class="dev-k" data-calc="' + escA(c.getAttribute('data-calc')) + '" data-calc-metric="' + escA(c.getAttribute('data-calc-metric') || '') + '" data-calc-fmt="' + escA(c.getAttribute('data-calc-fmt') || '') + '">'; }
  function markHtml(block) {
    var out = []; flat(block, false, out);
    var txt = out.map(function (x) { return x[0]; }).join('');
    if (!txt.trim()) return null;
    var cut = out.map(function (x) { return x[2] ? 'A' : x[0]; }).join('');   // a calculated figure counts as a capital, so where sentences end does not move with the data
    var sample = /^\s*WORD:/.test(txt), segs = [], start = 0, m, re = /[.!?]["')\]\u201d\u2019]*\s+(?=[A-Z0-9"'\u201c\u2018$\u00a3\u20ac(])/g;   // a sentence ends before a capital, a figure or a quote, so "e.g. the" stays one
    while ((m = re.exec(cut))) { segs.push([start, m.index + m[0].replace(/\s+$/, '').length]); start = m.index + m[0].length; }
    segs.push([start, txt.replace(/\s+$/, '').length]);
    for (var j = segs.length - 2; j >= 0; j--) {   // a bold lead-in ("<strong>The smallest month.</strong> It was $320K.") is part of the sentence after it
      var allBold = true; for (var c = segs[j][0]; c < segs[j][1]; c++) if (!out[c][1] && /\S/.test(txt[c])) { allBold = false; break; }
      if (allBold && segs[j][1] > segs[j][0]) segs.splice(j, 2, [segs[j][0], segs[j + 1][1]]);
    }
    var pieces = [];   // a note (written by hand, kept in the words file in slides/commentary/) is a sentence of its own, whatever stands beside it
    segs.forEach(function (sg) {
      var a = sg[0];
      for (var i = sg[0]; i <= sg[1]; i++) {
        if (i === sg[1] || (i > a && out[i][3] !== out[i - 1][3])) { if (i > a && /\S/.test(txt.slice(a, i))) pieces.push([a, i, out[a][3] ? out[a][3].getAttribute('data-note') : null]); a = i; }
      }
    });
    segs = pieces;
    var fig = []; while ((m = FIG.exec(txt))) {
      if (/^(19|20)\d\d$/.test(m[0])) continue;
      // a match that runs into a calculated figure is typed only when it adds a digit of its own; a "%" or "$" beside the figure is its unit
      var calcIn = false, ownDigit = false; for (var q0 = m.index; q0 < m.index + m[0].length; q0++) { if (out[q0][2]) calcIn = true; else if (/\d/.test(txt[q0])) ownDigit = true; }
      if (calcIn && !ownDigit) continue;
      for (var k = m.index; k < m.index + m[0].length; k++) fig[k] = true;
    }
    var html = '', gap = 0;
    segs.forEach(function (sg, si) {
      if (sg[1] <= sg[0]) return;
      html += esc(txt.slice(gap, sg[0]));
      var formula = false, typed = false; for (var q = sg[0]; q < sg[1]; q++) { if (out[q][2]) formula = true; else if (fig[q]) typed = true; }
      // what a tick can check (data-dev-u): a written sentence (w), and a formula sentence holding a typed figure (t)
      html += '<span class="dev-s ' + (formula ? 'dev-f' + (typed ? ' dev-t' : '') : 'dev-w') + (sample ? ' dev-sample' : '') + '"' + (sg[2] ? ' data-note-id="' + escA(sg[2]) + '"' : '') + (!formula ? ' data-dev-u="w"' : typed ? ' data-dev-u="t"' : '') + '>';
      var b = false, f = false, k = null;
      for (var i = sg[0]; i < sg[1]; i++) {
        var nb = out[i][1], nf = !!fig[i] && !out[i][2], nk = out[i][2];
        if (nb !== b || nf !== f || nk !== k) { if (k) html += '</span>'; if (f) html += '</span>'; if (b) html += '</strong>'; b = nb; f = nf; k = nk; if (b) html += '<strong>'; if (f) html += '<span class="dev-n">'; if (k) html += calcOpen(k); }
        html += esc(out[i][0]);
      }
      if (k) html += '</span>'; if (f) html += '</span>'; if (b) html += '</strong>';
      html += '</span>'; gap = sg[1];
    });
    return html + esc(txt.slice(gap));
  }
  function markBlock(b, readonly) {
    b._clean = b.innerHTML;
    if (readonly) { if (b.textContent.trim()) { b.classList.add('dev-w'); b.dataset.devU = 'w'; } return; }   // markup the editor cannot keep: the block is marked whole
    var h = markHtml(b); if (h !== null) b.innerHTML = h;
  }

  /* ---- checked state: per slide (named here by its key, results.html#<id>; the file keeps it by slide id), a fingerprint of each checked sentence's words (kept in dev-checked.json through the dev server;
     the server sends the checks stored) ---- */
  function fpOf(s) { var h1 = 0xdeadbeef, h2 = 0x41c6ce57, c; for (var i = 0; i < s.length; i++) { c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return ('00000000' + (h2 >>> 0).toString(16)).slice(-8) + ('00000000' + (h1 >>> 0).toString(16)).slice(-8); }
  /* the words a fingerprint is taken over: the text, a calculated figure counting as its placeholder ({largest:$short}), so a check
     survives new data and goes when the words change. Text with no calculated figure gives its plain words, as before. */
  function words(n) {
    var s = '';
    (function w(x) { Array.prototype.forEach.call(x.childNodes, function (c) { if (c.nodeType === 3) s += c.nodeValue; else if (c.nodeType === 1) { if (c.hasAttribute('data-calc')) s += '{' + c.getAttribute('data-calc') + '}'; else w(c); } }); })(n);
    return s.replace(/\s+/g, ' ').trim();
  }
  var checked = {};   // file -> { fingerprint: true }
  function setChecked(map) { checked = {}; Object.keys(map || {}).forEach(function (f) { checked[f] = {}; (map[f] || []).forEach(function (x) { checked[f][x] = true; }); }); }
  setChecked(META.checked);
  var UNIT = '[data-dev-u]';   // what a tick can check: a written sentence or a block marked whole (w), a formula sentence holding a typed figure (t), a typed hero number (h)
  function isHero(u) { return u.dataset.devU === 'h'; }
  function stamp(sec, file) {
    Array.prototype.forEach.call(sec.querySelectorAll(UNIT), function (u) { u.dataset.devFp = fpOf((isHero(u) ? 'hero|' + u.getAttribute('data-spot') + '|' : '') + words(u)); });
    applyChecked(sec, file);
  }
  /* checked text is orange (dev-c) in place of its red; a formula sentence stays green under it when unchecked */
  function applyChecked(sec, file) {
    Array.prototype.forEach.call(sec.querySelectorAll(UNIT), function (u) {
      var on = !!(u.dataset.devFp && checked[file] && checked[file][u.dataset.devFp]);
      u.classList.toggle('dev-c', on); if (u.dataset.devU === 'w') u.classList.toggle('dev-w', !on);
    });
  }
  function applyAll() { Object.keys(sections).forEach(function (f) { applyChecked(sections[f], f); }); }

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
        else if (/^figure/.test(sp.name) && node.querySelector('[data-calc]')) Array.prototype.forEach.call(node.querySelectorAll('[data-calc]'), function (c) { c.classList.add('dev-kh'); });   // a figure written as a placeholder: a calculated figure, not editable here
        else if (/^figure/.test(sp.name) && sp.kind === 'other' && /\d/.test(node.textContent) && !node.matches('[data-slot]') && !node.querySelector('[data-slot]')) {   // a hero number typed into a figure spot: not tied to data, not editable here
          node._clean = node.innerHTML; node.classList.add('dev-n'); node.dataset.devU = 'h'; node.dataset.devReason = 'not editable here: ask for the change by label';
        } else if (sp.kind === 'list') Array.prototype.forEach.call(node.children, function (li, i) { li.dataset.i = i; markBlock(li, !sp.editable); });
        if (sp.editable && META.server) node.setAttribute('data-dev-edit', '1');
      });
      sec._sm = sm;
      heroes(sec); visualNotes();
      stamp(sec, sm.file);
    });
  }
  /* the figures of a table or hero card (a visual script returning HTML) all come from its rows: calculated figures, not editable
     here. The runtime draws them after load and again on every redraw (item:draw), so they are marked each time. */
  function heroes(sec) {
    var vis = (sec._sm && sec._sm.visuals) || {};
    Array.prototype.forEach.call(sec.querySelectorAll('[data-visual][data-visual-file]:not(.chart)'), function (box) {
      var v = vis[box.getAttribute('data-visual-file')]; if (!v) return;
      Array.prototype.forEach.call(box.querySelectorAll('.lib-big, .kpi-value, td'), function (n) {
        if (n.children.length || !/\d/.test(n.textContent)) return;
        n.classList.add('dev-kh'); n.setAttribute('data-calc-metric', 'from ' + v.source + ' (' + box.getAttribute('data-visual-file') + ')'); n.setAttribute('data-calc-fmt', v.format || 'none');
      });
    });
  }
  /* a note a visual's text box shows: marked as written text with a tick, like any written sentence (its hover names it; reword it in the words file) */
  function visualNotes() { Array.prototype.forEach.call(document.querySelectorAll('[data-visual] [data-note]'), function (n) { if (!n.classList.contains('dev-c')) n.classList.add('dev-w'); n.dataset.devU = 'w'; }); }
  window.addEventListener('item:draw', function () {
    Object.keys(sections).forEach(function (f) { heroes(sections[f]); }); visualNotes();
    if (!editing) { Object.keys(sections).forEach(function (f) { stamp(sections[f], f); }); updateCounts(); }   // a redrawn note gets its fingerprint and check again
  });

  /* ---- scale: labels keep their size on screen whatever reveal.js scales the slide to ---- */
  function scale() { document.documentElement.style.setProperty('--dev-inv', String(1 / (Reveal.getScale() || 1))); }

  /* ---- hover: part names, and the source card on a label ---- */
  var tip = el('div'); tip.id = 'dev-tip'; document.body.appendChild(tip);
  var pinned = false, pinPill = null;
  function unpin() { pinned = false; tip.classList.remove('pinned'); tip.style.display = 'none'; if (pinPill) pinPill.classList.remove('dev-pin'); pinPill = null; }
  function place(e) {
    var w = tip.offsetWidth, h = tip.offsetHeight, x = e.clientX + 14, y = e.clientY + 16;
    if (x + w > innerWidth - 6) x = Math.max(6, e.clientX - w - 14);
    if (y + h > innerHeight - 6) y = Math.max(6, e.clientY - h - 14);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function refOf(sm, head, file) { return head + ', deck ' + sm.deck + ', file ' + (file || sm.path) + (sm.reads ? ', reads ' + sm.reads : ''); }   // file: the slide's place (slides/<file>.html#<id>), or a chart part's block (slides/<file>.visual.js#<id>); the source: the map's "draws" line
  /* the source card: the slide's label as its heading, then Data (left out when empty), every line "Key: value" */
  function line(key, value) { var d = el('div', 'ln'); d.appendChild(el('b', '', key)); d.appendChild(document.createTextNode(': ' + value)); return d; }
  function cardLines(sm, pin) {
    var c = sm.card, h = el('div'); h.appendChild(el('b', '', sm.label)); tip.appendChild(h);
    if (c.data) tip.appendChild(line('Data', c.data));
  }
  function showCard(sm) { tip.innerHTML = ''; cardLines(sm, false); tip.style.display = 'block'; }
  function flashText(node, text) {   // "copied" for a moment in place of a label or button's own words, at the same size
    if (node._was === undefined) node._was = node.textContent;
    node.textContent = text; clearTimeout(node._t); node._t = setTimeout(function () { node.textContent = node._was; node._was = undefined; }, 1200);
  }
  function details(sm) {   // a closed "Details" on a pinned card: File, Library item, Source line, Figures, Built
    var det = el('details'), sum = el('summary', '', 'Details'); det.appendChild(sum);
    sm.card.details.forEach(function (l) { det.appendChild(line(l[0], l[1])); });
    tip.appendChild(det);
  }
  function showPart(e, spot, target) {
    var sec = spot.closest('section[data-dev-label]'); if (!sec) return false;
    var lines = [short(sec.dataset.devLabel) + '.' + spot.getAttribute('data-spot')];
    var kc = target.closest('.dev-k,.dev-kh,.dev-chip');
    if (kc) lines.push('calculated figure: ' + (kc.getAttribute('data-calc-metric') || '') + (kc.getAttribute('data-calc-fmt') !== null ? ', format ' + (kc.getAttribute('data-calc-fmt') || 'none (text)') : ''));
    var nt = target.closest('[data-note-id],[data-note]');
    if (nt) { var nid = nt.getAttribute('data-note-id') || nt.getAttribute('data-note'); lines.push(nid + ': ' + ((META.notes || {})[nid] || '')); }
    if (target.closest('.dev-n')) lines.push('typed figure: typed into the words, not tied to data' + (target.closest('.dev-c') ? ' (checked)' : ''));
    else if (target.closest('.dev-sample') || /^\s*WORD:/.test(spot.textContent)) lines.push('written sentence: sample wording');
    else if (target.closest('.dev-t')) lines.push('formula sentence with a typed figure: check the typed figure');
    else if (target.closest('.dev-f')) lines.push('formula sentence: follows the data');
    else if (target.closest('.dev-s') || spot.classList.contains('dev-w')) lines.push('written sentence');
    if (target.closest('.dev-c')) lines.push('checked: click the tick to uncheck');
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
    var sb = t.closest('.dev-spotbtn');
    if (sb) { copy(sb._text); flashText(sb, 'copied'); e.stopPropagation(); return; }
    if (pill) { var sm0 = pill._slide; copy(refOf(sm0, sm0.label)); flashText(pill, 'copied'); tip.innerHTML = ''; cardLines(sm0, true); var sr = el('div', 'ln'); sr.appendChild(el('b', '', 'Parts')); sr.appendChild(document.createTextNode(': '));
      var seen = {}; sm0.spots.forEach(function (sp) { var k = sp.name + '#' + sp.nth; if (seen[k]) return; seen[k] = 1; var txt = refOf(sm0, short(sm0.label) + '.' + sp.name + ' \u00b7 ' + sm0.label.split(' \u00b7 ')[1], sp.file); var b = el('button', 'dev-spotbtn', sp.name + (sp.nth ? ' #' + (sp.nth + 1) : '')); b._text = txt; b.title = 'Copy ' + txt; sr.appendChild(b); sr.appendChild(document.createTextNode(' ')); });
      tip.appendChild(sr); details(sm0); tip.style.display = 'block';
      if (pinPill) pinPill.classList.remove('dev-pin'); pinned = true; pinPill = pill; pill.classList.add('dev-pin'); tip.classList.add('pinned'); place(e); e.stopPropagation(); return; }
    if (pinned && !t.closest('#dev-tip')) unpin();
    var vn = t.closest('[data-visual] [data-note]');   // a note in a visual's text box: only the note is editable
    if (vn && META.server && !editing && !document.body.classList.contains('dev-off')) { startNoteEdit(vn); e.preventDefault(); e.stopPropagation(); return; }
    var spot = t.closest('[data-dev-edit]');
    if (spot && !document.body.classList.contains('dev-off')) startEdit(spot, e);
  }, true);

  /* ---- tick: a small button at the end of a hovered sentence checks or unchecks it ---- */
  var tick = el('button', '', '\u2713'); tick.id = 'dev-tick'; tick.type = 'button'; document.body.appendChild(tick);
  var tickUnit = null, tickTimer = null, note = null;
  function hideTick() { clearTimeout(tickTimer); tickTimer = null; tick.style.display = 'none'; if (tickUnit) { var s = tickUnit.closest('section'); if (s) s.classList.remove('dev-hot'); } tickUnit = null; }
  function showTick(u) {
    clearTimeout(tickTimer); tickTimer = null;
    if (tickUnit && tickUnit !== u) { var o = tickUnit.closest('section'); if (o) o.classList.remove('dev-hot'); }
    tickUnit = u; var sec = u.closest('section'); if (sec) sec.classList.add('dev-hot');   // the slide's label stays while the mouse is on the tick
    var rs = u.getClientRects(); if (!rs.length) { hideTick(); return; }
    var r = rs[rs.length - 1], on = u.classList.contains('dev-c');
    tick.classList.toggle('on', on); tick.title = on ? 'Checked: click to uncheck' : 'Mark as checked';
    tick.style.left = Math.max(2, Math.min(r.right + 4, innerWidth - 26)) + 'px';
    tick.style.top = Math.max(2, Math.min(r.top + (r.height - 22) / 2, innerHeight - 26)) + 'px';
    tick.style.display = 'block';
  }
  document.addEventListener('mousemove', function (e) {
    var t = e.target; if (!t.closest || document.body.classList.contains('dev-off') || EXPORT || !META.server) { return; }
    if (t === tick) { clearTimeout(tickTimer); tickTimer = null; return; }
    var u = editing ? null : t.closest(UNIT);
    if (u && u.dataset.devFp && !u.closest('.dev-editing') && u.closest('.reveal .slides')) { if (u !== tickUnit) showTick(u); else { clearTimeout(tickTimer); tickTimer = null; } }
    else if (tickUnit && !tickTimer) tickTimer = setTimeout(hideTick, 300);
  });
  Reveal.on('slidechanged', hideTick); Reveal.on('resize', hideTick);
  tick.addEventListener('mousedown', function (e) { e.preventDefault(); });
  tick.addEventListener('click', function (e) {
    e.preventDefault(); e.stopPropagation();
    if (!tickUnit) return;
    toggleChecked(tickUnit); showTick(tickUnit);
  });
  function liveFps(sec) {
    var out = {};
    Array.prototype.forEach.call(sec.querySelectorAll('[data-dev-fp]'), function (u) { out[u.dataset.devFp] = u.classList.contains('dev-c'); });
    if (editing && sec.contains(editing.sp)) { var d = el('div'); d.innerHTML = editing.marked; Array.prototype.forEach.call(d.querySelectorAll('[data-dev-fp]'), function (u) { out[u.dataset.devFp] = u.classList.contains('dev-c'); }); }
    return out;
  }
  function postChecked(body) {
    return fetch('/checked', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dev-Mode': '1' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r.ok) throw new Error(r.error || 'unknown'); setChecked(r.checked); applyAll(); updateCounts(); return r; });
  }
  function toggleChecked(u) {
    var sec = u.closest('section[data-dev-file]'), file = sec.dataset.devFile, fp = u.dataset.devFp, to = !u.classList.contains('dev-c');
    var before = {}; Object.keys(checked[file] || {}).forEach(function (x) { before[x] = true; });
    checked[file] = checked[file] || {}; if (to) checked[file][fp] = true; else delete checked[file][fp];
    applyChecked(sec, file); updateCounts();   // the same words twice on a slide go together (one fingerprint)
    // one tick is sent; the server merges it into the file as it is now (other tabs' marks kept), drops marks for words gone from this
    // slide; it answers with what now shows as checked
    var sm = META.slides.filter(function (s) { return s.file === file; })[0];
    postChecked({ file: file, version: sm && sm.version, fp: fp, on: to, live: Object.keys(liveFps(sec)) })
      .then(function () { say(''); })
      .catch(function (err) { checked[file] = before; applyChecked(sec, file); updateCounts(); say('Not saved: ' + err.message); });
  }
  function say(msg) { if (!note) return; note.textContent = msg; note.style.display = msg ? 'block' : 'none'; }

  /* ---- editing ---- */
  var editing = null, bar = el('div'); bar.id = 'dev-bar'; document.body.appendChild(bar);
  /* Escape in dev mode cancels an open edit (the edited text's own handler) and does nothing else: it never reaches the slide viewer,
     so it never opens or closes the overview. The overview stays on the O key. The normal deck is not touched. */
  window.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape' && ev.keyCode !== 27) return;
    if (editing && editing.sp.contains(ev.target)) return;   // the edited text's own handler cancels the edit and stops it there
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (editing && !editing.note) cancelEdit();   // focus outside the edited text (the Save bar): still cancels the edit
  }, true);
  function ser(n) {
    var s = '';
    Array.prototype.forEach.call(n.childNodes, function (c) {
      if (c.nodeType === 3) s += esc(c.nodeValue.replace(/ /g, ' '));
      else if (c.nodeType === 1) {
        if (c.hasAttribute('data-note')) s += '[[' + c.getAttribute('data-note') + ']]';   // a note goes back as its token: the slide file keeps the token
        else if (c.hasAttribute('data-calc')) s += '{' + c.getAttribute('data-calc') + '}';   // a calculated figure goes back as its placeholder
        else if (c.tagName === 'BR') s += ' ';
        else { var inner = ser(c); if (c.tagName === 'STRONG' || c.tagName === 'B') { if (inner.trim()) s += '<strong>' + inner + '</strong>'; } else s += /^(DIV|P|LI|UL|OL|H[1-6])$/.test(c.tagName) ? ' ' + inner + ' ' : inner; }
      }
    });
    return s;
  }
  function tidy(s) { return s.replace(/\s+/g, ' ').replace(/<\/strong><strong>/g, '').trim(); }
  /* a block that was only a note: new words typed over the whole of it are the note's new words, and the block stays its token */
  function wholeNote(node) { var m = node._clean !== undefined && cleanOf(node._clean).match(/^\[\[([A-Za-z][\w-]*)\]\]$/); return m ? m[1] : null; }
  function serBlock(node) { var id = wholeNote(node), h = tidy(ser(node)); return id && h.indexOf('[[' + id + ']]') === -1 ? '[[' + id + ']]' : h; }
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
    var list = sp.dataset.devKind === 'list', clickedLi = e && e.target && e.target.closest ? e.target.closest('li') : null;   // taken before the marks are removed: the clicked sentence's element leaves the page then
    editing = { sp: sp, list: list, marked: sp.innerHTML };
    sp.classList.add('dev-editing');
    var blocks = list ? Array.prototype.slice.call(sp.children) : [sp];
    if (list) editing.cleans = blocks.map(function (b) { return b._clean; });
    blocks.forEach(function (b) {
      b.innerHTML = b._clean; b.contentEditable = 'true';
      Array.prototype.forEach.call(b.querySelectorAll('[data-calc]'), function (c) { c.className = 'dev-chip'; c.contentEditable = 'false'; c.title = 'calculated figure: ' + (c.getAttribute('data-calc-metric') || '') + ' (locked: delete it, or cut and paste it in this text)'; });   // a locked chip
    });
    editing.chips = chipCount(sp);
    var first = blocks[0]; if (e && e.target.closest) { var li = clickedLi; if (list && li && sp.contains(li)) first = li; }
    first.focus(); var r = document.createRange(); r.selectNodeContents(first); r.collapse(false); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    bar.innerHTML = '';
    var save = el('button', '', 'Save (Ctrl+Enter)'), cancel = el('button', '', 'Cancel (Esc)'), msg = el('span', 'msg');
    save.onclick = doSave; cancel.onclick = cancelEdit; bar.appendChild(save); bar.appendChild(cancel);
    bar.appendChild(el('span', '', list ? 'Enter adds a bullet; an emptied bullet is removed' : '')); bar.appendChild(msg);
    bar.style.display = 'flex'; placeBar(sp); tip.style.display = 'none';
    sp.addEventListener('keydown', onKey, true); sp.addEventListener('paste', onPaste, true); sp.addEventListener('copy', onCopy, true); sp.addEventListener('cut', onCopy, true); sp.addEventListener('mousedown', onChipDown, true); sp.addEventListener('drop', function (ev) { ev.preventDefault(); }, true);
  }
  /* a note inside a visual's text box: the note's span alone is made editable and saved to the words file; the rest of the box is untouched */
  function startNoteEdit(n) {
    var was = n.textContent, id = n.getAttribute('data-note'), slide = n.closest('section[data-dev-file]');
    editing = { sp: n, note: true };
    n.classList.add('dev-editing'); n.contentEditable = 'true'; n.focus();
    var r = document.createRange(); r.selectNodeContents(n); r.collapse(false); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    bar.innerHTML = '';
    var save = el('button', '', 'Save (Ctrl+Enter)'), cancel = el('button', '', 'Cancel (Esc)'), msg = el('span', 'msg');
    function stop() { n.removeEventListener('keydown', key, true); n.classList.remove('dev-editing'); n.removeAttribute('contenteditable'); bar.style.display = 'none'; editing = null; }
    function cancelN() { n.textContent = was; stop(); }
    function saveN() {
      var now = n.textContent.replace(/\s+/g, ' ').trim();
      if (!now) { msg.textContent = 'The note is empty: nothing saved.'; return; }
      if (now === was.replace(/\s+/g, ' ').trim()) { cancelN(); return; }
      msg.textContent = 'Saving...';
      fetch('/note', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dev-Mode': '1' }, body: JSON.stringify({ id: id, commentary: now }) })
        .then(function (r) { return r.json(); })
        .then(function (r) { if (!r.ok) { msg.textContent = 'Not saved: ' + (r.error || 'unknown'); return; } sessionStorage.setItem('devSaved', JSON.stringify({ label: short(slide.dataset.devLabel) + '.' + id, file: slide.dataset.devFile, warnings: [] })); location.reload(); })
        .catch(function (e) { msg.textContent = 'Not saved: ' + e.message; });
    }
    function key(ev) { ev.stopPropagation(); if (ev.key === 'Escape') { ev.preventDefault(); cancelN(); } else if (ev.key === 'Enter') { ev.preventDefault(); saveN(); } }
    n.addEventListener('keydown', key, true);
    save.onclick = saveN; cancel.onclick = cancelN; bar.appendChild(save); bar.appendChild(cancel); bar.appendChild(msg);
    bar.style.display = 'flex'; placeBar(n); tip.style.display = 'none';
  }
  function endEdit() {
    var sp = editing.sp; sp.removeEventListener('keydown', onKey, true); sp.removeEventListener('paste', onPaste, true); sp.removeEventListener('copy', onCopy, true); sp.removeEventListener('cut', onCopy, true); sp.removeEventListener('mousedown', onChipDown, true); clip = null;
    sp.classList.remove('dev-editing'); bar.style.display = 'none'; editing = null;
  }
  function cancelEdit() {
    var sp = editing.sp, m = editing.marked, cleans = editing.cleans; endEdit(); sp.removeAttribute('contenteditable'); sp.innerHTML = m;
    if (cleans) Array.prototype.forEach.call(sp.children, function (li, i) { li._clean = cleans[i]; });   // the bullets are new elements: keep their source text for the next edit
    var sec = sp.closest('section[data-dev-file]'); if (sec) { applyChecked(sec, sec.dataset.devFile); updateCounts(); }
  }
  /* a click on a chip puts the caret beside it (the chip itself takes no typing) */
  function onChipDown(ev) {
    var chip = ev.target.closest && ev.target.closest('.dev-chip'); if (!chip) return;
    ev.preventDefault();
    var r = chip.getBoundingClientRect(), rg = document.createRange(), sel = getSelection();
    if (ev.clientX < r.left + r.width / 2) rg.setStartBefore(chip); else rg.setStartAfter(chip);
    rg.collapse(true); sel.removeAllRanges(); sel.addRange(rg);
  }
  /* a cut or copied chip stays a chip when pasted back into the same text; anywhere else its visible words paste as plain text */
  var clip = null;
  function onCopy(ev) {
    var sel = getSelection(); if (!sel.rangeCount || sel.isCollapsed) return;
    var rg = sel.getRangeAt(0).cloneRange(), a = rg.startContainer, b = rg.endContainer;   // a selection that starts or ends inside a chip takes the whole chip
    var ca = (a.nodeType === 1 ? a : a.parentElement).closest('.dev-chip'), cb = (b.nodeType === 1 ? b : b.parentElement).closest('.dev-chip');
    if (ca) rg.setStartBefore(ca); if (cb) rg.setEndAfter(cb);
    if (ca || cb) { sel.removeAllRanges(); sel.addRange(rg); }
    var d = el('div'); d.appendChild(rg.cloneContents());
    if (!d.querySelector('.dev-chip') || d.querySelector('li')) { clip = null; return; }
    clip = { sp: editing.sp, text: d.textContent.replace(/\s+/g, ' '), html: d.innerHTML };
    ev.preventDefault(); ev.clipboardData.setData('text/plain', d.textContent);
    if (ev.type === 'cut') document.execCommand('delete');
  }
  /* a pasted chip may only put back one that left: never more of a figure than the text held when the edit began */
  function chipCount(root) { var c = {}; Array.prototype.forEach.call(root.querySelectorAll('[data-calc]'), function (x) { var k = x.getAttribute('data-calc'); c[k] = (c[k] || 0) + 1; }); return c; }
  function moreChips(html) { var d = el('div'); d.innerHTML = html; var add = chipCount(d), now = chipCount(editing.sp); return Object.keys(add).some(function (k) { return (now[k] || 0) + add[k] > (editing.chips[k] || 0); }); }
  function onPaste(ev) {
    ev.preventDefault(); var t = (ev.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' ');
    var sel = getSelection();
    if (clip && clip.sp === editing.sp && t === clip.text && sel.rangeCount && editing.sp.contains(sel.anchorNode) && !moreChips(clip.html)) {   // the chip is put back as an element (insertHTML would drop its marks)
      var rg = sel.getRangeAt(0), d = el('div'), frag = document.createDocumentFragment(); d.innerHTML = clip.html; while (d.firstChild) frag.appendChild(d.firstChild);
      var tail = frag.lastChild; rg.deleteContents(); rg.insertNode(frag); rg.setStartAfter(tail); rg.collapse(true); sel.removeAllRanges(); sel.addRange(rg);
    } else document.execCommand('insertText', false, t);
  }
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
    var noteEdits = [], seenN = {};   // reworded notes: new words go to the words file
    (editing.list ? Array.prototype.slice.call(sp.children) : [sp]).forEach(function (b) {
      var o = el('div'); o.innerHTML = b._clean;
      var wn = wholeNote(b);
      if (wn && !b.querySelector('[data-note]') && o.querySelector('[data-note]')) {   // the span was typed over: the block's words are the note's words
        var nw = b.textContent.replace(/\s+/g, ' ').trim(), ow = o.textContent.replace(/\s+/g, ' ').trim();
        if (nw && nw !== ow && !seenN[wn]) { seenN[wn] = 1; noteEdits.push({ id: wn, commentary: nw }); }
        return;
      }
      Array.prototype.forEach.call(b.querySelectorAll('[data-note]'), function (n) {
        var id = n.getAttribute('data-note'), was = o.querySelector('[data-note="' + id + '"]'), now = n.textContent.replace(/\s+/g, ' ').trim();
        if (!seenN[id] && was && now && now !== was.textContent.replace(/\s+/g, ' ').trim()) { seenN[id] = 1; noteEdits.push({ id: id, commentary: now }); }
      });
    });
    if (!changed && !noteEdits.length) { cancelEdit(); return; }
    setBar('Saving...');
    var saveNotes = noteEdits.reduce(function (p, ne) {
      return p.then(function () { return fetch('/note', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dev-Mode': '1' }, body: JSON.stringify(ne) }).then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw new Error(r.error || 'unknown'); }); });
    }, Promise.resolve());
    if (!changed) { saveNotes.then(function () { sessionStorage.setItem('devSaved', JSON.stringify({ label: short(slide.dataset.devLabel) + '.' + body.name, file: sm.file, warnings: [] })); location.reload(); }).catch(function (e) { setBar('Not saved: ' + e.message); }); return; }
    saveNotes.then(function () { return fetch('/save', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dev-Mode': '1' }, body: JSON.stringify(body) })
    }).then(function (r) { return r.json(); })
      .then(function (r) {
        if (!r.ok) { setBar('Not saved: ' + (r.error || 'unknown')); return; }
        sessionStorage.setItem('devSaved', JSON.stringify({ label: short(slide.dataset.devLabel) + '.' + body.name, file: sm.file, warnings: r.warnings }));
        location.reload();
      }).catch(function (e) { setBar('Not saved: ' + e.message); });
  }

  /* ---- corner: switch, counts with jump-to-next, warnings after a save ---- */
  var panel = el('div'); panel.id = 'dev-panel';
  var last = { w: null, n: null }, counts = {};
  var flashed = null, flashTimer = null, flashClear = null;
  function clearFlash() { clearTimeout(flashTimer); clearTimeout(flashClear); Array.prototype.forEach.call(document.querySelectorAll('.dev-flash'), function (x) { x.classList.remove('dev-flash'); }); }
  function isChecked(x) { return x.matches('.dev-c') || !!x.closest('.dev-c'); }
  function items(kind) { return Array.prototype.slice.call(document.querySelectorAll('.reveal .slides ' + (kind === 'w' ? '[data-dev-u="w"]' : '.dev-n'))); }   // written sentences (and blocks marked whole); typed figures
  function jump(kind) {
    var all = items(kind).filter(function (x) { return !isChecked(x); });   // checked text is skipped; none left (a green count): nothing happens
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
  var countBtn = null;
  function updateCounts() {
    if (!countBtn) return;
    [['w', 'Written'], ['n', 'Typed']].forEach(function (k) {   // green once there is at least one and every one is checked (for the whole deck)
      var all = items(k[0]), done = all.filter(isChecked).length, b = countBtn[k[0]], green = all.length > 0 && done === all.length;
      b.textContent = k[1] + ': ' + all.length + ' (' + done + ' checked)';
      b.classList.toggle('dev-done', green);
      b.title = green ? 'Every one checked' : (k[0] === 'w' ? 'Written sentences' : 'Typed figures') + ' (checked ones in brackets): click to jump to the next unchecked one';
    });
  }
  function panelSetup() {
    var row = el('div', 'row'), sw = el('button', '', 'Dev marks: on');
    sw.onclick = function () { var off = document.body.classList.toggle('dev-off'); sw.textContent = 'Dev marks: ' + (off ? 'off' : 'on'); };
    var w = el('button'), n = el('button');
    w.onclick = function () { jump('w'); }; n.onclick = function () { jump('n'); };
    row.appendChild(sw); row.appendChild(w); row.appendChild(n); panel.appendChild(row);
    countBtn = { w: w, n: n }; updateCounts();
    var saved = null; try { saved = JSON.parse(sessionStorage.getItem('devSaved') || 'null'); sessionStorage.removeItem('devSaved'); } catch (e) { saved = null; }
    if (saved) {
      var wn = el('div', 'warn'), x = el('button', '', 'close'); x.style.float = 'right'; x.onclick = function () { wn.remove(); };
      wn.appendChild(x); wn.appendChild(el('div', '', 'Saved ' + saved.label + '. Build warnings for this slide: ' + (saved.warnings.length ? '' : 'none')));
      saved.warnings.forEach(function (l) { wn.appendChild(el('div', '', '- ' + l)); });
      panel.appendChild(wn);
    }
    note = el('div', 'warn'); note.style.display = 'none'; panel.appendChild(note);
    document.body.appendChild(panel);
    // after a save: the edited slide's marks are cut to the words now on it, so retyping a checked sentence's old words does not bring its check back
    if (saved && saved.file && META.server && sections[saved.file]) {
      var sm = META.slides.filter(function (s) { return s.file === saved.file; })[0];
      postChecked({ file: saved.file, version: sm.version, live: Object.keys(liveFps(sections[saved.file])), prune: true }).catch(function (err) { say('Checked marks not tidied: ' + err.message); });
    }
  }

  function init() {
    setup(); scale(); Reveal.on('resize', scale);
    if (!EXPORT) panelSetup();
  }
  if (Reveal.isReady()) init(); else Reveal.on('ready', init);
})();
