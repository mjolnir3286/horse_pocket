import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDeletedAlertIds, mergeAlerts } from '../../../../packages/shared/published/0.29.1/src/core/alertsMerge.ts';
import {
  ALERTS_KEY,
  ALERTS_RANGE_KEY,
  DELETED_ALERTS_KEY,
  authorAlertCandidates,
  cleanAlerts,
  readAlerts,
  readAlertsRange,
  readDeletedAlertIds,
  writeAlerts,
  writeAlertsRange,
  writeDeletedAlertIds,
  type LoftAlert,
} from './alerts.ts';
import { cleanBook, followAuthor, setOnReadlist, type Book } from './books.ts';
import { SEARCH_FIELDS, parseDoc } from './openLibrary.ts';

const NOW = new Date('2026-12-17T12:00:00Z');
const DAY = 24 * 60 * 60;
const secsAgo = (days: number) => Math.floor(NOW.getTime() / 1000) - Math.round(days * DAY);

const work = (n: number, authorKey: string, daysAgo: number | null): Book => ({
  key: `/works/OL${n}W`,
  title: `Book ${n}`,
  authors: [{ key: authorKey, name: `Author ${authorKey}` }],
  year: 2020,
  coverId: null,
  editionKey: null,
  isbn: null,
  formats: [],
  subjects: [],
  series: null,
  lastModified: daysAgo === null ? null : secsAgo(daysAgo),
});

const follows = followAuthor(followAuthor([], { key: 'OL1A', name: 'Author OL1A' }), { key: 'OL2A', name: 'Author OL2A' });

test('search results carry last_modified_i (#331)', () => {
  assert.ok(SEARCH_FIELDS.split(',').includes('last_modified_i'));
  assert.equal(parseDoc({ key: '/works/OL1W', title: 'A', last_modified_i: 1796616366 })?.lastModified, 1796616366);
  assert.equal(parseDoc({ key: '/works/OL1W', title: 'A' })?.lastModified, null);
  assert.equal(parseDoc({ key: '/works/OL1W', title: 'A', last_modified_i: '1796616366' })?.lastModified, null);
  assert.equal(cleanBook(work(1, 'OL1A', 1))?.lastModified, undefined, 'saved books drop it');
  const lib = setOnReadlist([], work(1, 'OL1A', 1), true);
  assert.equal('lastModified' in lib[0], false, 'the Readlist does not store it');
});

test('candidates are followed authors\' works changed inside the backward window, newest first', () => {
  const works = [work(1, 'OL1A', 0.5), work(2, 'OL2A', 3), work(3, 'OL1A', 20), work(4, 'OL1A', 200), work(5, 'OL1A', 400), work(6, 'OL9A', 1), work(7, 'OL1A', null)];
  const ids = (range: Parameters<typeof authorAlertCandidates>[2]) => authorAlertCandidates(works, follows, range, NOW).map((a) => a.id);
  assert.deepEqual(ids('1d'), ['/works/OL1W']);
  assert.deepEqual(ids('1w'), ['/works/OL1W', '/works/OL2W']);
  assert.deepEqual(ids('1m'), ['/works/OL1W', '/works/OL2W', '/works/OL3W']);
  assert.deepEqual(ids('1y'), ['/works/OL1W', '/works/OL2W', '/works/OL3W', '/works/OL4W'], 'capped at a year; unfollowed authors and missing timestamps stay out');
  assert.deepEqual(ids('off'), []);
  assert.deepEqual(authorAlertCandidates(works, [], '1y', NOW), []);
  const c = authorAlertCandidates(works, follows, '1d', NOW)[0];
  assert.equal(c.read, false);
  assert.equal('lastModified' in c.book, false);
});

test('refresh merge: deleted alerts stay out, listed alerts keep read state, widening the range adds older works', () => {
  const works = [work(1, 'OL1A', 0.5), work(2, 'OL2A', 3), work(3, 'OL1A', 20), work(4, 'OL1A', 200)];
  let deleted: string[] = [];
  let list: LoftAlert[] = mergeAlerts<LoftAlert>([], authorAlertCandidates(works, follows, '1w', NOW), deleted).alerts;
  assert.deepEqual(list.map((a) => a.id), ['/works/OL1W', '/works/OL2W']);

  // Mark one read, delete the other.
  list = list.map((a) => (a.id === '/works/OL1W' ? { ...a, read: true } : a));
  deleted = addDeletedAlertIds(deleted, ['/works/OL2W']);
  list = list.filter((a) => a.id !== '/works/OL2W');

  let merged = mergeAlerts(list, authorAlertCandidates(works, follows, '1w', NOW), deleted);
  assert.deepEqual(merged.alerts.map((a) => [a.id, a.read]), [['/works/OL1W', true]], 'deleted stays gone; read stays read');
  assert.equal(merged.added.length, 0);

  // Widen to Past year: older works in the wider window come in, the deleted one does not.
  merged = mergeAlerts(merged.alerts, authorAlertCandidates(works, follows, '1y', NOW), deleted);
  assert.deepEqual(merged.alerts.map((a) => [a.id, a.read]), [
    ['/works/OL3W', false],
    ['/works/OL4W', false],
    ['/works/OL1W', true],
  ]);

  // Clear read remembers the cleared IDs.
  deleted = addDeletedAlertIds(deleted, merged.alerts.filter((a) => a.read).map((a) => a.id));
  const kept = merged.alerts.filter((a) => !a.read);
  assert.deepEqual(mergeAlerts(kept, authorAlertCandidates(works, follows, '1y', NOW), deleted).alerts.map((a) => a.id), ['/works/OL3W', '/works/OL4W']);
});

test('saved alerts are rebuilt from known fields', () => {
  const good = { id: '/works/OL1W', book: work(1, 'OL1A', 1), modifiedAt: 5, read: true };
  assert.deepEqual(cleanAlerts([good, { ...good }, { id: 'x', book: work(2, 'OL1A', 1) }, null, 'a']).map((a) => [a.id, a.read]), [['/works/OL1W', true]]);
  assert.deepEqual(cleanAlerts('nope'), []);
});

test('alert state is device-local under loft_ keys, and Reset (which clears loft_ keys) removes it', () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  assert.equal(readAlertsRange(), '1w');
  writeAlertsRange('off');
  assert.equal(readAlertsRange(), 'off');
  writeDeletedAlertIds(['/works/OL2W', '/works/OL2W']);
  assert.deepEqual(readDeletedAlertIds(), ['/works/OL2W']);
  writeAlerts([{ id: '/works/OL1W', book: cleanBook(work(1, 'OL1A', 1))!, modifiedAt: 1, read: false }]);
  assert.equal(readAlerts().length, 1);
  assert.deepEqual([...store.keys()].sort(), [ALERTS_KEY, ALERTS_RANGE_KEY, DELETED_ALERTS_KEY].sort());
  for (const k of store.keys()) assert.ok(k.startsWith('loft_'));
  for (const k of [...store.keys()]) if (k.startsWith('loft_')) store.delete(k);
  assert.deepEqual(readAlerts(), []);
  assert.equal(readAlertsRange(), '1w');
  assert.deepEqual(readDeletedAlertIds(), []);
});
