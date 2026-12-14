// A Vite plugin (vite.config.js): makes a library chart pasted into a section or slide file draw whatever it returns.
// Each block `const <name> = (() => { ... })();` (the library file pasted inside, column 0 start and end) is rewritten, on the
// same lines, so the returned function carries the block's one-line consts (.consts), its css and motionJs (.css, .motionJs),
// and gets D3 or Chart.js from the page's own packages (bundled, never a CDN) when its code uses them. Plotly and Vega-Lite
// are not packed: such a block says so when it draws (.missing). Never edited per output.
import { fileURLToPath } from "node:url";

const HELPER = fileURLToPath(new URL("./visual.js", import.meta.url)).replace(/\\/g, "/");
const CONST = /\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*(?=["'`[{\d-]|null\b|true\b|false\b)/g;
const SKIP = new Set(["sample", "keyHtml", "basisLine", "wrapHtml"]);

export function visualBlocks() {
  return {
    name: "visual-blocks",
    enforce: "pre",
    transform(code, id) {
      const file = id.split("?")[0].replace(/\\/g, "/");
      if (!/\.jsx$/.test(file) || /\/node_modules\/|\/tool\//.test(file) || !/^const\s+\w+\s*=\s*\(\(\)\s*=>\s*\{/m.test(code)) return null;
      const need = { d3: false, chartjs: false };
      const out = blocks(code, (head, body) => {
        const names = [...new Set([...body.matchAll(CONST)].map((m) => m[1]))].filter((n) => !SKIP.has(n));
        const grab = names.map((n) => `${JSON.stringify(n)}: typeof ${n} === "undefined" ? undefined : ${n}`).join(", ");
        let pre = `__x.get = () => ({ ${grab} });`;
        if (/\bd3\.\w/.test(body) && !/\bconst\s+d3\b/.test(body)) { need.d3 = true; pre += " const d3 = __vb_d3;"; }
        if (/\bnew\s+Chart\s*\(/.test(body)) { need.chartjs = true; pre += " const Chart = __vb_Chart;"; }
        const missing = /\bPlotly\.(newPlot|react|plot)\b/.test(body) ? "Plotly" : /\bvegaEmbed\s*\(/.test(body) ? "Vega-Lite" : null;
        if (missing) pre += ` __x.missing = ${JSON.stringify(missing)};`;
        return `${head}__visualBlock((__x) => { ${pre}${body}});`;
      });
      if (out === code) return null;
      const imports = [`import { __visualBlock } from ${JSON.stringify(HELPER)};`];
      if (need.d3) imports.push(`import * as __vb_d3 from "d3";`);
      if (need.chartjs) imports.push(`import __vb_Chart from "chart.js/auto";`);
      /* in front of line 1, so every line keeps its number (dev mode and errors point at the right line) */
      return { code: imports.join(" ") + " " + out, map: null };
    },
  };
}

/* each block: its head line and body, up to the first `})();` at column 0 outside a template literal (an item's motionJs
   holds its own `})();` inside one) */
const HEAD = /^(const\s+[A-Za-z_$][\w$]*\s*=\s*)\(\(\)\s*=>\s*\{/gm;
const END = /^\}\)\(\);?[ \t]*$/gm;
function blocks(code, fn) {
  let out = "", at = 0, m;
  HEAD.lastIndex = 0;
  while ((m = HEAD.exec(code))) {
    const from = m.index + m[0].length;
    END.lastIndex = from;
    let e, found = null;
    while ((e = END.exec(code))) {
      const body = code.slice(from, e.index);
      if ((body.match(/(^|[^\\])`/g) || []).length % 2 === 0) { found = e; break; }
    }
    if (!found) continue;
    out += code.slice(at, m.index) + fn(m[1], code.slice(from, found.index));
    at = found.index + found[0].length;
    HEAD.lastIndex = at;
  }
  return out + code.slice(at);
}
