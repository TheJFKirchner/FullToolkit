// Reads the deck's map and lays out its slides in map order in reveal.js (its React package, @revealjs/react), with the bottom bar
// (title, the sections with how far through each, the slide's number), speaker notes (key S), builds and motions.
// Each slide file is slides/<section>/<id>-<short-name>.jsx; its figure's answer comes from api.js (packed at build; the
// server in dev mode). ?export in the address: no transitions, every build shown, no motion (the check, pictures, print).
import { Component, useCallback, useEffect, useRef, useState } from "react";
import { Deck, Slide as RevealSlide } from "@revealjs/react";
import RevealNotes from "reveal.js/plugin/notes";
import { SectionContext } from "./Section.jsx";
import { CommentaryContext } from "./Commentary.jsx";
import { getMap, getFigures, getCommentary } from "./api.js";
import { devOn } from "dash-dev";

const files = import.meta.glob("../slides/*/*.jsx", { eager: true });
const MODULES = {};
for (const [path, mod] of Object.entries(files)) {
  const m = /slides\/([^/]+)\/(S\d+)-[^/]+\.jsx$/.exec(path);
  if (m) MODULES[`${m[1]}/${m[2]}`] = { Comp: mod.default, file: path.replace(/^\.\.\//, "") };
}

const BUILT_IN = ["none", "fade", "slide", "convex", "concave", "zoom"];
const isExport = /[?&]export\b/.test(location.search);
if (isExport) document.documentElement.classList.add("is-export");
const still = isExport || !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

class Guard extends Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="slide-error">{this.props.file}: {String(this.state.error.message || this.state.error)}</div>;
  }
}

function Bar({ deck, meta }) {
  const [at, setAt] = useState(0);
  const [box, setBox] = useState({ scale: 1, left: 0, bottom: 0 });
  useEffect(() => {
    if (!deck) return undefined;
    const place = () => {
      const s = deck.getScale(), el = document.querySelector(".reveal");
      setBox({ scale: s, left: Math.max(0, (el.offsetWidth - 1280 * s) / 2), bottom: Math.max(0, (el.offsetHeight - 720 * s) / 2) });
    };
    const moved = () => setAt(deck.getIndices().h);
    place(); moved();
    deck.on("slidechanged", moved); deck.on("resize", place);
    return () => { deck.off("slidechanged", moved); deck.off("resize", place); };
  }, [deck]);
  const slides = meta.slides, cur = slides[at] || slides[0];
  const groups = [];
  slides.forEach((s, i) => {
    if (!s.bar) return;
    const g = groups[groups.length - 1];
    if (g && g.section === s.section) g.at.push(i); else groups.push({ section: s.section, label: s.label, at: [i] });
  });
  const hidden = !cur || !cur.bar || !groups.length;
  return (
    <div className={"section-bar" + (hidden ? " is-hidden" : "")} aria-label="Progress"
      style={{ "--deck-scale": box.scale, width: 1280 * box.scale, left: box.left, bottom: box.bottom }}>
      <div className="bar-title">{meta.map.title}</div>
      <div className="bar-list">
        {groups.map((g) => {
          const k = g.at.indexOf(at), done = g.at[g.at.length - 1] < at;
          const fill = done ? 100 : k >= 0 ? Math.round((100 * (k + 1)) / g.at.length) : 0;
          return (
            <div key={g.section + g.at[0]} className={"bar-item" + (k >= 0 ? " is-current" : "") + (done ? " is-done" : "")} title={g.label}
              onClick={() => deck && deck.slide(g.at[0])}>
              <span className="bar-name">{g.label}</span>
              <span className="bar-track"><i style={{ width: fill + "%" }} /></span>
            </div>
          );
        })}
      </div>
      <div className="bar-count">{at + 1} / {slides.length}</div>
    </div>
  );
}

/* Motions on a slide (data-motion on a part): the library runtime plays one as its box comes into view; a slide shown again replays
   it through the box's Replay button. A motion inside a build's part not shown yet plays when the part appears. */
