import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Phones: after a sideways swipe on the bottom tab bar, the next tap on a tab must still click it.
// With touch-action: pan-y, Chrome drops that click for about half a second after the swipe.

const root = fileURLToPath(new URL('..', import.meta.url));
const css = readFileSync(join(root, 'src/styles/chrome.css'), 'utf8');

function chromePath(): string | null {
  for (const bin of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    if (spawnSync('which', [bin]).status === 0) return bin;
  }
  return null;
}

test('the phone tab bar allows sideways pans and still blocks pinch-zoom', () => {
  const rule = /\.primary-nav\s*\{[^}]*\}/.exec(css)?.[0] ?? '';
  const ta = /touch-action:\s*([^;]+);/.exec(rule)?.[1].trim();
  assert.equal(ta, 'pan-x pan-y');
});

test('swipe on the tab bar, then tap another tab: the tap clicks', { skip: chromePath() ? false : 'no Chrome' }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hp-tabbar-'));
  const html = join(dir, 'index.html');
  const buttons = ['A', 'B', 'C', 'D'].map((t) => '<button type="button" class="nav-tab" onclick="window.__clicks.push(\'' + t + '\')">' + t + '</button>').join('');
  writeFileSync(html, '<!doctype html><meta name="viewport" content="width=device-width"><style>' + css + '</style><nav class="primary-nav"><div class="primary-nav-inner">' + buttons + '</div></nav><script>window.__clicks = []</script>');
  const port = 9400 + Math.floor(Math.random() * 400);
  const chrome = spawn(chromePath()!, ['--headless=new', '--no-sandbox', '--remote-debugging-port=' + port, '--user-data-dir=' + join(dir, 'profile'), 'about:blank'], { stdio: 'ignore' });
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  try {
    let targets: Array<{ type: string; webSocketDebuggerUrl: string }> = [];
    for (let i = 0; i < 50; i++) {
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
    await send('Page.navigate', { url: pathToFileURL(html).href });
    await sleep(1200);
    const y: number = await ev("(() => { const r = document.querySelector('.nav-tab').getBoundingClientRect(); return r.top + r.height / 2; })()");
    const touch = (type: string, x: number) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await touch('touchStart', 320);
    for (let k = 1; k <= 6; k++) { await touch('touchMove', 320 - (240 * k) / 6); await sleep(16); }
    await touch('touchEnd', 80);
    await sleep(150);
    const x: number = await ev("(() => { const r = document.querySelectorAll('.nav-tab')[3].getBoundingClientRect(); return r.left + r.width / 2; })()");
    await touch('touchStart', x);
    await sleep(60);
    await touch('touchEnd', x);
    await sleep(500);
    assert.deepEqual(await ev('window.__clicks'), ['D']);
    ws.close();
  } finally {
    chrome.kill();
    await sleep(300);
    rmSync(dir, { recursive: true, force: true });
  }
});
