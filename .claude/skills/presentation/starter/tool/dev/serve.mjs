// Dev mode: serves the page from source with the dev layer, reloading on every save, and passes /api to the Python server.
// Run by tool/start.py --dev and the check's dev pass: node tool/dev/serve.mjs <port> <api port> [<parent pid>]
// With a parent pid it stops once that process has gone (dev mode's starter, even one killed by force).
import { createServer } from "vite";
import { fileURLToPath } from "node:url";

const [port, api, parent] = process.argv.slice(2).map(Number);
if (parent) setInterval(() => { try { process.kill(parent, 0); } catch { process.exit(0); } }, 1000);
const server = await createServer({
  configFile: fileURLToPath(new URL("../../vite.config.js", import.meta.url)),
  mode: "dev",
  logLevel: "warn",
  server: { host: "127.0.0.1", port, strictPort: true, proxy: { "/api/": `http://127.0.0.1:${api}` } },
});
await server.listen();
console.log(`dev page ready on ${port}`);
