// The page's entry: the look (theme, fonts, the frame, library items, controls), then the app. Never edited per dashboard.
import { createRoot } from "react-dom/client";
import "./runtime.js";
import "./page.css";
import "./items.css";
import "./controls.css";
import "../theme/fonts.css";
import "../theme/theme.css";
import { App } from "./App.jsx";
import { mountDev } from "dash-dev";   /* the dev layer in dev mode (tool/dev/index.jsx); nothing in the normal build (tool/dev/off.js) */

createRoot(document.getElementById("root")).render(<App />);
mountDev();
