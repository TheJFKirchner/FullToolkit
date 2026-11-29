#!/usr/bin/env node

/**
 * Takes the gallery's pictures: one small screenshot per item, in the default theme (TH-01) and its finished state,
 * written to <library>/support/thumbs/<id>.webp, with support/thumbs/thumbs.json holding each picture's fingerprint.
 * Run by build-gallery.js before it writes the page; also runnable by itself. No dependencies (Node 22+, headless Chrome or Edge).
 *
 *   node build-thumbs.js [--library <folder>] [--only CT-01,TB-02] [--force] [--jobs 6] [--browser <path>]
 *     --only     retake just these ids (whatever their fingerprint)
 *     --force    retake every picture
 *     --jobs     pages captured at once (default 6)
 *     --browser  a Chrome or Edge to use first
 *
 * A picture is retaken only when its fingerprint changes: a hash of the item file (all of it), the TH-01 theme file
 * and PICTURE_VERSION below (raise it when the picture settings change). A picture whose item is gone is deleted.
 * No working browser, or an item that fails to draw (an outside script that did not load, a chart left empty):
 * the old picture is kept, one line says so, and the build does not fail. A card with no picture shows the item live.
 *
 * How a picture is taken: one headless browser, several tabs at once, driven over the DevTools protocol. Each item
 * opens at its own design size (its .fit box, 960 x 540 or 1280 x 720 ...) with reduced motion requested, so it shows
 * its finished state and never animates; the capture waits for fonts, charts and two identical frames in a row.
 * Then it is saved as WebP, WIDTH pixels wide at the item's own aspect ratio.
 *
 * Also a module: require('./build-thumbs.js').launch(...) and .CDP are the small DevTools client, for checks.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const PICTURE_VERSION = 1;   // raise when WIDTH, QUALITY or the way a picture is taken changes: every picture is retaken
const WIDTH = 640;
const QUALITY = 82;          // WebP quality

/* ---------- a small DevTools protocol client (Node's own WebSocket) ---------- */
class CDP {
  constructor(ws) {
    this.ws = ws; this.n = 0; this.wait = new Map(); this.subs = new Set();
    ws.addEventListener('message', e => {
      const m = JSON.parse(typeof e.data === 'string' ? e.data : Buffer.from(e.data).toString());
      if (m.id && this.wait.has(m.id)) { const w = this.wait.get(m.id); this.wait.delete(m.id); if (m.error) w.no(new Error(m.error.message)); else w.ok(m.result); }
      else this.subs.forEach(f => f(m));
    });
    ws.addEventListener('close', () => { this.wait.forEach(w => w.no(new Error('browser closed'))); this.wait.clear(); });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.n;
    return new Promise((ok, no) => { this.wait.set(id, { ok, no }); this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params })); });
  }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  /* resolves on the first event `method` for this session matching test(params) */
  once(method, sessionId, ms = 20000, test = () => true) {
    return new Promise((ok, no) => {
      const t = setTimeout(() => { off(); no(new Error(`timed out waiting for ${method}`)); }, ms);
      const off = this.on(m => { if (m.method === method && m.sessionId === sessionId && test(m.params)) { clearTimeout(t); off(); ok(m.params); } });
    });
  }
  /* a fresh tab: { s(method, params), id, close() } */
  async tab() {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    return { id: sessionId, s: (m, p) => this.send(m, p, sessionId), close: () => this.send('Target.closeTarget', { targetId }).catch(() => {}) };
  }
}

/* Starts a headless browser: resolves { cdp, close } or rejects. */
function launch(exe, extra = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-browser-'));
  const args = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=Translate,MediaRouter',
    `--user-data-dir=${dir}`, '--remote-debugging-port=0', ...extra, 'about:blank'];
  return new Promise((ok, no) => {
    let p;
    try { p = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'] }); } catch (e) { return no(e); }
    let err = '', done = false;
    const close = () => { try { p.kill(); } catch (e) { /* gone */ } setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* in use */ } }, 800); };
    const fail = m => { if (done) return; done = true; close(); no(new Error(m)); };
    const t = setTimeout(() => fail('no DevTools address within 20 s'), 20000);
    p.on('error', e => fail(e.message));
    p.on('exit', c => fail(`exited (${c}) ${err.split('\n').slice(-3).join(' ').trim()}`));
    p.stderr.on('data', d => {
      err += d;
      const m = err.match(/DevTools listening on (ws:\/\/\S+)/);
      if (!m || done) return;
      done = true; clearTimeout(t);
      const ws = new WebSocket(m[1]);
      ws.addEventListener('open', () => ok({ cdp: new CDP(ws), close: () => { try { ws.close(); } catch (e) { /* closed */ } close(); } }));
      ws.addEventListener('error', () => { close(); no(new Error('could not connect to DevTools')); });
    });
  });
}

