import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Book } from './books.ts';
import { authorBooks } from './authorBooks.ts';

const book = (key: string, year: number | null, authors: string[]): Book => ({
  key: `/works/${key}`,
  title: key,
  authors: authors.map((a) => ({ key: a, name: a })),
  year,
  coverId: null,
  editionKey: null,
  isbn: null,
  formats: [],
  subjects: [],
  series: null,
  lastModified: null,
});

test('authorBooks lists upcoming works soonest first when any are this year or later', () => {
  const works = [book('OL1W', 2028, ['OL1A']), book('OL2W', 2026, ['OL1A']), book('OL3W', 2024, ['OL1A']), book('OL4W', 2027, ['OL2A'])];
  const picked = authorBooks(works, 'OL1A', 2026);
  assert.equal(picked.kind, 'upcoming');
  assert.deepEqual(picked.books.map((b) => b.title), ['OL2W', 'OL1W']);
});

test('authorBooks falls back to the latest dated works, newest first and capped', () => {
  const works = [book('OL1W', 2020, ['OL1A']), book('OL2W', 2024, ['OL1A']), book('OL3W', null, ['OL1A']), book('OL4W', 2015, ['OL1A'])];
  const picked = authorBooks(works, 'OL1A', 2026, 2);
  assert.equal(picked.kind, 'latest');
  assert.deepEqual(picked.books.map((b) => b.title), ['OL2W', 'OL1W']);
});

test('authorBooks ignores other authors and repeats, and is empty with nothing dated', () => {
  const works = [book('OL1W', 2027, ['OL2A']), book('OL2W', null, ['OL1A']), book('OL2W', null, ['OL1A'])];
  assert.deepEqual(authorBooks(works, 'OL1A', 2026), { kind: 'latest', books: [] });
  assert.deepEqual(authorBooks([], 'OL1A', 2026), { kind: 'latest', books: [] });
});
