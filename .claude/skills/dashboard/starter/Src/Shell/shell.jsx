// The page skeleton: SH-03 tabs, copied from the design library (npm run shell -- <SH id> swaps it).
// Src/Components/Shell.jsx draws this kind (tabs) with the library's markup and these styles, and React drives the
// navigation. Change anything in this file.
// @frame f0ea47b0 (written by Tools/frame.mjs; an edited copy no longer matches this, and a swap keeps it)
export const use = 'SH-03';
export const kind = 'tabs';
export const css = `[data-item="SH-03"] .sh { background: var(--wash); color: var(--ink); font-family: var(--body-font); }
[data-item="SH-03"] .sh-tabbar { position: sticky; top: 0; z-index: 3; background: var(--paper); border-bottom: 1px solid var(--rule); }
[data-item="SH-03"] .sh-tablist { display: flex; gap: 4px; padding: 0 24px; overflow-x: auto; }
[data-item="SH-03"] .sh-tablist [role="tab"] { flex: none; min-height: 50px; margin-bottom: -1px; padding: 14px 16px 11px; font: inherit; font-size: 15px; font-weight: 600; white-space: nowrap; color: var(--muted); background: transparent; border: 0; border-bottom: 3px solid transparent; cursor: pointer; transition: color .12s, background .12s; }
[data-item="SH-03"] .sh-tablist [role="tab"]:hover { color: var(--navy); background: var(--tint); }
[data-item="SH-03"] .sh-tablist [role="tab"][aria-selected="true"] { color: var(--navy); border-bottom-color: var(--blue); }
[data-item="SH-03"] .sh-tablist [role="tab"]:focus-visible { outline-offset: -3px; }
[data-item="SH-03"] .sh-main { padding: 32px 32px 0; }
[data-item="SH-03"] .sh-main > [hidden] { display: none; }
[data-item="SH-03"] .sh-main > section:focus { outline: none; }
[data-item="SH-03"] .sh-main > section:focus-visible { outline: 3px solid var(--ink); outline-offset: 6px; }
[data-item="SH-03"] .sh-foot { margin-left: 32px; margin-right: 32px; }
[data-item="SH-03"] .sh-foot { display: flex; flex-wrap: wrap; row-gap: 4px; margin-top: 56px; padding: 16px 0 28px; border-top: 1px solid var(--rule); font-size: 12px; line-height: 1.5; color: var(--muted); }
[data-item="SH-03"] .sh-foot > * { padding-right: 14px; }
[data-item="SH-03"] .sh-foot > :not(:empty) ~ :not(:empty) { padding-left: 14px; border-left: 1px solid var(--rule); }
[data-item="SH-03"] .sh-foot > :empty, [data-item="SH-03"] .sh-foot:empty { display: none; }
@media (max-width: 640px) {
[data-item="SH-03"] .sh-tablist { padding: 0 8px; }
[data-item="SH-03"] .sh-tablist [role="tab"] { padding: 12px 12px 9px; font-size: 14px; }
[data-item="SH-03"] .sh-main { padding: 22px 16px 0; }
[data-item="SH-03"] .sh-foot { margin-left: 16px; margin-right: 16px; }}
@media print {
[data-item="SH-03"] .sh-tabbar { display: none; }
[data-item="SH-03"] .sh-main > section[hidden] { display: block; }
[data-item="SH-03"] .sh-main > section + section { margin-top: 40px; }
[data-item="SH-03"] .sh { background: transparent; }}`;