/* ---------- one item's picture ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fileUrl = f => 'file:///' + f.split(path.sep).join('/').replace(/^\/+/, '');
/* the item's design size: its first .fit box with a fixed width and height */
function sizeOf(text) {
  const m = text.match(/\.fit\s*\{[^}]*?width:\s*(\d+)px;\s*height:\s*(\d+)px/);
  return m ? [+m[1], +m[2]] : [960, 540];
}
const SETTLE = `(async () => {
  await document.fonts.ready;
  await new Promise(r => setTimeout(r, 350));
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const charts = [...document.querySelectorAll('.chart')];
  return {
    echarts: ![...document.scripts].some(s => /echarts/i.test(s.src)) || typeof echarts !== 'undefined',
    empty: charts.filter(c => !c.querySelector('canvas, svg, div, table, img')).map(c => c.className),
    text: (document.body.innerText || '').trim().length
  };
})()`;

async function picture(cdp, it, opts) {
  const [w, h] = sizeOf(it.text);
  const tab = await cdp.tab();
  const failed = [];
  const off = cdp.on(m => { if (m.sessionId === tab.id && m.method === 'Network.loadingFailed' && !m.params.canceled) failed.push(m.params.errorText); });
  try {
    await tab.s('Page.enable');
    await tab.s('Network.enable');
    await tab.s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await tab.s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const loaded = cdp.once('Page.loadEventFired', tab.id, 30000);
    await tab.s('Page.navigate', { url: fileUrl(it.file) + '#grid' });
    await loaded;
    const r = (await tab.s('Runtime.evaluate', { expression: SETTLE, awaitPromise: true, returnByValue: true })).result.value || {};
    if (failed.length) throw new Error(`an outside file did not load (${failed[0]})`);
    if (!r.echarts) throw new Error('ECharts did not load');
    if (r.empty && r.empty.length) throw new Error('a chart drew nothing');
    /* two identical frames in a row: nothing is still drawing */
    const shot = () => tab.s('Page.captureScreenshot', { format: 'webp', quality: opts.quality, clip: { x: 0, y: 0, width: w, height: h, scale: WIDTH / w } }).then(x => x.data);
    let prev = await shot(), data = null;
    for (let k = 0; k < 24; k++) { await sleep(200); data = await shot(); if (data === prev) break; prev = data; }
    return { data: Buffer.from(data, 'base64'), w: WIDTH, h: Math.round(h * WIDTH / w) };
  } finally { off(); await tab.close(); }
}

