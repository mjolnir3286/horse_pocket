import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countFollowedReleases, loftBadges } from './tabBadges.ts';

const w = (key: string, year: number | null) => ({ key, year });

test('followed releases count distinct works from last year onward', () => {
  const works = [w('/works/OL1W', 2026), w('/works/OL2W', 2025), w('/works/OL3W', 2024), w('/works/OL4W', null), w('/works/OL1W', 2026)];
  assert.equal(countFollowedReleases(works, 2026), 2);
});

test('a work from next year counts', () => {
  assert.equal(countFollowedReleases([w('/works/OL9W', 2027)], 2026), 1);
});

test('Readlist and Authors badges count saved books and followed authors', () => {
  assert.deepEqual(loftBadges({ libraryCount: 7, followCount: 3, followedWorks: [], thisYear: 2026 }), { upcoming: 0, readlist: 7, authors: 3 });
});

test('the Upcoming badge is unset until the followed works have loaded', () => {
  assert.equal(loftBadges({ libraryCount: 0, followCount: 0, followedWorks: null, thisYear: 2026 }).upcoming, undefined);
});
