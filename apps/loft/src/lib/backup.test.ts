/**
 * Backup import end to end: the shared reader (format, unsafe keys) from the pinned shared snapshot,
 * then Loft's own rebuild from known fields. The 50 MB cap is enforced by the shared file reader
 * before parsing; this checks Loft uses the same limit.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBackup, readBackup } from '../../../../packages/shared/published/0.31.3/src/core/backup/format.ts';
import { MAX_IMPORT_BYTES } from '../../../../packages/shared/published/0.31.3/src/core/backup/safety.ts';
import { DATA_VERSION, backupVersionError, cleanLibrary, } from './books.ts';
import { readLoftBackup } from './lists.ts';
import { sanitizeView } from './views.ts';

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
  finished: true,
  rating: 5,
  notes: 'Spice',
  addedAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  readAt: '2026-11-02T00:00:00.000Z',
};

test('Loft refuses backups older than data version 2 or newer than it knows', () => {
  const file = JSON.stringify(buildBackup('loft', 1, { library: [], follows: [], view: {} }));
  const r = readBackup(file, 'loft', 'Loft');
  assert.equal(r.ok, true, 'the shared reader accepts it');
  if (!r.ok) return;
  assert.match(backupVersionError(r.dataVersion, 'Loft') ?? '', /no longer reads/);
  assert.equal(backupVersionError(DATA_VERSION, 'Loft'), null);
  assert.match(backupVersionError(DATA_VERSION + 1, 'Loft') ?? '', /newer Loft/);
});

test('a version 2 Loft backup round-trips through the shared format', () => {
  const library = cleanLibrary([dune]);
  const file = JSON.stringify(buildBackup('loft', DATA_VERSION, { library, follows: [], view: { readlist: { sort: 'title', filter: 'rated' }, hideFinished: true } }));
  const r = readBackup(file, 'loft', 'Loft');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.dataVersion, DATA_VERSION);
  const data = readLoftBackup(r.data);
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

test('another app’s backup is refused', () => {
  const shed = readBackup(JSON.stringify(buildBackup('shed', 1, {})), 'loft', 'Loft');
  assert.equal(shed.ok, false);
});

test('imported records are rebuilt from known fields; injected URLs and fields are dropped', () => {
  const data = readLoftBackup({
    library: [{ ...dune, coverUrl: 'javascript:alert(1)', link: 'https://evil.example', key: '/works/OL893414W' }, { ...dune, key: 'javascript:alert(1)' }],
    follows: [{ key: 'OL1A', name: '<img src=x onerror=alert(1)>', extra: 1 }],
  });
  assert.ok(data);
  assert.equal(data.library.length, 1);
  assert.equal('coverUrl' in data.library[0], false);
  assert.equal('link' in data.library[0], false);
  assert.equal('extra' in data.follows[0], false, 'names are kept as plain text and rendered by React, never as HTML');
});

test('the import size cap is 50 MB', () => {
  assert.equal(MAX_IMPORT_BYTES, 50 * 1024 * 1024);
});

test('alert state stays out of Loft backups, and importing a backup leaves device alert state alone (#331)', () => {
  const store = new Map<string, string>([
    ['loft_alerts_v1', JSON.stringify([{ id: '/works/OL1W' }])],
    ['loft_alerts_range_v1', JSON.stringify('off')],
    ['loft_deleted_alerts_v1', JSON.stringify(['/works/OL2W'])],
  ]);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  const before = [...store.entries()];
  // What App's exportData writes.
  const library = cleanLibrary([dune]);
  const exported = { library, follows: [], view: { hideFinished: true } };
  const text = JSON.stringify(buildBackup('loft', DATA_VERSION, exported));
  assert.doesNotMatch(text, /alert/i);

  // A backup that carries alert fields anyway: the rebuild drops them, and nothing writes alert keys.
  const withAlerts = JSON.stringify(
    buildBackup('loft', DATA_VERSION, { ...exported, alerts: [{ id: '/works/OL3W' }], alertsRange: '1y', deletedAlertIds: [] }),
  );
  const r = readBackup(withAlerts, 'loft', 'Loft');
  assert.equal(r.ok, true);
  if (!r.ok) return;
  const data = readLoftBackup(r.data);
  assert.ok(data);
  assert.deepEqual(Object.keys(data).sort(), ['follows', 'library', 'lists', 'view']);
  assert.deepEqual([...store.entries()], before);
});
