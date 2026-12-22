import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LoftAlert } from './alerts.ts';
import type { FollowedAuthor, LibraryItem } from './books.ts';
import {
  captureFollowedAuthor,
  captureReadlistBook,
  captureRemovedAlerts,
  forgetRemovedAlertIds,
  restoreFollowedAuthor,
  restoreReadlistBook,
  restoreRemovedAlerts,
} from './undo.ts';

const item = (key: string, rating: number | null = null, notes = ''): LibraryItem => ({
  key,
  title: key,
  authors: [],
  year: null,
  coverId: null,
  editionKey: null,
  isbn: null,
  formats: [],
  subjects: [],
  finished: rating !== null,
  rating,
  notes,
  addedAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  readAt: null,
});

test('Undo puts a removed Readlist book back where it was, with its rating and notes', () => {
  const library = [item('a'), item('b', 4, 'Great'), item('c')];
  const removed = captureReadlistBook(library, 'b')!;
  const restored = restoreReadlistBook([library[0], library[2]], removed);
  assert.deepEqual(restored, library);
  assert.equal(restored[1].rating, 4);
  assert.equal(restored[1].notes, 'Great');
  assert.deepEqual(restoreReadlistBook(library, removed), library);
  assert.equal(captureReadlistBook(library, 'nope'), null);
});

test('Undo puts an unfollowed author back where they were', () => {
  const author = (key: string): FollowedAuthor => ({ key, name: key, followedAt: '2026-12-01T00:00:00.000Z', seenLatestKey: null });
  const follows = [author('x'), author('y'), author('z')];
  const removed = captureFollowedAuthor(follows, 'z')!;
  assert.deepEqual(restoreFollowedAuthor([follows[0], follows[1]], removed), follows);
});

test('Undo puts deleted alerts back and lets checks list them again', () => {
  const alert = (id: string, read: boolean): LoftAlert => ({
    id,
    book: { key: id, title: id, authors: [], year: null, coverId: null, editionKey: null, isbn: null, formats: [], subjects: [] },
    modifiedAt: 0,
    read,
  });
  const alerts = [alert('1', true), alert('2', false), alert('3', true)];
  const one = captureRemovedAlerts(alerts, new Set(['2']));
  assert.deepEqual(restoreRemovedAlerts([alerts[0], alerts[2]], one), alerts);
  assert.deepEqual(forgetRemovedAlertIds(['2', '9'], one), ['9']);
  const read = captureRemovedAlerts(alerts, new Set(['1', '3']));
  assert.deepEqual(restoreRemovedAlerts([alerts[1]], read), alerts);
  assert.deepEqual(forgetRemovedAlertIds(['1', '3'], read), []);
});
