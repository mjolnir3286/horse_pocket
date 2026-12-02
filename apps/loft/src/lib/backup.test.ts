/**
 * Backup import end to end: the shared reader (format, unsafe keys) from the pinned 0.4.0 snapshot,
 * then Loft's own rebuild from known fields. The 5 MB cap is enforced by the shared file reader
 * before parsing; this checks Loft uses the same limit.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBackup, readBackup } from '../../../../packages/shared/published/0.4.0/src/core/backup/format.ts';
import { MAX_IMPORT_BYTES } from '../../../../packages/shared/published/0.4.0/src/core/backup/safety.ts';
import { DATA_VERSION, cleanLibrary, importSummary, readLoftData } from './books.ts';
import { sanitizeView } from './views.ts';

/** A version 1 (Loft 0.2) Readlist item, on the Read shelf. */
const dune = {
  key: '/works/OL893414W',
  title: 'Dune',
  authors: [{ key: 'OL79034A', name: 'Frank Herbert' }],
  year: 1965,
  coverId: 11481354,
  editionKey: null,
  isbn: null,
  formats: [],
  subjects: [],
  series: null,
  shelf: 'read',
  rating: 5,
  notes: 'Spice',
  addedAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  shelfChangedAt: '2026-11-02T00:00:00.000Z',
  readAt: '2026-11-02T00:00:00.000Z',
};

test('a version 1 Loft backup imports and migrates: Read becomes Readlist plus Finished, keeping readAt', () => {
  const file = JSON.stringify(
    buildBackup('loft', 1, {
      library: [dune, { ...dune, key: '/works/OL2W', title: 'Dune Messiah', shelf: 'toRead', rating: null, notes: '', readAt: null }],
      follows: [{ key: 'OL79034A', name: 'Frank Herbert', followedAt: '2026-11-01T00:00:00.000Z', seenLatestKey: null }],
      view: { readlist: { sort: 'recentlyRead', shelf: 'read' } },
    })
  );
  const r = readBackup(file, 'loft', 'Loft');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.ok(r.dataVersion <= DATA_VERSION, 'older backups are accepted');
  const data = readLoftData(r.data);
  assert.ok(data);
  const { shelf: _shelf, shelfChangedAt: _changed, ...rest } = dune;
  assert.deepEqual(data.library[0], { ...rest, finished: true });
  assert.equal(data.library[1].finished, false);
  assert.equal(data.library[1].readAt, null);
  assert.equal(data.follows.length, 1);
  const view = sanitizeView(data.view);
  assert.equal(view.readlist.sort, 'recentlyFinished');
  assert.equal(view.hideFinished, false, 'someone who was looking at the Read shelf keeps seeing finished books');
  assert.match(importSummary(data, r.exportedAt), /2 books \(1 finished\) and 1 followed author/);
});

test('a version 2 Loft backup round-trips through the shared format', () => {
  const library = cleanLibrary([dune]);
  const file = JSON.stringify(buildBackup('loft', DATA_VERSION, { library, follows: [], view: { readlist: { sort: 'title', filter: 'rated' }, hideFinished: true } }));
  const r = readBackup(file, 'loft', 'Loft');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.dataVersion, DATA_VERSION);
  const data = readLoftData(r.data);
  assert.deepEqual(data?.library, library);
  const view = sanitizeView(data?.view);
  assert.deepEqual(view.readlist, { sort: 'title', filter: 'rated' });
  assert.equal(view.hideFinished, true);
});

test('unsafe keys are refused before Loft sees the data', () => {
  const evil = '{"format":"horse-pocket-backup","version":1,"exportedAt":"x","apps":{"loft":{"version":1,"data":{"library":[{"__proto__":{"polluted":true}}]}}}}';
  const r = readBackup(evil, 'loft', 'Loft');
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.reason, 'unsafe');
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('another app’s backup and the older per-app file are handled', () => {
  const shed = readBackup(JSON.stringify(buildBackup('shed', 1, {})), 'loft', 'Loft');
  assert.equal(shed.ok, false);
  const legacy = readBackup(JSON.stringify({ app: 'loft', version: 1, exportedAt: '2026-11-30T00:00:00Z', library: [dune], follows: [], settings: {} }), 'loft', 'Loft');
  assert.equal(legacy.ok, true);
  if (legacy.ok) assert.equal(readLoftData(legacy.data)?.library.length, 1);
});

test('imported records are rebuilt from known fields; injected URLs and fields are dropped', () => {
  const data = readLoftData({
    library: [{ ...dune, coverUrl: 'javascript:alert(1)', link: 'https://evil.example', key: '/works/OL893414W' }, { ...dune, key: 'javascript:alert(1)' }],
    follows: [{ key: 'OL1A', name: '<img src=x onerror=alert(1)>', extra: 1 }],
  });
  assert.ok(data);
  assert.equal(data.library.length, 1);
  assert.equal('coverUrl' in data.library[0], false);
  assert.equal('link' in data.library[0], false);
  assert.equal('extra' in data.follows[0], false, 'names are kept as plain text and rendered by React, never as HTML');
});

test('the import size cap is 5 MB', () => {
  assert.equal(MAX_IMPORT_BYTES, 5 * 1024 * 1024);
});
