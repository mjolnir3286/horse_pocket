import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_IMPORT_BYTES } from '../src/core/backup/safety.ts';
import { buildBackup } from '../src/core/backup/format.ts';
import {
  buildCatalogFile, buildListFile, catalogFilename, listFilename, listSlug, mergeImportedItems, mergeImportedList,
  parseSharedCatalogImport, parseSharedListImport,
} from '../src/core/lists.ts';

interface Movie { id: string; tmdb: number; title: string }
const parseItem = (raw: unknown) => {
  const item = raw as { tmdb?: unknown; title?: unknown };
  return typeof item?.tmdb === 'number' && typeof item.title === 'string' ? { tmdb: item.tmdb, title: item.title } : null;
};
const options = { app: 'couch', appName: 'Couch', listType: 'watchlist', parseItem };
const now = new Date(2026, 11, 23, 23, 30);
const file = buildListFile({ app: 'couch', listType: 'watchlist', name: ' Date  night ', items: [{ tmdb: 1, title: 'One', rating: 5 }], now });
const text = JSON.stringify(file);
const WRONG = 'This file isn’t a list for Couch.';
const UNREADABLE = 'File couldn’t be read.';
const error = (t: string, extra = {}) => {
  const result = parseSharedListImport(t, { ...options, ...extra });
  return result.ok ? null : result.error;
};

test('export shape and round trip, rebuilt by parseItem', () => {
  assert.deepEqual(Object.keys(file), ['kind', 'version', 'app', 'listType', 'list', 'exportedAt']);
  assert.equal(file.kind, 'hp-list');
  assert.equal(file.list.name, 'Date night');
  assert.deepEqual(parseSharedListImport(text, options), { ok: true, list: { name: 'Date night', items: [{ tmdb: 1, title: 'One' }] } });
});

test('file names are date-only, local, and slugged', () => {
  assert.equal(listFilename('couch', 'Date night!', now), 'hp-couch-list-date-night-2026-12-23.json');
  assert.equal(catalogFilename('shed', 'saved-foods', now), 'hp-shed-saved-foods-2026-12-23.json');
  assert.equal(listSlug('  Crème  brûlée / 2 '), 'creme-brulee-2');
  assert.equal(listSlug('!!!'), 'list');
  assert.equal(listSlug('a'.repeat(39) + ' b'), 'a'.repeat(39));
});

test('wrong app, wrong list type, catalog files, and full backups are refused', () => {
  assert.equal(error(text, { app: 'loft' }), WRONG);
  assert.equal(error(text, { listType: 'readlist' }), WRONG);
  assert.equal(error(JSON.stringify(buildCatalogFile({ app: 'couch', listType: 'watchlist', items: [] }))), WRONG);
  assert.equal(error(JSON.stringify(buildBackup('couch', 1, { watchlist: [] }))), WRONG);
});

test('broken, unsafe, oversized, or newer files are refused', () => {
  assert.equal(error('{'), UNREADABLE);
  assert.equal(error('[]'), UNREADABLE);
  assert.equal(error(' '.repeat(MAX_IMPORT_BYTES + 1)), UNREADABLE);
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    assert.equal(error(text.replace('"tmdb":1', `"${key}":{},"tmdb":1`)), UNREADABLE, key);
  }
  assert.equal(error(JSON.stringify({ ...file, version: 2 })), UNREADABLE);
  assert.equal(error(JSON.stringify({ ...file, list: { name: ' ', items: [] } })), UNREADABLE);
  assert.equal(error(JSON.stringify({ ...file, list: { name: 'A', items: 'x' } })), UNREADABLE);
  assert.equal(error(JSON.stringify({ ...file, list: { name: 'A', items: [{}] } })), UNREADABLE, 'nothing usable');
  assert.equal(error(text, { categories: ['lunch'] }), UNREADABLE);
});

test('a catalog file is its own kind', () => {
  const catalog = JSON.stringify(buildCatalogFile({ app: 'couch', listType: 'watchlist', items: [{ tmdb: 2, title: 'Two' }] }));
  assert.deepEqual(parseSharedCatalogImport(catalog, options), { ok: true, items: [{ tmdb: 2, title: 'Two' }] });
  assert.deepEqual(parseSharedCatalogImport(text, options), { ok: false, error: 'This file isn’t for Couch.' });
});

const items: Movie[] = [{ id: 'm1', tmdb: 1, title: 'Mine' }];
const merge = {
  items,
  imported: [{ tmdb: 1, title: 'Theirs' }, { tmdb: 2, title: 'Two' }, { tmdb: 2, title: 'Two again' }],
  getId: (m: Movie) => m.id,
  getKey: (m: Movie) => String(m.tmdb),
  getImportKey: (m: { tmdb: number }) => String(m.tmdb),
  createItem: (m: { tmdb: number; title: string }, id: string): Movie => ({ id, ...m }),
};

test('merge adds only missing items and keeps the ones you have', () => {
  const result = mergeImportedItems(merge);
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0], items[0], 'existing item untouched');
  assert.equal(result.added.length, 1);
  assert.deepEqual(result.itemIds, ['m1', result.added[0].id]);
});

test('list import builds one list and leaves the others alone', () => {
  const other = { id: 'o', name: 'Other', itemIds: ['m1'] };
  const first = mergeImportedList({ ...merge, lists: [other], name: 'Date night' });
  assert.equal(first.lists[0], other);
  assert.equal(first.lists[1].name, 'Date night');
  assert.equal(first.lists[1].itemIds.length, 2);
  const again = mergeImportedList({ ...merge, items: first.items, lists: first.lists, name: ' date NIGHT ' });
  assert.deepEqual(again.lists, first.lists, 'importing the same file twice changes nothing');
  assert.equal(again.added.length, 0);
  assert.equal(again.listId, first.listId);
});
