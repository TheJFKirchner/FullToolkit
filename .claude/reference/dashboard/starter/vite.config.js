// Builds the page from tool/index.html. Never edited per dashboard or report.
//   npm run build (a dashboard): into dist/, which tool/server.py serves.
//   --mode report (python tool/build.py, a report): one HTML file in .build/page/ holding the page, its styling, ECharts, the
//     fonts and the answers build.py worked out (.build/answers.json); build.py copies it to <folder name>.html.
//   --mode dev (tool/dev/serve.mjs): adds the dev layer and the section markup it reads; no other build has either.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath } from "node:url";
import { devPlugin } from "./tool/dev/plugin.js";
import { visualBlocks } from "./tool/visual-blocks.js";   /* a pasted library chart: its css, animation, D3 or Chart.js */

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig(({ mode }) => {
  const report = mode === "report";
  return {
    root: here("./tool"),
    base: report ? "./" : "/",
    plugins: [visualBlocks()].concat(mode === "dev" ? [devPlugin(here(".")), react()] : report ? [react(), viteSingleFile({ removeViteModuleLoader: true })] : [react()]),
    resolve: { alias: {
      "dash-dev": here(mode === "dev" ? "./tool/dev/index.jsx" : "./tool/dev/off.js"),
      "dash-baked": here(report ? "./.build/answers.json" : "./tool/baked-off.js"),
    } },
    logLevel: "warn",
    build: { outDir: here(report ? "./.build/page" : "./dist"), emptyOutDir: true, chunkSizeWarningLimit: 4000,
      assetsInlineLimit: report ? 100000000 : undefined },
    server: { fs: { allow: [here(".")] } },
  };
});
