import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Book, LibraryItem } from './books.ts';
import { isUsefulSubject, planReadNext, rankReadNext } from './readNext.ts';
import { CACHE_MAX_ENTRIES, cacheGet, cacheSet, type CacheStore } from './cache.ts';

const book = (n: number, extra: Partial<Book> = {}): Book => ({
  key: `/works/OL${n}W`,
  title: `Book ${n}`,
  authors: [],
  year: null,
  coverId: null,
  editionKey: null,
  isbn: null,
  formats: [],
  subjects: [],
  series: null,
  ...extra,
});
const onShelf = (b: Book, shelf: 'read' | 'toRead'): LibraryItem => ({
  ...b,
  shelf,
  rating: null,
  notes: '',
  addedAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  shelfChangedAt: '2026-11-01T00:00:00.000Z',
  readAt: shelf === 'read' ? '2026-11-02T00:00:00.000Z' : null,
});

const herbert = { key: 'OL1A', name: 'Frank Herbert' };
const library = [
  onShelf(book(1, { authors: [herbert], subjects: ['Fiction', 'Desert planets', 'Ecology'] }), 'read'),
  onShelf(book(2, { authors: [herbert], subjects: ['Desert planets'] }), 'read'),
  onShelf(book(3, { authors: [{ key: 'OL9A', name: 'Someone' }], subjects: ['Cooking'] }), 'toRead'),
];

test('planReadNext uses only Read books and skips broad subjects', () => {
  const plan = planReadNext(library);
  assert.deepEqual(plan.authorKeys, ['OL1A']);
  assert.deepEqual(plan.subjects, ['Desert planets', 'Ecology']);
  assert.equal(isUsefulSubject('Fiction'), false);
  assert.equal(isUsefulSubject('nyt:hardcover-fiction=2020-01-01'), false);
});

test('rankReadNext ranks by overlap and skips books on the Readlist', () => {
  const candidates = [
    book(3, { authors: [herbert] }),
    book(4, { subjects: ['Ecology'] }),
    book(5, { authors: [herbert], subjects: ['Desert planets'] }),
    book(6, { subjects: ['Gardening'] }),
    book(5, { authors: [herbert] }),
  ];
  const ranked = rankReadNext(library, candidates);
  assert.deepEqual(ranked.map((s) => s.book.key), ['/works/OL5W', '/works/OL4W']);
  assert.equal(ranked[0].because, 'More by Frank Herbert');
  assert.equal(ranked[1].because, 'Shares Ecology');
  assert.deepEqual(rankReadNext([], candidates), []);
});

function fakeStore(): CacheStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

test('cache expires entries, caps its size, and ignores junk', () => {
  const s = fakeStore();
  cacheSet(s, 'loft_cache_v1', 'a', [1], 1000, 0);
  assert.deepEqual(cacheGet(s, 'loft_cache_v1', 'a', 500), [1]);
  assert.equal(cacheGet(s, 'loft_cache_v1', 'a', 1500), undefined);
  for (let i = 0; i < CACHE_MAX_ENTRIES + 10; i++) cacheSet(s, 'loft_cache_v1', `k${i}`, i, 10_000 + i, 0);
  assert.equal(Object.keys(JSON.parse(s.data.get('loft_cache_v1')!)).length, CACHE_MAX_ENTRIES);
  s.data.set('loft_cache_v1', '{"__proto__":{"e":99999999999999,"v":1},"x":"bad"}');
  assert.equal(cacheGet(s, 'loft_cache_v1', 'x'), undefined);
  s.data.set('loft_cache_v1', 'not json');
  assert.equal(cacheGet(s, 'loft_cache_v1', 'x'), undefined);
  assert.equal(cacheGet(undefined, 'loft_cache_v1', 'x'), undefined);
});
