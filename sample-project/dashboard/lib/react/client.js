// "react-dom/client" for the live page: React DOM from lib/react/ (loaded by react.js beside this file), no internet.
// Reads react.js. Writes nothing. Named in index.html's import map.
import { __client } from './react.js';
export default __client;
export const { createRoot, hydrateRoot } = __client;
