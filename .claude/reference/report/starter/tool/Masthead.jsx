// A library masthead in place of the built-in page top. Its folder is copied from the design library, as it is, into
// theme/masthead/ (theme/masthead/MH-03-report-cover/) and named in the map: "masthead": "report-cover" (its short name, its id
// or its folder's name), or {"item": "lead-figure-trend", "figure": "<script>.<function>", "chart": "<script>.<function>"}.
// Its {{places}}: title and description from the map; date: when the data was refreshed; logo: theme/logo.svg if there is one;
// period: through the item's period.visual.js, from the figure the map names, else the map's "version", else the last value
// of the period filter. A box (a <place>.visual.js in the folder) draws the figure the map names for that place; any other
// place takes the map's text for it ("prepared_by": "Planning and Analysis"). A place with nothing to fill it is left empty.
// Its CSS is kept to the masthead (each rule under .page-masthead). Never edited per output: the masthead's own files are.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ItemHost, core } from "./runtime.js";
import { Chart } from "./Chart.jsx";
import { getFigure } from "./api.js";

const HTML = import.meta.glob("../theme/masthead/*/masthead.html", { query: "?raw", import: "default", eager: true });
const CSS = import.meta.glob("../theme/masthead/*/masthead.css", { query: "?raw", import: "default", eager: true });
const BOXES = import.meta.glob("../theme/masthead/*/*.visual.js", { eager: true });
const LOGO = Object.values(import.meta.glob("../theme/logo.svg", { query: "?raw", import: "default", eager: true }))[0] || "";

const folderOf = (path) => path.split("/")[3];

/** the folder under theme/masthead/ a map's name picks (as tool/core.py masthead_folder), or null */
export function mastheadFolder(name) {
  const want = String(name || "").trim().toLowerCase();
  if (!want) return null;
  const all = [...new Set(Object.keys(HTML).map(folderOf))].sort();
  return all.find((n) => { const l = n.toLowerCase(); return l === want || l.startsWith(want + "-") || l.endsWith("-" + want); }) || null;
}

/** the map's "masthead" as { item, <place>: value }, or null */
export function mastheadOf(map) {
  const v = map && map.masthead;
  if (v == null || v === "" || (typeof v === "object" && !Object.keys(v).length)) return null;
  return typeof v === "string" ? { item: v } : { ...v };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* every selector of the item's CSS under .page-masthead, so its plain class names (.meta, .top) reach nothing else on the page */
function scoped(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let out = "", i = 0;
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) { out += text.slice(i); break; }
    const close = text.indexOf("}", i);
    if (close >= 0 && close < open) { out += text.slice(i, close + 1); i = close + 1; continue; }   /* the end of an @media block */
    const head = text.slice(i, open).trim();
    if (head.startsWith("@")) { out += head + " {"; i = open + 1; continue; }
    const end = text.indexOf("}", open);
    const sels = [];
    let depth = 0, from = 0;
    for (let k = 0; k < head.length; k++) {
      const c = head[k];
      if (c === "(") depth++; else if (c === ")") depth--;
      else if (c === "," && !depth) { sels.push(head.slice(from, k)); from = k + 1; }
    }
    sels.push(head.slice(from));
    out += sels.map((s) => `.page-masthead ${s.trim()}`).join(", ") + text.slice(open, end + 1) + "\n";
    i = end + 1;
  }
  return out;
}

/* the band's contents on the page's content column (the same left edge as the tabs, filters and sections) */
const ALIGN = `.page-masthead [data-masthead][data-masthead] { --gut: max(32px, calc((100% - var(--page-width)) / 2)); }
@media (max-width: 640px) { .page-masthead [data-masthead][data-masthead] { --gut: 16px; } }`;

const rowsOf = (d) => (Array.isArray(d) ? d : d && Array.isArray(d.rows) ? d.rows : d && typeof d === "object" ? [d] : []);

