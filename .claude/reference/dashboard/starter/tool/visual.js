// What <Chart> (Chart.jsx) needs beyond an ECharts option: the pasted block's extras (tool/visual-blocks.js puts them on the
// function), an animation's own script (motionJs) run inside this one chart, and CSS motion under .play. Never edited per output.
import { ItemHost } from "./runtime.js";

/* the block's returned function, with what the block holds besides it: .consts, .css, .motionJs, .missing */
export function __visualBlock(fn) {
  const x = {};
  const out = fn(x);
  if (typeof out === "function" && x.get) {
    const all = x.get(), consts = {};
    Object.keys(all).forEach((k) => {
      const v = all[k];
      if (k === "css" || k === "motionJs") { if (typeof v === "string") out[k] = v; return; }
      try { if (v === null || ["string", "number", "boolean"].includes(typeof v) || Array.isArray(v)) consts[k] = JSON.parse(JSON.stringify(v)); } catch (e) { /* not a header value */ }
    });
    out.consts = consts;
    if (x.missing) out.missing = x.missing;
  }
  return out;
}

/* the header an item's motionJs reads (ItemHost.header of the box's script[type="text/x-visual"]): its consts, file "rows" */
export function headerText(fn) {
  const c = Object.assign({}, (fn && fn.consts) || {}, { file: "rows" });
  return Object.keys(c).map((k) => `const ${k} = ${JSON.stringify(c[k])};`).join("\n") + "\n";
}

const root = document.documentElement;
const reduced = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const still = () => root.classList.contains("is-export") || window.matchMedia?.("print").matches;

/* Plays an animation once, when the chart first scrolls into view, and again on Replay or the item's own Play. With reduced
   motion or in an export it stays as drawn (Replay still plays, except in an export). scope: the element holding the chart
   box and anything the script adds; box: the chart box. Returns stop(): removes what it added. */
export function animate(scope, box, fn) {
  const js = fn.motionJs, cssPlay = /(^|[\s,{}])\.play\b/m.test(fn.css || "");
  if (!js && !cssPlay) return () => {};
  const listeners = [], local = new EventTarget(), before = new Set(scope.childNodes);
  let seen = false, forced = false, io = null, button = null;
  const engine = {
    motion: () => (forced || !reduced()) && seen && !still(),
    play: () => replay(true),
    force: () => { forced = true; },
    chart: (el) => (el && (el === box || box.contains(el)) ? box._chart || ItemHost.chart(el) : ItemHost.chart(el)),
    redraw: () => local.dispatchEvent(new Event("item:draw")),
  };
  function replay(explicit) {
    if (explicit) forced = true;
    if (cssPlay) {
      scope.classList.remove("play");
      if (engine.motion()) { void scope.offsetWidth; scope.classList.add("play"); }
    }
    local.dispatchEvent(new CustomEvent("item:replay", { detail: { explicit: !!explicit } }));
  }
  const on = (type, f, o) => {
    if (type === "item:replay" || type === "item:draw") local.addEventListener(type, f, o);
    else { window.addEventListener(type, f, o); listeners.push([type, f, o]); }
  };
  if (js) {
    const doc = new Proxy(document, {
      get(t, k) {
        if (k === "querySelector") return (s) => (/^\s*\[data-visual\]\s*$/.test(s) ? box : scope.querySelector(s) || document.querySelector(s));
        if (k === "querySelectorAll") return (s) => scope.querySelectorAll(s);
        const v = Reflect.get(t, k);
        return typeof v === "function" ? v.bind(t) : v;
      },
    });
    try { new Function("document", "window", "ItemEngine", "addEventListener", "ItemHost", js)(doc, window, engine, on, ItemHost); }
    catch (e) { console.warn("the animation's script failed: " + e.message); }
  }
  if (!js && !still()) {   /* CSS motion: the item has no Play of its own, so a Replay button */
    button = document.createElement("button");
    button.type = "button"; button.className = "item-replay"; button.textContent = "Replay"; button.style.top = "auto"; button.style.bottom = "6px";
    button.addEventListener("click", () => replay(true));
    box.appendChild(button);
  }
  if (window.IntersectionObserver) {
    io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !seen) { seen = true; io.disconnect(); replay(false); } }), { threshold: 0.4 });
    io.observe(box);
  } else { seen = true; replay(false); }
  return () => {
    if (io) io.disconnect();
    listeners.forEach(([t, f, o]) => window.removeEventListener(t, f, o));
    scope.classList.remove("play");
    if (button) button.remove();
    [...scope.childNodes].forEach((n) => { if (!before.has(n) && n !== box) n.remove(); });
    seen = false;
  };
}
