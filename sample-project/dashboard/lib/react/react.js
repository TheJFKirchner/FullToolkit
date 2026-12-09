// React 19 for the live page from the production files beside this one: no internet. index.html's import map names this
//   file for "react" and client.js for "react-dom/client". Reads: react.production.js, react-dom.production.js,
//   react-dom-client.production.js, scheduler.production.js (copies of React's own builds; MIT, LICENSE beside them).
// Writes nothing. tools/export.py embeds the same four files in a report file its own way.
const FILES = {
  react: 'react.production.js',
  'react-dom': 'react-dom.production.js',
  'react-dom/client': 'react-dom-client.production.js',
  scheduler: 'scheduler.production.js',
};
const text = Object.fromEntries(await Promise.all(Object.entries(FILES).map(async ([name, file]) => {
  const res = await fetch(new URL(file, import.meta.url));
  if (!res.ok) throw new Error(`lib/react/${file} could not be read (${res.status})`);
  return [name, await res.text()];
})));
const cache = {};
function need(name) {
  if (cache[name]) return cache[name].exports;
  if (!(name in text)) throw new Error(`React module ${name} is not in lib/react/`);
  const m = cache[name] = { exports: {} };
  new Function('module', 'exports', 'require', 'process', `${text[name]}\n//# sourceURL=lib/react/${FILES[name]}`)(m, m.exports, need, { env: { NODE_ENV: 'production' } });
  return m.exports;
}
const R = need('react');
export default R;
export const { Children, Component, Fragment, createElement, createContext, forwardRef, memo,
  useCallback, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } = R;
export const __client = need('react-dom/client');
