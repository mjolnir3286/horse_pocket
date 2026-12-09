import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequestLane } from './requestLane.ts';

/** A promise the test resolves or rejects by hand, with its abort signal. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

test('a search and a barcode lookup running at once both finish (the #189 blocker)', async () => {
  const search = createRequestLane();
  const barcode = createRequestLane();
  const s = deferred<string>();
  const b = deferred<string>();
  const searchRun = search.run(() => s.promise);
  await tick(20);
  const barcodeRun = barcode.run(() => b.promise);
  b.resolve('barcode food');
  s.resolve('search results');
  assert.deepEqual(await searchRun, { ok: true, value: 'search results' });
  assert.deepEqual(await barcodeRun, { ok: true, value: 'barcode food' });
});

test('a barcode lookup started during the search debounce does not cancel the search', async () => {
  const search = createRequestLane();
  const barcode = createRequestLane();
  let searchCalled = false;
  const searchRun = search.run(async () => {
    searchCalled = true;
    return 'results';
  }, 30);
  const barcodeRun = barcode.run(async () => 'barcode');
  assert.deepEqual(await barcodeRun, { ok: true, value: 'barcode' });
  assert.deepEqual(await searchRun, { ok: true, value: 'results' });
  assert.ok(searchCalled);
});

test('a search started while a barcode lookup is in flight does not cancel it', async () => {
  const search = createRequestLane();
  const barcode = createRequestLane();
  const b = deferred<string>();
  const barcodeRun = barcode.run(() => b.promise);
  assert.deepEqual(await search.run(async () => 'results'), { ok: true, value: 'results' });
  b.resolve('barcode');
  assert.deepEqual(await barcodeRun, { ok: true, value: 'barcode' });
});

test('a newer request in the same lane replaces the older one, whose result is dropped', async () => {
  const lane = createRequestLane();
  const first = deferred<string>();
  const firstRun = lane.run((signal) => {
    signal.addEventListener('abort', () => first.reject(new DOMException('Aborted', 'AbortError')));
    return first.promise;
  });
  const secondRun = lane.run(async () => 'second');
  assert.equal(await firstRun, undefined);
  assert.deepEqual(await secondRun, { ok: true, value: 'second' });
});

test('replacing a request still in its delay settles it as cancelled', async () => {
  const lane = createRequestLane();
  let called = false;
  const delayed = lane.run(async () => {
    called = true;
    return 'late';
  }, 50);
  const next = lane.run(async () => 'next');
  assert.equal(await delayed, undefined);
  assert.deepEqual(await next, { ok: true, value: 'next' });
  await tick(60);
  assert.equal(called, false, 'the delayed work never ran');
});

test('errors in the current request are reported; a cancelled one is not', async () => {
  const lane = createRequestLane();
  assert.deepEqual(await lane.run(async () => {
    throw new Error('down');
  }), { ok: false, error: new Error('down') });
  const d = deferred<string>();
  const run = lane.run((signal) => {
    signal.addEventListener('abort', () => d.reject(new DOMException('Aborted', 'AbortError')));
    return d.promise;
  });
  lane.cancel();
  assert.equal(await run, undefined);
});
