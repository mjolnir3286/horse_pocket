import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tmdbCast, tvmazeCast } from './cast.ts';

test('TMDB credits become cast in billing order, with w185 photos and null when missing', () => {
  const list = tmdbCast({
    credits: {
      cast: [
        { name: 'Second', character: 'B', profile_path: '/b.jpg', order: 1 },
        { name: 'First', character: 'A', profile_path: '/a.jpg', order: 0 },
        { name: 'No photo', character: '', profile_path: null, order: 2 },
      ],
    },
  });
  assert.deepEqual(list.map((c) => c.name), ['First', 'Second', 'No photo']);
  assert.equal(list[0].photo, 'https://image.tmdb.org/t/p/w185/a.jpg');
  assert.equal(list[2].photo, null);
  assert.deepEqual(tmdbCast({}), []);
});

test('TVmaze cast keeps list order and uses the medium portrait', () => {
  const list = tvmazeCast([
    { person: { name: 'Mike Vogel', image: { medium: 'https://static.tvmaze.com/uploads/images/medium_portrait/0/1815.jpg' } }, character: { name: 'Dale' } },
    { person: { name: 'Someone', image: null }, character: {} },
  ]);
  assert.deepEqual(list, [
    { name: 'Mike Vogel', character: 'Dale', photo: 'https://static.tvmaze.com/uploads/images/medium_portrait/0/1815.jpg' },
    { name: 'Someone', character: '', photo: null },
  ]);
  assert.deepEqual(tvmazeCast(null), []);
});
