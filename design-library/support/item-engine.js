/* item-engine.js: the shared engine (host-runtime.js, fit to the frame, replay, theme messages), for the preview.html of every folder item. Written by build-index.js; do not edit. */
window.ItemEngineInside = true;
/* host-runtime.js: the design library's one shared runtime (the design-plus skill's references/writing-a-picture.md). Copied verbatim into
   every output, after ECharts, the theme tokens and host.css; never edited by hand. Two parts in one file:
   - The core, no DOM (module.exports in Node): header(text), helpers(tokens) gives h, run(text, files, tokens, opts) gives
     { out, header, checks, error }, checks(out, rows, header), lint(text, files, opts), format(value, spec), fmt(spec),
     cellValue(text), tokens(theme), kindOf(out), parseNote(line), specOk(spec).
   - The page part, only where document exists: theme, number formats, tooltip, maps, label spacing, the accessibility table,
     slides' static sample charts (.chart[data-echart] JSON) and visual scripts ([data-visual] boxes).
     ItemHost.draw() redraws all; ItemHost.drawVisual(box, text?, files?) draws one visual; ItemHost.run(text, files) runs one
     script with this page's theme; ItemHost.prepare(option, box) readies an option for a page drawing with its own ECharts. */
(function () {
  /* ================= the core: no DOM (its own scope: the page part below has names of its own) ================= */
  var core = (function () {
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var NUMBER = /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/;
  /* the row-value rule for a CSV cell: a number is a number, an empty cell null, any other text a string */
  function cellValue(s) { if (s == null) return null; var t = String(s); if (!t.trim()) return null; return NUMBER.test(t.trim()) ? Number(t.trim()) : t; }
  function escHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* ---------- number formats ---------- */
  /* a spec: ",", "$,", "short", "$short" (each may end in .0 to .3: that many decimals, always shown), "$cents", ".0%" to ".3%",
     "month", "text", a pattern holding {v}; "+" before any. A format const may also be a map { "<column>": "<spec>" }: specFor
     picks the column's spec (a column not in the map: ","). */
  var SPEC = /^\+?((,|\$,|short|\$short)(\.[0-3])?|\$cents|\.[0-3]%)$/;
  function specOk(spec) {
    if (typeof spec !== 'string') return false;
    if (/\{v(\.[0-3])?\}/.test(spec)) return true;
    if (spec === 'month' || spec === 'text') return true;
    return SPEC.test(spec);
  }
  function isMap(spec) { return !!spec && typeof spec === 'object' && !Array.isArray(spec); }
  function specFor(spec, column) {
    if (!isMap(spec)) return spec;
    var s = column != null && Object.prototype.hasOwnProperty.call(spec, column) ? spec[column] : null;
    return typeof s === 'string' ? s : ',';
  }
  function group(a, lo, hi) { return a.toLocaleString('en-US', { minimumFractionDigits: lo, maximumFractionDigits: hi }); }
  /* one decimal, dropped when .0 (dp null); or exactly dp decimals */
  function short1(a, dp) {
    var units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K'], [1, '']], k = 0, d = dp == null ? 1 : dp, p = Math.pow(10, d);
    while (k < units.length - 1 && a < units[k][0]) k++;
    var n = Math.round(a / units[k][0] * p) / p;
    if (n >= 1000 && k > 0) { k--; n = Math.round(a / units[k][0] * p) / p; }
    return group(n, dp == null ? 0 : d, d) + units[k][1];
  }
  /* column: with a map spec, the column the value comes from */
  function format(v, spec, column) {
    if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) return '';
    spec = specFor(spec, column);
    spec = spec == null ? ',' : String(spec);
    if (/\{v(\.[0-3])?\}/.test(spec)) return spec.replace(/\{v(?:\.([0-3]))?\}/g, function (m, d) { return format(v, d ? ',.' + d : ','); });   /* {v.1}: one decimal always */
    if (spec === 'text') return String(v);
    if (spec === 'month') { var m = /^(\d{4})-(\d{2})/.exec(String(v)); return m && +m[2] >= 1 && +m[2] <= 12 ? MON[+m[2] - 1] + ' ' + m[1].slice(2) : String(v); }
    var sign = spec.charAt(0) === '+';
    if (sign) spec = spec.slice(1);
    var n = typeof v === 'number' ? v : (typeof v === 'string' && NUMBER.test(v.trim()) ? Number(v.trim()) : NaN);
    if (isNaN(n)) return String(v);
    var a = Math.abs(n), pct = /^\.(\d)%$/.exec(spec), dm = /\.(\d)$/.exec(spec), dp = dm && !pct ? +dm[1] : null, base = dp == null ? spec : spec.slice(0, -2), s;
    if (pct) s = (a * 100).toFixed(+pct[1]) + '%';
    else if (base === 'short' || base === '$short') s = short1(a, dp);
    else if (base === '$,') s = dp == null ? group(Math.round(a), 0, 0) : group(a, dp, dp);
    else if (base === '$cents') s = group(a, 2, 2);
    else s = dp == null ? group(a, 0, 2) : group(a, dp, dp);
    if (spec.charAt(0) === '$') s = '$' + s;
    var shown = /[1-9]/.test(s);   /* -0.001 at ".1%" shows 0.0%, with no sign */
    return (n < 0 && shown ? '-' : sign && n > 0 && shown ? '+' : '') + s;
  }
  /* a formatter for any ECharts formatter or valueFormatter: a number, or params whose value is a number or a list (its last number) */
  function fmt(spec, column) {
    spec = specFor(spec, column);
    var f = function (x) {
      var v = x && typeof x === 'object' && !Array.isArray(x) ? (x.value !== undefined ? x.value : x.data) : x;
      if (v && typeof v === 'object' && !Array.isArray(v)) v = v.value;
      if (Array.isArray(v)) { var ns = v.filter(function (q) { return typeof q === 'number'; }); v = ns.length ? ns[ns.length - 1] : v[v.length - 1]; }
      return format(v, spec);
    };
    f.spec = spec;
    return f;
  }
  /* ---------- the helpers h ---------- */
  function Html(s) { this.s = s; }
  Html.prototype.toString = function () { return this.s; };
  function piece(v) { if (v == null || v === false) return ''; if (v instanceof Html) return v.s; if (Array.isArray(v)) return v.map(piece).join(''); return escHtml(v); }
  function html(strs) { var out = strs[0]; for (var i = 1; i < strs.length; i++) out += piece(arguments[i]) + strs[i]; return new Html(out); }
  function raw(s) { return new Html(s == null ? '' : String(s)); }
  function title(c) {
    if (c == null) return '';
    var s = String(c).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/(^|\s)([a-z])(?=\s|$)/g, function (m, a, b) { return a + b.toUpperCase(); });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  var empty = function (v) { return v == null || v === '' || (typeof v === 'number' && isNaN(v)); };
  function first(rows, c) { if (c == null) return null; for (var i = 0; i < (rows || []).length; i++) if (rows[i] && !empty(rows[i][c])) return rows[i][c]; return null; }
  function unique(rows, c) { var out = []; if (c == null) return out; (rows || []).forEach(function (r) { var v = r ? r[c] : null; if (!empty(v) && out.indexOf(v) === -1) out.push(v); }); return out; }
  function lightness(c) {
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c || ''), r = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(c || ''), v;
    if (m) { var x = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; v = [0, 2, 4].map(function (i) { return parseInt(x.substr(i, 2), 16); }); }
    else if (r) v = [+r[1], +r[2], +r[3]];
    else return 1;
    return (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]) / 255;
  }
  /* h.theme from a theme item's JSON ({ css: { "--blue": "#..." }, series: ["--blue", ...] }), for Node; the page reads CSS instead */
  function tokens(theme) {
    var t = {}, css = (theme && theme.css) || {};
    Object.keys(css).forEach(function (k) { t[k.replace(/^--/, '').replace(/-(\w)/g, function (m, c) { return c.toUpperCase(); })] = String(css[k]).trim(); });
    t.series = ((theme && theme.series) || []).map(function (n) { return css[n] != null ? String(css[n]).trim() : n; });
    t.dark = lightness(t.paper) < 0.45;
    return t;
  }
  /* h.chart(option, cls?): an ECharts chart inside a visual's HTML. It gives the HTML of an empty chart box
     (<div class="chart [cls]" data-sub-chart="n">, sized by the page's CSS); the page draws the option into it after the HTML
     is placed, with the same theme, formats, tooltip and accessibility table as an option visual. */
  function helpers(theme) {
    var subs = [];
    return { fmt: fmt, format: format, title: title, first: first, unique: unique, html: html, raw: raw, theme: theme || { series: [] },
      chart: function (o, cls) { subs.push(o); return new Html('<div class="chart' + (cls ? ' ' + escHtml(cls) : '') + '" data-sub-chart="' + (subs.length - 1) + '"></div>'); },
      _charts: subs };
  }
  /* ---------- the header ---------- */
  /* a header const: its value starts like JSON (", ', [, a digit, -, null); any other const (const f = (v) => ...) is code and ends the header */
  var CONST = /^const\s+([A-Za-z_$][\w$]*)\s*=\s*(?=["'[{\d-]|null\b)/;
  /* a const whose name ends in _text holds words, never a column: its value is a "string" or null */
  function textBad(name) { return 'const ' + name + ': words shown on the picture are a "string" or null (a name ending in _text is never a column)'; }
  function jsonEnd(s) {
    if (s.charAt(0) === '"' || s.charAt(0) === '[' || s.charAt(0) === '{') {
      var depth = 0, q = false;
      for (var i = 0; i < s.length; i++) {
        var ch = s.charAt(i);
        if (q) { if (ch === '\\') i++; else if (ch === '"') { q = false; if (!depth) return i + 1; } continue; }
        if (ch === '"') q = true;
        else if (ch === '[' || ch === '{') depth++;
        else if (ch === ']' || ch === '}') { depth--; if (!depth) return i + 1; }
      }
      return -1;
    }
    var m = /^(-?\d+(\.\d+)?([eE][-+]?\d+)?|null)\b/.exec(s);
    return m ? m[0].length : -1;
  }
  function header(text) {
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var out = { file: null, from: null, data: null, recipe: null, loads: [], maps: [], manual: [], consts: {}, files: [], columns: {}, formats: {}, texts: {}, textLines: {}, lines: lines.length, problems: [] };
    var comment = function (c, i) {
      var m;
      if (i === 0 && (m = /^(\S+ \S+), copied from the design library\b/.exec(c))) out.from = m[1];
      else if (i === 0 && /^own\b/.test(c)) out.from = 'own';
      else if ((m = /^data:\s*(.*)$/.exec(c))) out.data = m[1].trim();
      else if ((m = /^recipe:\s*(.*)$/.exec(c))) out.recipe = m[1].trim();
      else if ((m = /^loads:\s*(.*)$/.exec(c))) out.loads = out.loads.concat(m[1].split(/\s+/).filter(Boolean));
      else if ((m = /^maps:\s*(.*)$/.exec(c))) out.maps = out.maps.concat(m[1].split(/\s+/).filter(Boolean));
      else if ((m = /^MANUAL:\s*(.*)$/.exec(c))) out.manual.push({ line: i + 1, text: m[1].trim() });
    };
    for (var i = 0; i < lines.length; i++) {
      var t = lines[i].trim(), m = CONST.exec(t);
      if (!t) continue;
      if (/^\/\//.test(t)) { comment(t.replace(/^\/\/\s?/, '').trim(), i); continue; }
      if (!m) { out.lines = i; break; }
      var name = m[1], rest = t.slice(m[0].length), end = jsonEnd(rest), v;
      if (end === -1) { out.problems.push('line ' + (i + 1) + ': const ' + name + ': its value is not JSON on one line (a "string", a ["list"], a {"map"}, a number or null)'); continue; }
      try { v = JSON.parse(rest.slice(0, end)); } catch (e) { out.problems.push('line ' + (i + 1) + ': const ' + name + ': its value is not JSON on one line (a "string", a ["list"], a {"map"}, a number or null)'); continue; }
      var after = rest.slice(end), tail = /^\s*;?\s*(\/\/(.*))?$/.exec(after);
      if (!tail) { out.problems.push('line ' + (i + 1) + ': const ' + name + ': only ";" and a // comment may follow its value'); continue; }
      if (tail[2] !== undefined) { var mc = /^\s*MANUAL:\s*(.*)$/.exec(tail[2]); if (mc) out.manual.push({ line: i + 1, text: mc[1].trim() }); }
      if (Object.prototype.hasOwnProperty.call(out.consts, name)) { out.problems.push('line ' + (i + 1) + ': const ' + name + ' is written twice'); continue; }
      out.consts[name] = v;
      if (name === 'file' || /_file$/.test(name)) {
        if (typeof v !== 'string' || !v) out.problems.push('const ' + name + ': a source is a "string"');
        else out.files.push(v);
      } else if (name === 'format' || /_format$/.test(name)) {
        if (typeof v !== 'string' && !(isMap(v) && Object.keys(v).every(function (k) { return typeof v[k] === 'string'; })))
          out.problems.push('const ' + name + ': a number format is a "spec", or a {"column": "spec"} map');
        out.formats[name] = v;
      } else if (/_text$/.test(name)) {   /* words shown on the picture (a series name, an axis name, a caption), never a column */
        if (v !== null && typeof v !== 'string') out.problems.push(textBad(name));
        out.texts[name] = v; out.textLines[name] = i + 1;
      } else {
        var ok = v === null || typeof v === 'string' || (Array.isArray(v) && v.every(function (x) { return typeof x === 'string'; }));
        if (!ok) out.problems.push('const ' + name + ': a column is a "name", a ["list", "of names"] or null');
        out.columns[name] = v;
      }
    }
    if (typeof out.consts.file === 'string') out.file = out.consts.file;
    else if (!('file' in out.consts)) out.problems.push('no const file: the header names the rows the script reads (const file = "...";)');
    return out;
  }
  /* ---------- the data note ---------- */
  /* count "figure": one value, a column's first ("figure (number, figure); figure_2 (text, figure)") */
  var SLOT = /^([a-z][a-z0-9_-]*) \((text|number|figure), (one|one or more|optional|any|figure)\)$/;
  function parseNote(line) {
    if (!line) return [];
    return String(line).split(';').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) { var m = SLOT.exec(s); return m ? { name: m[1], kind: m[2], count: m[3] } : { bad: s }; });
  }
  /* ---------- running a script ---------- */
  var OFFSET = 3;   /* new Function puts two lines before the body, and "use strict" one more */
  function compile(text) {
    var src = String(text).replace(/\r\n?/g, '\n');
    var exp = src.match(/^[ \t]*export\s+default\b/gm) || [];
    if (exp.length !== 1) throw new Error(exp.length ? 'more than one export default' : 'no export default: a visual script ends in export default (rows, h, files) => ...');
    if (/^[ \t]*import\b/m.test(src)) throw new Error('a visual script imports nothing');
    if (/^[ \t]*export\b(?!\s+(default|const)\b)/m.test(src)) throw new Error('a visual script exports consts (css, sample) and one export default');
    return new Function('"use strict";\n' + src.replace(/^([ \t]*)export\s+const\s/gm, '$1const ').replace(/^([ \t]*)export\s+default\s*/m, '$1return '))();
  }
  /* the visual's own css: its `export const css = `...`;` block, as text ('' when it has none) */
  function cssOf(text) { var m = /^export const css = `([\s\S]*?)`;[ \t]*$/m.exec(String(text || '')); return m ? m[1].replace(/\\([\\`$])/g, '$1') : ''; }
  /* the css block is styles, not script: the lint reads the text with it blanked (same line count) */
  function blankCss(text) { return String(text).replace(/^export const css = `[\s\S]*?`;[ \t]*$/m, function (b) { return b.replace(/[^\n]/g, ''); }); }
  function lineOf(e) { var m = /<anonymous>:(\d+):(\d+)/.exec(String(e && e.stack || '')); return m ? +m[1] - OFFSET : null; }
  function kindOf(out) {
    if (typeof out === 'function') return 'draw';
    if (typeof out === 'string' || out instanceof Html) return 'html';
    if (out && typeof out === 'object' && !Array.isArray(out)) return 'option';
    return 'none';
  }
  var NODATA = 'const file is null: this box has no data yet; point it at its rows (const file = "<a data file, a report table or the section id>";)';
  function run(text, files, theme, opts) {
    var hd = header(text), res = { out: null, header: hd, checks: [], error: null, charts: [] };
    files = files || {};
    var rows = files[hd.file], nodata = hd.consts.file === null;   /* const file = null: no data yet, one check (from header) */
    try {
      if (hd.file == null) throw new Error(nodata ? 'no data yet (const file is null)' : 'no const file');
      if (!Array.isArray(rows)) throw new Error('no rows for "' + hd.file + '" (the sources given: ' + (Object.keys(files).join(', ') || 'none') + ')');
      var fn = compile(text), hh = helpers(theme);
      if (typeof fn !== 'function') throw new Error('export default is not a function: export default (rows, h, files) => ...');
      res.out = fn(rows, hh, files);
      if (res.out instanceof Html) res.out = res.out.s;
      if (kindOf(res.out) === 'html') res.charts = hh._charts;   /* charts placed in the HTML with h.chart */
    } catch (e) {
      var at = lineOf(e);
      res.error = (e && e.message ? e.message : String(e)) + (at ? ' (line ' + at + ')' : '');
    }
    res.checks = lint(blankCss(text), files, opts, hd).map(function (c) { return nodata && c === 'const file: a source is a "string"' ? NODATA : c; })
      .concat(res.error ? (nodata ? [] : ['the script failed: ' + res.error]) : checks(res.out, rows, hd));
    if (!res.error) res.charts.forEach(function (o, i) { checks(o, null, hd).forEach(function (m) { var w = /^warning: /.test(m); res.checks.push((w ? 'warning: ' : '') + 'chart ' + (i + 1) + ' in the HTML: ' + m.replace(/^warning: /, '')); }); });
    return res;
  }
  /* ---------- run checks: on what the script returned (the slide thresholds kept) ---------- */
  var PERIOD = /^(\d{4}(-\d{2}){0,2}(T[\d:]+)?|\d{4}-?Q[1-4]|Q[1-4][ -]?'?\d{2,4}|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?( '?\d{2,4})?)$/i;
  var LOOSE = /^(scatter|effectScatter|heatmap|custom|map|lines|graph|sankey|tree|treemap|sunburst|boxplot|candlestick|parallel|themeRiver)$/;
  function quiet(s) { return !s || (s.itemStyle && s.itemStyle.opacity === 0) || s.silent === true || /^_/.test(s.name || ''); }
  function checks(out, rows, hd) {
    var c = [], val = function (d) { return d && typeof d === 'object' && !Array.isArray(d) ? d.value : d; };
    if (Array.isArray(rows) && !rows.length) c.push('no rows in ' + (hd && hd.file));
    var kind = kindOf(out);
    if (kind === 'draw' || kind === 'html') return c;
    if (kind === 'none') return c.concat(out == null ? 'the script returned nothing: return an ECharts option, a draw function (el) => { ... } or h.html`...`' : 'the script returned ' + (Array.isArray(out) ? 'a list' : typeof out) + ': return an ECharts option, a draw function or h.html`...`');
    var series = [].concat(out.series || []).filter(Boolean);
    if (!series.length) return c.concat('the option has no series');
    /* How many series and points a reader takes in: counted per panel (a grid, or a series off the axes), and only warnings,
       information for a project, never a reason to fail or to drop a series. The library's own samples are exempt. */
    var lib = hd && hd.file === 'sample', xs = [].concat(out.xAxis || []), ys = [].concat(out.yAxis || []);
    var isCat = function (a) { return a && a.type === 'category' && Array.isArray(a.data); };
    var catOf = function (s) { var x = xs[s.xAxisIndex || 0], y = ys[s.yAxisIndex || 0]; return isCat(x) ? x : isCat(y) ? y : null; };
    var panelOf = function (s) { if (s.coordinateSystem && s.coordinateSystem !== 'cartesian2d') return s.coordinateSystem + (s.polarIndex || s.geoIndex || s.singleAxisIndex || 0); if (LOOSE.test(s.type || '') || s.type === 'pie' || s.type === 'funnel' || s.type === 'gauge' || s.type === 'radar') return 'own' + series.indexOf(s); var x = xs[s.xAxisIndex || 0]; return 'grid' + ((x && x.gridIndex) || 0); };
    var timeOf = function (cat) { return !!(cat && cat.data.length && cat.data.filter(function (d) { return PERIOD.test(String(val(d))); }).length >= cat.data.length / 2); };
    var panels = {};
    series.forEach(function (s) { if (!quiet(s)) (panels[panelOf(s)] = panels[panelOf(s)] || []).push(s); });
    if (!lib) Object.keys(panels).forEach(function (k) {
      var shown = panels[k];
      if (shown.length > 4 && !shown.every(function (s) { return s.stack; })) c.push('warning: ' + shown.length + ' series in one panel; a reader takes in about 4 (stack them, or show fewer)');
    });
    series.forEach(function (s, i) {
      var name = 'series ' + (i + 1) + (s.name ? ' (' + s.name + ')' : '');
      if (!s.type) c.push(name + ' has no type');
      var data = Array.isArray(s.data) ? s.data : [];
      var real = data.filter(function (d) { var v = val(d); return v != null && v !== '-' && !(Array.isArray(v) && !v.length); });
      if (!real.length) { if (!quiet(s)) c.push(name + ' has no data'); return; }
      if (lib || LOOSE.test(s.type || '') || quiet(s)) return;
      var time = timeOf(catOf(s)), limit = s.type === 'pie' ? 5 : time ? 24 : 12;
      if (data.length > limit) c.push('warning: ' + name + ' has ' + data.length + (time ? ' periods' : ' points') + '; a reader takes in about ' + limit + (time ? ' (use quarters)' : ' (group the rest as Other)'));
    });
    return c;
  }
  /* ---------- static checks: the script text, its header and its sources ---------- */
  /* every string literal and template text in code, with its line; ${...} parts are code */
  function stringsOf(code, line0) {
    var out = [], i = 0, line = line0 || 1, n = code.length, prev = '';
    function scan(stopAtBrace) {
      var depth = 0;
      while (i < n) {
        var ch = code.charAt(i), nx = code.charAt(i + 1);
        if (ch === '\n') { line++; i++; continue; }
        if (ch === '/' && nx === '/') { while (i < n && code.charAt(i) !== '\n') i++; continue; }
        if (ch === '/' && nx === '*') { var e = code.indexOf('*/', i + 2); e = e === -1 ? n : e + 2; line += (code.slice(i, e).match(/\n/g) || []).length; i = e; continue; }
        if (ch === '"' || ch === "'") {
          var s = '', at = line; i++;
          while (i < n && code.charAt(i) !== ch && code.charAt(i) !== '\n') { if (code.charAt(i) === '\\') { s += code.charAt(i + 1); i += 2; } else s += code.charAt(i++); }
          i++; out.push({ text: s, line: at }); prev = 'x'; continue;
        }
        if (ch === '`') { i++; template(); prev = 'x'; continue; }
        if (ch === '/' && /^[(,=:[!&|?{};+\-*%<>~^]?$/.test(prev)) {   /* a regex literal: skip it */
          i++; var cls = false;
          while (i < n && code.charAt(i) !== '\n') { var r = code.charAt(i); if (r === '\\') { i += 2; continue; } if (r === '[') cls = true; else if (r === ']') cls = false; else if (r === '/' && !cls) break; i++; }
          i++; prev = 'x'; continue;
        }
        if (stopAtBrace) { if (ch === '{') depth++; else if (ch === '}') { if (!depth) { i++; return; } depth--; } }
        if (!/\s/.test(ch)) prev = /[\w$)\]]/.test(ch) ? 'x' : ch;
        i++;
      }
    }
    function template() {
      var s = '', at = line;
      while (i < n) {
        var ch = code.charAt(i);
        if (ch === '\\') { s += code.charAt(i + 1); i += 2; continue; }
        if (ch === '`') { i++; break; }
        if (ch === '$' && code.charAt(i + 1) === '{') { out.push({ text: s, line: at }); s = ''; i += 2; prev = '('; scan(true); at = line; continue; }
        if (ch === '\n') line++;
        s += ch; i++;
      }
      out.push({ text: s, line: at });
    }
    scan(false);
    return out.filter(function (x) { return x.text.trim(); });
  }
  var FIGURE = /[$€£]\s?\d|\d(\.\d+)?\s?%|\b\d{1,3}(,\d{3})+\b|(?<![\w.,-])\d{2,}(\.\d+)?(?![\w.%,])/g;
  function typedFigure(s) {
    if (specOk(s.trim()) || /^-?\d+(\.\d+)?(%|px|em|rem)$/.test(s.trim())) return null;   /* a format spec; a size or position ("56%", "12px") */
    var t = s.replace(/var\(--[\w-]+\)/g, ' ').replace(/\s(?!title|aria-label|alt)[\w-]+="[^"]*"/g, ' '), m;
    FIGURE.lastIndex = 0;
    while ((m = FIGURE.exec(t))) { var x = m[0]; if (/^\d{4}$/.test(x) && +x >= 1900 && +x <= 2099) continue; return x; }
    return null;
  }
  function columnsOf(rows) { var seen = []; (rows || []).slice(0, 200).forEach(function (r) { if (r && typeof r === 'object') Object.keys(r).forEach(function (k) { if (seen.indexOf(k) === -1) seen.push(k); }); }); return seen; }
  var MANY = { 'one or more': 1, any: 1 }, NEED = { one: 1, 'one or more': 1 };
  /* opts: { note: the data note when the header has no // data: line, words: sample wording (wording.json "sample"), basis:
     the visual's basis line, samples: the library item's sample row text }. Sample wording is checked only outside the library. */
  function lint(text, files, opts, hd) {
    opts = opts || {}; hd = hd || header(text); files = files || {};
    var c = hd.problems.slice(), src = hd.file, rows = files[src], manualOn = {};
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    hd.manual.forEach(function (m) { c.push('MANUAL: ' + m.text + ' (line ' + m.line + ')'); var k = /^const\s+([\w$]+)/.exec((lines[m.line - 1] || '').trim()); if (k) manualOn[k[1]] = 1; });
    parseNote(hd.data || opts.note).forEach(function (s) {
      if (s.bad) return;
      var k = s.name.replace(/-/g, '_');
      if (!Object.prototype.hasOwnProperty.call(hd.consts, k)) { c.push('slot ' + s.name + ' has no const ' + k + ' in the header'); return; }
      var v = hd.consts[k], list = Array.isArray(v);
      if (NEED[s.count] && (v == null || (list && !v.length))) { if (!manualOn[k]) c.push(k + ' is null: give it a ' + (s.kind === 'number' ? 'number' : 'text') + ' column of ' + src); return; }
      if (v != null && (MANY[s.count] ? !list : list)) c.push('const ' + k + ' must be ' + (MANY[s.count] ? 'a ["list"] of columns (' + s.name + ' takes ' + s.count + ')' : (NEED[s.count] ? 'one "column"' : 'one "column" or null') + ' (' + s.name + ' takes ' + s.count + ')'));
    });
    if (Array.isArray(rows) && rows.length) {
      var own = columnsOf(rows), other = [];
      hd.files.forEach(function (f) { if (f !== src && Array.isArray(files[f])) other = other.concat(columnsOf(files[f])); });
      Object.keys(hd.columns).forEach(function (k) {
        [].concat(hd.columns[k] == null ? [] : hd.columns[k]).forEach(function (col) {
          if (typeof col === 'string' && own.indexOf(col) === -1 && other.indexOf(col) === -1) c.push('column "' + col + '" is not in ' + src + ' (its columns: ' + own.join(', ') + ')');
        });
      });
      var named = [];
      Object.keys(hd.columns).forEach(function (k) { [].concat(hd.columns[k] == null ? [] : hd.columns[k]).forEach(function (x) { named.push(x); }); });
      Object.keys(hd.formats).forEach(function (k) {
        var spec = hd.formats[k], map = isMap(spec);
        if (typeof spec !== 'string' && !map) return;
        var slot = k === 'format' ? 'value' : k.slice(0, -7), cols = [].concat(hd.columns[slot] == null ? [] : hd.columns[slot]);
        /* a map: each column its own spec; a column not in the map shows "," */
        var pairs = map ? Object.keys(spec).map(function (col) { return [col, spec[col]]; }) : cols.map(function (col) { return [col, spec]; });
        if (map) Object.keys(spec).forEach(function (col) { if (named.indexOf(col) === -1) c.push('const ' + k + ' gives a format for "' + col + '", which no column const names'); });
        if (!map && !specOk(spec)) { c.push('const ' + k + ': "' + spec + '" is not a number format (",", "$,", "$cents", "short", "$short", ",.2", "$short.1", ".1%", "month", "text", "{v} days", "+" before any)'); return; }
        pairs.forEach(function (pr) {
          var col = pr[0], s = pr[1], who = map ? 'const ' + k + ' for ' + col : 'const ' + k;
          if (!specOk(s)) { c.push(who + ': "' + s + '" is not a number format (",", "$,", "$cents", "short", "$short", ",.2", "$short.1", ".1%", "month", "text", "{v} days", "+" before any)'); return; }
          var vs = rows.map(function (r) { return r ? r[col] : null; }).filter(function (v) { return typeof v === 'number' && isFinite(v); });
          if (!vs.length) return;
          var top = Math.max.apply(null, vs.map(Math.abs)), p = s.replace(/^\+/, '');
          if (/%$/.test(p) && top > 1.5) c.push(who + ' is "' + s + '" but ' + col + ' reaches ' + format(top, ',') + ': a % format shows a fraction (0.052 as 5.2%)');
          else if (/^\$/.test(p) && top <= 1 && top > 0) c.push(who + ' is "' + s + '" but ' + col + ' holds fractions (up to ' + format(top, ',') + '): a $ format shows money');
          else if (p === 'month') c.push(who + ' is "month" but ' + col + ' holds numbers');
        });
      });
    }
    var body = lines.slice(hd.lines).join('\n'), strs = stringsOf(body, hd.lines + 1), said = {}, texts = hd.texts || {};
    /* a *_text const's words are shown on the picture: checked like the body's strings */
    strs = Object.keys(texts).filter(function (k) { return typeof texts[k] === 'string'; }).map(function (k) { return { text: texts[k], line: (hd.textLines || {})[k] || 0 }; }).concat(strs);
    strs.forEach(function (s) { var f = typedFigure(s.text); if (f && !said[f]) { said[f] = 1; c.push('typed figure "' + f + '" in the script (line ' + s.line + '): take it from a column'); } });
    if (src !== 'sample') {
      var words = (opts.words || []).concat(opts.samples || []).filter(function (w) { return w && String(w).trim().length >= 4; });
      var look = strs.map(function (s) { return { text: s.text, where: 'line ' + s.line }; });
      if (opts.basis) look.push({ text: String(opts.basis), where: 'the basis line' });
      look.forEach(function (s) { words.forEach(function (w) { if (s.text.toLowerCase().indexOf(String(w).toLowerCase()) !== -1 && !said['w' + w]) { said['w' + w] = 1; c.push('sample wording "' + w + '" left in (' + s.where + '): write your own'); } }); });
    }
    return c;
  }
  return { cssOf: cssOf, header: header, helpers: helpers, run: run, checks: checks, lint: lint, format: format, fmt: fmt, cellValue: cellValue, tokens: tokens,
    kindOf: kindOf, parseNote: parseNote, specOk: specOk, specFor: specFor, stringsOf: stringsOf, title: title, Html: Html };
  })();
  if (typeof module === 'object' && module && module.exports) module.exports = core;
  if (typeof document === 'undefined') return;

  /* ================= the page part ================= */
  var root = document.documentElement;
  function css(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  /* the chart colours in order: the tokens --series-1, --series-2 ... of a theme.css (each points at a colour token), else the older
     --series list of token names (set by a theme message from the library page) */
  function series() {
    var list = css('--series').split(/\s+/).filter(Boolean);
    if (list.length) return list.map(css);
    for (var i = 1, out = []; css('--series-' + i); i++) out.push(css('--series-' + i));
    return out;
  }
  function resolve(o) {
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (typeof v === 'string' && v.indexOf('var(--') === 0) o[k] = css(v.slice(4, -1)) || v;
      else if (v && typeof v === 'object') resolve(v);
    });
  }
  function theme() {
    var axis = { axisLine: { lineStyle: { color: css('--rule') } }, axisTick: { show: false }, axisLabel: { color: css('--muted'), fontSize: 15 } };
    return {
      color: series(), textStyle: { fontFamily: css('--body-font'), color: css('--ink') },
      categoryAxis: Object.assign({}, axis, { splitLine: { show: false } }),
      valueAxis: Object.assign({}, axis, { axisLine: { show: false }, splitLine: { lineStyle: { color: css('--chart-grid') } } }),
      legend: { bottom: 0, icon: 'rect', itemWidth: 14, itemHeight: 14, textStyle: { color: css('--ink'), fontSize: 15 } },
      bar: { itemStyle: { borderRadius: 0 }, barMaxWidth: 110, label: { color: css('--ink'), fontSize: 16, fontWeight: 600 } },
      line: { lineStyle: { width: 3 }, symbol: 'circle', symbolSize: 8, label: { color: css('--ink'), fontSize: 15 }, endLabel: { fontSize: 15, color: css('--ink'), textBorderWidth: 0 } },
      scatter: { symbolSize: 16, itemStyle: { opacity: 1 }, label: { color: css('--ink'), fontSize: 15 } },
      markLine: { label: { fontSize: 14, color: css('--muted') } },
      pie: { label: { color: css('--ink'), fontSize: 15 }, itemStyle: { borderColor: css('--paper'), borderWidth: 2 } }
    };
  }
  /* Number formats in formatter strings: {value:short} or {c:short} gives 7M, 1.2K; {value:comma} or {c:comma} gives 7,000,000. */
  function short(v) {
    if (typeof v !== 'number') return v;
    var a = Math.abs(v), u = a >= 1e9 ? ['B', 1e9] : a >= 1e6 ? ['M', 1e6] : a >= 1e3 ? ['K', 1e3] : ['', 1], n = v / u[1];
    return n.toLocaleString('en-US', { maximumFractionDigits: u[1] === 1 ? 2 : Math.abs(n) < 10 ? 1 : 0 }) + u[0];
  }
  function comma(v) { return typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : v; }
  var CODED = /\{(?:c|value|@\[\d+\]):(?:short|comma)\}/;
  /* {@[n]} is part n of a point's value; {@[n]:short} and {@[n]:comma} format it */
  function fmt(t, p, v) {
    var at = function (i) { return Array.isArray(p.value) ? p.value[+i] : v; };
    return String(t).replace(/\{(?:c|value):short\}/g, function () { return short(v); }).replace(/\{(?:c|value):comma\}/g, function () { return comma(v); })
      .split('{c}').join(v).split('{value}').join(v).split('{b}').join(p.name || '').split('{a}').join(p.seriesName || '')
      .replace(/\{@\[(\d+)\]:(short|comma)\}/g, function (m, i, f) { return f === 'short' ? short(at(i)) : comma(at(i)); })
      .replace(/\{@\[(\d+)\]\}/g, function (m, i) { return at(i); });
  }
  /* label text read out in a tooltip: rich-text styling marks ({name|text}) give their text */
  function plain(t) { var s = String(t), was; do { was = s; s = s.replace(/\{[\w-]+\|([^{}]*)\}/g, '$1'); } while (s !== was); return s; }
  function tplOf(x) { return x ? (x._tpl || (typeof x.formatter === 'string' ? x.formatter : null)) : null; }
  /* a formatter made by h.fmt(spec) carries its spec: the tooltip and the accessibility table format values the same way */
  function specOf(x) { return x && typeof x.formatter === 'function' && x.formatter.spec != null ? x.formatter.spec : null; }
  /* formatter strings with a number format become functions; the string stays in _tpl for the tooltip */
  function formats(o) {
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (k === 'animationDelay' && typeof v === 'string' && /^index\*\d+$/.test(v)) { var ms = +v.split('*')[1]; o[k] = function (i) { return i * ms; }; }   /* bars land one by one */
      else if (k === 'formatter' && typeof v === 'string' && CODED.test(v)) {
        o._tpl = v;
        o[k] = function (x) { var p = Array.isArray(x) ? x[0] || {} : x && typeof x === 'object' ? x : { value: x }, n = Array.isArray(p.value) ? p.value[p.value.length - 1] : p.value; return fmt(v, p, n); };   /* an axis tooltip passes a list: its first point */
      } else if (v && typeof v === 'object') formats(v);
    });
  }
  /* Hover: a one-line tooltip and a light emphasis; nothing moves. Off with data-hover="off" (chart or body),
     "tooltip": {"show": false}, or when exported (html.is-export). An item or a host section's own formatting is never
     replaced: its tooltip.formatter is used as given; a tooltip.valueFormatter (whole chart or one series) formats the
     values in the default line; a series' own tooltip.formatter writes that series' line (whole tooltip when hovering one point). */
  /* a helper series: invisible (a waterfall's base), silent, or named with a leading _ (map callouts): no tooltip line, no table column */
  function helper(x) { return !x || (x.itemStyle && x.itemStyle.opacity === 0) || x.silent === true || /^_/.test(x.name || ''); }
  function hoverOff(box) { return root.classList.contains('is-export') || document.body.getAttribute('data-hover') === 'off' || !!(box && box.getAttribute('data-hover') === 'off'); }
  function hover(o) {
    var list = [].concat(o.series || []);
    var cat = [].concat(o.xAxis || [], o.yAxis || []).some(function (a) { return a && a.type === 'category'; });
    var valAxis = [].concat(o.yAxis || [], o.xAxis || []).filter(function (a) { return a && a.type === 'value'; });
    var axisFmt = function (i) { var a = valAxis[i || 0] || valAxis[0]; return a ? tplOf(a.axisLabel) : null; };
    var axisSpec = function (i) { var a = valAxis[i || 0] || valAxis[0]; return a ? specOf(a.axisLabel) : null; };
    var lines = list.some(function (x) { return x.type === 'line'; });
    var axis = cat && list.every(function (x) { return x.type === 'line' || x.type === 'bar' || x.type === 'scatter'; });
    var own = o.tooltip && typeof o.tooltip === 'object' ? o.tooltip : {}, hidden = helper;
    var xs = [].concat(o.xAxis || []), ys = [].concat(o.yAxis || []);
    /* an own formatter string with parts of a point's value ({@[2]}) or rich-text marks: read out as text (ECharts fills neither in a tooltip) */
    if (typeof own.formatter === 'string' && /\{@\[\d+\]|\{[\w-]+\|/.test(own.formatter)) {
      var said = own.formatter;
      own = Object.assign({}, own, { formatter: function (p) { var q = Array.isArray(p) ? p[0] || {} : p, n = Array.isArray(q.value) ? q.value[q.value.length - 1] : q.value; return plain(fmt(said, q, n)).replace(/\n/g, '<br>'); } });
    }
    function value(p) {
      var x = list[p.seriesIndex] || {}, v = p.value;
      if (Array.isArray(v)) v = x.type === 'scatter' || x.type === 'effectScatter' ? v[v.length > 2 ? 2 : 1] : v[v.length - 1];
      if (v == null || v === '-') return null;
      var vf = (x.tooltip && typeof x.tooltip.valueFormatter === 'function' && x.tooltip.valueFormatter) || (typeof own.valueFormatter === 'function' && own.valueFormatter);
      if (vf) return vf(v, p.dataIndex);
      var t = tplOf(p.data && p.data.label) || tplOf(x.label) || axisFmt(x.yAxisIndex || x.xAxisIndex);
      if (t) return plain(fmt(t, p, v)).replace(/\n/g, ' ');
      var sp = specOf(p.data && p.data.label);
      if (sp == null) sp = specOf(x.label);
      if (sp == null) sp = axisSpec(x.yAxisIndex || x.xAxisIndex);
      return sp != null ? core.format(v, sp) : comma(v);
    }
    /* a point on two value axes (a scatter or bubble): its name, each axis's name and value in that axis's format, then
       whatever else its label prints (a bubble's size) */
    function pair(p) {
      var x = list[p.seriesIndex] || {}, v = p.value, xa = xs[x.xAxisIndex || 0], ya = ys[x.yAxisIndex || 0];
      if (!Array.isArray(v) || !xa || !ya || xa.type !== 'value' || (ya.type || 'value') !== 'value') return null;
      var name = p.name || v.filter(function (s) { return typeof s === 'string'; })[0] || '';
      var on = function (a, n) { var t = tplOf(a.axisLabel), sp = specOf(a.axisLabel); return (a.name ? a.name + ' ' : '') + '<b>' + (t ? fmt(t, p, n) : sp != null ? core.format(n, sp) : comma(n)) + '</b>'; };
      var parts = [on(xa, v[0]), on(ya, v[1])], t = tplOf(p.data && p.data.label) || tplOf(x.label);
      if (t && v.length > 2) plain(fmt(t, p, v[2])).split('\n').forEach(function (l) { l = l.trim(); if (l && l !== name) parts.push(l); });
      return (list.length > 1 && x.name && String(x.name).indexOf('series') !== 0 ? x.name + ' · ' : '') + (name ? name + ': ' : '') + parts.join(', ');
    }
    /* a series' own tooltip formatter, for its line in an axis tooltip */
    function ownLine(q) {
      var x = list[q.seriesIndex] || {}, f = x.tooltip && x.tooltip.formatter, v = Array.isArray(q.value) ? q.value[q.value.length - 1] : q.value;
      return typeof f === 'function' ? f(q) : typeof f === 'string' ? fmt(f, q, v) : null;
    }
    /* the series name goes in front once, never when the value text already carries it */
    function named(p) { return list.length > 1 && p.seriesName && p.seriesName.indexOf('series') !== 0 && String(value(p)).indexOf(p.seriesName) === -1; }
    var tip = {
      show: true, trigger: axis ? 'axis' : 'item', confine: true, transitionDuration: 0, showDelay: 0, hideDelay: 60, enterable: false,
      backgroundColor: css('--paper'), borderColor: css('--rule'), borderWidth: 1, padding: [6, 10],
      textStyle: { color: css('--ink'), fontFamily: css('--body-font'), fontSize: 13 },
      extraCssText: 'box-shadow:none;border-radius:' + (css('--radius') || '2px') + ';pointer-events:none;',
      axisPointer: lines
        ? { type: 'line', animation: false, lineStyle: { color: css('--muted'), width: 1, type: 'solid' }, label: { show: false } }
        : { type: 'shadow', animation: false, shadowStyle: { color: css('--chart-grid'), opacity: 0.7 }, label: { show: false } },
      formatter: function (p) {
        if (Array.isArray(p)) {
          var rows = p.filter(function (q) { return !hidden(list[q.seriesIndex]) && value(q) != null; })
            .map(function (q) { var l = ownLine(q); return l != null ? l : (named(q) ? q.seriesName + ': ' : '') + '<b>' + value(q) + '</b>'; });
          return rows.length ? (p[0].name ? p[0].name + (rows.length > 1 ? '<br>' : ' ') : '') + rows.join(rows.length > 1 ? '<br>' : '') : '';
        }
        if (p.componentType !== 'series' || hidden(list[p.seriesIndex]) || value(p) == null) return '';
        var two = pair(p);
        if (two) return two;
        return (named(p) ? p.seriesName + ' · ' : '') + (p.name ? p.name + ': ' : '') + '<b>' + value(p) + '</b>';
      }
    };
    o.tooltip = Object.assign(tip, own);   /* an own formatter (string or function) stays */
    list.forEach(function (x) {
      if (x.emphasis && !x.emphasis.disabled) return;
      var w = x.lineStyle && x.lineStyle.width || 3;
      x.emphasis = x.type === 'line' ? { focus: 'none', scale: false, lineStyle: { width: w }, label: { show: x.label && x.label.show } }
        : { focus: 'none', scale: false, itemStyle: { borderColor: css('--navy'), borderWidth: 1.5 } };
      if (hidden(x)) x.emphasis = { disabled: true };
    });
  }
  /* Line end labels: no halo, wrapped to the room grid.right leaves (spaceEnds pushes close ones apart after drawing). */
  function endLabels(o) {
    var right = o.grid && !Array.isArray(o.grid) && typeof o.grid.right === 'number' ? o.grid.right : 0;
    [].concat(o.series || []).forEach(function (s) {
      if (!s || s.type !== 'line') return;
      var e = s.endLabel;
      if (e && e.show) {
        if (e.textBorderWidth == null) e.textBorderWidth = 0;
        if (right > 40 && e.width == null) { e.width = right - 12; if (e.overflow == null) e.overflow = 'break'; }
      }
    });
  }
  /* Series labels show a number: the numeric part of a point (a [value, "name"] point prints its value, not its name),
     formatted (7,000 with no format given). */
  function seriesLabels(o) {
    var xs = [].concat(o.xAxis || [])[0] || {}, ys = [].concat(o.yAxis || [])[0] || {}, at = xs.type === 'value' && ys.type === 'category' ? 0 : 1;
    [].concat(o.series || []).forEach(function (s) {
      if (!s || s.type === 'pie' || s.type === 'heatmap') return;
      ['label', 'endLabel'].forEach(function (k) {
        var l = s[k];
        if (!l || typeof l.formatter === 'function') return;
        var t = typeof l.formatter === 'string' ? l.formatter : (l.show && k === 'label' ? '{c:comma}' : null);
        if (!t || !/\{c[:}]/.test(t)) return;
        t = t.replace(/\{c\}/g, '{c:comma}');   /* a bare {c} prints 1,844.84, never 1844.8360103943749 */
        l._tpl = t;
        l.formatter = function (p) { var v = p.value; if (Array.isArray(v)) v = typeof v[at] === 'number' ? v[at] : v.filter(function (x) { return typeof x === 'number'; }).pop(); return fmt(t, p, v); };
      });
    });
  }
  /* Maps: each support/maps/<name>.js, loaded once before this file, sets window.ItemMaps[name] = { projected, scale, regions:
     [[code, full name, polygons as rings of arc numbers (~n: arc n reversed)]], boxes: { code: [x, y, w, h] }, arcs }. Only a
     series of type map naming one ("map": "<name>") is touched: the shapes are registered once and drawn as given (no
     re-projection when projected, so north stays up); a row names its region by code or full name (an unknown or repeated
     name is listed under the map, never drawn); a row may carry label (the value as shown), group and small (unshaded,
     outlined); "chosen": [{ "name" }, { "group" }] outlines and labels one region, or keeps a group at full colour, dims the
     rest and outlines its outer edge; a piecewise visualMap's "breaks": [{ "at": "5 7 9" }] sets the cuts between its pieces
     (none given: even steps over the data). A page that draws with its own ECharts registers ItemHost.maps() itself. */
  var MAPS = {}, SAME = { project: function (p) { return p; }, unproject: function (p) { return p; } };
  function mapOf(name) {
    var m = (window.ItemMaps || {})[name];
    if (!m || !m.regions || !m.arcs) return null;
    if (MAPS[name]) return MAPS[name];
    var k = m.scale || 1, arcs = m.arcs.map(function (a) { var out = [], x = 0, y = 0; for (var i = 0; i < a.length; i += 2) { x = i ? x + a[i] : a[i]; y = i ? y + a[i + 1] : a[i + 1]; out.push([x * k, y * k]); } return out; });
    var ring = function (r) { var p = []; r.forEach(function (n) { var a = n < 0 ? arcs[~n].slice().reverse() : arcs[n]; p = p.concat(p.length ? a.slice(1) : a); }); return p; };
    var by = {}, code = {}, uses = {}, boxes = m.boxes || {};
    var features = m.regions.map(function (g) {
      var polys = g[2].map(function (poly) { return poly.map(ring); }), b = boxes[g[0]];
      if (b) polys.push([[[b[0], b[1]], [b[0] + b[2], b[1]], [b[0] + b[2], b[1] + b[3]], [b[0], b[1] + b[3]], [b[0], b[1]]]]);
      by[String(g[0]).toLowerCase()] = by[String(g[1]).toLowerCase()] = g[1]; code[g[1]] = g[0];
      uses[g[1]] = [].concat.apply([], [].concat.apply([], g[2])).map(function (n) { return n < 0 ? ~n : n; });
      return { type: 'Feature', properties: { name: g[1] }, geometry: { type: 'MultiPolygon', coordinates: polys } };
    });
    return (MAPS[name] = { geo: { type: 'FeatureCollection', features: features }, by: by, code: code, uses: uses, arcs: arcs, boxes: boxes, projected: !!m.projected });
  }
  function maps() { var out = {}; Object.keys(window.ItemMaps || {}).forEach(function (n) { var x = mapOf(n); if (x) out[n] = x.geo; }); return out; }
  function withAlpha(c, a) {
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c || '');
    if (!m || a == null || a >= 1) return c;
    var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    return 'rgb' + 'a(' + [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(',') + ',' + a + ')';
  }
  function low(v) { return v == null ? '' : String(v).trim().toLowerCase().replace(/\s+/g, ' '); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mapSeries(o) {
    var list = [].concat(o.series || []);
    list.forEach(function (s, si) {
      var x = s && s.type === 'map' && mapOf(s.map);
      if (!x) return;
      if (window.echarts && !x.registered) { echarts.registerMap(s.map, x.geo); x.registered = true; }
      if (x.projected) s.projection = SAME;
      var pick = null, grp = '', seen = {}, bad = [], data = [];
      [].concat(s.chosen || []).forEach(function (c) { if (c && c.name != null) pick = x.by[low(c.name)] || null; if (c && c.group != null) grp = low(c.group); });
      delete s.chosen;
      [].concat(s.data || []).forEach(function (d) {
        d = d && typeof d === 'object' && !Array.isArray(d) ? d : { name: Array.isArray(d) ? d[0] : d, value: Array.isArray(d) ? d[1] : null };
        var full = x.by[low(d.name)];
        if (!full) { if (d.name != null && d.name !== '') bad.push(d.name + ' (not on the map)'); return; }
        if (seen[full]) { bad.push(d.name + ' (twice, first kept)'); return; }
        seen[full] = d; d.name = full;
        if (d.label != null && typeof d.label !== 'object') { d.text = String(d.label); delete d.label; }
        data.push(d);
      });
      s.data = data;
      var nums = data.filter(function (d) { return !d.small && typeof d.value === 'number'; }).map(function (d) { return d.value; });
      var aff = ((data.filter(function (d) { return d.text; })[0] || {}).text || '').match(/^([^\d+\-.]*)[+\-]?[\d.,]+(.*)$/) || ['', '', ''];
      var show = function (v) { return aff[1] + Number(v).toLocaleString('en-US', { maximumFractionDigits: 1 }) + aff[2]; };
      var shown = function (d, v) { return d.text != null ? d.text : typeof v === 'number' ? show(v) : ''; };
      var colour = function () { return null; };
      /* the shades: the piecewise visualMap over this series, cut at its breaks or at even steps */
      var vm = [].concat(o.visualMap || []).filter(function (v) { return v && v.type === 'piecewise' && Array.isArray(v.pieces) && v.pieces.length > 1 && (v.seriesIndex == null || [].concat(v.seriesIndex).indexOf(si) >= 0); })[0];
      if (vm) {
        var n = vm.pieces.length, cuts = String(((vm.breaks || [])[0] || {}).at || '').split(/[\s;,|]+/).filter(Boolean).map(Number).filter(isFinite);
        delete vm.breaks;
        if (cuts.length !== n - 1 && nums.length) {
          var lo = Math.min.apply(null, nums), raw = (Math.max.apply(null, nums) - lo) / n || 1, mag = Math.pow(10, Math.floor(Math.log10(raw)));
          var st = [1, 2, 2.5, 5, 10].map(function (q) { return q * mag; }).filter(function (q) { return q >= raw; })[0], b0 = Math.floor(lo / st) * st;
          cuts = vm.pieces.slice(1).map(function (p, i) { return +(b0 + (i + 1) * st).toFixed(6); });
        }
        if (cuts.length === n - 1) {
          vm.seriesIndex = si;
          vm.pieces.forEach(function (p, i) {
            ['min', 'max', 'lt', 'lte', 'gt', 'gte', 'value'].forEach(function (q) { delete p[q]; });
            if (i) p.gte = cuts[i - 1];
            if (i < n - 1) p.lt = cuts[i];
            p.label = !i ? 'Under ' + show(cuts[0]) : i === n - 1 ? show(cuts[i - 1]) + ' or more' : show(cuts[i - 1]) + ' to ' + show(cuts[i]);
          });
          colour = function (v) { var q = 0; while (q < n - 1 && v >= cuts[q]) q++; return withAlpha(vm.pieces[q].color, vm.pieces[q].colorAlpha); };
        }
      }
      var deep = css('--navy'), muted = css('--muted'), paper = css('--paper'), ink = css('--ink'), none = (s.itemStyle && s.itemStyle.areaColor) || css('--track');
      var inG = function (d) { return !!grp && low(d.group) === grp; };
      var dim = light(css('--paper')) < 0.45 ? 0.5 : 0.25;   /* the rest of a chosen group: half strength on a dark page (as drawTheme's dark), a quarter on a light one */
      var hot = { borderColor: deep, borderWidth: 1.5 };
      s.emphasis = s.emphasis && s.emphasis.disabled ? s.emphasis : { itemStyle: Object.assign({ areaColor: none }, hot), label: { show: false } };
      s.select = { disabled: true };
      var chip = { show: true, color: ink, backgroundColor: paper, borderColor: deep, borderWidth: 1, borderRadius: 2, padding: [4, 6], fontSize: 12, lineHeight: 15, fontWeight: 600 };
      data.forEach(function (d) {
        var it = d.itemStyle = d.itemStyle || {}, fill = d.small ? paper : typeof d.value === 'number' ? colour(d.value) : none;
        if (d.small) { d.raw = d.value; d.value = '-'; it.borderColor = muted; it.borderWidth = 1; }   /* solid: dashes break up coastlines */
        if (fill) it.areaColor = fill;
        if (grp && !inG(d)) it.opacity = dim;
        if (!(s.emphasis && s.emphasis.disabled)) d.emphasis = { itemStyle: Object.assign({ areaColor: fill || none }, hot), label: { show: d.name === pick } };
        if (d.name === pick) { it.borderColor = deep; it.borderWidth = 2.5; it.borderType = 'solid'; d.label = Object.assign({ formatter: '{b}\n' + shown(d, d.small ? d.raw : d.value) }, chip); if (d.emphasis) d.emphasis.label = d.label; }
      });
      var vname = s.name && String(s.name).indexOf('series') !== 0 ? String(s.name) : '';
      if (!(s.tooltip && s.tooltip.formatter)) s.tooltip = Object.assign({}, s.tooltip, { formatter: function (p) {   /* an own formatter stays */
        var d = p.data || {}, t = shown(d, d.small ? d.raw : d.value);
        return '<b>' + esc(p.name) + '</b>' + (d.group ? ' · ' + esc(d.group) : '') + '<br>' + (t ? (vname ? esc(vname) + ': ' : '') + '<b>' + esc(t) + '</b>' : 'No data') + (d.small ? '<br>Low volume: not shaded' : '');
      } });
      /* a hidden geo laid over the map, for the callout labels and the chosen group's outer edge */
      var codes = Object.keys(x.boxes);
      if (codes.length || grp) {
        var gi = [].concat(o.geo || []).length, g = { map: s.map, silent: true, tooltip: { show: false }, itemStyle: { areaColor: 'transparent', borderColor: 'transparent' }, emphasis: { disabled: true }, label: { show: false }, z: 0 };
        ['left', 'right', 'top', 'bottom', 'width', 'height', 'layoutCenter', 'layoutSize', 'aspectScale', 'zoom', 'center', 'boundingCoords'].forEach(function (q) { if (s[q] != null) g[q] = s[q]; });
        if (x.projected) g.projection = SAME;
        o.geo = [].concat(o.geo || [], g);
        var fullOf = {}; Object.keys(x.code).forEach(function (f) { fullOf[x.code[f]] = f; });
        o.series.push({ type: 'scatter', name: '_callouts', coordinateSystem: 'geo', geoIndex: gi, silent: true, symbolSize: 1, itemStyle: { color: 'transparent' }, z: 4,
          tooltip: { show: false }, emphasis: { disabled: true }, label: { show: true, position: 'right', distance: 1, formatter: '{b}', color: ink, fontSize: 12 },
          data: codes.map(function (c) {
            var d = seen[fullOf[c]] || {}, b = x.boxes[c], t = shown(d, d.small ? d.raw : d.value);
            return { name: c + (t ? ' ' + t : ''), value: [b[0] + b[2] + 3, b[1] + b[3] / 2], label: grp && !inG(d) ? { opacity: 0.4 } : undefined };
          }) });
        if (grp) {
          var cnt = {}, lines = [];
          data.forEach(function (d) { if (inG(d)) x.uses[d.name].forEach(function (a) { cnt[a] = (cnt[a] || 0) + 1; }); });
          Object.keys(cnt).forEach(function (a) { if (cnt[a] === 1) lines.push({ coords: x.arcs[a] }); });
          data.forEach(function (d) { var b = x.boxes[x.code[d.name]]; if (b && inG(d)) lines.push({ coords: [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0] + b[2], b[1] + b[3]], [b[0], b[1] + b[3]], [b[0], b[1]]] }); });
          o.series.push({ type: 'lines', name: '_edge', coordinateSystem: 'geo', geoIndex: gi, polyline: true, silent: true, z: 5, lineStyle: { color: deep, width: 2, opacity: 1 }, data: lines });
        }
      }
      if (bad.length) {
        o.graphic = [].concat(o.graphic || [], { type: 'text', left: 0, bottom: 0, silent: true, style: { text: 'Not drawn: ' + bad.join(', '), fill: css('--bad'), fontSize: 12, fontFamily: css('--body-font') } });
        if (window.console) console.warn((s.map || 'map') + ': not drawn: ' + bad.join(', '));
      }
    });
  }
  /* Words a script leaves empty (a *_text const set to null): never drawn, never a failure. An empty name (null, undefined or "")
     leaves a legend's list of names (ECharts fails on a null there); a series named null gets "" (ECharts would print
     "series 0" for it); an axis name, a title or subtitle that is null is left off. A word that is there is never touched. */
  function emptyWord(v) { return v == null || v === ''; }
  function emptyWords(o) {
    [].concat(o.legend || []).forEach(function (l) {
      if (l && Array.isArray(l.data)) l.data = l.data.filter(function (d) { return !(emptyWord(d) || (typeof d === 'object' && !Array.isArray(d) && emptyWord(d.name))); });
    });
    [].concat(o.series || []).forEach(function (s) { if (s && typeof s === 'object' && 'name' in s && s.name == null) s.name = ''; });
    ['xAxis', 'yAxis', 'radiusAxis', 'angleAxis', 'singleAxis', 'parallelAxis'].forEach(function (k) {
      [].concat(o[k] || []).forEach(function (a) { if (a && typeof a === 'object' && 'name' in a && a.name == null) delete a.name; });
    });
    [].concat(o.title || []).forEach(function (t) { if (t && typeof t === 'object') ['text', 'subtext'].forEach(function (k) { if (k in t && t[k] == null) delete t[k]; }); });
  }
  function prepare(o, box) {
    emptyWords(o);
    resolve(o);
    var y = o.yAxis && !Array.isArray(o.yAxis) && o.yAxis.name && o.yAxis.show !== false;
    if (!o.grid && !(o.series && [].concat(o.series).some(function (s) { return s && s.type === 'map'; }))) o.grid = { left: y ? 46 : 8, right: 28, top: 30, bottom: o.legend ? 44 : 8, containLabel: true };
    endLabels(o);
    if (hoverOff(box) || (o.tooltip && o.tooltip.show === false)) { o.tooltip = { show: false }; [].concat(o.series || []).forEach(function (s) { s.emphasis = { disabled: true }; }); }
    else hover(o);
    mapSeries(o);
    seriesLabels(o);
    formats(o);
    o.animation = false;
    return o;
  }
  function tableTips(scope) {
    Array.prototype.forEach.call((scope && scope.querySelectorAll ? scope : document).querySelectorAll('.lib-table tbody tr'), function (tr) {
      var table = tr.closest('table'), heads = table ? Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) { return th.innerText.trim(); }) : [];
      var row = tr.cells[0] ? tr.cells[0].innerText.trim() : '';
      Array.prototype.forEach.call(tr.cells, function (td, i) { if (i && !td.title && td.innerText.trim()) td.title = row + (heads[i] ? ' · ' + heads[i] : '') + ': ' + td.innerText.trim(); });
    });
  }
  /* Labels of several lines at the same end (a slope chart's two ends, end labels) are pushed apart vertically. */
  function spaceEnds(c, o) {
    var lines = [].concat(o.series || []).map(function (s, i) { return { s: s, i: i }; }).filter(function (x) { return x.s.type === 'line' && Array.isArray(x.s.data) && x.s.data.length; });
    var val = function (d) { return d && typeof d === 'object' && !Array.isArray(d) ? d.value : d; };
    function spread(ls, apply) {
      if (ls.length < 2) return false;
      ls.sort(function (a, b) { return a.y - b.y; });
      ls.forEach(function (x, k) { x.to = k ? Math.max(x.y, ls[k - 1].to + 18) : x.y; });
      var moved = false;
      ls.forEach(function (x) { if (x.to !== x.y) { moved = true; apply(x, x.to - x.y); } });
      return moved;
    }
    var starts = lines.filter(function (x) { var d = x.s.data[0]; return d != null && ((d.label && d.label.show) || (x.s.label && x.s.label.show)); })
      .map(function (x) { x = { s: x.s, i: x.i }; x.y = (c.convertToPixel({ seriesIndex: x.i }, [0, val(x.s.data[0])]) || [0, 0])[1]; return x; });
    var ends = lines.filter(function (x) { return x.s.endLabel && x.s.endLabel.show; }).map(function (x) {
      var k = x.s.data.length - 1; while (k > 0 && val(x.s.data[k]) == null) k--;
      x = { s: x.s, i: x.i }; x.y = (c.convertToPixel({ seriesIndex: x.i }, [k, val(x.s.data[k])]) || [0, 0])[1]; return x;
    });
    var a = spread(starts, function (x, dy) { var d = x.s.data[0], p = d && typeof d === 'object' && !Array.isArray(d) ? d : { value: d }; p.label = Object.assign({}, x.s.label || {}, p.label || {}, { offset: [0, dy] }); x.s.data[0] = p; });
    var b = spread(ends, function (x, dy) { x.s.endLabel = Object.assign({}, x.s.endLabel, { offset: [0, dy] }); });
    if (a || b) c.setOption({ series: o.series });
  }
  /* A visual's draw function (any drawing library) reads colours and fonts from drawTheme: every token resolved, camelCase (blue,
     chartMuted, bodyFont ...), series (the series colours in order) and dark (a dark page), for libraries that cannot read CSS variables. */
  var TOKENS = ['blue', 'navy', 'green', 'teal', 'orange', 'ink', 'muted', 'rule', 'wash', 'paper', 'chart-muted', 'chart-grid', 'good', 'bad', 'neutral',
    'track', 'tint', 'shadow', 'band', 'on-band', 'menu', 'on-menu', 'radius', 'heading-font', 'body-font', 'heading-weight'];
  function light(c) {
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c || ''), r = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(c || ''), v;
    if (m) { var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; v = [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
    else if (r) v = [+r[1], +r[2], +r[3]];
    else return 1;
    return (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]) / 255;
  }
  function drawTheme(el) {
    var cs = getComputedStyle(el && el.nodeType === 1 ? el : root), t = {};
    TOKENS.forEach(function (k) { t[k.replace(/-(\w)/g, function (m, c) { return c.toUpperCase(); })] = cs.getPropertyValue('--' + k).trim(); });
    /* the chart colours in order: the older --series list of token names, else --series-1, --series-2 ... (a theme.css; each points at a colour) */
    var names = cs.getPropertyValue('--series').split(/\s+/).filter(Boolean);
    t.series = names.map(function (n) { return cs.getPropertyValue(n).trim(); });
    if (!names.length) for (var i = 1; cs.getPropertyValue('--series-' + i).trim(); i++) t.series.push(cs.getPropertyValue('--series-' + i).trim());
    t.dark = light(t.paper) < 0.45;
    return t;
  }
  function labelChart(box, x, table) { try { describe(box, x, table); } catch (e) { if (window.console) console.warn('the screen-reader table could not be made: ' + e.message); } }
  /* Screen readers: every chart drawn here is an image named from its nearest heading (or its own title) and its basis line,
     followed by a visually hidden table of the values it draws (from the option's categories and series, or a draw function's
     rows). The drawing itself (SVG, canvas) is hidden from them, except a freeform drawing with its own focusable marks, which
     stays reachable as a named group. Nothing visible changes; a redraw updates the same table. A box marked data-a11y="own"
     (a host that names its charts itself) is left alone. ItemHost.describe(box, option) does it for a page
     that draws its own charts. */
  var SR = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;';
  var HEAD = 'h1,h2,h3,h4,h5,h6,[data-spot="headline"],[data-spot="title"]';
  function textOf(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function headingOf(box, o) {
    var t = o && [].concat(o.title || [])[0];
    if (t && t.text) return String(t.text);
    for (var el = box; el && el !== document.body; el = el.parentElement) {
      for (var s = el.previousElementSibling; s; s = s.previousElementSibling) {
        if (s.matches(HEAD)) return textOf(s);
        var hs = s.querySelectorAll(HEAD);
        if (hs.length) return textOf(hs[hs.length - 1]);
      }
    }
    return '';
  }
  function basisOf(box) {
    for (var el = box.parentElement, k = 0; el && k < 3; el = el.parentElement, k++) {
      var b = Array.prototype.filter.call(el.children, function (c) { return c.matches('p.basis'); })[0];
      if (b) return textOf(b);
      if (el.hasAttribute('data-item')) break;
    }
    var sec = box.closest('section');
    return sec ? textOf(sec.querySelector('[data-spot^="footnote"]')) : '';
  }
  var KIND = { bar: 'Bar chart', line: 'Line chart', scatter: 'Scatter chart', effectScatter: 'Scatter chart', pie: 'Pie chart', map: 'Map', heatmap: 'Heat map', boxplot: 'Box plot', radar: 'Radar chart', funnel: 'Funnel chart', gauge: 'Gauge', treemap: 'Tree map', sankey: 'Flow chart', custom: 'Chart' };
  function cell(o, s, d, v) {
    if (d && typeof d === 'object' && !Array.isArray(d) && d.text != null) return String(d.text);
    if (typeof v !== 'number') return v == null || v === '-' ? '' : String(v);
    var axis = [].concat(o.yAxis || [], o.xAxis || []).filter(function (a) { return a && a.type === 'value'; })[0];
    var t = tplOf(d && d.label) || tplOf(s.label) || tplOf(axis && axis.axisLabel);
    if (t && !/\{[ab]\}|\{@/.test(t)) return fmt(t, { value: v }, v);
    var sp = specOf(d && d.label);
    if (sp == null) sp = specOf(s.label);
    if (sp == null) sp = specOf(axis && axis.axisLabel);
    return sp != null ? core.format(v, sp) : comma(v);
  }
  /* the values an ECharts option draws, as a header and rows */
  function optionTable(o) {
    var list = [].concat(o.series || []).filter(function (s) { return !helper(s) && Array.isArray(s.data); });
    var cat = [].concat(o.xAxis || [], o.yAxis || []).filter(function (a) { return a && a.type === 'category' && Array.isArray(a.data); })[0];
    var cats = cat ? cat.data.map(function (d) { return d && typeof d === 'object' ? d.value : d; }) : null;
    var val = function (d) { return d && typeof d === 'object' && !Array.isArray(d) ? d.value : d; };
    var nameOf = function (s, i) { return s.name && String(s.name).indexOf('series') !== 0 ? String(s.name) : list.length > 1 ? 'Series ' + (i + 1) : 'Value'; };
    var flat = list.length && list.every(function (s) { return s.data.every(function (d) { return !Array.isArray(val(d)); }); });
    if (cats && flat && list.every(function (s) { return /^(bar|line|scatter|pictorialBar|effectScatter)$/.test(s.type) && s.data.length <= cats.length; })) {
      return { head: [cat.name ? String(cat.name) : 'Category'].concat(list.map(nameOf)),
        rows: cats.map(function (c, i) { return [c == null ? '' : String(c)].concat(list.map(function (s) { var d = s.data[i]; return cell(o, s, d, val(d)); })); }) };
    }
    /* point by point: [x, y, value] points name their category positions, a trailing word is the point's name */
    var xa = [].concat(o.xAxis || [])[0] || {}, ya = [].concat(o.yAxis || [])[0] || {};
    var catsOf = function (a) { return a.type === 'category' && Array.isArray(a.data) ? a.data.map(function (d) { return d && typeof d === 'object' ? d.value : d; }) : null; };
    var xc = catsOf(xa), yc = catsOf(ya), rows = [], wide = 1, named = false;
    list.forEach(function (s, si) {
      s.data.forEach(function (d, i) {
        var v = val(d), vs = Array.isArray(v) ? v.slice() : [v], name = d && typeof d === 'object' && !Array.isArray(d) && d.name != null ? d.name : '';
        if (Array.isArray(v)) {
          if (name === '' && typeof vs[vs.length - 1] === 'string') name = vs.pop();
          if (xc && vs.length > 1 && typeof vs[0] === 'number' && xc[vs[0]] != null) vs[0] = xc[vs[0]];
          if (yc && vs.length > 2 && typeof vs[1] === 'number' && yc[vs[1]] != null) vs[1] = yc[vs[1]];
        } else if (name === '' && cats && cats[i] != null) name = cats[i];
        named = named || name !== '';
        wide = Math.max(wide, vs.length);
        rows.push({ s: nameOf(s, si), n: String(name), v: vs.map(function (x, k) { return k === vs.length - 1 ? cell(o, s, d, x) : typeof x === 'number' ? comma(x) : String(x); }) });
      });
    });
    var pos = wide === 1 ? ['Value'] : [];
    for (var k = 0; k < wide && wide > 1; k++) pos.push(k === 0 ? (xa.name ? String(xa.name) : 'X') : k === 1 ? (ya.name ? String(ya.name) : 'Y') : k === 2 ? 'Value' : 'Value ' + (k - 1));
    return { head: (list.length > 1 ? ['Series'] : []).concat(named ? ['Name'] : [], pos),
      rows: rows.map(function (r) { return (list.length > 1 ? [r.s] : []).concat(named ? [r.n] : [], r.v); }) };
  }
  /* the rows a freeform visual draws: the header's column consts over its rows, each value in its slot's format */
  function visualTable(hd, rows) {
    var head = [], cols = [];
    Object.keys(hd.columns).forEach(function (k) {
      var spec = hd.formats[k === 'value' ? 'format' : k + '_format'];
      [].concat(hd.columns[k] == null ? [] : hd.columns[k]).forEach(function (c) { head.push(core.title(c)); cols.push({ c: c, spec: core.specFor(spec, c) }); });
    });
    return { head: head, rows: (rows || []).map(function (r) { return cols.map(function (x) { var v = r ? r[x.c] : null; return typeof v === 'number' ? (x.spec ? core.format(v, x.spec) : comma(v)) : v == null ? '' : String(v); }); }) };
  }
  function describe(box, x, table) {
    if (!box || box.getAttribute('data-a11y') === 'own' || (!x && !table)) return;
    /* the engine draws into a holder inside the box (the table goes beside it, in the box); a page drawing into the box itself gets the table after the box */
    var h = box._holder || box, at = box._holder ? box : box.parentNode;
    var free = !!table, list = free ? [] : [].concat(x.series || []).filter(function (s) { return !helper(s); });
    var head = headingOf(box, free ? null : x).replace(/[.:\s]+$/, ''), basis = basisOf(box);
    var kind = free ? 'Chart' : KIND[(list[0] || {}).type] || 'Chart';
    var name = kind + (head ? ': ' + head : '') + (basis ? '. ' + basis : '');
    var t = table || optionTable(x), rows = t.rows.slice(0, 300);
    var own = free && h.querySelector('[tabindex]:not([tabindex="-1"]), a[href], button, input, select, textarea');
    h.setAttribute('role', own ? 'group' : 'img');
    h.setAttribute('aria-label', name);
    if (!own) Array.prototype.forEach.call(h.children, function (c) { c.setAttribute('aria-hidden', 'true'); });
    var w = box._sr;
    if (!at) return;
    if (!w || w.parentNode !== at) { w = box._sr = document.createElement('div'); w.className = 'item-sr'; w.style.cssText = SR; at.insertBefore(w, box._holder ? null : box.nextSibling); }
    var html = rows.length && t.head.length ? '<table><caption>' + esc('Values in the chart' + (head ? ': ' + head : '')) + '</caption><thead><tr>' +
      t.head.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return i ? '<td>' + esc(c) + '</td>' : '<th scope="row">' + esc(c) + '</th>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table>' + (t.rows.length > rows.length ? '<p>First ' + rows.length + ' of ' + t.rows.length + ' rows.</p>' : '') : '';
    if (w._html !== html) { w.innerHTML = html; w._html = html; }
  }
  /* ECharts: the page's own build when it set ItemHost.echarts (a dashboard importing echarts), else window.echarts */
  function lib() { return (window.ItemHost && window.ItemHost.echarts) || window.echarts || null; }
  var drawn = 0, themeName = null;
  function newTheme() { var E = lib(); if (!E) return null; themeName = 'item' + (++drawn); E.registerTheme(themeName, theme()); return themeName; }
  function drawOption(box, o, anim, name) {
    var E = lib();
    o.animation = anim;
    if (anim) { o.animationDuration = o.animationDuration || 900; o.animationEasing = o.animationEasing || 'cubicOut'; }
    if (box._chart) box._chart.dispose();
    box._chart = E.init(box._holder, name, { renderer: 'svg' });
    box._chart.setOption(o);
    spaceEnds(box._chart, o);
    labelChart(box, o);
    if (anim) { box._holder.style.pointerEvents = 'none'; clearTimeout(box._still); box._still = setTimeout(function () { box._holder.style.pointerEvents = ''; }, (o.animationDuration || 900) + 300); }
  }
  /* the charts an HTML visual placed with h.chart: each [data-sub-chart] element in its HTML is a chart box of its own */
  function dropSubs(box) { (box._subs || []).forEach(function (el) { if (el._chart && !el._chart.isDisposed()) el._chart.dispose(); el._chart = null; }); box._subs = []; }
  function drawSubs(box, holder, list, anim, name) {
    dropSubs(box);
    if (!list || !list.length) return;
    if (!lib()) throw new Error('ECharts is not loaded on this page');
    Array.prototype.forEach.call(holder.querySelectorAll('[data-sub-chart]'), function (el) {
      var o = list[+el.getAttribute('data-sub-chart')];
      if (!o) return;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el._holder = el.querySelector('.visual-sub') || el.appendChild(document.createElement('div'));
      el._holder.className = 'visual-sub'; el._holder.style.cssText = 'position:absolute;inset:0;';
      drawOption(el, prepare(o, box), anim, name);
      box._subs.push(el);
    });
  }
  /* ---------- visual scripts: <div class="chart" data-visual> holding script[type="text/x-visual"] and script[data-rows] ---------- */
  function sourceOf(box) { var s = box.querySelector('script[type="text/x-visual"]'); return s ? s.textContent : null; }
  function rowsOf(box) { var s = box.querySelector('script[data-rows]'); if (!s) return {}; try { return JSON.parse(s.textContent); } catch (e) { return {}; } }
  /* the element the visual draws into: absolute over the box for a chart or a drawing, in the flow for HTML; a drawing gets an empty one every time */
  function holderFor(box, kind) {
    var h = box._holder;
    if (h && (box._holderKind !== kind || kind === 'draw')) {
      dropSubs(box);
      if (box._chart) { box._chart.dispose(); box._chart = null; }
      if (h.parentNode) h.parentNode.removeChild(h);
      h = null;
    }
    if (!h) {
      h = box._holder = document.createElement('div');
      h.className = 'visual-out';
      if (kind !== 'html') h.style.cssText = 'position:absolute;inset:0;';
      box.appendChild(h);
      box._holderKind = kind;
    }
    return h;
  }
  function setChecks(box, list) {
    var s = list.join('\n');
    if (s) box.setAttribute('data-checks', s); else box.removeAttribute('data-checks');
    if (box._checks === s) return;
    box._checks = s;
    var who = box.getAttribute('data-visual-file') || (box.closest('[data-item]') || box).getAttribute('data-item') || 'visual';
    if (window.console) list.forEach(function (c) { console.warn('check: ' + who + ': ' + c); });
  }
  /* Count-up (data-motion="count-up" on the box): every big figure (.lib-big, .kpi-value) of plain text counts up to the text it shows */
  /* a sign stays in front ("+7.0%", "-$4.2K"): it goes into the prefix and the number counts up without it */
  var NUMTEXT = /^([-+−]?[^\d+\-−]*?)([\d,]*\d(?:\.(\d+))?)(.*)$/;
  function countUp(box) {
    var els = Array.prototype.filter.call(box.querySelectorAll('.lib-big, .kpi-value, [data-tick-up]'), function (el) {
      if (el.hasAttribute('data-tick-up')) return true;
      var m = el.children.length ? null : NUMTEXT.exec(el.textContent.trim());
      if (!m) return false;
      el.setAttribute('data-tick-up', m[2].replace(/,/g, ''));
      if (m[1]) el.setAttribute('data-prefix', m[1]);
      if (m[4]) el.setAttribute('data-suffix', m[4]);
      el.setAttribute('data-decimals', String((m[3] || '').length));
      return true;
    });
    if (window.ItemEngineInside) return;   /* inside a library item its engine counts up on every replay */
    var still = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || root.classList.contains('is-export');
    if (still || !window.requestAnimationFrame) return;
    els.forEach(function (el) {
      var to = +el.getAttribute('data-tick-up'), d = +(el.getAttribute('data-decimals') || 0), t0 = null;
      var show = function (v) { el.textContent = (el.getAttribute('data-prefix') || '') + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) + (el.getAttribute('data-suffix') || ''); };
      var step = function (ts) { if (t0 === null) t0 = ts; var k = Math.min(1, (ts - t0) / 800), e = 1 - Math.pow(1 - k, 3); show(k < 1 ? to * 0.9 + to * 0.1 * e : to); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  /* A visual's `export const css` goes onto the page once, every selector under the box's own scope (data-vscope on the box).
     Each selector of a comma list is prefixed on its own; @media and @supports blocks are scoped inside; other at-rules
     (@keyframes, @font-face) stay as written. `.fit > [data-visual]` and `[data-visual]` mean the box itself. A selector that
     reaches outside the box (html, body, :root, any other `.fit` rule) is dropped. */
  var scopeN = 0;
  function scopeSel(x, pre) {
    x = x.trim();
    if (!x) return null;
    if (/^\.play\b/.test(x)) return pre + x;
    if (/^(\.fit\s*>\s*)?\[data-visual\]/.test(x)) return x.replace(/^(\.fit\s*>\s*)?\[data-visual\]/, pre);
    if (/^(html|body|:root|\.fit)\b/.test(x)) return null;
    return pre + ' ' + x;
  }
  function scopeCss(css, pre) {
    css = css.replace(/\/\*[\s\S]*?\*\//g, '');
    var out = '', i = 0;
    while (i < css.length) {
      var open = css.indexOf('{', i); if (open === -1) break;
      var sel = css.slice(i, open).trim(), depth = 1, j = open + 1;
      while (j < css.length && depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
      var body = css.slice(open + 1, j - 1);
      if (/^@(media|supports)/.test(sel)) out += sel + ' {' + scopeCss(body, pre) + '}\n';
      else if (/^@/.test(sel)) out += sel + ' {' + body + '}\n';
      else {
        var list = sel.split(/,(?![^(]*\))/).map(function (x) { return scopeSel(x, pre); }).filter(Boolean);
        if (list.length) out += list.join(', ') + ' {' + body + '}\n';
      }
      i = j;
    }
    return out;
  }
  function putCss(box, text, raw) {
    var css = raw != null ? String(raw) : core.cssOf(text);
    if (css === (box._css || '')) return;
    box._css = css;
    if (!box._scope) { box._scope = 'vs' + (++scopeN); box.setAttribute('data-vscope', box._scope); }
    var st = document.querySelector('style[data-vscope-css="' + box._scope + '"]');
    if (!css) { if (st) st.remove(); return; }
    if (!st) { st = document.createElement('style'); st.setAttribute('data-vscope-css', box._scope); document.head.appendChild(st); }
    st.textContent = scopeCss(css, '[data-vscope="' + box._scope + '"]');
  }
  function failed(box, msg) { var h = holderFor(box, 'html'); h.className = 'visual-out visual-failed'; h.textContent = 'This chart failed: ' + msg; }
  /* Draws one visual box. text and files replace the box's own script and rows (a dashboard passes them on every data change);
     with neither, the box's script tags are read. A box with no script yet (an empty deck spot) draws nothing. Returns the run. */
  /* text may also be a pasted chart function (rows, h) => draw function or HTML (a React page's <Chart>, tool/Chart.jsx):
     its rows are files.rows, its own css its .css property (scoped as a script's). */
  function runFn(box) {
    var rows = (box._files || {}).rows || [], hh = core.helpers(drawTheme(box)), r = { out: null, header: null, checks: [], error: null, charts: [] };
    try { r.out = box._fn(rows, hh); if (r.out instanceof core.Html) r.out = r.out.s; if (core.kindOf(r.out) === 'html') r.charts = hh._charts; }
    catch (e) { r.error = e && e.message ? e.message : String(e); }
    return r;
  }
  function rowsTable(rows) {
    var head = rows && rows[0] && typeof rows[0] === 'object' ? Object.keys(rows[0]) : [];
    return { head: head.map(core.title), rows: (rows || []).map(function (r) { return head.map(function (c) { var v = r[c]; return typeof v === 'number' ? comma(v) : v == null ? '' : String(v); }); }) };
  }
  function drawVisual(box, text, files, animate, name) {
    if (!box) return null;
    if (typeof text === 'function') { box._fn = text; box._text = null; }
    else if (typeof text === 'string') { box._text = text; box._fn = null; }
    if (files && typeof files === 'object') box._files = files;
    var t = box._fn ? null : box._text != null ? box._text : sourceOf(box);
    if (!box._fn && (t == null || !String(t).trim())) return null;
    putCss(box, t, box._fn ? box._fn.css || '' : null);
    var r = box._fn ? runFn(box) : core.run(t, box._files || rowsOf(box), drawTheme(box)), kind = r.error ? 'fail' : core.kindOf(r.out);
    if (kind === 'option' && !lib()) { r.error = 'ECharts is not loaded on this page'; r.checks.push('the script failed: ' + r.error); kind = 'fail'; }
    try {
      if (kind === 'fail') failed(box, r.error);
      else if (kind === 'none') failed(box, 'it returned no ECharts option, draw function or HTML');
      else if (kind === 'html') {
        dropSubs(box);
        var h = holderFor(box, 'html'); h.className = 'visual-out'; h.innerHTML = r.out;
        drawSubs(box, h, r.charts, !!(animate && animate(box)), name || themeName || newTheme());
        tableTips(box);
        if (box.getAttribute('data-motion') === 'count-up' && !(window.__motions && window.__motions['count-up'])) countUp(box);   /* older pages: no count-up motion copied, so the runtime's own */
      } else if (kind === 'draw') {
        r.out(holderFor(box, 'draw'));
        labelChart(box, null, r.header ? visualTable(r.header, (box._files || rowsOf(box))[r.header.file]) : rowsTable((box._files || {}).rows));
      } else {
        holderFor(box, 'chart');
        drawOption(box, prepare(r.out, box), !!(animate && animate(box)), name || themeName || newTheme());
      }
    } catch (e) { failed(box, e.message); r.checks.push('the visual failed to draw: ' + e.message); }
    setChecks(box, r.checks);
    box._run = r;
    return r;
  }
  function drawVisuals(animate, name) { Array.prototype.forEach.call(document.querySelectorAll('[data-visual]'), function (b) { drawVisual(b, null, null, animate, name); }); }
  /* animate(box), when given, says which charts draw in (the library's own engine uses it) */
  function draw(animate) {
    var name = newTheme();
    drawVisuals(animate, name);
    if (name) Array.prototype.forEach.call(document.querySelectorAll('.chart[data-echart]'), function (box) {
      var src = box.querySelector('script[type="application/json"]');
      if (!src) return;
      if (!box._holder) { box._holder = document.createElement('div'); box._holder.style.cssText = 'position:absolute;inset:0;'; box.appendChild(box._holder); }
      drawOption(box, prepare(JSON.parse(src.textContent), box), !!(animate && animate(box)), name);
    });
    window.dispatchEvent(new Event('item:draw'));
  }
  var BOXES = '.chart[data-echart], [data-visual]';
  /* the ECharts instance for el: its own chart box's, or (an HTML visual) the first chart it placed with h.chart */
  function chart(el) {
    var sub = el && el.closest ? el.closest('[data-sub-chart]') : null;
    if (sub && sub._chart) return sub._chart;
    var box = el && el.closest ? (el.closest(BOXES) || (el.querySelector && el.querySelector(BOXES))) : document.querySelector(BOXES);
    if (box && box._chart) return box._chart;
    var s = box && (box._subs || [])[0];
    return (s && s._chart) || null;
  }
  /* a page or tool running one script with this page's theme: { out, header, checks, error } */
  function runHere(text, files, opts) { return core.run(text, files, drawTheme(root), opts); }
  function resize() {
    Array.prototype.forEach.call(document.querySelectorAll(BOXES), function (b) {
      if (b._holderKind === 'draw') drawVisual(b); else if (b._chart) b._chart.resize();
      (b._subs || []).forEach(function (s) { if (s._chart) s._chart.resize(); });
    });
  }
  /* A CSV button in a visual's HTML (<button data-csv>, TB-09): downloads the table beside it, as shown, wherever the box is drawn
     (report, deck, dashboard, export, library preview). One listener on the page, so it works after every redraw. */
  if (!window.__itemCsv) {
    window.__itemCsv = true;
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-csv]') : null, box = b && b.closest('[data-visual]');
      var t = box && ((b.closest('.lib-card, .lib-panel') || box).querySelector('table.lib-table') || box.querySelector('table'));
      if (!t || b._csv) return;   /* an item's own script (an older table's motionJs) bound it already */
      /* each cell as written (textContent), not as styled: headers show in capitals */
      var cell = function (c) { var s = (c.textContent || '').replace(/\s+/g, ' ').trim(); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      var text = Array.prototype.map.call(t.rows, function (r) { return Array.prototype.map.call(r.cells, cell).join(','); }).join('\r\n');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
      a.download = (b.getAttribute('data-csv') || (box.closest('[id]') || {}).id || 'table').replace(/[^\w-]+/g, '-') + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
  }
  window.ItemHost = { css: css, theme: theme, prepare: prepare, draw: draw, chart: chart, tableTips: tableTips, drawTheme: drawTheme, maps: maps,
    describe: describe, run: runHere, countUp: countUp, resize: resize,
    /* a visual's own css put on the page, scoped to el (data-vscope): a React <Chart> with a pasted item's css */
    boxCss: function (el, text) { putCss(el, null, text || ''); },
    /* one box drawn by itself (a dashboard on each data change): item:draw follows, from the box (it bubbles to window) */
    drawVisual: function (box, text, files, animate) { var r = drawVisual(box, text, files, animate, newTheme()); if (r && box.dispatchEvent) box.dispatchEvent(new CustomEvent('item:draw', { bubbles: true })); return r; },
    /* a box's sources as its script reads them ({ <source>: rows }), for an animation's own script */
    rows: function (box) { return box ? box._files || rowsOf(box) : {}; },
    core: core, header: core.header, helpers: core.helpers, format: core.format, fmt: core.fmt, echarts: (window.ItemHost && window.ItemHost.echarts) || null };
  window.addEventListener('beforeprint', function () { Array.prototype.forEach.call(document.querySelectorAll(BOXES + ', [data-sub-chart]'), function (b) { if (b._chart) b._chart.dispatchAction({ type: 'hideTip' }); }); });
  /* ---------- motions (items/motion/): a box carrying data-motion="<name>" (and data-motion-settings='{"on":"West"}') plays the motion
     registered as window.__motions["<name>"] ONCE, as it scrolls into view, and gets a Replay button. The motion is called
     function (box, ctx) with ctx = { kind: "echarts" | "html" | "draw", chart, charts, option, rows, settings, done() }.
     Print, screenshots, html.is-export and prefers-reduced-motion: the visual stays as drawn and the motion does not run
     (Replay still plays, except in an export). A name that is not registered: the visual is left as drawn, one console warning. ---------- */
  var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }, motionWarned = {};
  function motionCtx(box) {
    var c = chart(box), charts = box._chart ? [box._chart] : (box._subs || []).map(function (s) { return s._chart; }).filter(Boolean);
    var kind = box._holderKind === 'draw' ? 'draw' : box._holderKind === 'html' ? 'html' : c ? 'echarts' : 'html', o = null, settings = {};
    try { o = c ? c.getOption() : null; } catch (e) { o = null; }
    try { settings = JSON.parse(box.getAttribute('data-motion-settings') || '{}') || {}; } catch (e) { settings = {}; }
    return { kind: kind, chart: c, charts: charts, option: o, rows: box._files || rowsOf(box), settings: settings, done: function () { box._motionBusy = false; } };
  }
  function playMotion(box, explicit) {
    var fn = window.__motions && window.__motions[box.getAttribute('data-motion')];
    if (!fn || root.classList.contains('is-export') || (reduceMq.matches && !explicit)) return;
    if (explicit) {
      if (reduceMq.matches) root.classList.add('forced');
      if (box.hasAttribute('data-visual')) drawVisual(box, null, null, null, newTheme()); else draw();   /* back to the drawn state first */
    }
    var ctx = motionCtx(box);
    box._motionBusy = true;
    try { fn(box, ctx); } catch (e) { box._motionBusy = false; if (window.console) console.warn('motion "' + box.getAttribute('data-motion') + '" failed: ' + e.message); }
  }
  function armMotions() {
    var io = null;
    Array.prototype.forEach.call(document.querySelectorAll('[data-motion]'), function (box) {
      var name = box.getAttribute('data-motion');
      if (box._motionArmed) return;
      if (!window.__motions || !window.__motions[name]) {
        if (name !== 'count-up' && !motionWarned[name] && window.console) { motionWarned[name] = true; console.warn('motion "' + name + '" is not registered: the visual is left as drawn (copy motion/' + name + '.js into the page)'); }
        return;
      }
      box._motionArmed = true;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      if (!box.querySelector('.item-replay') && box.getAttribute('data-replay') !== 'off') {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'item-replay'; b.textContent = 'Replay'; b.style.top = 'auto'; b.style.bottom = '6px';   /* bottom right: the top right holds a chart's legend and end labels */
        b.addEventListener('click', function () { playMotion(box, true); });
        box.appendChild(b);
      }
      if (!window.IntersectionObserver) { playMotion(box, false); return; }
      io = io || new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); playMotion(e.target, false); } }); }, { threshold: 0.4 });
      io.observe(box);
    });
  }
  window.addEventListener('item:draw', armMotions);
  if (document.readyState === 'complete') setTimeout(armMotions, 0); else window.addEventListener('load', function () { setTimeout(armMotions, 0); });
  window.addEventListener('beforeprint', function () { if (document.querySelector('[data-motion]')) draw(); });
  if (window.ItemEngineInside) return;   /* inside a library item its engine drives drawing and motion */
  window.ItemEngine = { motion: function () { return false; }, play: function () {}, force: function () {}, chart: chart, redraw: function () { draw(); } };
  window.itemRedraw = window.ItemEngine.redraw;
  function start() { tableTips(); draw(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  var t = null;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(resize, 100); });
})();
(function () {
  var root = document.documentElement, body = document.body, H = window.ItemHost;
  /* Motion only for items marked data-animate (body or one element). Reduced motion means no AUTOPLAY:
     load, scroll into view and theme changes show the finished state. An explicit action (Replay, an item's
     own Play or step control, opening the item in the index popup) always plays: it sets forced. */
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches, forced = false;
  function marked(box) { return body.hasAttribute('data-animate') || !!(box && box.hasAttribute('data-animate')); }
  function moves(box) { return (forced || !still) && marked(box); }
  function force() { forced = true; root.classList.add('forced'); if (!root.classList.contains('play')) root.classList.add('play'); }
  function draw(play) { H.draw(play ? moves : null); }
  /* Count-up: <span data-tick-up="1240" data-prefix="$" data-suffix="K" data-decimals="0">$1,240K</span>.
     The written text is the final value, so the item reads right with motion off. */
  function show(el, v) {
    var d = +(el.getAttribute('data-decimals') || 0);
    el.textContent = (el.getAttribute('data-prefix') || '') + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) + (el.getAttribute('data-suffix') || '');
  }
  function tickUp() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tick-up]'), function (el) {
      var to = +el.getAttribute('data-tick-up'), from = to * 0.9, t0 = null, ms = 800;
      if (!moves(el.closest('[data-animate]'))) { show(el, to); return; }
      function step(ts) { if (t0 === null) t0 = ts; var k = Math.min(1, (ts - t0) / ms), e = 1 - Math.pow(1 - k, 3); show(el, k < 1 ? from + (to - from) * e : to); if (k < 1) requestAnimationFrame(step); }
      requestAnimationFrame(step);
    });
  }
  /* A theme may embed its typeface as @font-face rules with data: URIs, held only in the theme item (style#theme-fonts).
     They travel with its tokens (index message or #theme= link) into style#theme-fonts-live. Charts and Replay wait
     until the faces have loaded, so ECharts measures its labels in that font. A theme without fonts removes them. */
  var fontWait = null;
  function facesLoaded(style) {
    if (!style || !style.sheet || !document.fonts || !document.fonts.load) return Promise.resolve();
    var asks = Array.prototype.filter.call(style.sheet.cssRules, function (r) { return r.type === 5; }).map(function (r) {
      return document.fonts.load((r.style.getPropertyValue('font-weight') || '400') + ' 16px ' + r.style.getPropertyValue('font-family')).catch(function () {});
    });
    return Promise.all(asks).then(function () { return document.fonts.ready; });
  }
  function waitFor(style) { var w = fontWait = facesLoaded(style).then(function () { if (fontWait === w) fontWait = null; }); return w; }
  function faces(text) {
    var s = document.getElementById('theme-fonts-live');
    if (!text) { if (s) s.parentNode.removeChild(s); return null; }
    if (!s) { s = document.createElement('style'); s.id = 'theme-fonts-live'; document.head.appendChild(s); }
    if (s.textContent !== text) s.textContent = text;
    return waitFor(s);
  }
  if (document.getElementById('theme-fonts')) waitFor(document.getElementById('theme-fonts'));   /* a theme item showing its own font */
  /* Replay: charts draw in again, numbers count up again, CSS motion under html.play runs again. Never loops. */
  function replay(explicit) {
    if (fontWait) { fontWait.then(function () { fit(); replay(explicit); }); return; }   /* draw once the theme's font is in */
    forced = !!explicit; root.classList.toggle('forced', forced);
    draw(true); tickUp();
    if (moves(document.querySelector('[data-animate]'))) { root.classList.remove('play'); void root.offsetWidth; root.classList.add('play'); }
    window.dispatchEvent(new CustomEvent('item:replay', { detail: { explicit: forced } }));
  }
  /* phones: lay the item out at the device width (items carry no viewport tag of their own) */
  if (!document.querySelector('meta[name="viewport"]')) { var vp = document.createElement('meta'); vp.name = 'viewport'; vp.content = 'width=device-width, initial-scale=1'; document.head.appendChild(vp); }
  function fit() {
    var f = document.querySelector('.fit');
    if (!f) return;
    /* reflow at readable size only when opened by itself on a narrow screen; inside a frame (index grid, popup) always scale.
       Asked on every fit: a visual table or hero card is drawn by the runtime, after this script starts. */
    var texty = !!document.querySelector('.lib-table, .lib-cards');
    var narrow = texty && window.self === window.top && window.innerWidth < 720;
    root.classList.toggle('narrow', narrow);
    Array.prototype.forEach.call(document.querySelectorAll('.lib-table'), function (t) { t.parentElement.classList.toggle('lib-scroll', narrow); });
    if (narrow) { f.style.transform = 'none'; return; }
    var s = Math.min(window.innerWidth / f.offsetWidth, (window.innerHeight - strip) / f.offsetHeight);
    f.style.transform = 'scale(' + s + ')';
  }
  /* From the index: {theme} restyles; {replay: true} replays (scroll into view: autoplay rules); {replay: true, explicit: true}
     plays whatever the motion setting (the popup was opened). Alone, an item keeps its own look. */
  /* Escape inside an item opened in the index popup closes the popup; an item that handles Escape itself calls preventDefault */
  if (window.parent !== window) window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.defaultPrevented) window.parent.postMessage({ escape: true }, '*'); });
  window.addEventListener('message', function (e) {
    if (e.data && e.data.replay) return replay(!!e.data.explicit);
    if (e.data && e.data.frame) { if (ownFrame) return; frameWant = e.data.frame.name; if (e.data.frame.css) frameCss[frameWant] = e.data.frame.css; putFrame(); fit(); return; }
    if (e.data && e.data.fontset !== undefined) { if (ownFonts) return; var fw = setFonts(e.data.fontset); if (fw) fw.then(function () { fit(); draw(false); }); else { fit(); draw(false); } return; }
    var t = e.data && e.data.theme;
    if (!t || body.hasAttribute('data-own-theme')) return;
    Object.keys(t.css || {}).forEach(function (k) { if (!(ownFonts && /font/.test(k))) root.style.setProperty(k, t.css[k]); });
    if (t.series) root.style.setProperty('--series', t.series.join(' '));
    var w = ownFonts ? null : faces(t.fonts), w2 = setCss ? setFonts(setCss) : null;   /* a chosen font set goes on after the theme */
    if (w && w2) w = Promise.all([w, w2]); else w = w || w2;
    if (w) w.then(function () { fit(); draw(false); }); else draw(false);
  });
  /* Any item that opts into motion (body or one element marked data-animate) gets the Replay control, in a strip
     of its own above the content (never on it). In the index grid (#grid) the strip is left out: cards are clicked. */
  var strip = 0, grid = /(^|[#&])grid(&|$)/.test((window.__itemHash || location.hash));
  /* Card frames (hero cards): a frame's css sits in style#card-frame-live and data-card-frame="<name>" goes on every top-level
     .lib-card, again after every redraw. A name the card's header (frames:) does not list shows the first frame. A font set's css
     goes in style#fontset-live and its :root variables on the page after the theme's, so it wins. Both come as a message
     ({frame: {name, css}}, {fontset: css}) or a link (#frame=<name>, #fontset=<css>), as the theme does. */
  /* a card-frame item keeps its own frame and a font-set item its own fonts, whatever is sent (body[data-own-frame], body[data-own-fonts]) */
  var ownFrame = body.hasAttribute('data-own-frame'), ownFonts = body.hasAttribute('data-own-fonts');
  var FRAMES = [{"name":"standard","css":"[data-card-frame=\"standard\"] { --card-pad: 18px 22px 20px; --card-gap: 8px; --card-label-size: 12px; --card-figure-size: 44px; --card-delta-size: 14px; --card-note-size: 14px; }"},{"name":"hairline","css":"[data-card-frame=\"hairline\"] { --card-pad: 16px 20px 20px; --card-gap: 12px; --card-label-size: 12px; --card-figure-size: 46px; --card-delta-size: 14px; --card-note-size: 14px; background: transparent; border: 0; border-top: 1.5px solid var(--ink); border-bottom: 1px solid var(--rule); border-radius: 0; }\n[data-card-frame=\"hairline\"]:hover { box-shadow: none; }"},{"name":"tabbed","css":"[data-card-frame=\"tabbed\"] { --card-pad: 28px 20px 16px; --card-gap: 6px; --card-label-size: 11.5px; --card-figure-size: 44px; --card-delta-size: 14px; --card-note-size: 13px; position: relative; margin-top: 24px; background: var(--paper); border: 1px solid var(--chart-muted); border-radius: 0; }\n[data-card-frame=\"tabbed\"]:hover { box-shadow: none; }\n[data-card-frame=\"tabbed\"] .lib-card-label { position: absolute; left: -1px; top: -22px; height: 22px; box-sizing: border-box; max-width: calc(100% + 1px); padding: 0 22px 0 12px; display: flex; align-items: center; white-space: nowrap; overflow: hidden; background: var(--navy); color: var(--paper); letter-spacing: .08em; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 100%, 0 100%); }\n/* A table's label holds its title and the CSV button: the title alone is the tab, the button floats at the right of the card. */\n[data-card-frame=\"tabbed\"].lib-card--table > .lib-card-label { position: static; display: block; height: auto; max-width: none; padding: 0; overflow: visible; background: none; clip-path: none; }\n[data-card-frame=\"tabbed\"].lib-card--table > .lib-card-label > span { position: absolute; left: -1px; top: -22px; height: 22px; box-sizing: border-box; max-width: calc(100% + 1px); padding: 0 22px 0 12px; display: flex; align-items: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: var(--navy); color: var(--paper); font-size: var(--card-label-size, 11.5px); font-weight: 600; letter-spacing: .08em; text-transform: uppercase; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 100%, 0 100%); }\n[data-card-frame=\"tabbed\"].lib-card--table > .lib-card-label > .lib-mini { float: right; margin: 0 0 6px 12px; }"},{"name":"editorial","css":"[data-card-frame=\"editorial\"] { --card-pad: 14px 0 0; --card-gap: 12px; --card-label-size: 12px; --card-figure-size: 60px; --card-delta-size: 15px; --card-note-size: 16px; background: transparent; border: 0; border-top: 3px solid var(--ink); border-radius: 0; }\n[data-card-frame=\"editorial\"]:hover { box-shadow: none; }\n[data-card-frame=\"editorial\"] .lib-card-note { font-style: italic; color: var(--ink); line-height: 1.4; }"},{"name":"statement","css":"[data-card-frame=\"statement\"] { --card-pad: 0 0 0 18px; --card-gap: 4px; --card-label-size: 13px; --card-figure-size: 54px; --card-delta-size: 14px; --card-note-size: 13px; background: transparent; border: 0; border-left: 1px solid var(--ink); border-radius: 0; display: flex; flex-direction: column; }\n[data-card-frame=\"statement\"]:hover { box-shadow: none; }\n[data-card-frame=\"statement\"] .lib-card-figure { order: -1; margin-top: 0; }\n[data-card-frame=\"statement\"] .lib-card-label { text-transform: none; letter-spacing: 0; color: var(--ink); }"},{"name":"glass","css":"[data-card-frame=\"glass\"] { --card-pad: 34px 34px 30px; --card-gap: 14px; --card-label-size: 15px; --card-figure-size: 52px; --card-delta-size: 14px; --card-note-size: 14px; --card-ink: var(--ink); --card-muted: color-mix(in srgb, var(--ink) 82%, var(--paper)); position: relative; isolation: isolate; display: flex; flex-direction: column; color: var(--ink); border: 0; border-radius: 28px; background: radial-gradient(60% 70% at 10% 6%, color-mix(in srgb, var(--blue) 75%, transparent), transparent 72%), radial-gradient(55% 65% at 94% 98%, color-mix(in srgb, var(--teal) 75%, transparent), transparent 72%), radial-gradient(45% 50% at 90% 8%, color-mix(in srgb, var(--green) 50%, transparent), transparent 72%), var(--tint); }\n[data-card-frame=\"glass\"]:hover { box-shadow: none; }\n[data-card-frame=\"glass\"]::before { content: \"\"; position: absolute; inset: 8px; z-index: -1; border-radius: 20px; background: linear-gradient(160deg, color-mix(in srgb, var(--paper) 80%, transparent), color-mix(in srgb, var(--paper) 64%, transparent)); -webkit-backdrop-filter: blur(14px) saturate(1.2); backdrop-filter: blur(14px) saturate(1.2); border: 1px solid color-mix(in srgb, var(--on-band) 55%, transparent); box-shadow: inset 0 1px 0 color-mix(in srgb, var(--on-band) 65%, transparent), 0 10px 24px -14px var(--shadow); }\n[data-card-frame=\"glass\"] .lib-card-label { text-transform: none; letter-spacing: 0; font-weight: 600; line-height: 20px; color: var(--card-muted); }\n[data-card-frame=\"glass\"] .lib-card-figure { letter-spacing: -.03em; margin-bottom: 18px; }\n[data-card-frame=\"glass\"] .lib-card-delta { align-self: flex-start; padding: 5px 11px; border-radius: 999px; line-height: 16px; font-weight: 600; background: color-mix(in srgb, var(--paper) 72%, transparent); border: 1px solid color-mix(in srgb, var(--card-accent, var(--blue)) 65%, transparent); }\n[data-card-frame=\"glass\"] .lib-card-delta.good { color: color-mix(in srgb, var(--good) 72%, var(--ink)); }\n[data-card-frame=\"glass\"] .lib-card-delta.bad { color: color-mix(in srgb, var(--bad) 72%, var(--ink)); }\n[data-card-frame=\"glass\"] .lib-card-note { margin-top: auto; padding-top: 16px; line-height: 20px; color: var(--card-muted); }"},{"name":"data-sheet","css":"[data-card-frame=\"data-sheet\"] { --card-pad: 0 16px; --card-gap: 8px; --card-label-size: 11px; --card-figure-size: 36px; --card-delta-size: 13px; --card-note-size: 12px; --card-ink: var(--ink); --card-muted: var(--muted); display: flex; flex-direction: column; overflow: hidden; background: var(--paper); border: 1px solid var(--chart-muted); border-radius: 2px; }\n[data-card-frame=\"data-sheet\"]:hover { box-shadow: none; }\n[data-card-frame=\"data-sheet\"] > :last-child:not(.lib-card-note) { margin-bottom: 14px; }\n[data-card-frame=\"data-sheet\"] .lib-card-label { margin: 0 -16px; padding: 9px 16px; line-height: 16px; letter-spacing: .1em; color: var(--ink); background: var(--tint); border-bottom: 1px solid var(--chart-muted); }\n[data-card-frame=\"data-sheet\"] .lib-card-figure { margin: 16px 0 8px; font-family: var(--mono-font); letter-spacing: -.02em; color: var(--ink); }\n[data-card-frame=\"data-sheet\"] .lib-card-delta { font-weight: 700; line-height: 18px; margin-bottom: 14px; }\n[data-card-frame=\"data-sheet\"] .lib-card-note { margin: auto -16px 0; padding: 8px 16px; line-height: 16px; border-top: 1px solid var(--rule); background: color-mix(in srgb, var(--wash) 65%, var(--paper)); }"},{"name":"exhibit","css":"[data-card-frame=\"exhibit\"] { --card-pad: 14px 16px 12px 54px; --card-gap: 8px; --card-label-size: 13px; --card-figure-size: 40px; --card-delta-size: 13px; --card-note-size: 11.5px; --card-ink: var(--ink); --card-muted: var(--muted); position: relative; counter-increment: exhibit; display: flex; flex-direction: column; background: var(--paper); border: 1px solid var(--ink); border-radius: 0; }\n[data-card-frame=\"exhibit\"]:hover { box-shadow: none; }\n[data-card-frame=\"exhibit\"]::before { content: counter(exhibit, decimal-leading-zero); position: absolute; left: 0; top: 0; bottom: 0; width: 38px; box-sizing: border-box; padding-top: 14px; text-align: center; font: 700 13px/17px var(--mono-font); color: var(--ink); background: var(--tint); border-right: 1px solid var(--ink); }\n[data-card-frame=\"exhibit\"] .lib-card-label { text-transform: none; letter-spacing: 0; line-height: 16px; color: var(--ink); }\n[data-card-frame=\"exhibit\"] .lib-card-figure { color: var(--ink); margin-top: 12px; }\n[data-card-frame=\"exhibit\"] .lib-card-delta { line-height: 16px; margin-bottom: 12px; }\n[data-card-frame=\"exhibit\"] .lib-card-note { margin-top: auto; padding-top: 7px; border-top: 1px dotted var(--muted); line-height: 16px; }"},{"name":"ledger-rule","css":"[data-card-frame=\"ledger-rule\"] { --card-pad: 10px 2px 10px; --card-gap: 6px; --card-label-size: 11px; --card-figure-size: 30px; --card-delta-size: 12.5px; --card-note-size: 11.5px; --card-ink: var(--ink); --card-muted: var(--muted); display: grid; grid-template-columns: 1fr auto; grid-template-rows: auto auto 1fr; column-gap: 12px; background: transparent; border: 0; border-top: 1px solid var(--ink); border-bottom: 3px double var(--ink); border-radius: 0; }\n[data-card-frame=\"ledger-rule\"]:hover { box-shadow: none; }\n[data-card-frame=\"ledger-rule\"] > * { grid-column: 1 / -1; }\n[data-card-frame=\"ledger-rule\"] .lib-card-label { grid-column: 1; align-self: baseline; letter-spacing: .08em; line-height: 30px; color: var(--ink); }\n[data-card-frame=\"ledger-rule\"] .lib-card-figure { grid-column: 2; align-self: baseline; margin: 0; text-align: right; font-family: var(--mono-font); letter-spacing: -.02em; color: var(--ink); }\n[data-card-frame=\"ledger-rule\"] .lib-card-delta { margin-top: 8px; padding-top: 6px; border-top: 1px dotted var(--muted); text-align: right; font-family: var(--mono-font); line-height: 16px; }\n[data-card-frame=\"ledger-rule\"] .lib-card-note { align-self: end; margin-top: 12px; line-height: 16px; }"},{"name":"soft-large","css":"[data-card-frame=\"soft-large\"] { --card-pad: 32px 32px 28px; --card-gap: 16px; --card-label-size: 15px; --card-figure-size: 56px; --card-delta-size: 14px; --card-note-size: 14px; --card-ink: var(--ink); --card-muted: var(--muted); display: flex; flex-direction: column; background: var(--paper); border: 1px solid color-mix(in srgb, var(--rule) 60%, transparent); border-radius: 28px; box-shadow: 0 1px 2px color-mix(in srgb, var(--shadow) 45%, transparent), 0 12px 24px -10px color-mix(in srgb, var(--shadow) 70%, transparent), 0 36px 48px -28px color-mix(in srgb, var(--shadow) 85%, transparent); }\n[data-card-frame=\"soft-large\"]:hover { box-shadow: 0 1px 2px color-mix(in srgb, var(--shadow) 45%, transparent), 0 16px 28px -10px color-mix(in srgb, var(--shadow) 80%, transparent), 0 40px 52px -28px color-mix(in srgb, var(--shadow) 90%, transparent); }\n[data-card-frame=\"soft-large\"] .lib-card-label { text-transform: none; letter-spacing: 0; font-weight: 500; line-height: 20px; }\n[data-card-frame=\"soft-large\"] .lib-card-figure { font-weight: 700; letter-spacing: -.03em; margin-bottom: 20px; }\n[data-card-frame=\"soft-large\"] .lib-card-delta { align-self: flex-start; padding: 6px 12px; border-radius: 999px; line-height: 16px; font-weight: 600; background: color-mix(in srgb, var(--card-accent, var(--blue)) 13%, var(--paper)); }\n[data-card-frame=\"soft-large\"] .lib-card-delta.good { color: color-mix(in srgb, var(--good) 80%, var(--ink)); }\n[data-card-frame=\"soft-large\"] .lib-card-delta.bad { color: color-mix(in srgb, var(--bad) 80%, var(--ink)); }\n[data-card-frame=\"soft-large\"] .lib-card-note { margin-top: auto; padding-top: 16px; line-height: 20px; }"}];
  var frameWant = FRAMES.length ? FRAMES[0].name : '', frameCss = {}, setCss = '', setProps = [];
  FRAMES.forEach(function (f) { frameCss[f.name] = f.css; });
  function frameFits(name) {
    for (var n = document.firstChild, f = 'any'; n; n = n.nextSibling) if (n.nodeType === 8) {
      n.nodeValue.split(String.fromCharCode(10)).forEach(function (l) { if (l.indexOf('frames:') === 0) f = l.slice(7).trim(); });
    }
    return !f || f === 'any' || f.split(/[;,]/).map(function (s) { return s.trim(); }).indexOf(name) !== -1;
  }
  function putFrame() {
    if (ownFrame) return false;
    var cards = document.querySelectorAll('.lib-card'); if (!cards.length) return;
    var name = frameFits(frameWant) ? frameWant : (FRAMES.length ? FRAMES[0].name : frameWant);
    var s = document.getElementById('card-frame-live');
    if (!s) { s = document.createElement('style'); s.id = 'card-frame-live'; document.head.appendChild(s); }
    if (s.textContent !== (frameCss[name] || '')) s.textContent = frameCss[name] || '';
    var changed = false;
    Array.prototype.forEach.call(cards, function (c) {
      if (c.parentElement && c.parentElement.closest('.lib-card')) return;
      if (c.getAttribute('data-card-frame') !== name) { c.setAttribute('data-card-frame', name); changed = true; }
    });
    return changed;
  }
  function setFonts(text) {
    var s = document.getElementById('fontset-live');
    setProps.forEach(function (k) { root.style.removeProperty(k); }); setProps = [];
    if (!text) { if (s) s.parentNode.removeChild(s); setCss = ''; return null; }
    setCss = text;
    if (!s) { s = document.createElement('style'); s.id = 'fontset-live'; document.head.appendChild(s); }
    if (s.textContent !== text) s.textContent = text;
    for (var at = text.indexOf(':root'); at !== -1;) {
      var a = text.indexOf('{', at), b = text.indexOf('}', a);
      if (a === -1 || b === -1) break;
      text.slice(a + 1, b).split(';').forEach(function (d) {
        var i = d.indexOf(':'), k = i > 0 ? d.slice(0, i).trim() : '';
        if (k.slice(0, 2) === '--') { root.style.setProperty(k, d.slice(i + 1).trim()); setProps.push(k); }
      });
      at = text.indexOf(':root', b);
    }
    return waitFor(s);
  }
  var lf = ((window.__itemHash || location.hash).match(/(?:^#|&)frame=([^&]+)/) || [])[1], ls = ((window.__itemHash || location.hash).match(/(?:^#|&)fontset=([^&]+)/) || [])[1];
  if (lf) { try { frameWant = decodeURIComponent(lf); } catch (e) { /* keep the default */ } }
  if (ls && !ownFonts) { try { setFonts(decodeURIComponent(ls)); } catch (e) { /* keep the theme's font */ } }
  if (window.MutationObserver) new MutationObserver(function () { if (putFrame()) fit(); }).observe(body, { childList: true, subtree: true });
  var linked = ((window.__itemHash || location.hash).match(/(?:^#|&)theme=([^&]+)/) || [])[1];
  if (linked && !body.hasAttribute('data-own-theme')) {
    try { var lt = JSON.parse(decodeURIComponent(linked)); Object.keys(lt.css || {}).forEach(function (k) { if (!(ownFonts && /font/.test(k))) root.style.setProperty(k, lt.css[k]); }); if (lt.series) root.style.setProperty('--series', lt.series.join(' ')); if (!ownFonts) faces(lt.fonts); } catch (e) { /* a theme id, not tokens: keep the default */ }
  }
  if (document.querySelector('[data-animate]') && !grid) {
    strip = 40;
    var bar = document.createElement('div');
    bar.className = 'item-strip';
    bar.style.cssText = 'position:fixed;left:0;right:0;top:0;height:40px;z-index:9;box-sizing:border-box;display:flex;align-items:center;justify-content:flex-end;gap:12px;padding:0 10px;background:var(--paper);border-bottom:1px solid var(--rule);';
    if (still) {
      var n = document.createElement('span');
      n.className = 'item-motion-note'; n.textContent = 'Motion is reduced on this device. Press Replay to play.';
      n.style.cssText = 'font:12px var(--body-font);color:var(--muted);';
      bar.appendChild(n);
    }
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'item-replay'; b.textContent = 'Replay';
    b.style.cssText = 'font:600 13px var(--body-font);padding:5px 12px;border:1.5px solid var(--navy);border-radius:var(--radius);background:var(--paper);color:var(--navy);cursor:pointer;';
    b.addEventListener('click', function () { replay(true); });
    bar.appendChild(b);
    body.appendChild(bar);
    body.style.paddingTop = strip + 'px'; body.style.boxSizing = 'border-box';
  }
  /* The public hook for an item's own script (.claude/reference/design-library/index.md): the chart instance holding an element, and a redraw.
     Events on window: item:draw after every redraw (theme, resize), item:replay after every replay (load, Replay, index). */
  window.ItemEngine = {
    motion: function () { return forced || !still; },   /* may motion run now: true unless reduced and no explicit action */
    play: function () { replay(true); },                 /* an item's own Play control: a full explicit replay */
    force: function () { force(); },                     /* an item's own step or switch control: let its motion run */
    chart: H.chart,
    redraw: function () { draw(false); }
  };
  window.itemRedraw = window.ItemEngine.redraw;
  window.addEventListener('resize', function () { fit(); draw(false); });
  H.tableTips(); fit(); replay(); putFrame(); fit();   /* fit again: a visual table or hero card exists only after the first draw */
})();
