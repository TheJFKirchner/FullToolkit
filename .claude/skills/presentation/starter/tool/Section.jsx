// The frame every slide file wraps itself in, and the small pieces a slide uses. (Named Section.jsx because the shared
// Commentary.jsx reads the slide's context from here, as it reads a section's in a dashboard.)
// <Slide [className="section-divider"]> <Kicker>..</Kicker> <Headline>..</Headline> <Body>..</Body> <Footnote>..</Footnote> <Notes>..</Notes> </Slide>
//   Kicker: the small label over the headline. Headline: the slide's one sentence (it may hold <Fig>). Body: the area under the
//   headline that a layout, chart, cards or bullets fill. Footnote: the source line at the bottom. Notes: the speaker's notes
//   (shown only in the speaker view, key S). <Bullets>, <Text>: bullet list and sentence; <Fig v={...} f="$short" />: a figure.
// DOM ids: the slide is <section id="S3" data-section="S3">; each part gets data-part="S3.headline", "S3.chart", "S3.cards",
// "S3.table", "S3.textbox", "S3.bullets", "S3.text", "S3.footnote", "S3.commentary" (a second of a kind: "S3.chart2").
// The map's "builds" (parts shown one click each) and "motion" (a library motion on a part) are put on those parts here.
import { createContext, useContext, useLayoutEffect } from "react";
import { format } from "./format.js";
import { devOn } from "dash-dev";

export const SectionContext = createContext({ id: "S0", tab: "", tags: [], state: "ready", follows: [], chosen: {}, builds: [], motion: {} });
const ITEM_KIND = { CT: "chart", HC: "cards", TB: "table", LY: "textbox", CL: "control" };

function kindOf(el) {
  if (el.dataset.kind) return el.dataset.kind;
  const item = el.dataset.lib || "";
  return ITEM_KIND[item.slice(0, 2)] || "part";
}

const say = (msg) => { (window.__deckProblems = window.__deckProblems || []).includes(msg) || window.__deckProblems.push(msg); };

export function Slide({ className = "", layout = null, children }) {
  const s = useContext(SectionContext);
  useLayoutEffect(() => {
    const sec = document.getElementById(s.id);
    if (!sec) return;
    className.split(/\s+/).filter(Boolean).forEach((c) => sec.classList.add(c));   /* a layout's class on the slide (section-divider) */
    if (layout) sec.setAttribute("data-layout", layout);
    const seen = {};
    sec.querySelectorAll("[data-kind], [data-lib]").forEach((el) => {
      if (el.closest("aside.notes")) return;
      if (el.parentElement.closest("[data-lib]") && !el.dataset.kind) return;   /* a library item's own inner parts */
      const k = el.dataset.partName || kindOf(el);
      seen[k] = (seen[k] || 0) + 1;
      el.setAttribute("data-part", `${s.id}.${k}${seen[k] > 1 ? seen[k] : ""}`);
    });
    const part = (name) => sec.querySelector(`[data-part="${s.id}.${name}"]`);
    const names = () => [...sec.querySelectorAll("[data-part]")].map((p) => p.dataset.part.split(".")[1]).join(", ");
    (s.builds || []).forEach((name, i) => {
      const el = part(name);
      if (!el) { say(`${s.id}: "builds" names the part "${name}", which the slide does not have (its parts: ${names()})`); return; }
      if (devOn || s.still) return;   /* dev mode, export and reduced motion: every part shown */
      el.classList.add("fragment");
      if (s.build) { el.classList.add("custom"); el.setAttribute("data-build", s.build); }
      el.setAttribute("data-fragment-index", String(i));
    });
    Object.entries(s.motion || {}).forEach(([name, spec]) => {
      const el = part(name);
      const kind = typeof spec === "string" ? spec : spec && spec.kind;
      if (!el) { say(`${s.id}: "motion" names the part "${name}", which the slide does not have (its parts: ${names()})`); return; }
      if (!(s.motions || []).includes(kind)) { say(`${s.id}: "motion" asks for "${kind}", which is not in theme/motion/ (copy design-library/items/motion/MO-..-${kind}.js to theme/motion/${kind}.js)`); return; }
      el.setAttribute("data-motion", kind);
      const settings = typeof spec === "object" ? Object.fromEntries(Object.entries(spec).filter(([k]) => k !== "kind")) : {};
      if (Object.keys(settings).length) el.setAttribute("data-motion-settings", JSON.stringify(settings));
      if (el.classList.contains("chart")) el.setAttribute("data-sub-chart", "0");   /* lets a motion find this box's chart */
    });
  });
  return <>{children}</>;
}

export function Kicker({ children, ...more }) {
  return <p className="kicker" data-kind="kicker" data-spot="kicker" {...more}>{children}</p>;
}

export function Headline({ as: Tag = "h2", children, ...more }) {
  return <Tag className="headline" data-kind="headline" data-spot="headline" {...more}>{children}</Tag>;
}

export function Body({ children, className = "", ...more }) {
  return <div className={"content " + className} {...more}>{children}</div>;
}

export function Footnote({ children, ...more }) {
  return <div className="footnote" data-kind="footnote" data-spot="footnote" {...more}>{children}</div>;
}

export function Notes({ children }) {
  return <aside className="notes">{children}</aside>;
}

export function Bullets({ children, ...more }) {
  return <ul className="bullets" data-kind="bullets" data-spot="bullets" {...more}>{children}</ul>;
}

export function Text({ children, ...more }) {
  return <p className="slide-text" data-kind="text" data-spot="text" {...more}>{children}</p>;
}

export function Fig({ v, f = "," }) {
  return <span className="fig" data-fig="">{format(v, f)}</span>;
}
