import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sanitizeData, sanitizePerson } from './data.ts';

const good = {
  id: 'p-1',
  first: ' Sam ',
  last: 'Lee',
  role: 'Roommate',
  tags: ['Friends', 'friends', ' Work ', 5],
  color: 'lavender',
  phones: [{ label: 'Mobile', value: '555-0100' }, { label: 'Pager', value: '1' }, { value: '' }],
  emails: [{ label: 'Home', value: 'sam@example.com' }],
  birthday: '1990-03-04',
  anniversary: 'bad',
  dates: [{ id: 'd1', label: 'Grad', date: '--06-01' }, { id: 'd2', label: 'x', date: 'nope' }],
  cadence: 'monthly',
  lastCheckIn: '2026-12-01',
  links: [],
  notes: [{ id: 'n1', kind: 'gift', text: 'Kayak', at: '2026-12-01T10:00:00.000Z' }, { id: 'n2', text: '   ' }],
  createdAt: '2026-12-01T10:00:00.000Z',
  extra: 'dropped',
};

test('sanitizePerson keeps known fields only and fixes bad values', () => {
  const p = sanitizePerson(good)!;
  assert.equal(p.first, 'Sam');
  assert.deepEqual(p.tags, ['Friends', 'Work']);
  assert.deepEqual(p.phones, [{ label: 'Mobile', value: '555-0100' }, { label: 'Other', value: '1' }]);
  assert.equal(p.anniversary, '');
  assert.deepEqual(p.dates, [{ id: 'd1', label: 'Grad', date: '--06-01' }]);
  assert.equal(p.cadence, 'monthly');
  assert.equal(p.notes.length, 1);
  assert.equal('extra' in p, false);
});

test('sanitizePerson refuses people without an id or any name', () => {
  assert.equal(sanitizePerson({ ...good, id: 'bad id!' }), null);
  assert.equal(sanitizePerson({ ...good, first: '', last: ' ' }), null);
  assert.equal(sanitizePerson('x'), null);
});

test('sanitizeData drops duplicates, repairs links, and refuses non-objects', () => {
  const data = sanitizeData({
    people: [
      { ...good, links: [{ personId: 'p-2', relation: 'Spouse' }, { personId: 'missing', relation: 'Friend' }] },
      { ...good, id: 'p-2', first: 'Jo' },
      { ...good, id: 'p-2', first: 'Dup' },
    ],
    __proto__: { people: [] },
  })!;
  assert.equal(data.people.length, 2);
  assert.deepEqual(data.people[0].links, [{ personId: 'p-2', relation: 'Spouse' }]);
  assert.deepEqual(data.people[1].links, [{ personId: 'p-1', relation: 'Spouse' }]);
  assert.equal(sanitizeData(null), null);
  assert.equal(sanitizeData({ people: 'x' }), null);
});
