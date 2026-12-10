import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
// By path: the package entry also loads React, which these Node tests don't need.
import { ACHIEVEMENTS_STORE, createAchievements, type AchievementsDatabase } from '../../../../packages/shared/published/0.15.0/src/core/achievements.ts';
import { ACH, COUCH_ACHIEVEMENTS, SCREEN_LEGEND_COUNT, achievementsForWatchedMark, countWatchedTitles } from './achievements.ts';
import { readCouchData } from '../services/backup.ts';
import type { WatchedEntry, WatchedStore } from '../services/watched.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const app = read('../App.tsx');

function entry(n: number, allAiredAt: string | null, mediaType: 'movie' | 'tv' = 'movie'): WatchedEntry {
  return { key: `k${n}`, mediaType, tmdbId: n, tvmazeId: null, title: `T${n}`, year: null, posterPath: null, allAiredAt, episodes: {}, updatedAt: '2026-01-01T00:00:00.000Z' };
}
function storeOf(count: number): WatchedStore {
  return Object.fromEntries(Array.from({ length: count }, (_, i) => [`k${i}`, entry(i, '2026-01-01T00:00:00.000Z')]));
}

/** An in-memory stand-in for the parts of AppDatabase the engine uses. */
function fakeDb() {
  const stores = new Map<string, Map<string, unknown>>();
  const meta = new Map<string, unknown>();
  const db: AchievementsDatabase = {
    async loadCollection<T>(store: string) {
      return [...(stores.get(store)?.values() ?? [])] as T[];
    },
    async saveCollection<T>(store: string, items: readonly T[], getId: (item: T) => string) {
      stores.set(store, new Map(items.map((i) => [getId(i), structuredClone(i)])));
      return true;
    },
    async readMeta(key: string) {
      return meta.get(key);
    },
    async writeMeta(key: string, value: unknown) {
      meta.set(key, value);
      return true;
    },
  };
  return { db, stores };
}

test('the list has the ten approved achievements, with unique ids and a name and hint each', () => {
  assert.equal(COUCH_ACHIEVEMENTS.length, 10);
  assert.deepEqual(
    COUCH_ACHIEVEMENTS.map((a) => a.name),
    ['First Discovery', 'Watchlisted', 'Movie Night', 'Episode One', 'Next Up', 'Binge Ready', 'Tuned In', 'Never Miss It', 'Similar Vibes', 'Screen Legend'],
  );
  assert.equal(new Set(COUCH_ACHIEVEMENTS.map((a) => a.id)).size, 10);
  for (const a of COUCH_ACHIEVEMENTS) assert.ok(a.name && a.hint, a.id);
  assert.deepEqual([...COUCH_ACHIEVEMENTS.map((a) => a.id)].sort(), Object.values(ACH).sort());
});

test('marking a movie watched earns Movie Night, and a show earns Binge Ready', () => {
  assert.deepEqual(achievementsForWatchedMark('movie', storeOf(1)), [ACH.movieNight]);
  assert.deepEqual(achievementsForWatchedMark('tv', storeOf(1)), [ACH.bingeReady]);
});

test('Screen Legend comes with the 25th watched title, and episode-only checks do not count', () => {
  assert.equal(SCREEN_LEGEND_COUNT, 25);
  assert.deepEqual(achievementsForWatchedMark('movie', storeOf(24)), [ACH.movieNight]);
  assert.deepEqual(achievementsForWatchedMark('movie', storeOf(25)), [ACH.movieNight, ACH.screenLegend]);
  const withEpisodeOnly = { ...storeOf(24), extra: { ...entry(99, null, 'tv'), episodes: { '1': true } } };
  assert.equal(countWatchedTitles(withEpisodeOnly), 24);
  assert.deepEqual(achievementsForWatchedMark('tv', withEpisodeOnly), [ACH.bingeReady]);
});

test('every achievement is earned at its call site', () => {
  for (const id of [ACH.firstDiscovery, ACH.watchlisted, ACH.nextUp, ACH.tunedIn, ACH.neverMissIt, ACH.episodeOne, ACH.similarVibes]) {
    const key = Object.entries(ACH).find(([, v]) => v === id)?.[0];
    assert.match(app, new RegExp(`earn\\(ACH\\.${key}\\)`), id);
  }
  assert.match(app, /achievementsForWatchedMark\(ref\.mediaType, setTitleWatched\(watched, ref, true\)\)/);
  // Watchlisted: a title, a followed lead, and a TVmaze follow.
  assert.equal(app.match(/earn\(ACH\.watchlisted\)/g)?.length, 3);
  // The watched mark earns only when newly marked, not when unmarking.
  assert.ok(app.indexOf('if (wasWatched) {') < app.indexOf('achievementsForWatchedMark('));
  // Alerts only when granted; services only when checked.
  assert.match(app, /if \(result === 'granted'\) \{\s*earn\(ACH\.neverMissIt\)/);
  assert.match(app, /if \(checked\) earn\(ACH\.tunedIn\)/);
  // Next Up only when the suggestion was not already followed.
  assert.match(app, /if \(!isTmdbFollowed\(t\)\) earn\(ACH\.nextUp\)/);
});

test('Episode One is for one episode checkbox, and Similar Vibes for opening the list', () => {
  const episodes = read('../components/EpisodesSection.tsx');
  assert.match(episodes, /onSetEpisodes\(\[ep\], e\.target\.checked\);\s*if \(e\.target\.checked\) onEpisodeChecked\?\.\(\);/);
  assert.equal(episodes.match(/onEpisodeChecked\?\.\(\)/g)?.length, 1, 'the season mark-all button does not earn it');
  const similar = read('../components/MoreLikeThis.tsx');
  assert.match(similar, /if \(next\) onOpened\?\.\(\);/);
});

test('earning saves to the achievements store once, and a repeat does nothing', async () => {
  const { db, stores } = fakeDb();
  const a = createAchievements({ database: db, list: COUCH_ACHIEVEMENTS, now: () => new Date('2026-12-10T12:00:00.000Z') });
  await a.load();
  for (const def of COUCH_ACHIEVEMENTS) a.earn(def.id);
  a.earn(ACH.tunedIn);
  a.earn('not-in-the-list');
  assert.equal(Object.keys(a.getState().earned).length, 10);
  await Promise.resolve();
  assert.equal(stores.get(ACHIEVEMENTS_STORE)?.size, 10);
});

test('achievements stay out of backups: the export has no achievements and an import ignores them', () => {
  assert.ok(!/achievement/i.test(app.slice(app.indexOf('exportData: () =>'), app.indexOf('prepareImport:'))));
  const parsed = readCouchData({
    watchlist: { follows: [], followedLeadNames: [], alerts: [], lastCheckedAt: null },
    watched: {},
    settings: { welcomeDismissed: true, discoverTypeFilter: 'all', hideWatched: false, myServices: [] },
    filters: { watchlistOnly: false, upcomingPlatforms: [], upcomingSort: 'date-soonest' },
    achievements: [{ id: ACH.tunedIn, earnedAt: '2026-12-10T12:00:00.000Z' }],
  });
  assert.equal(parsed.ok, true);
  if (parsed.ok) assert.ok(!JSON.stringify(parsed).includes('achievements'));
});
