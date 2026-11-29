// The page top: MH-04 compact-bar, copied from the design library (npm run masthead -- <MH id> swaps it).
// Its spots are filled from dashboard.config.json (title, description, preparedBy, date, period, logo); a spot left
// empty closes up. Change anything in this file: the markup in html, the looks in css.
// @frame 7fcc2388 (written by Tools/frame.mjs; an edited copy no longer matches this, and a swap keeps it)
export const use = 'MH-04';
export const kind = 'compact-bar';
// the spots the page fills from dashboard.config.json: logo, title, description, period, date, prepared-by
export const html = `<header class="cb" data-masthead="compact-bar">
<div class="cb-id">
<div class="cb-logo" data-spot="logo"><svg viewBox="0 0 40 40" width="40" height="40" role="img" aria-label="Sample logo"><rect x="1.5" y="1.5" width="37" height="37" rx="3" fill="none" stroke="currentColor" stroke-width="3"></rect><rect x="10" y="21" width="5" height="10" fill="currentColor"></rect><rect x="17.5" y="15" width="5" height="16" fill="currentColor"></rect><rect x="25" y="9" width="5" height="22" fill="currentColor"></rect></svg></div>
<h1 data-spot="title"></h1>
<p class="cb-desc" data-spot="description"></p>
</div>
<div class="cb-meta">
<span class="cb-period" data-spot="period"></span>
<span class="cb-f"><span>Updated</span><span data-spot="date"></span></span>
<span class="cb-f"><span>By</span><span data-spot="prepared-by"></span></span>
</div>
</header>`;
export const css = `[data-item="MH-04"] .cb { display: flex; justify-content: space-between; align-items: center; gap: 8px 28px; min-height: 60px; box-sizing: border-box; padding: 8px 24px; background: var(--paper); color: var(--ink); border-bottom: 1px solid var(--rule); }
[data-item="MH-04"] .cb-id { display: flex; align-items: center; gap: 14px; min-width: 0; }
[data-item="MH-04"] .cb-logo { flex: none; color: var(--navy); }
[data-item="MH-04"] .cb-logo > * { display: block; width: auto; height: 28px; max-width: 140px; }
[data-item="MH-04"] .cb h1 { flex: none; margin: 0; font-family: var(--heading-font); font-weight: var(--heading-weight); font-size: 19px; line-height: 1.2; color: var(--navy); white-space: nowrap; }
[data-item="MH-04"] .cb-desc { min-width: 0; margin: 0; padding-left: 14px; border-left: 1px solid var(--rule); font-size: 14px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
[data-item="MH-04"] .cb-meta { flex: none; display: flex; align-items: center; gap: 14px; font-size: 13px; color: var(--muted); white-space: nowrap; }
[data-item="MH-04"] .cb-meta:not(:has([data-spot]:not(:empty))) { display: none; }
[data-item="MH-04"] .cb-period { display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px; font-weight: 600; color: var(--navy); background: var(--wash); border: 1px solid var(--rule); border-radius: var(--radius); }
[data-item="MH-04"] .cb-period::before { content: ""; width: 7px; height: 7px; background: var(--blue); border-radius: var(--radius); }
[data-item="MH-04"] .cb-f { display: inline-flex; align-items: baseline; gap: 6px; }
[data-item="MH-04"] .cb-f [data-spot] { font-weight: 600; color: var(--ink); }
[data-item="MH-04"] .cb-f:has(> [data-spot]:not(:empty)) ~ .cb-f { padding-left: 14px; border-left: 1px solid var(--rule); }
[data-item="MH-04"] .cb-f:not(:has(> [data-spot]:not(:empty))) { display: none; }
[data-item="MH-04"] .cb-logo:empty, [data-item="MH-04"] .cb-desc:empty, [data-item="MH-04"] .cb-period:empty { display: none; }
@media (max-width: 720px) {
[data-item="MH-04"] .cb { flex-wrap: wrap; padding: 10px 16px; }
[data-item="MH-04"] .cb h1 { font-size: 17px; white-space: normal; }
[data-item="MH-04"] .cb-desc { display: none; }
[data-item="MH-04"] .cb-meta { flex-wrap: wrap; gap: 6px 14px; white-space: normal; }}`;
