// Reads the map and lays out the masthead, tabs, filter band and each tab's sections in map order.
// Each section file is sections/<tab>/<id>-<short-name>.jsx; its figure's answer arrives under the filters chosen, and the
// commentary's words file, from api.js (the server; in a report's sent file, the answers packed at build).
// The tab and filters live in the address (#tab=...&month=...). A map with "sections" and no "tabs" is one page: no tab row.
// "masthead" in the map: a library masthead copied into theme/masthead/ in place of the built-in top (tool/Masthead.jsx);
// "nav": "rail": the tabs as a rail down the left (tool/Nav.jsx). Neither: the built-in top and the tab row.
import { Component, useEffect, useMemo, useState } from "react";
import { SectionContext } from "./Section.jsx";
import { CommentaryContext } from "./Commentary.jsx";
import { Filters, shown, isSet } from "./Filters.jsx";
import { getMap, getFigure, getCommentary, isBaked } from "./api.js";
import { Masthead, mastheadOf, mastheadFolder } from "./Masthead.jsx";
import { Nav, navKind } from "./Nav.jsx";

const files = import.meta.glob("../sections/*/*.jsx", { eager: true });
const MODULES = {};
for (const [path, mod] of Object.entries(files)) {
  const m = /sections\/([^/]+)\/(S\d+)-[^/]+\.jsx$/.exec(path);
  if (m) MODULES[`${m[1]}/${m[2]}`] = { Comp: mod.default, file: path.replace(/^\.\.\//, "") };
}

function readHash() {
  const out = {};
  for (const part of location.hash.replace(/^#/, "").split("&")) {
    if (!part) continue;
    const [k, v = ""] = part.split("=");
    out[decodeURIComponent(k)] = decodeURIComponent(v);
  }
  return out;
}

/** each filter's value: from the address, else its "start" (first or last value; a toggle "off"; a range "low..high";
    a date-range's dates, worked out by the server from its quick range), else none */
export function startChoice(meta, hash) {
  const chosen = {};
  for (const f of meta.filters) {
    if (f.name in hash) {
      const v = hash[f.name];
      chosen[f.name] = f.control === "multi-select" ? (v ? v.split(",") : []) : v || null;
    } else if (f.start != null && f.control === "toggle") {
      chosen[f.name] = f.start === "off" ? "off" : null;
    } else if (f.start != null) {
      const v = f.start === "last" && f.values.length ? f.values[f.values.length - 1] : f.start === "first" && f.values.length ? f.values[0] : String(f.start);
      chosen[f.name] = f.control === "multi-select" ? [].concat(v) : v;
    } else chosen[f.name] = f.control === "multi-select" ? [] : null;
  }
  return chosen;
}

class Guard extends Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="section" id={this.props.id} data-section={this.props.id} data-state="error">
        <div className="section-error">{this.props.file}: {String(this.state.error.message || this.state.error)}</div>
      </section>
    );
  }
}

function SectionHost({ sec, tab, chosen, meta }) {
  const found = MODULES[`${tab}/${sec.id}`];
  const Comp = found && found.Comp;
  const [got, setGot] = useState({ state: "loading", data: null, follows: [], ignores: [], error: null });
  const key = JSON.stringify(chosen);
  useEffect(() => {
    let live = true;
    setGot((g) => ({ ...g, state: "loading" }));
    getFigure(sec.figure, chosen)
      .then((j) => { if (live) setGot(j.error ? { state: "error", data: null, follows: [], ignores: [], error: j.error } : { state: "ready", data: j.data, follows: j.follows || [], ignores: j.ignores || [], error: null }); })
      .catch((e) => { if (live) setGot({ state: "error", data: null, follows: [], ignores: [], error: String(e) }); });
    return () => { live = false; };
  }, [sec.figure, key]);
  const file = found ? found.file : `sections/${tab}/${sec.id}-<short-name>.jsx`;
  if (!Comp || got.state === "error" || got.data === null) {
    return (
      <section className="section" id={sec.id} data-section={sec.id} data-tab={tab} data-state={!Comp ? "error" : got.state}>
        {!Comp ? <div className="section-error">{file} is missing: add it, or take {sec.id} off {meta.kind}.json</div>
          : got.state === "error" ? <div className="section-error">{got.error}</div>
          : <div className="section-loading">Loading</div>}
      </section>
    );
  }
  const tags = got.ignores.map((n) => meta.filters.find((f) => f.name === n)).filter((f) => f && isSet(chosen[f.name])).map((f) => f.label);
  return (
    <SectionContext.Provider value={{ id: sec.id, tab, tags, state: got.state, follows: got.follows, chosen }}>
      <Guard id={sec.id} file={file} key={key}>
        <Comp data={got.data} />
      </Guard>
    </SectionContext.Provider>
  );
}

