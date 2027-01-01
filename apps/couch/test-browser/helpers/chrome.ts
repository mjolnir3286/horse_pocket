// Copy of packages/shared/test/helpers/chrome.ts, using this app's own Vite so the test also runs in this app's CI job.
// Headless Chrome over the DevTools protocol, for the few tests that need a real browser.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../../packages/shared', import.meta.url));
export const vite = join(root, '../../apps/couch/node_modules/.bin/vite');

export function chromePath(): string | null {
  for (const bin of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    if (spawnSync('which', [bin]).status === 0) return bin;
  }
  return null;
}

export const browserSkip = !chromePath() ? 'no Chrome' : !existsSync(vite) ? 'no Vite' : false;
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface Page {
  /** Runs an expression in the page and returns its value, awaiting a promise. */
  ev<T = unknown>(expression: string): Promise<T>;
  close(): void;
}

export interface Browser {
  url: string;
  newPage(): Promise<Page>;
  stop(): Promise<void>;
}

interface CdpResponse {
  result?: {
    exceptionDetails?: unknown;
    result?: { value?: unknown };
  };
}

/** Builds a fixture folder with Vite, serves it, and starts Chrome. */
export async function startBrowser(fixture: string): Promise<Browser> {
  const dir = mkdtempSync(join(tmpdir(), 'hp-browser-'));
  const out = join(dir, 'site');
  const build = spawnSync(vite, ['build', join(root, fixture), '--outDir', out, '--emptyOutDir', '--logLevel', 'error', '--base', './'], { cwd: root, encoding: 'utf8' });
  if (build.status !== 0) throw new Error(build.stderr);
  const profile = join(dir, 'profile');
  // Port 0: Chrome picks a free debugging port and writes it to DevToolsActivePort in the profile.
  // A fixed or random port can already be taken; Chrome then listens on IPv6 only, and the
  // 127.0.0.1 requests below reach whatever holds the IPv4 port and fail with "fetch failed".
  const chrome: ChildProcess = spawn(chromePath()!, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  const server: Server = createServer((req, res) => {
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
      res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const url = 'http://127.0.0.1:' + (server.address() as { port: number }).port + '/index.html';
  const portFile = join(profile, 'DevToolsActivePort');
  let port = 0;
  for (let i = 0; i < 150 && !port; i++) {
    if (existsSync(portFile)) port = Number(readFileSync(portFile, 'utf8').split('\n')[0]) || 0;
    if (!port) await sleep(200);
  }
  for (let i = 0; port && i < 50; i++) {
    try {
      await (await fetch('http://127.0.0.1:' + port + '/json/version')).json();
      break;
    } catch {
      await sleep(200);
    }
  }
  const sockets: WebSocket[] = [];
  return {
    url,
    async newPage() {
      let target: { webSocketDebuggerUrl: string } | undefined;
      for (let i = 0; i < 25 && !target; i++) {
        try {
          target = await (await fetch('http://127.0.0.1:' + port + '/json/new?' + encodeURIComponent(url), { method: 'PUT' })).json();
        } catch (error) {
          if (i === 24) throw error;
          await sleep(200);
        }
      }
      const ws = new WebSocket(target!.webSocketDebuggerUrl);
      sockets.push(ws);
      await new Promise((r) => (ws.onopen = r));
      let id = 0;
      const pending = new Map<number, (v: CdpResponse) => void>();
      ws.onmessage = (m) => {
        const d = JSON.parse(String(m.data));
        if (d.id && pending.has(d.id)) {
          pending.get(d.id)!(d);
          pending.delete(d.id);
        }
      };
      const send = (method: string, params: object = {}) =>
        new Promise<CdpResponse>((r) => {
          const i = ++id;
          pending.set(i, r);
          ws.send(JSON.stringify({ id: i, method, params }));
        });
      const ev = async <T>(expression: string): Promise<T> => {
        const d = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (d.result?.exceptionDetails) throw new Error(JSON.stringify(d.result.exceptionDetails).slice(0, 500));
        return d.result?.result?.value as T;
      };
      for (let i = 0; i < 50 && !(await ev<boolean>('window.hpReady === true')); i++) await sleep(100);
      return { ev, close: () => ws.close() };
    },
    async stop() {
      sockets.forEach((s) => s.close());
      chrome.kill();
      server.close();
      await sleep(300);
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
