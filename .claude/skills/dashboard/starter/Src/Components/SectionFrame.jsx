import { Component, useState } from 'react';
import { useFilters } from '../Filters/FilterContext.jsx';
import FilterControl from '../Controls/FilterControl.jsx';
import { narrows } from '../Filters/kinds.js';
import { useSection } from '../Lib/useSection.js';
import { commentaryFor } from '../Lib/commentary.js';
import Commentary from './Commentary.jsx';
import Note from './Note.jsx';
import DataOrigin from './DataOrigin.jsx';
import { dataOrigin } from '../Lib/origin.js';
import { renderTemplate } from '../Lib/format.js';
import { SectionContext } from './SectionContext.js';
import { devKit } from '../Lib/devkit.js';   // the author's dev page only; a build drops it (import.meta.env.DEV)

class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="section-error">This section failed to render: {this.state.error.message}</div>;
  }
}

/** The frame around one section: asks the Analysis server (or an export's precomputed results) for the section's
 *  { data, metrics } at the current filters, then shows its note, the section body and its commentary.
 *  info = meta.cards[id] from the server: { filters, tables }. filters = this section's own filters (config
 *  "section": "<id>"), drawn in its header: [{ name, label, options }]. filterMeta = every fast filter (name ->
 *  { column, label }). A filter that is set but doesn't reach this section shows as a tag ("Region: all").
 *  inspect: { meta, reportFilters } adds an "About this data" button.
 *  The heading is the section's finding: `export const headline` in the section file, either a function of the live
 *  metrics (and the filter values, second) returning a sentence (words that switch with the numbers come from Src/Lib/words.js) or a template with
 *  {metric|format} parts; meta.title while loading, when it fails, or when there is none. The heading is shared with
 *  the items inside (SectionContext): a chart describes itself to a screen reader with it.
 *  `export const note` may be a function of the metrics too, returning the note's markdown (note={false}: hidden).
 *  meta.frame 'bare': an item that brings its own panel and heading (an executive summary, a callout): no card
 *  around it, and the section's heading is kept for screen readers only. */
export default function SectionFrame({ module, info, filters = [], filterMeta = {}, version, note, showCommentary = true, half, inspect }) {
  const { meta } = module;
  const { values, setFilter } = useFilters();
  const [aboutOpen, setAboutOpen] = useState(false);
  const filterNames = info?.filters ?? [];
  const { result, loading } = useSection(meta.id, filterNames, values, version);
  const calm = result?.notIncluded || result?.noData;
  const failed = result?.error;
  const match = showCommentary ? commentaryFor(meta.commentary, values, filterMeta, filterNames) : null;
  const ignored = Object.keys(filterMeta).filter((n) => narrows(filterMeta[n], values[n]) && !filterNames.includes(n));

  const K = import.meta.env.DEV ? devKit() : null;
  let title = meta.title;
  if (result && !failed && module.headline !== undefined) {
    try {
      const h = typeof module.headline === 'function' ? module.headline(result.metrics ?? {}, values)
        : renderTemplate(String(module.headline), result.metrics ?? {}).segments.map((x) => x.text).join('');
      title = (h && String(h).trim()) || meta.title;
    } catch (e) {
      console.warn(`${meta.id}: its headline failed: ${e.message}`);
    }
  }
  let noteText = note === false ? null : note;   // a note may be a function of the metrics: bullets whose words switch with the numbers
  if (typeof module.note === 'function' && note !== false) {
    try {
      noteText = result && !failed ? (K ? K.track(() => module.note(result.metrics ?? {}, values)) : module.note(result.metrics ?? {}, values)) : null;
    } catch (e) {
      noteText = null;
      console.warn(`${meta.id}: its note failed: ${e.message}`);
    }
  }
  const bare = meta.frame === 'bare';
  const hideTitle = !!meta.noTitle;   // page map "no_title": the headline is not drawn (it stays for screen readers and dev mode)
  const head = ignored.length > 0 || filters.length > 0 || inspect || (!bare && !hideTitle);

  return (
    <section className={`section${half ? ' half' : ''}${bare ? ' bare' : ''}${loading && result ? ' refreshing' : ''}`} id={meta.id} data-section={meta.id} data-label={meta.title}>
      <div className="section-top">
        {K ? (   // dev page: the section's label first (a build keeps only the line under it)
          <><K.SectionPill live={{ meta, metrics: result?.metrics, values, noteText: typeof noteText === 'string' ? noteText : null, headline: module.headline, note: module.note, filterMeta, filterNames }} />
            {(bare || hideTitle) && <h2 className="sr-only">{title}</h2>}</>
        ) : (bare || hideTitle) && <h2 className="sr-only">{title}</h2>}
        {head && (
          <header className="section-head">
            {!bare && !hideTitle && (K ? <K.Title headline={module.headline} metrics={result && !failed ? result.metrics ?? {} : null} values={values} title={title} fallback={meta.title} label={K.sectionLabel(meta.id)} /> : <h2>{title}</h2>)}
            {ignored.map((n) => (
              <span key={n} className="scope-tag" title={`${filterMeta[n].label} does not narrow this section`}>{filterMeta[n].label}: all</span>
            ))}
            {filters.length > 0 && (
              <div className="section-filters">
                {filters.map((f) => (
                  <FilterControl key={f.name} name={f.name} spec={f} value={values[f.name]} onChange={(v) => setFilter(f.name, v)} />
                ))}
              </div>
            )}
            {inspect && (
              <button type="button" className={`about-btn${aboutOpen ? ' on' : ''}`} aria-expanded={aboutOpen} onClick={() => setAboutOpen((o) => !o)} title="Where this data comes from">
                About this data
              </button>
            )}
          </header>
        )}
      </div>
      <div className="section-body">
      {inspect && aboutOpen && <DataOrigin origin={dataOrigin(meta.id, inspect.meta, values, inspect.reportFilters)} />}
      {!result && loading && <div className="section-loading" aria-busy="true">Loading…</div>}
      {failed && <div className={calm ? 'section-note' : 'section-error'}>{calm ? result.error : `Analysis failed: ${result.error}`}</div>}
      <SectionContext.Provider value={{ title, id: meta.id }}>
        <ErrorBoundary>
          {noteText && result && !failed && (K ? <K.Note markdown={noteText} metrics={result.metrics} code={typeof module.note === 'function'} label={K.sectionLabel(meta.id)} />
            : <Note markdown={noteText} metrics={result.metrics} />)}
          {result && !failed && <module.default data={result.data} metrics={result.metrics} filters={values} />}
          {match && (K ? <K.Commentary match={match} /> : <Commentary match={match} />)}
        </ErrorBoundary>
      </SectionContext.Provider>
      </div>
    </section>
  );
}
