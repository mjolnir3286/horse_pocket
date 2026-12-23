import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DATA_VERSION, buildCouchData, readCouchData } from './backup.ts';
// The shared backup reader, by path: the package entry also loads React, which these Node tests don't need.
import { buildBackup, readBackup } from '../../../../packages/shared/published/0.31.0/src/core/backup/format.ts';
import { decryptBackup, encryptBackup } from '../../../../packages/shared/published/0.31.0/src/core/backup/crypto.ts';

/** The real import path: the shared reader's checks, then Couch's rebuild from known fields. */
function parseCouchBackup(text: string): ReturnType<typeof readCouchData> {
  const read = readBackup(text, 'couch', 'Couch');
  if (!read.ok) return { ok: false, error: read.message };
  return readCouchData(read.data);
}
import { sanitizeWatched } from './watched.ts';
import { safeHttpUrl } from '../../../../packages/shared/published/0.31.0/src/core/url.ts';

/** A backup file in the shared format, as Download backup writes it. */
function file(data: unknown): string {
  return JSON.stringify(buildBackup('couch', DATA_VERSION, data, new Date('2026-11-25T00:00:00.000Z')));
}

function backup(follows: unknown[], watched: unknown = {}) {
  return file({
    watchlist: { follows, followedLeadNames: [], alerts: [], lastCheckedAt: null },
    watched,
    settings: { welcomeDismissed: true, discoverTypeFilter: 'all', hideWatched: false, myServices: [] },
    filters: { watchlistOnly: false, upcomingPlatforms: [], upcomingSort: 'date-soonest' },
  });
}

const follow = (extra: Record<string, unknown> = {}) => ({
  key: 'tv-1',
  mediaType: 'tv',
  tmdbId: 1,
  tvmazeId: 2,
  title: 'Show',
  year: '2020',
  posterPath: null,
  followedAt: '2026-01-01T00:00:00.000Z',
  lastNotifiedEpisodeId: null,
  lastNotifiedAirstamp: null,
  ...extra,
});

test('safeHttpUrl allows only http(s)', () => {
  assert.equal(safeHttpUrl('https://www.tvmaze.com/shows/1'), 'https://www.tvmaze.com/shows/1');
  assert.equal(safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpUrl('data:text/html,hi'), null);
  assert.equal(safeHttpUrl('/relative'), null);
  assert.equal(safeHttpUrl(42), null);
});

test('import drops a lastStatus with a javascript: link and unknown fields', () => {
  const res = parseCouchBackup(
    backup([follow({ evil: 'x', lastStatus: { checkedAt: 'now', network: null, showStatus: 'Running', tvmazeUrl: 'javascript:alert(1)', previous: null, next: null } })])
  );
  assert.ok(res.ok);
  if (!res.ok) return;
  const f = res.data.watchlist.follows[0];
  assert.equal(f.lastStatus, undefined);
  assert.equal((f as unknown as Record<string, unknown>).evil, undefined);
});

test('import keeps a valid https lastStatus', () => {
  const res = parseCouchBackup(
    backup([follow({ lastStatus: { checkedAt: 'now', network: 'HBO', showStatus: 'Running', tvmazeUrl: 'https://www.tvmaze.com/shows/2', previous: null, next: null } })])
  );
  assert.ok(res.ok);
  if (res.ok) assert.equal(res.data.watchlist.follows[0].lastStatus?.tvmazeUrl, 'https://www.tvmaze.com/shows/2');
});

test('sanitizeWatched rejects __proto__, constructor, prototype keys', () => {
  const raw = JSON.parse(
    '{"__proto__":{"mediaType":"tv","title":"x","polluted":true},"constructor":{"mediaType":"tv","title":"y"},"prototype":{"mediaType":"tv","title":"z"},"tv-1":{"mediaType":"tv","title":"ok"}}'
  );
  const out = sanitizeWatched(raw);
  assert.deepEqual(Object.keys(out), ['tv-1']);
  assert.equal(Object.getPrototypeOf(out), Object.prototype);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal((out as unknown as Record<string, unknown>).polluted, undefined);
});

test('import rejects a follow keyed __proto__', () => {
  assert.equal(parseCouchBackup(backup([follow({ key: '__proto__' })])).ok, false);
});

test('import defaults watchlistSort and watchlistType for older backups without them', () => {
  const res = parseCouchBackup(backup([follow()]));
  assert.ok(res.ok);
  if (!res.ok) return;
  assert.equal(res.data.filters.watchlistSort, 'recent');
  assert.equal(res.data.filters.watchlistType, 'all');
  assert.equal(res.data.watchlist.follows[0].releaseDate, undefined);
});

test('import keeps valid watchlistSort, watchlistType, and ISO releaseDate, and drops invalid ones', () => {
  const raw = file({
    watchlist: {
      follows: [
        follow({ key: 'tv-1', releaseDate: '2024-05-12' }),
        follow({ key: 'tv-2', releaseDate: 'javascript:alert(1)' }),
        follow({ key: 'tv-3', releaseDate: '2024' }),
      ],
      followedLeadNames: [],
      alerts: [],
      lastCheckedAt: null,
    },
    watched: {},
    settings: { welcomeDismissed: true, discoverTypeFilter: 'all', hideWatched: false, myServices: [] },
    filters: {
      watchlistOnly: false,
      upcomingPlatforms: [],
      upcomingSort: 'date-soonest',
      watchlistSort: 'release-newest',
      watchlistType: 'movie',
    },
  });

  const res = parseCouchBackup(raw);
  assert.ok(res.ok);
  if (!res.ok) return;
  assert.equal(res.data.filters.watchlistSort, 'release-newest');
  assert.equal(res.data.filters.watchlistType, 'movie');
  assert.equal(res.data.watchlist.follows[0].releaseDate, '2024-05-12');
  assert.equal(res.data.watchlist.follows[1].releaseDate, undefined);
  assert.equal(res.data.watchlist.follows[2].releaseDate, undefined);
});