/* ---------- the run ---------- */
async function main() {
  const args = process.argv.slice(2);
  const opt = k => { const i = args.indexOf(k); return i === -1 ? undefined : args[i + 1]; };
  const S = require('./save-item.js');   // finds the library (--library, or design-library beside .claude)
  const I = S.I;
  const DIR = path.join(S.LIB, 'support', 'thumbs');
  const JSON_FILE = path.join(DIR, 'thumbs.json');
  const all = S.items().filter(i => i.h.id);
  const sha = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 16);
  const th = all.find(i => i.h.id === S.DEFAULT_THEME);
  const base = `${PICTURE_VERSION}\n${WIDTH}\n${QUALITY}\n${th ? sha(th.text) : ''}\n`;
  const fp = it => sha(base + it.text);

  fs.mkdirSync(DIR, { recursive: true });
  let rec = { version: PICTURE_VERSION, items: {} };
  try { rec = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8')); if (!rec.items) rec.items = {}; } catch (e) { /* first run */ }
  const save = () => {
    const sorted = {}; Object.keys(rec.items).sort().forEach(k => { sorted[k] = rec.items[k]; });
    fs.writeFileSync(JSON_FILE, JSON.stringify({ about: 'Gallery pictures, one per item (build-thumbs.js). fp: hash of the item file, the TH-01 theme and the picture settings; a changed fp retakes the picture.', version: PICTURE_VERSION, items: sorted }, null, 1) + '\n');
  };

  /* pictures of items that are gone, and stray files */
  const ids = new Set(all.map(i => i.h.id)), gone = new Set();
  Object.keys(rec.items).forEach(id => { if (!ids.has(id)) { delete rec.items[id]; gone.add(id); } });
  fs.readdirSync(DIR).forEach(f => {
    const id = f.replace(/\.(webp|png)$/, '');
    if (f === 'thumbs.json' || !/\.(webp|png)$/.test(f) || (rec.items[id] && rec.items[id].file === f)) return;
    if (!ids.has(id)) gone.add(id);
    fs.unlinkSync(path.join(DIR, f));
  });
  const removed = gone.size;

  const only = (opt('--only') || '').split(',').filter(Boolean);
  const todo = all.filter(it => {
    if (only.length) return only.includes(it.h.id);
    const r = rec.items[it.h.id];
    return args.includes('--force') || !r || r.fp !== fp(it) || !fs.existsSync(path.join(DIR, r.file));
  });
  const size = () => fs.readdirSync(DIR).reduce((n, f) => n + fs.statSync(path.join(DIR, f)).size, 0);
  const mb = b => (b / 1048576).toFixed(1) + ' MB';
  if (!todo.length) { save(); console.log(`Pictures: all ${all.length} up to date${removed ? `, ${removed} removed` : ''} (support/thumbs, ${mb(size())}).`); return; }

  /* a working browser: Chrome first, then Edge; one that will not start or writes nothing is passed over */
  let b = null, used = '';
  for (const exe of I.browsers(opt('--browser'))) {
    try {
      b = await launch(exe);
      const t = await b.cdp.tab();
      const x = await t.s('Page.captureScreenshot', { format: 'webp', quality: 50 });
      await t.close();
      if (!x || !x.data || x.data.length < 20) throw new Error('wrote no picture');
      used = exe; break;
    } catch (e) { if (b) b.close(); b = null; }
  }
  if (!b) {
    save();
    const missing = all.filter(it => !rec.items[it.h.id] || !fs.existsSync(path.join(DIR, rec.items[it.h.id].file))).length;
    console.log(`Pictures: no working Chrome or Edge found (pass --browser <path>); kept the old pictures, ${todo.length} not retaken${removed ? `, ${removed} removed` : ''}${missing ? `, ${missing} card${missing > 1 ? 's' : ''} without one show${missing > 1 ? '' : 's'} the item live` : ''}.`);
    return;
  }

  const jobs = Math.max(1, Math.min(12, +opt('--jobs') || 6));
  const t0 = Date.now(), problems = [];
  let took = 0, next = 0;
  async function worker() {
    while (next < todo.length) {
      const it = todo[next++];
      try {
        let p;
        try { p = await picture(b.cdp, it, { quality: QUALITY }); } catch (e) { if (/browser closed/.test(e.message)) throw e; await sleep(500); p = await picture(b.cdp, it, { quality: QUALITY }); }   // one retry
        const file = `${it.h.id}.webp`;
        fs.writeFileSync(path.join(DIR, file), p.data);
        rec.items[it.h.id] = { fp: fp(it), file, w: p.w, h: p.h, bytes: p.data.length };
        took++;
        if (took % 10 === 0) { save(); process.stdout.write(`  ${took} of ${todo.length}\n`); }
      } catch (e) { problems.push(`${it.h.id}: ${e.message}`); }
    }
  }
  try { await Promise.all(Array.from({ length: jobs }, worker)); } finally { b.close(); }
  save();
  const kept = all.filter(it => rec.items[it.h.id] && !todo.includes(it)).length;
  console.log(`Pictures: took ${took}, kept ${kept}${removed ? `, removed ${removed}` : ''} in ${Math.round((Date.now() - t0) / 1000)} s with ${path.basename(used)} (support/thumbs, ${mb(size())}).`);
  if (problems.length) { console.log(`  Not retaken (old picture kept; a card without one shows the item live):`); problems.forEach(p => console.log('  - ' + p)); }
}

module.exports = { CDP, launch, sizeOf, PICTURE_VERSION, WIDTH };
if (require.main === module) main().catch(e => { console.log(`Pictures: not taken (${e.message}); kept the old pictures.`); });
