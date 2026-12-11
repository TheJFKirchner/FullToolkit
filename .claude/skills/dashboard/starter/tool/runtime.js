// Puts ECharts and the design library's shared runtime (host-runtime.js, copied verbatim) on the page.
// Everything that draws imports this first. Never edited per dashboard.
import * as echarts from "echarts";
import "./host-runtime.js";

window.echarts = echarts;
export const ItemHost = window.ItemHost;
export const core = window.ItemHost.core;
export { echarts };

/* A CSV button in a library table (<button data-csv="name">): downloads the table beside it, as shown. One listener for the page. */
if (!window.__dashCsv) {
  window.__dashCsv = true;
  document.addEventListener("click", (e) => {
    const b = e.target && e.target.closest ? e.target.closest("button[data-csv]") : null;
    const t = b && (b.closest("[data-lib], .lib-card, .lib-panel") || document).querySelector("table");
    if (!t) return;
    const cell = (c) => { const s = (c.textContent || "").replace(/\s+/g, " ").trim(); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const text = Array.from(t.rows, (r) => Array.from(r.cells, cell).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }));
    a.download = (b.getAttribute("data-csv") || "table").replace(/[^\w-]+/g, "-") + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}