function playMotions(slide, deck) {
  if (!slide || still) return;
  slide.querySelectorAll("[data-motion]").forEach((box) => {
    if (box.closest(".fragment:not(.visible)")) return;
    const go = () => { const b = box.querySelector(".item-replay"); if (b) b.click(); };
    if (box._deckShown) { go(); return; }
    box._deckShown = true;
    setTimeout(() => { if (box._motionBusy === undefined && deck.getCurrentSlide() === slide) go(); }, 900);
  });
}

export function App() {
  const [got, setGot] = useState(null);
  const [error, setError] = useState(null);
  const [deck, setDeck] = useState(null);
  const ready = useRef(false);

  useEffect(() => {
    Promise.all([getMap(), getFigures(), getCommentary()]).then(([meta, figures, notes]) => {
      if (meta.error) { setError(meta.error); return; }
      document.title = meta.map.title || "Deck";
      setGot({ meta, figures: figures || {}, notes: notes && Array.isArray(notes.items) ? notes : { file: null, items: [] } });
    }).catch((e) => setError(`The deck's figures did not come (${e}). Build it with python tool/build.py, or start dev mode with python tool/start.py --dev.`));
  }, []);

  const onReady = useCallback((d) => {
    setDeck(d);
    window.Reveal = d;
    window.dispatchEvent(new CustomEvent("item:draw"));
    playMotions(d.getCurrentSlide(), d);
    setTimeout(() => { ready.current = true; window.__deckReady = true; }, 50);
  }, []);
  const onSlideChange = useCallback((e) => { if (window.Reveal) playMotions(e.currentSlide, window.Reveal); }, []);
  const onFragmentShown = useCallback((e) => {
    if (still) return;
    (e.fragments || [e.fragment]).forEach((f) => {
      const boxes = [...f.querySelectorAll("[data-motion]")];
      if (f.matches("[data-motion]")) boxes.unshift(f);
      boxes.forEach((box) => { box._deckShown = true; const b = box.querySelector(".item-replay"); if (b) b.click(); });
    });
  }, []);

  if (error) return <div className="page-error">{error}</div>;
  if (!got) return <div className="page-loading">Loading</div>;
  const { meta, figures, notes } = got;
  const m = meta.map;
  const deckFx = m.transition || "slide";
  const custom = (name) => name && !BUILT_IN.includes(name);
  const build = m.build && (meta.effects || []).includes(m.build) ? m.build : null;
  const config = { width: 1280, height: 720, margin: 0, controls: false, progress: false, slideNumber: false, hash: true,
    transition: isExport || custom(deckFx) ? "none" : deckFx, fragments: !still && !devOn, backgroundTransition: "fade", center: false,
    transitionSpeed: m.speed || "default", pdfSeparateFragments: false };
  return (
    <CommentaryContext.Provider value={{ ...notes, by: null }}>
      <Deck config={config} plugins={[RevealNotes]} onReady={onReady} onSlideChange={onSlideChange} onFragmentShown={onFragmentShown}>
        {meta.slides.map((s) => {
          const found = MODULES[`${s.section}/${s.id}`];
          const file = found ? found.file : `slides/${s.section}/${s.id}-<short-name>.jsx`;
          const fig = figures[s.id] || { error: `${s.id}: not worked out at build; run python tool/build.py` };
          const fx = s.transition || (custom(deckFx) ? deckFx : null);
          const ctx = { id: s.id, tab: s.section, tags: [], state: "ready", follows: [], chosen: {}, builds: s.builds, motion: s.motion,
            build, still, motions: meta.motions || [] };
          let body;
          if (!found) body = <div className="slide-error">{file} is missing: add it, or take {s.id} off deck.json</div>;
          else if (fig.error) body = <div className="slide-error">{fig.error}</div>;
          else body = <Guard file={file}><found.Comp data={fig.data} /></Guard>;
          return (
            <RevealSlide key={s.id} id={s.id} data-section={s.id} data-deck-section={s.section} data-state={!found || fig.error ? "error" : "ready"}
              transition={isExport ? undefined : fx || undefined}>
              <SectionContext.Provider value={ctx}>{body}</SectionContext.Provider>
            </RevealSlide>
          );
        })}
      </Deck>
      <Bar deck={deck} meta={meta} />
    </CommentaryContext.Provider>
  );
}
