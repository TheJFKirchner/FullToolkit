// Data source: a hosted data platform. NOT BUILT YET; needs access to that platform.
// Same functions as data.local.js, so the frame does not change when it is built. To use it, point the
// "dashboard-data" line of the import map in index.html at ./data.hosted.js.
// Until then every section and the filter bar show the message below.

const NOT_BUILT = 'The hosted data source is not built yet; it needs access to the hosted platform.';

export async function getSection(id, filters = {}) {
  throw new Error(NOT_BUILT);
}

export async function getFilters() {
  throw new Error(NOT_BUILT);
}

export async function getFilterState() {
  throw new Error(NOT_BUILT);
}

export async function setSlowFilter() {
  throw new Error(NOT_BUILT);
}

export async function reloadData() {
  throw new Error(NOT_BUILT);
}

export async function loadStatus() {
  return { state: 'idle' };
}

export async function getMeta() {
  return {};
}

export async function health() {
  return false;
}
