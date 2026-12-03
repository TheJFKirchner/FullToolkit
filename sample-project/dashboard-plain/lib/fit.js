// Chart fitting, moved from today's Src/Components/Item.jsx (fix texts reworded for this layout): category labels shown in full, room made for
// cut-off text, and what is still cut off or overlapping written as one line per fault with the setting to change.
// More x-axis labels than fit (about 28px each, turned): ECharts thins them itself, which is not a fault; when they still overlap, the
// fix line gives the interval that shows as many as fit (from the drawn label's width) and h.fmt("month") for 2024-10 months.
// Plain JavaScript; app.js imports it.
const list = (v) => [].concat(v ?? []).filter((a) => a && typeof a === 'object');
const squash = (t) => String(t).replace(/\s+/g, '');
const up4 = (n) => Math.ceil(n / 4) * 4;
const catValue = (d) => (d && typeof d === 'object' ? d.value : d);
const MIN_TURNED = 28;   // px per label below which even turned labels overlap (35 degrees: 28 * sin 35 = 16px, one label line)
/** A category label as drawn: through the axis's own formatter (a function or a '{value}' template) when it has one. */
function shownText(axis, d, i) {
  const v = catValue(d);
  const f = axis.axisLabel?.formatter;
  try {
    if (typeof f === 'function') return String(f(v, i));
    if (typeof f === 'string') return f.replace(/\{value\}/g, v);
  } catch { /* the raw value */ }
  return String(v);
}
const monthly = (axis) => Array.isArray(axis.data) && axis.data.length > 0 && axis.data.every((d) => /^\d{4}-\d{2}/.test(String(catValue(d))));

/** Every category label shows: wrapped to its room, turned when it still does not fit. Only on axes whose labels the
 *  script has not set itself (axisLabel.interval, width or rotate). A patch for setOption, or null. */
function categoryPatch(raw, width) {
  let changed = false;
  const patch = {};
  for (const key of ['xAxis', 'yAxis']) {
    const axes = list(raw[key]);
    patch[key] = axes.map((a) => {
      const l = a.axisLabel ?? {};
      if (a.type !== 'category' || !Array.isArray(a.data) || !a.data.length) return {};
      if (key === 'yAxis') {
        if (l.interval !== undefined) return {};
        changed = true;
        return { axisLabel: { interval: 0 } };
      }
      if (l.interval !== undefined || l.width !== undefined || l.rotate !== undefined) return {};
      const per = (width - 90) / a.data.length;
      const room = Math.max(30, per - 8);
      const texts = a.data.map((d, i) => shownText(a, d, i));
      const longest = Math.max(...texts.map((t) => t.length)) * 8;
      if (longest > per - 8 && per < MIN_TURNED) return {};   // more than fit even turned: ECharts thins them (not a fault)
      changed = true;
      const cramped = per - 8 < 30 && longest > per - 8;   // less room than the narrowest wrap: wrapped labels would run together
      if (cramped || longest > room * 3 || (longest > room && !texts.some((t) => /\s/.test(t)))) return { axisLabel: { interval: 0, hideOverlap: false, rotate: 35 } };
      if (longest > room) return { axisLabel: { interval: 0, hideOverlap: false, width: room, overflow: 'break', lineHeight: 18 } };
      return { axisLabel: { interval: 0, hideOverlap: false } };
    });
  }
  return changed ? patch : null;
}

/** A chart's texts, to name the element of a fault: axis names, category labels, legend entries (from the script's option). */
function partsOf(o) {
  const names = [];
  const cats = [];
  for (const key of ['xAxis', 'yAxis']) {
    const axes = list(o[key]);
    axes.forEach((a, i) => {
      const at = { key, index: i, path: axes.length > 1 ? `${key}[${i}]` : key, axis: a };
      if (a.show === false) return;
      if (typeof a.name === 'string' && a.name.trim()) names.push({ text: squash(a.name), ...at });
      if (a.type === 'category' && a.axisLabel?.show !== false && Array.isArray(a.data)) a.data.forEach((d, j) => cats.push({ text: squash(shownText(a, d, j)), ...at }));
    });
  }
  const legend = list(o.legend).some((l) => l.show !== false) ? new Set(list(o.series).map((x) => squash(x.name ?? ''))) : new Set();
  return { names, cats, legend };
}

function whatIs(t, parts) {
  const x = squash(t);
  const whole = parts.cats.find((c) => c.text === x);
  if (whole) return { kind: 'category', ...whole };
  const name = parts.names.find((n) => n.text === x) ?? (x.length >= 5 ? parts.names.find((n) => n.text.includes(x)) : null);
  if (name) return { kind: 'name', ...name };
  if (parts.legend.has(x)) return { kind: 'legend' };
  const line = x.length >= 4 ? parts.cats.find((c) => c.text.includes(x)) : null;
  return line ? { kind: 'category', ...line } : { kind: 'label' };
}

