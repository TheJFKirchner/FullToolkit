// npm run probe -- <steps.json> [--url <page>]
// Drives the dashboard in a headless Chrome or Edge as a reader would (real clicks and keys), for testing filters,
// tabs and menus, and prints one JSON line of what each step read. Uses the running npm run dev, or starts its own and
// stops it afterwards. --url opens another page (an exported report file) instead.
// steps.json: { "width": 1280, "height": 900, "hash": "tab=trend", "steps": [ ... ] }, each step one of:
//   { "click": "<css selector>" }        a real mouse click on the element's middle (scrolled into view first)
//   { "key": "ArrowDown" }               a key press on the element with the focus (Enter, Escape, Tab, Home, " " ...)
//   { "type": "text" }                   types text into the element with the focus
//   { "settle": true }                   waits until no section is loading or refreshing (and 300 ms more)
//   { "read": "<js expression>", "as": "name" }   the expression's value, in the output under name
//   { "shot": "<file.png>", "full": true, "width": 600 }   a picture (full page: the whole height); width resizes first
//   { "wait": 500 }                      milliseconds
// A step that fails (no element) stops the run; the output says which and why.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './py.mjs';

const RUNNING = path.join(ROOT, 'Data', '.dev.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const argv = process.argv.slice(2);
const at = argv.indexOf('--url');
const given = at >= 0 ? argv[at + 1] : null;
const file = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--url');
if (!file) {
  console.log('npm run probe -- <steps.json> [--url <page>]  (see the top of Tools/probe.mjs)');
  process.exit(1);
}
const plan = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));

export function browsers() {
  const home = os.homedir();
  const places = {
    win32: ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      path.join(home, 'AppData/Local/Google/Chrome/Application/chrome.exe'), 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe'],
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
  }[process.platform] ?? [];
  const found = places.filter((p) => fs.existsSync(p));
  for (const n of process.platform === 'win32' ? ['chrome', 'msedge'] : ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge']) {
    const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [n], { encoding: 'utf8' });
    const hit = r.status === 0 && r.stdout.trim().split(/\r?\n/)[0];
    if (hit && !found.includes(hit)) found.push(hit);
  }
  return found;
}

async function pageUp(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
}

async function devPage() {
  let page = fs.existsSync(RUNNING) ? JSON.parse(fs.readFileSync(RUNNING, 'utf8')).page : null;
  if (page && (await pageUp(page))) return { page, started: null };
  fs.rmSync(RUNNING, { force: true });
  const started = spawn(process.execPath, [path.join(ROOT, 'Tools', 'dev.mjs')], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 120 && !fs.existsSync(RUNNING); i++) await sleep(500);
  page = fs.existsSync(RUNNING) ? JSON.parse(fs.readFileSync(RUNNING, 'utf8')).page : null;
  for (let i = 0; i < 40 && page && !(await pageUp(page)); i++) await sleep(250);
  return { page, started };
}

function stopDev(started) {
  if (!started) return;
  const { pids = [] } = fs.existsSync(RUNNING) ? JSON.parse(fs.readFileSync(RUNNING, 'utf8')) : {};
  for (const pid of pids) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    else try { process.kill(pid); } catch { /* gone */ }
  }
  fs.rmSync(RUNNING, { force: true });
}

/** A Chrome DevTools connection: send(method, params) -> result. */
async function connect(exe, width, height) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dash-probe-'));
  const proc = spawn(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${profile}`, '--remote-debugging-port=0', `--window-size=${width},${height}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let err = '';
  const port = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${path.basename(exe)} did not open a debugging port`)), 20000);
    proc.stderr.on('data', (d) => {
      err += d;
      const m = /DevTools listening on ws:\/\/[^:]+:(\d+)\//.exec(err);
      if (m) { clearTimeout(t); resolve(Number(m[1])); }
    });
    proc.on('exit', () => reject(new Error(`${path.basename(exe)} closed: ${err.trim().split('\n').at(-1) ?? ''}`)));
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('could not connect to the browser')); });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && waiting.has(msg.id)) {
      const { ok, fail } = waiting.get(msg.id);
      waiting.delete(msg.id);
      if (msg.error) fail(new Error(msg.error.message));
      else ok(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((ok, fail) => {
    id += 1;
    waiting.set(id, { ok, fail });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const close = async () => {   // the browser gone, then its throwaway profile
    try { ws.close(); } catch { /* closed */ }
    const gone = new Promise((r) => (proc.exitCode !== null ? r() : proc.once('exit', r)));
    proc.kill();
    await Promise.race([gone, sleep(5000)]);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* left in the temporary folder */ }
  };
  return { send, close };
}

async function main() {
  const width = plan.width ?? 1280;
  const height = plan.height ?? 900;
  let started = null;
  let url = given;
  if (!url) {
    const dev = await devPage();
    started = dev.started;
    if (!dev.page) throw new Error('npm run dev did not start; run it yourself to see why');
    url = dev.page;
  }
  if (plan.hash) url = `${url.replace(/#.*$/, '')}#${plan.hash}`;
  const out = { url, steps: [] };
  const exes = browsers();
  if (!exes.length) throw new Error('no Chrome or Edge found');
  const b = await connect(exes[0], width, height);
  try {
    const { send } = b;
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const settle = async () => {
      for (let i = 0; i < 120; i++) {
        const busy = await evaluate(`document.readyState !== 'complete' || !document.querySelector('#root *') || !!document.querySelector('.section-loading, .section.refreshing, .loading')`).catch(() => true);
        if (!busy) break;
        await sleep(250);
      }
      await sleep(300);
    };
    await settle();
    for (const step of plan.steps ?? []) {
      const done = { ...step };
      if (step.click) {
        const box = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(step.click)}); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
        if (!box) throw Object.assign(new Error(`no element ${step.click}`), { at: done });
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
        await sleep(120);
      } else if (step.key) {
        const keys = { Enter: [13, '\r'], Escape: [27], Tab: [9], ArrowDown: [40], ArrowUp: [38], ArrowLeft: [37], ArrowRight: [39], Home: [36], End: [35], ' ': [32, ' '], Backspace: [8] };
        const [code, text] = keys[step.key] ?? [step.key.toUpperCase().charCodeAt(0), step.key];
        const base = { key: step.key, code: step.key === ' ' ? 'Space' : step.key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
        await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}) });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
        await sleep(120);
      } else if (step.type !== undefined) {
        await send('Input.insertText', { text: String(step.type) });
        await sleep(120);
      } else if (step.settle) {
        await sleep(150);
        await settle();
      } else if (step.wait) {
        await sleep(step.wait);
      } else if (step.read) {
        done.value = await evaluate(step.read);
      } else if (step.shot) {
        const w = step.width ?? width;
        await send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: 1, mobile: false });
        await sleep(400);
        await settle();
        const h = step.full ? Math.min(12000, await evaluate('Math.ceil(document.documentElement.scrollHeight)')) : height;
        if (step.full) await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
        await sleep(400);
        const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: Boolean(step.full) });
        const target = path.resolve(step.shot);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, Buffer.from(data, 'base64'));
        done.file = target;
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        await sleep(200);
      }
      out.steps.push(done);
    }
    out.ok = true;
  } catch (e) {
    out.ok = false;
    out.error = e.message;
  } finally {
    await b.close();
    stopDev(started);
  }
  return out;
}

main().then(
  (out) => {
    console.log(JSON.stringify(out));
    process.exit(out.ok ? 0 : 1);
  },
  (e) => {
    console.log(JSON.stringify({ ok: false, error: e.message }));
    process.exit(1);
  },
);