export function App() {
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  const [hash, setHash] = useState(readHash());
  const [chosen, setChosen] = useState(null);
  const [notes, setNotes] = useState({ file: null, items: [] });

  useEffect(() => {
    getMap().then((j) => {
      if (j.error) { setError(j.error); return; }
      setMeta(j);
      setChosen(startChoice(j, readHash()));
      document.title = j.map.title || (j.kind === "report" ? "Report" : "Dashboard");
    }).catch((e) => setError(`The server did not answer (${e}). Start it with python tool/start.py.`));
    const on = () => setHash(readHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {   /* the address changed by hand or by the check: follow it */
    if (meta) setChosen(startChoice(meta, hash));
  }, [hash, meta]);

  const tabs = meta ? meta.tabs || [] : [];
  const tab = tabs.find((t) => t.id === hash.tab) ? hash.tab : tabs[0] && tabs[0].id;
  const key = chosen ? JSON.stringify(chosen) : "";   /* "" until the map has come: a page with no filters still asks once */

  useEffect(() => {
    if (!chosen) return;
    let live = true;
    getCommentary(chosen).then((j) => { if (live) setNotes(j && Array.isArray(j.items) ? j : { file: null, items: [] }); }).catch(() => live && setNotes({ file: null, items: [] }));
    return () => { live = false; };
  }, [key]);

  const writeHash = (t, ch) => {
    const parts = [`tab=${encodeURIComponent(t)}`];
    for (const f of meta.filters) {
      const v = ch[f.name];
      const dflt = startChoice(meta, {})[f.name];
      if (JSON.stringify(v) === JSON.stringify(dflt)) continue;
      parts.push(`${encodeURIComponent(f.name)}=${encodeURIComponent(Array.isArray(v) ? v.join(",") : v ?? "")}`);
    }
    history.replaceState(null, "", `#${parts.join("&")}`);
    setHash(readHash());
  };

  const covers = useMemo(() => {
    if (!meta) return "";
    const p = meta.filters.find((f) => f.control === "period");
    return p && p.values.length ? `${shown(p, p.values[0])} to ${shown(p, p.values[p.values.length - 1])}` : "";
  }, [meta]);

  const periodEnd = useMemo(() => {   /* a library masthead's period: the data's last period */
    if (!meta) return "";
    const p = meta.filters.find((f) => f.control === "period");
    return p && p.values.length ? shown(p, p.values[p.values.length - 1]) : "";
  }, [meta]);

  if (error) return <div className="page-error">{error}</div>;
  if (!meta || !chosen) return <div className="page-loading">Loading</div>;
  const current = tabs.find((t) => t.id === tab);
  const mh = mastheadOf(meta.map);
  const ownTop = mh && mastheadFolder(mh.item);
  if (mh && !ownTop) console.warn(`"masthead": ${mh.item} is not in theme/masthead/: the built-in page top is shown (python tool/check.py says what to copy)`);
  const rail = !meta.single && navKind(meta.map) === "rail";
  const pick = (t) => writeHash(t, chosen);
  const panel = (
    <main className="page-col tab-panel" data-tab-panel={tab} role="tabpanel">
      <div className="sections">
        {(current ? current.sections || [] : []).map((s) => <SectionHost key={s.id} sec={s} tab={tab} chosen={chosen} meta={meta} />)}
      </div>
    </main>
  );
  const filters = <Filters filters={meta.filters} chosen={chosen} onChange={(n, v) => { const ch = { ...chosen, [n]: v }; setChosen(ch); writeHash(tab, ch); }} />;
  return (
    <CommentaryContext.Provider value={{ ...notes, by: meta.kind === "report" ? null : meta.map.commentary }}>
      <div className={"page" + (isBaked ? " page-report" : "") + (rail ? " page-with-rail" : "")} data-kind={meta.kind}>
        {ownTop ? <Masthead meta={meta} chosen={chosen} periodEnd={periodEnd} /> : (
        <header className="masthead">
          <div className="page-col masthead-in">
            <div>
              <h1>{meta.map.title}</h1>
              {meta.map.description ? <p className="description">{meta.map.description}</p> : null}
            </div>
            <p className="meta-line">
              {covers ? <span>Data <b>{covers}</b></span> : null}
              {meta.map.version ? <span>Version <b>{String(meta.map.version)}</b></span> : null}
              {meta.refreshed ? <span>Refreshed <b>{meta.refreshed}</b></span> : null}
            </p>
          </div>
        </header>
        )}
        {rail ? (
          <>
            {filters}
            <div className="page-rail">
              <Nav kind="rail" tabs={tabs} tab={tab} onPick={pick} />
              {panel}
            </div>
          </>
        ) : (
          <>
            {meta.single ? null : <Nav kind="tabs" tabs={tabs} tab={tab} onPick={pick} />}
            {filters}
            {panel}
          </>
        )}
        {meta.map.source ? <footer className="page-foot"><div className="page-col">{meta.map.source}</div></footer> : null}
      </div>
    </CommentaryContext.Provider>
  );
}
