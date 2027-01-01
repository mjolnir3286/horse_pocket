import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';
import ts from 'typescript';


const URL_DAILY = 'https://relay.horsepocket.com/data/couch/upcoming-releases.json';
const DATA = { generatedAt: '2027-01-01T12:00:00.000Z', feedsPolled: [], totalRawItems: 0, totalLeads: 0, upcomingCount: 0, availableNowCount: 0, leads: [] };
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

async function load(fetchMock: typeof fetch) {
  const app = read('../App.tsx');
  const start = app.indexOf('fetch(\'https://relay.horsepocket.com/data/couch/upcoming-releases.json\')');
  const end = app.indexOf('void runEpisodeCheck(false);', start);
  assert.ok(start >= 0 && end > start);
  const js = ts.transpile('return ' + app.slice(start, end), { target: ts.ScriptTarget.ES2022 });
  let result: unknown;
  let unavailable = false;
  const set = (value: unknown) => { result = value; };
  await runInContext('(async () => { return await (async () => {' + js + '})(); })()', createContext({
    fetch: fetchMock, setDailyListsData: set, setListsFile: set,
    setDailyListsUnavailable: (value: boolean) => { unavailable = value; },
    cancelled: false,

  }));
  return JSON.parse(JSON.stringify({ result, unavailable })) as { result: unknown; unavailable: boolean };
}

test('daily lists are fetched from the relay', async () => {
  const urls: string[] = [];
  const mock = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    return new Response(JSON.stringify(DATA));
  }) as typeof fetch;
  const loaded = await load(mock);
  assert.deepEqual(urls, [URL_DAILY]);
  assert.deepEqual(loaded.result, DATA);
  assert.equal(loaded.unavailable, false);
});

test('daily lists are unavailable when the relay returns an error or cannot be reached', async () => {
  const error = (async () => new Response('{}', { status: 503 })) as typeof fetch;
  const offline = (async () => { throw new TypeError('offline'); }) as typeof fetch;
  for (const mock of [error, offline]) {
    const loaded = await load(mock);
    assert.equal(loaded.result, null);
    assert.equal(loaded.unavailable, true);
  }
});

interface SwEvent {
  request: Request;
  respondWith: (p: Promise<Response>) => void;
  waitUntil: (p: Promise<unknown>) => void;
}

function serviceWorker() {
  const handlers = new Map<string, (event: SwEvent) => void>();
  const stores = new Map<string, Map<string, Response>>();
  const key = (req: string | Request) => typeof req === 'string' ? req : req.url;
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (req: string | Request) => store.get(key(req))?.clone(),
      put: async (req: string | Request, res: Response) => { store.set(key(req), res.clone()); },
      keys: async () => [...store.keys()],
      delete: async (req: string | Request) => store.delete(key(req)),
    };
  };
  const state = { mode: 'ok', body: 'first', requests: 0 };
  const context = {
    URL, Response, Request, Headers, console,
    self: {
      location: { origin: 'https://couch.horsepocket.com' },
      registration: { scope: 'https://couch.horsepocket.com/' },
      addEventListener: (name: string, fn: (event: SwEvent) => void) => handlers.set(name, fn),
    },
    caches: {
      open,
      match: async (req: string | Request) => {
        for (const store of stores.values()) {
          const hit = store.get(key(req));
          if (hit) return hit.clone();
        }
        return undefined;
      },
    },
    fetch: async () => {
      state.requests++;
      if (state.mode === 'offline') throw new TypeError('offline');
      if (state.mode === 'error') return new Response('unavailable', { status: 503 });
      return new Response(state.body, { headers: { 'Cache-Control': 'public, max-age=3600', Date: new Date().toUTCString() } });
    },
  };
  runInContext(read('../../public/sw.js'), createContext(context));
  async function request() {
    let response: Promise<Response> | undefined;
    const pending: Promise<unknown>[] = [];
    handlers.get('fetch')!({
      request: new Request(URL_DAILY),
      respondWith: (p: Promise<Response>) => { response = p; },
      waitUntil: (p: Promise<unknown>) => { pending.push(p); },
    });
    assert.ok(response, 'service worker handles the relay daily list');
    try { return await response; } finally { await Promise.all(pending); }
  }
  return { state, request };
}

test('service worker tries the network first and keeps the last successful daily list for offline use', async () => {
  const { state, request } = serviceWorker();
  state.mode = 'offline';
  await assert.rejects(request(), /offline/);
  state.mode = 'error';
  assert.equal((await request()).status, 503);
  state.mode = 'ok';
  assert.equal(await (await request()).text(), 'first');
  state.body = 'second';
  assert.equal(await (await request()).text(), 'second');
  state.mode = 'offline';
  assert.equal(await (await request()).text(), 'second');
  state.mode = 'error';
  assert.equal(await (await request()).text(), 'second');
  assert.equal(state.requests, 6);
});
