import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FollowedTitle } from '../services/follows.ts';
import type { NewEpisodeAlert } from '../types/streaming.ts';
import {
  captureRemovedAlerts,
  captureRemovedFollows,
  forgetRemovedAlertIds,
  restoreRemovedAlerts,
  restoreWatchlistFollows,
  restoreWatchlistLeadNames,
} from './undo.ts';

const follow = (key: string, title = key): FollowedTitle => ({
  key,
  mediaType: 'tv',
  tmdbId: null,
  tvmazeId: null,
  title,
  year: null,
  posterPath: null,
  followedAt: '2026-12-01T00:00:00.000Z',
  lastNotifiedEpisodeId: null,
  lastNotifiedAirstamp: null,
});

test('Undo puts a removed Watchlist item back where it was', () => {
  const follows = [follow('a'), follow('b'), follow('c')];
  const removed = captureRemovedFollows(follows, [], (f) => f.key === 'b');
  const after = follows.filter((f) => f.key !== 'b');
  assert.deepEqual(restoreWatchlistFollows(after, removed), follows);
  assert.deepEqual(restoreWatchlistFollows(follows, removed), follows);
});

test('Undo of an Upcoming lead puts back its follows and lead names', () => {
  const follows = [follow('a'), follow('tvmaze-7', 'Andor'), follow('c')];
  const names = ['Severance', 'Andor'];
  const removed = captureRemovedFollows(follows, names, (f) => f.tvmazeId === 7 || f.title === 'Andor', (n) => n === 'Andor');
  assert.deepEqual(restoreWatchlistFollows([follows[0], follows[2]], removed), follows);
  assert.deepEqual(restoreWatchlistLeadNames(['Severance'], removed), names);
  const onlyName = captureRemovedFollows(follows, names, () => false, (n) => n === 'Severance');
  assert.deepEqual(restoreWatchlistLeadNames(['Andor'], onlyName), names);
});

test('Undo puts deleted alerts back and lets checks list them again', () => {
  const alert = (id: string, read: boolean): NewEpisodeAlert => ({ id, followKey: 'a', showTitle: 'A', season: 1, episode: 1, episodeTitle: '', airdate: '2026-12-01', network: null, detectedAt: '2026-12-01T00:00:00.000Z', read });
  const alerts = [alert('1', true), alert('2', false), alert('3', true)];
  const one = captureRemovedAlerts(alerts, new Set(['2']));
  assert.deepEqual(restoreRemovedAlerts([alerts[0], alerts[2]], one), alerts);
  assert.deepEqual(forgetRemovedAlertIds(['2', '9'], one), ['9']);
  const read = captureRemovedAlerts(alerts, new Set(['1', '3']));
  assert.deepEqual(restoreRemovedAlerts([alerts[1]], read), alerts);
  assert.deepEqual(forgetRemovedAlertIds(['1', '3'], read), []);
});
