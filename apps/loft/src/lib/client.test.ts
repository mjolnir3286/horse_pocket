import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { getJson, isAbort, setMinGapForTests } from './client.ts';

interface Pending {
  url: string;
  signal: AbortSignal | undefined;
  resolve: (body: unknown) => void;
}

const realFetch = globalThis.fetch;
let pending: Pending[] = [];
let urlCounter = 0;
const nextUrl = () => `https://openlibrary.org/search.json?q=test${++urlCounter}`;
const tick = () => new Promise<void>((r) => setTimeout(r, 5));

beforeEach(() => {
  pending = [];
  setMinGapForTests(0);
  // A fetch that stays open until the test answers it, and rejects like the real one when aborted.
  globalThis.fetch = ((input: unknown, init?: { signal?: AbortSignal }) =>
    new Promise((resolve, reject) => {
      const signal = init?.signal;
      if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
      signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      pending.push({
        url: String(input),
        signal,
        resolve: (body) => resolve({ ok: true, status: 200, json: async () => body }),
      });
    })) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

const parse = (json: unknown) => (json as { v: number }).v;

test('callers for one URL share a single request', async () => {
  const url = nextUrl();
  const a = getJson(url, 1000, parse);
  const b = getJson(url, 1000, parse);
  await tick();
  assert.equal(pending.length, 1);
  pending[0].resolve({ v: 7 });
  assert.deepEqual(await Promise.all([a, b]), [7, 7]);
});

test('when caller 1 aborts, caller 2 (not aborted) still gets the data', async () => {
  const url = nextUrl();
  const c1 = new AbortController();
  const c2 = new AbortController();
  const first = getJson(url, 1000, parse, c1.signal);
  const second = getJson(url, 1000, parse, c2.signal);
  await tick();
  c1.abort();
  await assert.rejects(first, (e) => isAbort(e));
  assert.equal(pending[0].signal?.aborted, false, 'the shared fetch keeps going for caller 2');
  pending[0].resolve({ v: 42 });
  assert.equal(await second, 42);
  assert.equal(c2.signal.aborted, false);
  assert.equal(pending.length, 1, 'no retry');
});

test('when caller 2 aborts, caller 1 still gets the data', async () => {
  const url = nextUrl();
  const c2 = new AbortController();
  const first = getJson(url, 1000, parse);
  const second = getJson(url, 1000, parse, c2.signal);
  await tick();
  c2.abort();
  await assert.rejects(second, (e) => isAbort(e));
  pending[0].resolve({ v: 5 });
  assert.equal(await first, 5);
});

test('when every caller aborts, the shared fetch is aborted and the next caller starts fresh', async () => {
  const url = nextUrl();
  const c1 = new AbortController();
  const c2 = new AbortController();
  const first = getJson(url, 1000, parse, c1.signal);
  const second = getJson(url, 1000, parse, c2.signal);
  await tick();
  c1.abort();
  assert.equal(pending[0].signal?.aborted, false, 'one caller is still waiting');
  c2.abort();
  await assert.rejects(first, (e) => isAbort(e));
  await assert.rejects(second, (e) => isAbort(e));
  assert.equal(pending[0].signal?.aborted, true);

  const third = getJson(url, 1000, parse);
  await tick();
  assert.equal(pending.length, 2, 'a new caller does not join the aborted request');
  pending[1].resolve({ v: 9 });
  assert.equal(await third, 9);
});

test('an already-aborted signal rejects without a request', async () => {
  const c = new AbortController();
  c.abort();
  await assert.rejects(getJson(nextUrl(), 1000, parse, c.signal), (e) => isAbort(e));
  await tick();
  assert.equal(pending.length, 0);
});

test('a server error rejects every waiting caller, and the next call tries again', async () => {
  const url = nextUrl();
  globalThis.fetch = (async () => ({ ok: false, status: 429, json: async () => ({}) })) as unknown as typeof fetch;
  const a = getJson(url, 1000, parse);
  const b = getJson(url, 1000, parse);
  await assert.rejects(a, /busy/);
  await assert.rejects(b, /busy/);
  globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => ({ v: 1 }) })) as unknown as typeof fetch;
  assert.equal(await getJson(url, 1000, parse), 1);
});
