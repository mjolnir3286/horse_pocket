import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

// Phones: after a sideways swipe on the bottom tab bar, the next tap on a tab must still select it.
// With touch-action: pan-y, Chrome drops the click of that tap for about half a second after the swipe.

const root = fileURLToPath(new URL('..', import.meta.url));
const vite = join(root, '../../apps/loft/node_modules/.bin/vite');

function chromePath(): string | null {
  for (const bin of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    if (spawnSync('which', [bin]).status === 0) return bin;
  }
  return null;
}

const skip = !chromePath() ? 'no Chrome' : !existsSync(vite) ? 'no Vite' : false;

test('swipe on the tab bar, then tap another tab: the tap selects it', { skip }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hp-tabbar-'));
  const out = join(dir, 'site');
  const build = spawnSync(vite, ['build', join(root, 'test/fixtures'), '--outDir', out, '--emptyOutDir', '--logLevel', 'error', '--base', './'], { cwd: root, encoding: 'utf8' });
  assert.equal(build.status, 0, build.stderr);
  const profile = join(dir, 'profile');
  // Port 0: Chrome picks a free debugging port and writes it to DevToolsActivePort (see helpers/chrome.ts).
  const chrome = spawn(chromePath()!, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  const server = createServer((req, res) => {
    const rootDir = resolve(out);
    const reqPath = (req.url || '/').split('?')[0].replace(/^\/+/, '') || 'index.html';
    const f = resolve(rootDir, reqPath);
    if (!f.startsWith(rootDir + sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    try {
      const body = readFileSync(f);
      res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  try {
    let targets: Array<{ type: string; webSocketDebuggerUrl: string }> = [];
    const portFile = join(profile, 'DevToolsActivePort');
    let port = 0;
    for (let i = 0; i < 150 && !port; i++) {
      if (existsSync(portFile)) port = Number(readFileSync(portFile, 'utf8').split('\n')[0]) || 0;
      if (!port) await sleep(200);
    }
    for (let i = 0; port && i < 50; i++) {
      try {
        targets = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
        if (targets.some((t) => t.type === 'page')) break;
      } catch {}
      await sleep(200);
    }
    const ws = new WebSocket(targets.find((t) => t.type === 'page')!.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0;
    const pending = new Map<number, (v: any) => void>();
    ws.onmessage = (m) => {
      const d = JSON.parse(String(m.data));
      if (d.id && pending.has(d.id)) { pending.get(d.id)!(d); pending.delete(d.id); }
    };
    const send = (method: string, params: object = {}) => new Promise<any>((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async (expr: string) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result.result.value;
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const sport = (server.address() as { port: number }).port;
    await send('Page.navigate', { url: 'http://127.0.0.1:' + sport + '/index.html' });
    await sleep(1200);
    const y: number = await ev("(() => { const r = document.querySelector('.nav-tab').getBoundingClientRect(); return r.top + r.height / 2; })()");
    const touch = (type: string, x: number) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    assert.equal(await ev('window.__active'), 'A');
    // A plain tap selects.
    const xc: number = await ev("(() => { const r = document.querySelectorAll('.nav-tab')[2].getBoundingClientRect(); return r.left + r.width / 2; })()");
    await touch('touchStart', xc); await sleep(60); await touch('touchEnd', xc); await sleep(300);
    assert.equal(await ev('window.__active'), 'C', 'plain tap');
    // Swipe left: next tab.
    await touch('touchStart', 320);
    for (let k = 1; k <= 6; k++) { await touch('touchMove', 320 - (240 * k) / 6); await sleep(16); }
    await touch('touchEnd', 80);
    await sleep(150);
    assert.equal(await ev('window.__active'), 'D', 'swipe left moves to the next tab');
    // Tap another tab right after the swipe.
    const xb: number = await ev("(() => { const r = document.querySelectorAll('.nav-tab')[1].getBoundingClientRect(); return r.left + r.width / 2; })()");
    await touch('touchStart', xb); await sleep(60); await touch('touchEnd', xb); await sleep(400);
    assert.equal(await ev('window.__active'), 'B', 'tap right after a swipe');
    ws.close();
  } finally {
    chrome.kill();
    server.close();
    await sleep(300);
    rmSync(dir, { recursive: true, force: true });
  }
});