/** Texts in the drawn chart that leave its box or overlap each other, and category labels not drawn. */
function drawingFaults(box, parts) {
  const edge = box.getBoundingClientRect();
  const texts = [...box.querySelectorAll('svg text')]
    .map((el) => ({ t: el.textContent.trim(), r: el.getBoundingClientRect(), turned: /matrix\((?!1[ ,]+0[ ,]+0[ ,]+1[ ,])/.test(el.getAttribute('transform') ?? '') }))
    .filter((x) => x.t && x.r.width > 0);
  for (const x of texts) x.is = whatIs(x.t, parts);
  const out = [];
  for (const x of texts) {
    const over = { left: edge.left - x.r.left, right: x.r.right - edge.right, top: edge.top - x.r.top, bottom: x.r.bottom - edge.bottom };
    const side = Object.keys(over).sort((a, b) => over[b] - over[a])[0];
    if (over[side] > 2) out.push({ type: 'cut', ...x, side, by: over[side] });
  }
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (texts[i].turned || texts[j].turned) continue;
      const a = texts[i].r;
      const b = texts[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 3 && h > 0.5 * Math.min(a.height, b.height)) out.push({ type: 'overlap', a: texts[i], b: texts[j], w, h });
    }
  }
  const all = squash(texts.map((x) => x.t).join(''));
  const drawn = box._chart?.getOption?.() ?? {};
  // labels ECharts left out on purpose (an interval: the script's, or its own 'auto' thinning) are not a fault, unless fewer than 2 show
  const thinned = (c) => {
    const l = list(drawn[c.key])[c.index]?.axisLabel ?? c.axis.axisLabel ?? {};
    return l.interval === undefined || l.interval === 'auto' || l.interval > 0 || typeof l.interval === 'function';
  };
  const hidden = parts.cats.filter((c) => c.text && !all.includes(c.text));
  const faulty = hidden.filter((c) => !thinned(c) || parts.cats.filter((x) => x.axis === c.axis).length - hidden.filter((x) => x.axis === c.axis).length < 2);
  if (faulty.length) out.unshift({ type: 'hidden', n: faulty.length, of: parts.cats.filter((x) => x.axis === faulty[0].axis).length, is: faulty[0], t: faulty[0].axis.data.map((d, i) => shownText(faulty[0].axis, d, i)).find((d) => squash(d) === faulty[0].text) ?? '' });
  return out;
}

const GRID_DEFAULT = { left: (w) => 0.15 * w, right: (w) => 0.1 * w, top: () => 65, bottom: () => 80 };
function gridSide(grid, side, box) {
  const size = side === 'left' || side === 'right' ? box.width : box.height;
  const v = grid?.[side];
  if (typeof v === 'number') return v;
  return typeof v === 'string' && v.endsWith('%') ? (parseFloat(v) / 100) * size : GRID_DEFAULT[side](size);
}
const nameRoom = (f, size) => (f.r.left > size.left ? size.right - f.r.left : size.width) - 12;
const tooWide = (f, size) => f.is.kind === 'name' && !f.turned && (f.side === 'left' || f.side === 'right') && f.r.width > nameRoom(f, size);

/** Room for cut-off text, as a setOption patch (merged into the drawn chart), or null. A too-wide axis name wraps; a
 *  grid holding only its axis labels (containLabel) holds the names too; any other text gets a wider margin. */
function fitPatch(raw, drawn, box, faults) {
  const grids = list(drawn.grid);
  if (grids.length !== 1 || !list(drawn.xAxis).length || !list(drawn.yAxis).length) return null;
  const size = box.getBoundingClientRect();
  const grid = {};
  const axes = { xAxis: list(raw.xAxis).map(() => ({})), yAxis: list(raw.yAxis).map(() => ({})) };
  const grown = new Set();
  let changed = false;
  for (const f of faults) {
    if (f.type !== 'cut' || f.is.kind === 'legend') continue;
    if (f.is.kind === 'name') {
      const a = f.is.axis;
      if (tooWide(f, size) && !a.name.includes('\n') && /\s/.test(a.name.trim())) {
        const room = Math.floor((nameRoom(f, size) / f.r.width) * f.t.length);
        axes[f.is.key][f.is.index].name = a.name.trim().split(/\s+/).reduce((ls, w) => {
          if (ls.length && `${ls.at(-1)} ${w}`.length <= room) ls[ls.length - 1] += ` ${w}`;
          else ls.push(w);
          return ls;
        }, []).join('\n');
        changed = true;
        continue;
      }
      const g = list(raw.grid)[0];
      if (g?.containLabel && g.outerBoundsMode === undefined && !grid.outerBoundsMode) {
        Object.assign(grid, { containLabel: false, outerBoundsMode: 'same', outerBoundsContain: 'all' });
        changed = true;
        continue;
      }
    }
    const to = Math.ceil(gridSide(grids[0], f.side, size) + f.by + 6);
    if (grown.has(f.side) || to > 0.4 * (f.side === 'left' || f.side === 'right' ? size.width : size.height)) continue;
    grid[f.side] = to;
    grown.add(f.side);
    changed = true;
  }
  return changed ? { grid, ...axes } : null;
}

