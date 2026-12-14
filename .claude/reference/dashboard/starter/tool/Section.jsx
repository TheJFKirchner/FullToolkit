// The frame every section file wraps itself in, and the small pieces a section uses.
// <Section title="..."> ... </Section>: the card, its title, the "not filtered by" tags, stable DOM ids for each part.
// <Bullets>, <Text>: bullet list and sentence (other props pass to their element; a title's go to its heading); <Fig v={...} f="$short" />: a figure in a sentence, formatted.
// DOM ids: the section is id="S3" data-section="S3"; each part gets data-part="S3.title", "S3.chart", "S3.cards",
// "S3.table", "S3.textbox", "S3.bullets", "S3.text", "S3.commentary" (a second of a kind: "S3.chart2"). Dev mode reads them.
import { createContext, useContext, useLayoutEffect, useRef } from "react";
import { format } from "./format.js";

export const SectionContext = createContext({ id: "S0", tab: "", tags: [], state: "ready", follows: [], chosen: {} });
const ITEM_KIND = { CT: "chart", HC: "cards", TB: "table", LY: "textbox", CL: "control" };

function kindOf(el) {
  if (el.dataset.kind) return el.dataset.kind;
  const item = el.dataset.lib || "";
  return ITEM_KIND[item.slice(0, 2)] || "part";
}

export function Section({ title, children, ...more }) {
  const s = useContext(SectionContext);
  const ref = useRef(null);
  useLayoutEffect(() => {
    const seen = {};
    ref.current.querySelectorAll(".section-body [data-kind], .section-body [data-lib]").forEach((el) => {
      if (el.parentElement.closest("[data-lib]") && !el.dataset.kind) return;   /* a library item's own inner parts */
      const k = el.dataset.partName || kindOf(el);
      seen[k] = (seen[k] || 0) + 1;
      el.setAttribute("data-part", `${s.id}.${k}${seen[k] > 1 ? seen[k] : ""}`);
    });
  });
  return (
    <section ref={ref} className={"section" + (s.state === "loading" ? " refreshing" : "")} id={s.id} data-section={s.id} data-tab={s.tab} data-state={s.state}>
      {s.tags.length ? (
        <div className="scope-tags">{s.tags.map((t) => <span className="scope-tag" key={t}>not filtered by {t}</span>)}</div>
      ) : null}
      <div className="section-head"><h2 data-part={`${s.id}.title`} {...more}>{title}</h2></div>
      <div className="section-body">{children}</div>
    </section>
  );
}

export function Bullets({ children, ...more }) {
  return <ul className="bullets" data-kind="bullets" {...more}>{children}</ul>;
}

export function Text({ children, ...more }) {
  return <p className="section-text" data-kind="text" {...more}>{children}</p>;
}

export function Fig({ v, f = "," }) {
  return <span className="fig" data-fig="">{format(v, f)}</span>;
}
