// Dev mode: does the section text on stdin still parse as JSX? Exit 0 yes; 1 no, with the reason. Used before a reword is saved.
import { parseAst } from "rolldown/parseAst";

let src = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => { src += d; });
process.stdin.on("end", () => {
  try { parseAst(src, { lang: "jsx" }); process.exit(0); }
  catch (e) { console.log(String(e && e.message ? e.message : e).split("\n").slice(0, 6).join("\n")); process.exit(1); }
});