/** A fault as one line: the element, what is wrong, and the one setting to change in the visual script. */
function faultLine(f, raw, drawn, box, file) {
  const size = box.getBoundingClientRect();
  const short = (t, n = 40) => (t.length > n ? `${t.slice(0, n)}...` : t);
  const el = (x) => `${{ name: `the ${x.is.key === 'xAxis' ? 'x' : 'y'}-axis name`, category: `the ${x.is.key === 'xAxis' ? 'x' : 'y'}-axis label`, legend: 'the legend entry', label: 'the label' }[x.is.kind]} "${short(x.t)}"`;
  const grid = (side, extra) => {
    if (list(drawn.grid).length !== 1) {
      const round = list(raw.series).some((x) => ['pie', 'gauge', 'radar', 'sunburst'].includes(x.type));
      return round ? `in ${file}, on the series, set radius to '55%'` : `in ${file}, on the series, set ${side} to ${up4(extra + 16)}`;
    }
    return `in ${file} set grid.${side} to ${up4(gridSide(list(drawn.grid)[0], side, size) + extra + 8)}`;
  };
  // seen: a drawn label { t, r } when there is one (its width per character sizes the labels as they would be drawn)
  const labels = (is, n, seen) => {
    if (is.key !== 'xAxis') return `in styles.css give the section a taller chart: [data-section] [data-visual] { --chart-height: ${up4(n * 26 + 90)}px }`;
    if ((size.width - 90) / n >= MIN_TURNED) return `in ${file} set ${is.path}.axisLabel to { interval: 0, rotate: 35 }`;
    const own = typeof is.axis.axisLabel?.formatter === 'function';
    const month = monthly(is.axis) && !own;   // 2024-10 -> Oct 24
    const perChar = seen?.t ? seen.r.width / seen.t.length : 8;
    const chars = month ? 6 : seen?.t ? seen.t.length : 8;
    const fit = Math.max(2, Math.floor((size.width - 90) / (perChar * chars + 16)));
    return `${n} labels are more than fit in ${Math.round(size.width)}px (room for about ${fit}): in ${file} set ${is.path}.axisLabel to `
      + `{ interval: ${Math.ceil(n / fit) - 1}${month ? ', formatter: h.fmt("month")' : ''} }${month || own ? '' : ' and give the labels shorter words in data.py'}`;
  };
  if (f.type === 'hidden') return `${f.n} of the ${f.of} ${f.is.key === 'xAxis' ? 'x' : 'y'}-axis labels are not shown (e.g. "${short(f.t, 30)}"). Fix: ${labels(f.is, f.of)}`;
  if (f.type === 'cut') {
    const said = `${el(f)} is cut off at the chart's ${f.side} edge by ${Math.ceil(f.by)}px. Fix: `;
    if (tooWide(f, size)) return `${said}give it a shorter name in ${file}, ${Math.floor((nameRoom(f, size) / f.r.width) * f.t.length)} characters at most`;
    if (f.is.kind === 'legend') return `${said}in ${file} set legend.type to 'scroll'`;
    return said + grid(f.side, f.by);
  }
  const [a, b] = f.a.is.kind === 'name' || (f.a.is.kind === 'legend' && f.b.is.kind !== 'name') ? [f.a, f.b] : [f.b, f.a];
  const said = `${el(a)} overlaps ${el(b)}. Fix: `;
  if (a.is.kind === 'name') {
    const x = a.is.key === 'xAxis';
    if (/^(middle|center)$/.test(a.is.axis.nameLocation ?? '')) return `${said}in ${file} set ${a.is.path}.nameGap to ${up4((a.is.axis.nameGap ?? 15) + (x ? f.h : f.w) + 8)}`;
    return said + (x ? grid('right', f.w) : grid('top', f.h));
  }
  if (a.is.kind === 'legend') return said + grid(list(raw.legend).some((l) => l.bottom !== undefined || l.top === 'bottom') ? 'bottom' : 'top', f.h);
  if (a.is.kind === 'category' && b.is.kind === 'category') return said + labels(a.is, Array.isArray(a.is.axis.data) ? a.is.axis.data.length : 10, a);
  return `${said}in ${file}, on that series, set labelLayout to { hideOverlap: true }`;
}

function faultLines(faults, raw, drawn, box, file) {
  const seen = new Set();
  const out = [];
  for (const f of faults) {
    const line = faultLine(f, raw, drawn, box, file);
    const fix = line.split('Fix: ')[1];
    if (seen.has(fix)) continue;
    seen.add(fix);
    out.push(line);
  }
  return out.slice(0, 8);
}

/** A table or tiles wider than their room. */
function htmlFaults(wrap, file) {
  const section = wrap?.closest('section.section');
  const tight = wrap && [wrap, ...wrap.querySelectorAll('.lib-scroll, .visual-out > *, .item-html > *')].find((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2);
  if (!tight || !section) return [];
  const what = wrap.querySelector('table') ? 'the table' : 'the tiles';
  const fix = `give its columns shorter words in ${file}`;
  return [`${what} is cut off: it needs ${tight.scrollWidth}px and has ${tight.clientWidth}px. Fix: ${fix}`];
}

export { categoryPatch, partsOf, drawingFaults, fitPatch, faultLines, htmlFaults };
