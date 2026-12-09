import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followedChunkUrls, joinCachedChunks } from './cachedFollowed.ts';
import type { Book, FollowedAuthor } from './books.ts';

const follow = (n: number): FollowedAuthor => ({ key: `OL${n}A`, name: `A${n}`, followedAt: '2026-01-01T00:00:00Z', seenLatestKey: null });
const book = (n: number) => ({ key: `/works/OL${n}W` }) as Book;

test('one chunk per 40 followed authors', () => {
  assert.equal(followedChunkUrls([], 2026).length, 0);
  assert.equal(followedChunkUrls(Array.from({ length: 40 }, (_, i) => follow(i + 1)), 2026).length, 1);
  assert.equal(followedChunkUrls(Array.from({ length: 41 }, (_, i) => follow(i + 1)), 2026).length, 2);
});

test('chunks join only when every chunk is cached', () => {
  assert.deepEqual(joinCachedChunks([[book(1), book(2)], [book(3)]]), [book(1), book(2), book(3)]);
  assert.equal(joinCachedChunks([[book(1)], undefined]), null);
  assert.equal(joinCachedChunks([]), null);
});

test('all chunks cached but empty is a known empty list, not missing', () => {
  assert.deepEqual(joinCachedChunks([[]]), []);
});
