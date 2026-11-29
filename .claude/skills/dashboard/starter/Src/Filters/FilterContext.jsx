// Shared fast filter state. Any filter can be fast or slow, set in dashboard.config.json:
//   "filters"    fast: every value is in the loaded tables; the Analysis server narrows rows on every request
//                (options come from the data). State here, per reader, mirrored in the URL hash (App.jsx HashSync).
//   "parameters" slow: the data for a value has to be pulled on its own; changing one re-runs the pipeline. Its
//                value is server state (Data/Current/manifest.json "params"), shared by everyone.
// A fast filter sits at one level: the whole dashboard, one tab ("tab") or one section ("section"). Each section
// gets the filters in its reach whose column its tables have (Analysis/Shared/registry.py).
// Dependent filters (`cascade`): a change to one of cascade.names is checked first (Src/Lib/source.js
// getFilterState, rules in Analysis/Shared/cascade.py), then applied together with what it resets or sets, so no
// section ever asks for an impossible combination; `options` holds each such filter's narrowed list and `notice`
// what was reset or set. A page opened from a link carrying such filters waits for that check before drawing.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

export { ALL } from '../Lib/source.js';
import { ALL } from '../Lib/source.js';

const Ctx = createContext(null);

/** cascade: { names: [filters], check(values, changed) -> Promise<{ values, options, changes }> } or null. */
export function FilterProvider({ initial, cascade = null, children }) {
  const [values, setValues] = useState(initial);
  const [options, setOptions] = useState({});
  const [notice, setNotice] = useState(null);   // { id, changes, values }
  const live = useRef(cascade);
  live.current = cascade;
  const wanted = useRef(initial);   // the values asked for, changes still being checked included
  const changed = useRef([]);       // filters changed since the last check, latest first
  const seq = useRef(0);
  const [ready, setReady] = useState(() => !cascade?.names.some((n) => initial[n] !== undefined && initial[n] !== ALL));

  const check = (names) => {
    const ask = wanted.current;
    const n = ++seq.current;
    return live.current.check(ask, names).then(
      (r) => {
        if (n !== seq.current) return;
        const next = { ...ask };
        for (const k of Object.keys(ask)) if (r.values?.[k] !== undefined) next[k] = r.values[k];
        wanted.current = next;
        setValues(next);
        setOptions(r.options ?? {});
        if (r.changes?.length) setNotice({ id: n, changes: r.changes, values: next });
      },
      () => {   // no answer: keep the reader's choice and the lists as they are
        if (n === seq.current) setValues(ask);
      },
    );
  };

  useEffect(() => {   // a link with dependent filters set: make it consistent before the sections ask for data
    if (!live.current?.names.length) return;
    const done = () => setReady(true);
    const timer = setTimeout(done, 4000);
    check([]).finally(() => { clearTimeout(timer); done(); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(() => ({
    values,
    options,
    notice,
    setFilter: (name, v) => {
      wanted.current = { ...wanted.current, [name]: v };
      if (!live.current?.names.includes(name)) {
        setValues(wanted.current);
        return;
      }
      if (!changed.current.length) {
        queueMicrotask(() => {   // changes made together (a link edited by hand) are checked together
          const names = changed.current;
          changed.current = [];
          check(names);
        });
      }
      changed.current = [name, ...changed.current.filter((x) => x !== name)];
    },
  }), [values, options, notice]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Ctx.Provider value={value}>{ready ? children : null}</Ctx.Provider>;
}

export function useFilters() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useFilters must be used inside <FilterProvider>');
  return ctx;
}
