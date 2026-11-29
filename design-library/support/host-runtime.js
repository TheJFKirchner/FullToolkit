/* host-runtime.js: draws copied design-library items (support/using-items.md, "What the host page provides"). Copy verbatim, after
   ECharts, the theme tokens and host.css. ItemHost.draw() redraws; ItemHost.prepare(option, box) readies an option.
   Freeform items: ItemHost.drawOne(box, data) calls the box's draw function; ItemHost.drawTheme(el) is the theme it gets. */
(function () {
  var root = document.documentElement;
  function css(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  function series() { return css('--series').split(/\s+/).filter(Boolean).map(css); }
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
      return t ? plain(fmt(t, p, v)).replace(/\n/g, ' ') : comma(v);
    }
    /* a point on two value axes (a scatter or bubble): its name, each axis's name and value in that axis's format, then
       whatever else its label prints (a bubble's size) */
    function pair(p) {
      var x = list[p.seriesIndex] || {}, v = p.value, xa = xs[x.xAxisIndex || 0], ya = ys[x.yAxisIndex || 0];
      if (!Array.isArray(v) || !xa || !ya || xa.type !== 'value' || (ya.type || 'value') !== 'value') return null;
      var name = p.name || v.filter(function (s) { return typeof s === 'string'; })[0] || '';
      var on = function (a, n) { var t = tplOf(a.axisLabel); return (a.name ? a.name + ' ' : '') + '<b>' + (t ? fmt(t, p, n) : comma(n)) + '</b>'; };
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
  function prepare(o, box) {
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
  function tableTips() {
    Array.prototype.forEach.call(document.querySelectorAll('.lib-table tbody tr'), function (tr) {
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
  /* Freeform items (any drawing library): <div class="chart" data-draw="<id>"> holds the data, keyed by slot name, as JSON
     { names, figures, rows } in a script tag of type application/draw+json; the item's script registers
     (window.ItemDraw = window.ItemDraw || {})['<id>'] = function (el, data, theme) { ... }, which empties el and draws into it.
     It is called on load, on every redraw (theme) and on resize. theme: every token resolved, camelCase (blue, chartMuted,
     bodyFont ...), series (the series colours in order) and dark (a dark page), for libraries that cannot read CSS variables. */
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
    t.series = cs.getPropertyValue('--series').split(/\s+/).filter(Boolean).map(function (n) { return cs.getPropertyValue(n).trim(); });
    t.dark = light(t.paper) < 0.45;
    return t;
  }
  function drawOne(box, data) {
    var fn = (window.ItemDraw || {})[box.getAttribute('data-draw')], src = box.querySelector('script[type="application/draw+json"]');
    if (typeof fn !== 'function' || (!data && !src)) return;
    if (!box._holder) { box._holder = document.createElement('div'); box._holder.className = 'draw-holder'; box._holder.style.cssText = 'position:absolute;inset:0;'; box.appendChild(box._holder); }
    var d = data || JSON.parse(src.textContent);
    try { fn(box._holder, d, drawTheme(box)); }
    catch (e) { if (window.console) console.warn(box.getAttribute('data-draw') + ': its draw function failed: ' + e.message); return; }
    labelChart(box, d);
  }
  function labelChart(box, x) { try { describe(box, x); } catch (e) { if (window.console) console.warn('the screen-reader table could not be made: ' + e.message); } }
  /* Screen readers: every chart drawn here is an image named from its nearest heading (or its own title) and its basis line,
     followed by a visually hidden table of the values it draws (from the option's categories and series, or a freeform item's
     rows). The drawing itself (SVG, canvas) is hidden from them, except a freeform drawing with its own focusable marks, which
     stays reachable as a named group. Nothing visible changes; a redraw updates the same table. A box marked data-a11y="own"
     (a host that names its charts itself) is left alone. ItemHost.describe(box, option or freeform data) does it for a page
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
    return t && !/\{[ab]\}|\{@/.test(t) ? fmt(t, { value: v }, v) : comma(v);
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
  /* the rows a freeform item draws, by its names */
  function drawTable(data) {
    var names = data.names || {}, keys = Object.keys(names), head = [], rows = [];
    keys.forEach(function (k) { [].concat(names[k]).forEach(function (n) { head.push(String(n == null ? k : n)); }); });
    (data.rows || []).forEach(function (r) {
      rows.push([].concat.apply([], keys.map(function (k) {
        var w = [].concat(names[k]).length, v = [].concat(r[k] == null ? [] : r[k]);
        var out = []; for (var i = 0; i < w; i++) out.push(typeof v[i] === 'number' ? comma(v[i]) : v[i] == null ? '' : String(v[i]));
        return out;
      })));
    });
    return { head: head, rows: rows };
  }
  function describe(box, x) {
    if (!box || box.getAttribute('data-a11y') === 'own' || !x) return;
    /* the engine draws into a holder inside the box (the table goes beside it, in the box); a page drawing into the box itself gets the table after the box */
    var h = box._holder || box, at = box._holder ? box : box.parentNode;
    var free = !!box.getAttribute('data-draw'), list = free ? [] : [].concat(x.series || []).filter(function (s) { return !helper(s); });
    var head = headingOf(box, free ? null : x).replace(/[.:\s]+$/, ''), basis = basisOf(box);
    var kind = free ? 'Chart' : KIND[(list[0] || {}).type] || 'Chart';
    var name = kind + (head ? ': ' + head : '') + (basis ? '. ' + basis : '');
    var t = free ? drawTable(x) : optionTable(x), rows = t.rows.slice(0, 300);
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
  function drawFree() { Array.prototype.forEach.call(document.querySelectorAll('.chart[data-draw]'), function (b) { drawOne(b); }); }
  /* animate(box), when given, says which charts draw in (the library's own engine uses it) */
  var drawn = 0;
  function draw(animate) {
    drawFree();
    if (!window.echarts) return;
    var name = 'item' + (++drawn);
    echarts.registerTheme(name, theme());
    Array.prototype.forEach.call(document.querySelectorAll('.chart[data-echart]'), function (box) {
      var src = box.querySelector('script[type="application/json"]');
      if (!src) return;
      var o = prepare(JSON.parse(src.textContent), box);
      var anim = !!(animate && animate(box));
      o.animation = anim;
      if (anim) { o.animationDuration = o.animationDuration || 900; o.animationEasing = o.animationEasing || 'cubicOut'; }
      if (box._chart) box._chart.dispose();
      if (!box._holder) { box._holder = document.createElement('div'); box._holder.style.cssText = 'position:absolute;inset:0;'; box.appendChild(box._holder); }
      box._chart = echarts.init(box._holder, name, { renderer: 'svg' });
      box._chart.setOption(o);
      spaceEnds(box._chart, o);
      labelChart(box, o);
      if (anim) { box._holder.style.pointerEvents = 'none'; clearTimeout(box._still); box._still = setTimeout(function () { box._holder.style.pointerEvents = ''; }, (o.animationDuration || 900) + 300); }
    });
    window.dispatchEvent(new Event('item:draw'));
  }
  function chart(el) { var box = el && el.closest ? (el.closest('.chart[data-echart]') || (el.querySelector && el.querySelector('.chart[data-echart]'))) : document.querySelector('.chart[data-echart]'); return (box && box._chart) || null; }
  window.ItemHost = { css: css, theme: theme, prepare: prepare, draw: draw, chart: chart, tableTips: tableTips, drawTheme: drawTheme, drawOne: drawOne, maps: maps, describe: describe };
  if (window.ItemEngineInside) return;   /* inside a library item its engine drives drawing and motion */
  window.ItemEngine = { motion: function () { return false; }, play: function () {}, force: function () {}, chart: chart, redraw: function () { draw(); } };
  window.itemRedraw = window.ItemEngine.redraw;
  function start() { tableTips(); draw(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  var t = null;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { Array.prototype.forEach.call(document.querySelectorAll('.chart[data-echart]'), function (b) { if (b._chart) b._chart.resize(); }); drawFree(); }, 100); });
  window.addEventListener('beforeprint', function () { Array.prototype.forEach.call(document.querySelectorAll('.chart[data-echart]'), function (b) { if (b._chart) b._chart.dispatchAction({ type: 'hideTip' }); }); });
})();
