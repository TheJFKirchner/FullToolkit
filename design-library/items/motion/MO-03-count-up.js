// MO-03 count-up, copied from the design library. Edit freely.
// Use for any visual with big figures, such as hero cards, that should count up to the value each shows once, as it comes into view; every figure keeps its format and ends on its own text.
// fits: hero cards (.lib-card-figure), big figures (.lib-big), and a table total marked data-total
// settings: none
// sample: {"on_item":"HC-24","settings":{}}
// Every big figure counts up to the value it shows, keeping its sign, prefix, suffix, decimals and commas; it ends on its own text.
(function () {
const ms = 900;
window.__motions = window.__motions || {};
window.__motions["count-up"] = function (box, ctx) {
  const parts = /^([-+\u2212]?[^\d+\-\u2212]*?)([\d,]*\d(?:\.(\d+))?)(.*)$/;
  const figures = Array.from(box.querySelectorAll(".lib-card-figure, .lib-big, [data-total]")).filter(el => !el.children.length && parts.test(el.textContent.trim()));
  if (!figures.length) return ctx.done();
  const items = figures.map(el => {
    const text = el.textContent, m = parts.exec(text.trim());
    return { el, text, prefix: m[1], suffix: m[4], dp: (m[3] || "").length, commas: m[2].indexOf(",") !== -1, to: parseFloat(m[2].replace(/,/g, "")) };
  });
  const show = (it, v) => { it.el.textContent = it.prefix + v.toLocaleString("en-US", { useGrouping: it.commas, minimumFractionDigits: it.dp, maximumFractionDigits: it.dp }) + it.suffix; };
  const t0 = performance.now(), ease = k => 1 - Math.pow(1 - k, 3);
  const step = now => {
    const k = Math.min(1, (now - t0) / ms);
    items.forEach(it => { if (k < 1) show(it, it.to * ease(k)); else it.el.textContent = it.text; });
    if (k < 1) requestAnimationFrame(step); else ctx.done();
  };
  requestAnimationFrame(step);
};
})();