export function Masthead({ meta, chosen, periodEnd }) {
  const mh = mastheadOf(meta.map);
  const folder = mastheadFolder(mh.item);
  const html = folder ? HTML[`../theme/masthead/${folder}/masthead.html`] : "";
  const css = folder ? CSS[`../theme/masthead/${folder}/masthead.css`] || "" : "";
  const boxes = useMemo(() => {
    const out = {};
    for (const [p, mod] of Object.entries(BOXES)) if (folderOf(p) === folder) out[/\/([^/]+)\.visual\.js$/.exec(p)[1]] = mod;
    return out;
  }, [folder]);
  /* a box's figure: the map's value for that place */
  const figs = {};
  for (const [k, v] of Object.entries(mh)) if (k !== "item" && boxes[k] && typeof v === "string") figs[k] = v;
  const [got, setGot] = useState({});
  const figKey = JSON.stringify(figs), key = JSON.stringify(chosen || {});
  useEffect(() => {
    let live = true;
    Promise.all(Object.entries(figs).map(([place, name]) => getFigure(name, chosen)
      .then((j) => [place, j.error ? (console.warn(`the masthead's ${place} (${name}): ${j.error}`), null) : rowsOf(j.data)])
      .catch((e) => [place, (console.warn(`the masthead's ${place} (${name}): ${e}`), null)])))
      .then((pairs) => { if (live) setGot(Object.fromEntries(pairs)); });
    return () => { live = false; };
  }, [figKey, key]);

  const css2 = useMemo(() => scoped(css) + "\n" + ALIGN, [css]);
  const { filled, charts } = useMemo(() => {
    const charts = {};
    if (!html) return { filled: "", charts };
    const period = meta.map.version != null && meta.map.version !== "" ? String(meta.map.version) : periodEnd || "";
    const words = { title: meta.map.title || "", description: meta.map.description || "", date: meta.refreshed ? String(meta.refreshed).slice(0, 10) : "" };
    for (const [k, v] of Object.entries(mh)) if (k !== "item" && !boxes[k] && typeof v === "string") words[k] = v;
    const filled = html.replace(/\{\{([A-Za-z][\w-]*)\}\}/g, (all, place) => {
      if (place === "logo" && !(place in words)) return LOGO;
      const mod = boxes[place];
      if (!mod) return place in words ? esc(words[place]) : "";
      let rows = got[place];
      if (!(place in figs)) {
        if (place !== "period" || !period) return "";
        const col = Object.keys(((mod.sample || [])[0]) || {})[0] || "value";
        rows = [{ [col]: period }];
      }
      if (!rows) return "";
      try {
        const h = core.helpers(ItemHost.drawTheme(document.documentElement));
        const o = mod.default(rows, h);
        if (o instanceof core.Html && !h._charts.length) return o.s;
      } catch (e) {
        console.warn(`the masthead's ${place} failed: ${e.message}`);
        return "";
      }
      charts[place] = { fn: mod.default, rows };   /* a chart: drawn into its place by <Chart> */
      return `<div class="masthead-box" data-masthead-box="${place}"></div>`;
    });
    return { filled, charts };
  }, [html, boxes, got, periodEnd, meta]);

  const ref = useRef(null);
  const [slots, setSlots] = useState({});
  useLayoutEffect(() => {
    const s = {};
    if (ref.current) ref.current.querySelectorAll("[data-masthead-box]").forEach((el) => { s[el.dataset.mastheadBox] = el; });
    setSlots(s);
  }, [filled]);

  return (
    <div className="page-masthead" data-masthead-item={folder}>
      <style>{css2}</style>
      <div ref={ref} dangerouslySetInnerHTML={{ __html: filled }} />
      {Object.entries(slots).map(([place, el]) => charts[place] && el.isConnected
        ? createPortal(<Chart option={charts[place].fn} rows={charts[place].rows} part={`masthead-${place}`} />, el, place) : null)}
    </div>
  );
}
