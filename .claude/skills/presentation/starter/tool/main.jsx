// The deck's entry: reveal.js's own styles, the look (theme, fonts, the slide frame, library items), the motions and slide
// effects copied into theme/motion/, then the app. Never edited per deck.
import { createRoot } from "react-dom/client";
import "reveal.js/reset.css";
import "reveal.js/reveal.css";
import "./runtime.js";
import "./items.css";
import "./deck.css";
import "../theme/fonts.css";
import "../theme/theme.css";
import { App } from "./App.jsx";
import { mountDev } from "dash-dev";   /* the dev layer in dev mode (tool/dev/index.jsx); nothing in the built file (tool/dev/off.js) */

import.meta.glob("../theme/motion/*.js", { eager: true });    /* library motions: each registers itself (window.__motions) */
import.meta.glob("../theme/motion/*.css", { eager: true });   /* slide effects: rules on [data-transition="<name>"], [data-build="<name>"] */

createRoot(document.getElementById("root")).render(<App />);
mountDev();
