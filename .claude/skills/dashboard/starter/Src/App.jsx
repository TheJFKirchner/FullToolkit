// Shared page for both outputs:
//   dashboard mode (Src/main.jsx): every registered section, data from the Analysis server (/api); fast filters
//     recompute sections, slow parameters (e.g. "Data as of") re-run the pipeline after a confirmation
//   report mode (.export/entry.jsx): chosen sections, results precomputed for the report's filter combinations,
//     header + footer stamp, plus the report's own settings: theme overrides, hidden parts, a notice line, text tabs
// Tabs: the tabs of page-map.json, each with its sections in order (Src/Sections/index.js reads the map and sets each section's meta.tab): the shell's pages.
// The page's frame is the dashboard's own copy, Src/Shell/frame.html (a library shell with a library masthead, its words
// words from page-map.json), put in by Src/Components/Shell.jsx. The theme is Src/theme.css (imported by main.jsx). Each filter is its
// own file, Src/Filters/<name>.filter.jsx, and sits at its place in page-map.json: the whole dashboard, one tab, or one section.
// The current tab and the reader's fast filter choices live in the URL hash (#tab=<id>&region=East), so links
// and reloads keep them, in exports too (Src/Lib/hash.js).
// Text above a section: its note (live numbers) and its commentary (commentary.json, by meta.commentary id).
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import config from '../dashboard.config.json';
import { getFilterState, getMeta, getStatus, runPipeline } from './Lib/source.js';
import { setThemeOverrides } from './Lib/theme.js';
import { dataAsOf, daysBetween, todayIso } from './Lib/dates.js';
import { ALL, FilterProvider, useFilters } from './Filters/FilterContext.jsx';
import { readHash, writeHash } from './Lib/hash.js';
import { formatDate, metaRow as makeMetaRow } from './Lib/dates.js';
import { startValue, validValue } from './Filters/kinds.js';
import FilterBar, { ActiveChips, FilterNotice } from './Controls/FilterBar.jsx';
import SectionFrame from './Components/SectionFrame.jsx';
import { devKit } from './Lib/devkit.js';   // the author's dev page only
import Shell, { boxSections, frameTitle, hasChipsPlace, shellKind } from './Components/Shell.jsx';
import { useSection } from './Lib/useSection.js';
import './styles.css';
import './host.css'; // the design library's page styles for copied items (copied verbatim; never edited)
import './Lib/host-runtime.js'; // the design library's drawing rules for copied items (copied verbatim)
import './frame.css'; // how the frame, the filters and the sections sit together on a dashboard page (machinery)
import './custom.css'; // looks-only overrides and page settings, hand-written; wins over styles.css

export function mount(props) {
  createRoot(document.getElementById('root')).render(<App {...props} />);
  // the page's real height, for npm run shot (it crops the screenshot to it)
  new ResizeObserver(() => { document.body.dataset.height = String(Math.ceil(document.body.getBoundingClientRect().height) + 16); }).observe(document.body);
}

const hashTab = () => readHash().tab ?? null;

/** Keeps the URL hash in step with the tab and the filter choices. `names` = filters the reader may change
 *  (locked report filters are never written or read); `valid(name, value)` = the value is one of its options.
 *  A hash edited by hand switches the tab and applies the filters it names, keeping the
 *  others. One listener handles both, so a tab change can't re-render and overwrite the hash before it's read. */
