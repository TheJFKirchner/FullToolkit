// Data source: the local server (server.py) that serves this folder.
// getSection(id, filters) -> { rows: [...], figures: {...} }; a failure throws an Error with the server's plain words.
// getFilters() -> { <filter name>: { choices: [...] } or { min, max } or {} }: each page-map filter's choices.
// getFilterState(query, changed) -> { filters, changes }: the same, given the values in force (dependent filters).
// setSlowFilter(name, value), reloadData(), loadStatus(): reload the data (load.py) and follow the run.
// getMeta() -> { source, data_through, updated }: the masthead's and footer's words (each may be null).
// health() -> true when the server answers GET /api/health with { ok: true }.

async function readJson(res) {
  try { return await res.json(); } catch { return {}; }
}

async function ask(path, init) {
  let res;
  try {
    res = await fetch(path, init);
  } catch (e) {
    throw new Error('The local server did not answer. Is it running?');
  }
  const body = await readJson(res);
  if (!res.ok) throw new Error(body.error || `The server answered ${res.status} with no message.`);
  return body;
}

export async function getSection(id, filters = {}) {
  const body = await ask(`api/section/${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filters }),
  });
  return { rows: Array.isArray(body.rows) ? body.rows : [], figures: body.figures && typeof body.figures === 'object' ? body.figures : {} };
}

/** The filters' choices given the values in force: { filters: {...as getFilters()}, values, changes: [{ name, from, to, because }] }.
 *  query: URLSearchParams of the values (as the address writes them); changed: the filter just changed (it always stands). */
export async function getFilterState(query = new URLSearchParams(), changed = '') {
  const q = new URLSearchParams(query);
  if (changed) q.set('_changed', changed);
  const text = q.toString();
  const body = await ask(`api/filters${text ? `?${text}` : ''}`);
  return {
    filters: body.filters && typeof body.filters === 'object' ? body.filters : {},
    changes: Array.isArray(body.changes) ? body.changes : [],
  };
}

export async function getFilters() {
  return (await getFilterState()).filters;
}

const postJson = (path, body) => ask(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
/** A slow filter's new value: the server reloads the data with it (load.py). -> the load status. */
export async function setSlowFilter(name, value) {
  return postJson('api/slow-filter', { name, value });
}
/** The same data loaded again (server.py --dev only). -> the load status. */
export async function reloadData() {
  return postJson('api/load', {});
}
/** { state: idle | running | failed, elapsed, error, log, set }. */
export async function loadStatus() {
  return ask('api/load/status');
}

export async function getMeta() {
  return ask('api/meta');
}

export async function health() {
  try {
    const res = await fetch('api/health');
    return res.ok && (await readJson(res)).ok === true;
  } catch {
    return false;
  }
}