test('import falls back when watchlistSort or watchlistType is unknown', () => {
  const raw = file({
    watchlist: { follows: [follow()], followedLeadNames: [], alerts: [], lastCheckedAt: null },
    watched: {},
    settings: { welcomeDismissed: true, discoverTypeFilter: 'all', hideWatched: false, myServices: [] },
    filters: {
      watchlistOnly: false,
      upcomingPlatforms: [],
      upcomingSort: 'date-soonest',
      watchlistSort: 'bogus',
      watchlistType: 'books',
    },
  });

  const res = parseCouchBackup(raw);
  assert.ok(res.ok);
  if (!res.ok) return;
  assert.equal(res.data.filters.watchlistSort, 'recent');
  assert.equal(res.data.filters.watchlistType, 'all');
});

test('a backup in the shared format round-trips', () => {
  const first = parseCouchBackup(backup([follow()], { 'tv-1': { mediaType: 'tv', title: 'Show' } }));
  assert.ok(first.ok);
  if (!first.ok) return;
  const text = file(first.data);
  assert.equal(JSON.parse(text).format, 'horse-pocket-backup');
  const res = parseCouchBackup(text);
  assert.ok(res.ok);
  if (res.ok) assert.deepEqual(res.data, first.data);
});

test('import refuses another app’s backup and a file with no Couch section', () => {
  assert.equal(parseCouchBackup(JSON.stringify({ app: 'shed', version: 1, exportedAt: '', profile: {} })).ok, false);
  assert.equal(parseCouchBackup(JSON.stringify(buildBackup('wad', 1, {}))).ok, false);
});

test('import refuses unsafe keys at any depth', () => {
  const nested = backup([follow()]).replace('"watched":{}', '"watched":{"tv-1":{"constructor":{"x":1}}}');
  assert.equal(parseCouchBackup(nested).ok, false);
  const data = JSON.parse('{"watchlist":{"follows":[],"followedLeadNames":[],"alerts":[],"lastCheckedAt":null,"__proto__":{}},"watched":{},"settings":{"welcomeDismissed":true},"filters":{"watchlistOnly":false,"upcomingPlatforms":[],"upcomingSort":"date-soonest"}}');
  assert.equal(readCouchData(data).ok, false);
});

test('import rejects malformed Couch data', () => {
  assert.equal(readCouchData(null).ok, false);
  assert.equal(readCouchData([]).ok, false);
  assert.equal(readCouchData({ watchlist: {}, settings: {}, filters: {} }).ok, false);
});

test('import needs watchlistOnly; the old upcomingStatus chip alone is refused', () => {
  const text = backup([follow()]).replace('"watchlistOnly":false', '"upcomingStatus":"followed"');
  assert.equal(parseCouchBackup(text).ok, false);
});

test('a password-protected backup asks for the password, then goes through the same Couch checks', async () => {
  const plain = backup([follow()]);
  const protectedFile = await encryptBackup(plain, 'correct horse');
  const first = readBackup(protectedFile, 'couch', 'Couch');
  assert.equal(first.ok, false);
  if (!first.ok) assert.equal(first.reason, 'encrypted');
  const wrong = await decryptBackup(protectedFile, 'nope');
  assert.equal(wrong.ok, false);
  const right = await decryptBackup(protectedFile, 'correct horse');
  assert.equal(right.ok, true);
  if (right.ok) {
    const result = parseCouchBackup(right.text);
    assert.equal(result.ok, true);
  }
});

test('alert state stays out of backups: exports carry no alerts, and older backups\' alert fields are ignored (#330)', () => {
  const data = buildCouchData({
    follows: [],
    lists: [],
    followedLeadNames: [],
    lastCheckedAt: null,
    watched: {},
    welcomeDismissed: true,
    discoverTypeFilter: 'all',
    hideWatched: false,
    myServices: [],
  });
  const text = JSON.stringify(data);
  assert.doesNotMatch(text, /"alerts"|alertsRange|deletedAlertIds/);
  const old = readCouchData({
    watchlist: {
      follows: [],
      followedLeadNames: [],
      alerts: [{ id: 'ep-1', followKey: 'tv-1', showTitle: 'Show', season: 1, episode: 1, episodeTitle: '', airdate: null, network: null, detectedAt: '2026-12-01T00:00:00.000Z' }],
      lastCheckedAt: null,
    },
    watched: {},
    settings: { welcomeDismissed: true, discoverTypeFilter: 'all', hideWatched: false, myServices: [], alertsRange: 'off', deletedAlertIds: ['ep-1'] },
    filters: { watchlistOnly: false, upcomingPlatforms: [], upcomingSort: 'date-soonest' },
  });
  assert.equal(old.ok, true);
  if (old.ok) assert.doesNotMatch(JSON.stringify(old.data), /"alerts"|alertsRange|deletedAlertIds/);
  const missing = readCouchData({ watchlist: { follows: [], followedLeadNames: [], lastCheckedAt: null }, watched: {}, settings: { welcomeDismissed: true, discoverTypeFilter: 'all', hideWatched: false, myServices: [] }, filters: { watchlistOnly: false, upcomingPlatforms: [], upcomingSort: 'date-soonest' } });
  assert.equal(missing.ok, true);
});