function HashSync({ tab, names, valid, onTab, starts = {} }) {
  const { values, setFilter } = useFilters();
  const latest = useRef(null);
  latest.current = { tab, names, valid, values, onTab };
  // a filter at its starting value (All; a period switch's own grain) stays out of the address
  const pick = (vals, ns) => Object.fromEntries(ns.filter((n) => vals[n] !== starts[n]).map((n) => [n, vals[n]]));

  useEffect(() => {
    writeHash(tab, pick(values, names));
  }, [tab, values, names.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onHash = () => {
      const { tab: current, names: ns, valid: ok, values: vals, onTab: switchTab } = latest.current;
      const h = readHash();
      if (h.tab && h.tab !== current) switchTab(h.tab);
      const next = pick(vals, ns);
      for (const n of ns) {
        if (h[n] !== undefined && ok(n, h[n]) && h[n] !== vals[n]) {
          next[n] = h[n];
          setFilter(n, h[n]);
        }
      }
      writeHash(h.tab ?? current, next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
/** A report's text tab: plain paragraphs, "- " lines become a list. */
function TextTab({ text }) {
  return (
    <section className="section report-text">
      {text.trim().split(/\n\s*\n/).map((block, i) => {
        const lines = block.split('\n');
        return lines.every((l) => l.trim().startsWith('- ')) ? (
          <ul key={i}>{lines.map((l, j) => <li key={j}>{l.trim().slice(2)}</li>)}</ul>
        ) : (
          <p key={i}>{block}</p>
        );
      })}
    </section>
  );
}

/** A masthead box that names a section (const file = "<section id>" in Src/Shell/<spot>.visual.js): that section's rows at
 *  the current filters, the same as the section gets them (useSection), given to onRows; nothing is drawn here. */
function BoxFeed({ id, info, version, onRows }) {
  const { values } = useFilters();
  const { result } = useSection(id, info?.filters ?? [], values, version);
  const rows = result && !result.error ? result.data?.rows : null;
  useEffect(() => { onRows(id, Array.isArray(rows) ? rows : null); }, [id, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Slow-parameter confirmation, pipeline progress and pipeline failure, above the sections. */
function PipelineBanner({ pending, status, lastSeconds, onConfirm, onCancel, onDismiss }) {
  if (status?.state === 'running') {
    return (
      <div className="pipeline-banner" role="status">
        <span className="grow">
          Re-pulling data ({status.elapsed ?? 0}s{lastSeconds ? ` of about ${lastSeconds}s` : ''})… Sections keep showing the current data until it finishes.
        </span>
        {status.log?.length > 0 && <code>{status.log.at(-1)}</code>}
      </div>
    );
  }
  if (status?.state === 'failed') {
    return (
      <div className="pipeline-banner failed" role="alert">
        <span className="grow">The pipeline run failed, so the data was not changed: {status.error}</span>
        <button type="button" onClick={onDismiss}>Dismiss</button>
      </div>
    );
  }
  if (!pending) return null;
  return (
    <div className="pipeline-banner" role="dialog" aria-label="Re-pull data">
      <span className="grow">
        Change <b>{pending.label}</b> to <b>{pending.valueLabel}</b>? This re-runs the pipeline and re-pulls the source data
        {lastSeconds ? ` (last run took about ${lastSeconds}s)` : ''}.
      </span>
      <button type="button" className="primary" onClick={onConfirm}>Re-pull data</button>
      <button type="button" onClick={onCancel}>Cancel</button>
    </div>
  );
}

function App({ sections, tabs = [], notes, report = null }) {
  const [state, setState] = useState({ loading: true });
  const [tab, setTab] = useState(hashTab);
  const [only] = useState(() => readHash().only ?? null); // #only=<section id>: that section alone (npm run shot)
  const [pending, setPending] = useState(null); // slow parameter change waiting for confirmation
  const [status, setStatus] = useState(null); // pipeline run status (live dashboard only)
  const [boxRows, setBoxRows] = useState({});   // the rows of each section a masthead box names

  const reload = () =>
    getMeta().then(
      (meta) => {
        setState({ meta });
        if (meta.pipeline?.state === 'running') setStatus(meta.pipeline);
      },
      (error) => setState({ error }),
    );

  useEffect(() => {
    reload(); // hash changes (tab and filters) are handled by HashSync once the page has loaded
  }, []);

  // while the pipeline runs: poll its status; when it finishes, reload meta (new data version -> sections refetch)
  useEffect(() => {
    if (status?.state !== 'running') return undefined;
    const timer = setInterval(() => {
      getStatus().then(
        (s) => {
          setStatus(s);
          if (s.state !== 'running') reload();
        },
        () => {},
      );
    }, 1500);
    return () => clearInterval(timer);
  }, [status?.state]);

  if (state.error) return <div className="page"><div className="section-error">Could not load data: {state.error.message}</div></div>;
  if (state.loading) return <div className="page loading">Loading…</div>;

  const { meta } = state;
  const { manifest } = meta;
  if (report?.themeOverrides) setThemeOverrides(report.themeOverrides);   // a report's colours over Src/theme.css
  const hidden = new Set(report?.hide ?? []);
  const cardInfo = (id) => meta.cards[id]; // the section's analytic: { filters, tables }

  const tabList = tabs.filter((t) => t.text || sections.some((s) => s.meta.tab === t.id));
  const activeTab = tabList.some((t) => t.id === tab) ? tab : tabList[0]?.id;
  const followTab = (id) => setTab((t) => (t === id ? t : id));   // the frame shows a tab: HashSync writes it to the URL

  // filter state covers every section; the bar shows only filters used on the current tab
  const filtersOf = (s) => cardInfo(s.meta.id)?.filters ?? [];
  const usedFilters = [...new Set(sections.flatMap(filtersOf))].filter((n) => meta.filters[n]);
  const reportFilters = report?.filters ?? {};
  // filters the reader may change, so the URL may carry them; a value must be one of the filter's options
  const changeable = hidden.has('filters') ? [] : usedFilters.filter((n) => !reportFilters[n]?.locked);
  const validChoice = (n, v) => Boolean(meta.filters[n]) && validValue(meta.filters[n], v);
  const starts = Object.fromEntries(usedFilters.map((n) => [n, reportFilters[n]?.value ?? startValue(meta.filters[n])]));
  const fromHash = readHash();
  const initial = Object.fromEntries(usedFilters.map((n) => [
    n,
    changeable.includes(n) && fromHash[n] !== undefined && validChoice(n, fromHash[n]) ? fromHash[n] : starts[n] ?? ALL,
  ]));
  // dependent filters (Analysis/Shared/cascade.py): the lists follow the other filters in force, a change resets a
  // value it leaves with no data, a "within" child sets its parent; checked before a change reaches the sections
  const dependent = (meta.cascade?.names ?? []).filter((n) => changeable.includes(n));
  const cascade = dependent.length ? { names: dependent, check: getFilterState } : null;
  // Where a filter lives (its file's place): "dashboard" = the bar under the masthead, "tab:<id>" = a bar at the top of
  // that tab, "section:<id>" = in that section's header.
  const showable = (n) => !hidden.has('filters') && !reportFilters[n]?.locked;
  const levelOf = (n) => (meta.filters[n].section ? 'section' : meta.filters[n].tab ? 'tab' : 'dashboard');
  const dashFilters = usedFilters.filter((n) => levelOf(n) === 'dashboard' && showable(n));
  const tabFilters = (tabId) => usedFilters.filter((n) => levelOf(n) === 'tab' && meta.filters[n].tab === tabId && showable(n));
  const sectionFilters = (id) =>
    usedFilters.filter((n) => meta.filters[n].section === id && showable(n)).map((n) => ({ name: n, ...meta.filters[n] }));
  const params = report ? [] : Object.keys(meta.parameters ?? {});

  const usedTables = [...new Set(sections.flatMap((s) => cardInfo(s.meta.id)?.tables ?? []))];
  const asOf = dataAsOf(manifest, usedTables);
  const pulled = manifest.generated_at ? daysBetween(manifest.generated_at, todayIso()) : null;
  // a source given as a file path shows as its file name only
  const sources = [...new Set(usedTables.map((n) => manifest.tables[n]?.source).filter(Boolean).map((s) => (/[\\/]/.test(s) && !/\s/.test(s) ? s.split(/[\\/]/).pop() : s)))];

  const askParam = (name, value) => {
    const p = meta.parameters[name];
    if (value === p.value) return setPending(null);
    setPending({ name, value, label: p.label, valueLabel: p.options.find((o) => o.value === value)?.label ?? value });
  };
  const confirmParam = () => {
    const { name, value } = pending;
    setPending(null);
    runPipeline({ [name]: value }).then(
      (r) => setStatus(r.error ? { state: 'failed', error: r.error } : { state: 'running', elapsed: 0, log: [] }),
      (e) => setStatus({ state: 'failed', error: e.message }),
    );
  };

  // meta.size "half" is honored only when two half sections are adjacent; a lone half goes full width
  const pairs = (list) => {
    const half = list.map((x) => x.meta.size === 'half');
    const paired = half.map(() => false);
    for (let i = 0; i < half.length - 1; i++) {
      if (half[i] && half[i + 1]) {
        paired[i] = paired[i + 1] = true;
        i++;
      }
    }
    return paired;
  };
  const drawSections = (list, text) => {
    // sections in a page-map row (meta.row) sit side by side in one box; the others as before (a half pairs only with a plain neighbour)
    const paired = pairs(list.map((x) => (x.meta.row ? { meta: {} } : x)));
    const draw = (mod, i) => (
      <SectionFrame
        key={mod.meta.id}
        module={mod}
        info={cardInfo(mod.meta.id)}
        filters={sectionFilters(mod.meta.id)}
        filterMeta={meta.filters}
        version={meta.version}
        note={hidden.has('notes') ? false : notes[mod.meta.id]}
        showCommentary={!hidden.has('commentary')}
        half={paired[i]}
        inspect={report?.inspect ? { meta, reportFilters } : null}
      />
    );
    const blocks = [];
    list.forEach((mod, i) => {
      const last = blocks[blocks.length - 1];
      if (!mod.meta.row) blocks.push(draw(mod, i));
      else if (last?.row === mod.meta.row) { last.items.push(mod); last.nodes.push(draw(mod, i)); }
      else blocks.push({ row: mod.meta.row, items: [mod], nodes: [draw(mod, i)] });
    });
    return (
      <div className="sections">
        {text && <TextTab text={text} />}
        {blocks.map((b) => (b.row
          ? <div key={b.row} className="section-row" data-row={b.row} style={{ '--row-cols': b.items.map((m) => `minmax(0, ${m.meta.share ?? 1}fr)`).join(' ') }}>{b.nodes}</div>
          : b))}
      </div>
    );
  };
  // the frame's pages: one per tab (or one page), each with its own filters (place "tab:<id>") and its sections
  const pageOf = (id, label, list, text) => ({
    id, label, text,
    bar: <FilterBar names={id === '_page' ? [] : tabFilters(id)} meta={meta} className="tab-level" />,
    render: () => drawSections(list, text),
  });
  const pages = only
    ? [pageOf('_page', report?.title ?? frameTitle, sections.filter((s) => s.meta.id === only))]
    : tabList.length
      ? tabList.map((t) => pageOf(t.id, t.label, sections.filter((s) => s.meta.tab === t.id), t.text))
      : [pageOf('_page', report?.title ?? frameTitle, sections)];

  // the period box's row (Src/Shell/masthead.visual.js, file "meta"): the data's latest date and the day it was pulled
  const metaRow = makeMetaRow(asOf, manifest.generated_at);
  const chipNames = usedFilters.filter(showable);
  const staleDays = !report && pulled !== null && pulled > (config.staleDays ?? 7) ? pulled : null;
  const top = (
    <div className="dash-top">
      <div className="page-body">
        <FilterBar names={dashFilters} meta={meta} params={params} onParam={askParam} busy={status?.state === 'running'}
          chips={hasChipsPlace ? null : <ActiveChips names={chipNames} meta={meta} />} />
        {cascade && <FilterNotice meta={meta} />}
        {staleDays !== null && (
          <div className="stale-banner" role="status">
            Data was pulled {staleDays} days ago. Refresh with <code>npm run pipeline</code>.
          </div>
        )}
        {report?.notice && <div className="report-notice" role="note">{report.notice}</div>}
        <PipelineBanner
          pending={pending}
          status={status}
          lastSeconds={status?.last_seconds ?? meta.pipeline?.last_seconds}
          onConfirm={confirmParam}
          onCancel={() => setPending(null)}
          onDismiss={() => setStatus(null)}
        />
      </div>
    </div>
  );
  // where the data came from (dashboard.config.json "dataSource"), and an offline report's stamp: the shell's footer
  const footer = [
    !hidden.has('source') && (config.dataSource || sources.length > 0) ? `Source: ${config.dataSource || sources.join('; ')}` : null,
    report && !hidden.has('footer') ? `Report: ${report.name}` : null,
    report && !hidden.has('footer') ? `Exported ${formatDate(report.exportDate)}` : null,
    report && !hidden.has('footer') && asOf ? `Data as of ${formatDate(asOf)}` : null,
  ].filter(Boolean).map((t) => <span key={t}>{t}</span>);

  const K = import.meta.env.DEV ? devKit() : null;
  K?.setFilters(usedFilters);   // dev page: F1, F2 ... follow this order
  return (
    <FilterProvider initial={initial} cascade={cascade}>
      <HashSync tab={shellKind === 'tabs' && tabList.length > 1 ? activeTab : null} names={changeable} valid={validChoice} onTab={setTab} starts={starts} />
      {boxSections.filter((id) => cardInfo(id)).map((id) => <BoxFeed key={id} id={id} info={cardInfo(id)} version={meta.version} onRows={(i, r) => setBoxRows((b) => (b[i] === r ? b : { ...b, [i]: r }))} />)}
      <Shell
        boxRows={boxRows}
        top={top}
        pages={pages}
        active={pages.some((p) => p.id === activeTab) ? activeTab : pages[0].id}
        onActive={followTab}
        footer={footer}
        chips={hasChipsPlace ? <ActiveChips names={chipNames} meta={meta} onBand /> : null}
        meta={metaRow}
        title={report?.title}
        description={report ? (report.audience ? `Prepared for ${report.audience}` : undefined) : undefined}
      />
    </FilterProvider>
  );
}
