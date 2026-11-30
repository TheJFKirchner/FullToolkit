// A headless Chrome or Edge driven over the DevTools protocol, shared by npm run shot and npm run probe.
// connect() also records what a reader never sees but a clean page must not have: console errors, uncaught
// exceptions and failed requests (status 400 or more, or no answer). pageErrors() prints them; a run with any is
// not clean.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './py.mjs';

export const RUNNING = path.join(ROOT, 'Data', '.dev.json');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Every Chrome or Edge found, Chrome first (headless Edge writes no picture on some machines). */
export function browsers() {
  const home = os.homedir();
  const places = {
    win32: ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      path.join(home, 'AppData/Local/Google/Chrome/Application/chrome.exe'), 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe'],
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
  }[process.platform] ?? [];
  const found = places.filter((p) => fs.existsSync(p));
  // Playwright's Chromium, where a machine has one installed (Linux)
  if (process.platform === 'linux' && fs.existsSync('/opt/pw-browsers')) {
    for (const d of fs.readdirSync('/opt/pw-browsers').filter((x) => /^chromium-\d+$/.test(x)).sort().reverse()) {
      const exe = path.join('/opt/pw-browsers', d, 'chrome-linux64', 'chrome');
      if (fs.existsSync(exe) && !found.includes(exe)) found.push(exe);
    }
  }
  for (const n of process.platform === 'win32' ? ['chrome', 'msedge'] : ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge']) {
    const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [n], { encoding: 'utf8' });
    const hit = r.status === 0 && r.stdout.trim().split(/\r?\n/)[0];
    if (hit && !found.includes(hit)) found.push(hit);
  }
  return found;
}

export async function pageUp(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
}

/** The running npm run dev page, or one started for this run: { page, started }. */
export async function devPage() {
  let page = fs.existsSync(RUNNING) ? JSON.parse(fs.readFileSync(RUNNING, 'utf8')).page : null;
  if (page && (await pageUp(page))) return { page, started: null };
  fs.rmSync(RUNNING, { force: true });
  const started = spawn(process.execPath, [path.join(ROOT, 'Tools', 'dev.mjs')], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 120 && !fs.existsSync(RUNNING); i++) await sleep(500);
  page = fs.existsSync(RUNNING) ? JSON.parse(fs.readFileSync(RUNNING, 'utf8')).page : null;
  for (let i = 0; i < 40 && page && !(await pageUp(page)); i++) await sleep(250);
  return { page, started };
}

export function stopDev(started) {
  if (!started) return;
  const { pids = [] } = fs.existsSync(RUNNING) ? JSON.parse(fs.readFileSync(RUNNING, 'utf8')) : {};
  for (const pid of pids) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    else try { process.kill(pid); } catch { /* gone */ }
  }
  fs.rmSync(RUNNING, { force: true });
}

/** A browser with one page: { send(method, params), evaluate(js), settle(), errors, close() }. errors collects every
 *  console error, uncaught exception and failed request from the moment it connects. */
export async function connect(exe, width, height) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dash-cdp-'));
  const proc = spawn(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', ...(process.platform === 'linux' && process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--no-default-browser-check',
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
  const errors = [];
  const urls = new Map();   // request id -> url, for failed requests
  const short = (u) => String(u ?? '').replace(/^https?:\/\/(localhost|127\.0\.0\.1):\d+/, '');
  const on = {
    'Runtime.consoleAPICalled': (p) => {
      if (p.type !== 'error' && p.type !== 'assert') return;
      errors.push(`console error: ${p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300)}`);
    },
    'Runtime.exceptionThrown': (p) => errors.push(`uncaught: ${(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text ?? '').split('\n')[0]}`),
    'Log.entryAdded': (p) => {
      if (p.entry.level !== 'error' || p.entry.source === 'network') return;   // network failures are listed below, once
      errors.push(`browser log: ${p.entry.text.slice(0, 300)}${p.entry.url ? ` (${short(p.entry.url)})` : ''}`);
    },
    'Network.requestWillBeSent': (p) => urls.set(p.requestId, p.request.url),
    'Network.responseReceived': (p) => {
      if (p.response.status >= 400) errors.push(`failed request: ${p.response.status} ${short(p.response.url)}`);
    },
    'Network.loadingFailed': (p) => {
      if (p.canceled) return;
      errors.push(`failed request: ${p.errorText} ${short(urls.get(p.requestId))}`);
    },
  };
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && waiting.has(msg.id)) {
      const { ok, fail } = waiting.get(msg.id);
      waiting.delete(msg.id);
      if (msg.error) fail(new Error(msg.error.message));
      else ok(msg.result);
    } else if (msg.method && on[msg.method]) on[msg.method](msg.params);
  };
  const send = (method, params = {}) => new Promise((ok, fail) => {
    id += 1;
    waiting.set(id, { ok, fail });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] ?? r.exceptionDetails.text);
    return r.result.value;
  };
  /** Waits until no section is loading or refreshing (and 300 ms more). */
  const settle = async () => {
    for (let i = 0; i < 120; i++) {
      const busy = await evaluate(`document.readyState !== 'complete' || !document.querySelector('#root *') || !!document.querySelector('.section-loading, .section.refreshing, .loading')`).catch(() => true);
      if (!busy) break;
      await sleep(250);
    }
    await sleep(300);
  };
  const close = async () => {   // the browser gone, then its throwaway profile
    try { ws.close(); } catch { /* closed */ }
    const gone = new Promise((r) => (proc.exitCode !== null ? r() : proc.once('exit', r)));
    proc.kill();
    await Promise.race([gone, sleep(5000)]);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* left in the temporary folder */ }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  return { send, evaluate, settle, errors, close };
}

/** The page errors as lines to print, and whether the run was clean. */
export function pageErrors(errors, label = 'page errors') {
  const seen = [...new Set(errors)];
  return { clean: !seen.length, lines: seen.length ? [`${label}: ${seen.length} (not clean)`, ...seen.map((e) => `  ${e}`)] : [`${label}: none (clean)`] };
}
