import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Book } from './books.ts';
import { createIsbnLookup } from './isbnLookup.ts';
import { isbnLookupUrl, parseIsbnLookup } from './openLibrary.ts';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/isbn-dune.json', import.meta.url), 'utf8')) as unknown;

test('isbnLookupUrl asks the search API for one checked ISBN, with the usual fields', () => {
  const url = new URL(isbnLookupUrl('978-0-441-17271-9')!);
  assert.equal(url.origin, 'https://relay.horsepocket.com');
  assert.equal(url.pathname, '/openlibrary/search.json');
  assert.equal(url.searchParams.get('isbn'), '9780441172719');
  assert.equal(url.searchParams.get('limit'), '1');
  assert.ok(url.searchParams.get('fields')?.includes('author_name'));
  assert.equal(isbnLookupUrl('not an isbn'), null);
});

test('parseIsbnLookup reads the first match, or null', () => {
  const b = parseIsbnLookup(fixture);
  assert.equal(b?.key, '/works/OL893415W');
  assert.equal(b?.title, 'Dune');
  assert.deepEqual(b?.authors, [{ key: 'OL79034A', name: 'Frank Herbert' }]);
  assert.equal(b?.year, 1965);
  assert.equal(parseIsbnLookup({ numFound: 0, docs: [] }), null);
  assert.equal(parseIsbnLookup('nope'), null);
});

test('each ISBN is looked up once, matches and misses alike', async () => {
  const urls: string[] = [];
  const fetcher = async (url: string, _ttl: number, parse: (json: unknown) => Book | null) => {
    urls.push(url);
    return parse(url.includes('9780441172719') ? fixture : { docs: [] });
  };
  const lookup = createIsbnLookup(fetcher, 1000);
  const first = await lookup.lookup('9780441172719');
  assert.equal(first.status, 'match');
  await lookup.lookup('9780441172719');
  assert.equal((await lookup.lookup('0441172717')).status, 'none');
  await lookup.lookup('0441172717');
  assert.equal(urls.length, 2);
  assert.equal(lookup.requests, 2);
  assert.equal(lookup.peek('0441172717')?.status, 'none');
});

test('a failed lookup is not retried this session; an aborted one can run again', async () => {
  let calls = 0;
  const failing = async () => {
    calls++;
    throw new Error('offline');
  };
  const lookup = createIsbnLookup(failing, 1000);
  assert.equal((await lookup.lookup('9780441172719')).status, 'error');
  assert.equal((await lookup.lookup('9780441172719')).status, 'error');
  assert.equal(calls, 1);

  let aborts = 0;
  const aborting = async (_u: string, _t: number, _p: unknown, signal?: AbortSignal) => {
    aborts++;
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    return null;
  };
  const second = createIsbnLookup(aborting, 1000);
  const ctrl = new AbortController();
  ctrl.abort();
  await assert.rejects(second.lookup('9780441172719', ctrl.signal), { name: 'AbortError' });
  assert.equal(second.peek('9780441172719'), undefined);
  assert.equal((await second.lookup('9780441172719')).status, 'none');
  assert.equal(aborts, 2);
});

test('an invalid ISBN never reaches the network', async () => {
  let calls = 0;
  const lookup = createIsbnLookup(async () => {
    calls++;
    return null;
  }, 1000);
  assert.equal((await lookup.lookup('12345')).status, 'none');
  assert.equal(calls, 0);
});
