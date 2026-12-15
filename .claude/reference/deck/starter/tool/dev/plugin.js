// Dev mode only (vite --mode dev): marks up each slide file as the deck is served, so the dev layer can label, mark,
// tick and reword its text. Never part of the normal build. Every offset is into the file as it is on disk.
//   <Headline>, <Kicker>, <Footnote>, <Text>, <li>, <p> holding words: data-dev-src="<file>|<start>|<end>|<file hash>" (the text's place),
//     data-dev-id (the piece id the file name starts with, S5), data-dev-kind ("title": a title or kicker, no mark unless it
//     holds a figure or a typed number; "text": every other words), data-dev-attr ("1": a title="..." string),
//     data-dev-fp (fingerprint of its words, a figure counted as its name), data-dev-edit ("1": only words and figures),
//     data-dev-text (its words and figures, for the editor).
//   <Fig .../>, <NoteFig .../> (any element whose name ends in Fig): wrapped in <span data-fig-name data-fig-format data-fig-src>.
import { parseAst } from "rolldown/parseAst";
import crypto from "node:crypto";
import path from "node:path";

const SENTENCE = new Set(["Text", "li", "p", "Headline", "Kicker", "Footnote"]);
const TITLED = new Set(["Kicker"]);   /* words that are a title: marked only for a figure or a typed number */
const isFig = (n) => /Fig$/.test(n || "");
const sha = (s, n) => crypto.createHash("sha1").update(s, "utf8").digest("hex").slice(0, n);
const nameOf = (el) => (el.openingElement && el.openingElement.name && el.openingElement.name.type === "JSXIdentifier" ? el.openingElement.name.name : null);
const attr = (el, n) => (el.openingElement.attributes || []).find((a) => a.type === "JSXAttribute" && a.name && a.name.name === n);

function figInfo(code, el) {
  const v = attr(el, "v"), f = attr(el, "f");
  const name = v && v.value && v.value.type === "JSXExpressionContainer" ? code.slice(v.value.expression.start, v.value.expression.end) : "?";
  const fmt = f && f.value ? (f.value.type === "Literal" ? String(f.value.value) : code.slice(f.value.start, f.value.end)) : ",";
  return { fig: code.slice(el.start, el.end), name, f: fmt };
}

export function annotate(code, rel) {
  let ast;
  try { ast = parseAst(code, { lang: "jsx" }); } catch { return null; }
  const hash = sha(code, 16), ins = [];
  const pid = (path.posix.basename(rel).match(/^([A-Za-z]+\d+)-/) || [])[1] || "";
  const put = (at, text, order = 0) => ins.push({ at, text, order });
  const J = (v) => `{${JSON.stringify(v)}}`;
  const walk = (x) => {
    if (!x || typeof x !== "object") return;
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.type === "JSXElement") {
      const n = nameOf(x);
      if (n === "Section") {
        const t = attr(x, "title");
        if (t && t.value && t.value.type === "Literal" && typeof t.value.value === "string") {
          const s = t.value.start + 1, e = t.value.end - 1, words = code.slice(s, e);
          put(x.openingElement.name.end, ` data-dev-src=${J(`${rel}|${s}|${e}|${hash}`)} data-dev-fp=${J(sha(words.replace(/\s+/g, " ").trim(), 12))} data-dev-id=${J(pid)} data-dev-edit="1" data-dev-kind="title" data-dev-attr="1" data-dev-text=${J(JSON.stringify([{ t: words }]))}`);
        }
      } else if (SENTENCE.has(n) && x.closingElement && x.children.some((c) => c.type === "JSXText" && c.value.trim())) {
        const s = x.openingElement.end, e = x.closingElement.start;
        let edit = true, fpText = "";
        const parts = [];
        x.children.forEach((c) => {
          if (c.type === "JSXText") { parts.push({ t: c.value }); fpText += c.value; }
          else if (c.type === "JSXExpressionContainer" && c.expression.type === "Literal" && typeof c.expression.value === "string") { parts.push({ t: c.expression.value }); fpText += c.expression.value; }
          else if (c.type === "JSXElement" && isFig(nameOf(c)) && c.openingElement.selfClosing) { const fi = figInfo(code, c); parts.push(fi); fpText += `{${fi.name}}`; }
          else { edit = false; fpText += code.slice(c.start, c.end); }
        });
        const norm = parts.map((p) => (p.t != null ? { t: p.t.replace(/\s+/g, " ") } : p));
        if (norm.length && norm[0].t != null) norm[0].t = norm[0].t.replace(/^ /, "");
        if (norm.length && norm[norm.length - 1].t != null) norm[norm.length - 1].t = norm[norm.length - 1].t.replace(/ $/, "");
        put(x.openingElement.name.end, ` data-dev-src=${J(`${rel}|${s}|${e}|${hash}`)} data-dev-fp=${J(sha(fpText.replace(/\s+/g, " ").trim(), 12))} data-dev-id=${J(pid)} data-dev-edit=${J(edit ? "1" : "0")} data-dev-kind=${J(TITLED.has(n) ? "title" : "text")} data-dev-text=${J(JSON.stringify(edit ? norm : []))}`);
      } else if (isFig(n)) {
        const fi = figInfo(code, x);
        put(x.start, `<span data-fig-name=${J(fi.name)} data-fig-format=${J(fi.f)}>`, 1);
        put(x.end, "</span>", -1);
      }
    }
    for (const k in x) if (k !== "parent" && k !== "loc" && k !== "range") walk(x[k]);
  };
  walk(ast);
  ins.sort((a, b) => b.at - a.at || a.order - b.order);
  let out = code;
  for (const i of ins) out = out.slice(0, i.at) + i.text + out.slice(i.at);
  return out;
}

export function devPlugin(root) {
  return {
    name: "dash-dev",
    enforce: "pre",
    transform(code, id) {
      const rel = path.relative(root, id.split("?")[0]).split(path.sep).join("/");
      if (!rel.startsWith("slides/") || !rel.endsWith(".jsx")) return null;
      const out = annotate(code, rel);
      return out == null ? null : { code: out, map: null };
    },
  };
}
