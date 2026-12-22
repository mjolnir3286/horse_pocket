import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allTags,
  blankPerson,
  cardPill,
  checkInDue,
  edges,
  fullName,
  initials,
  isValidDate,
  linkPeople,
  matchesQuery,
  matchesTag,
  nextOccurrence,
  normalizeLinks,
  reciprocalOf,
  removePerson,
  restorePerson,
  unlinkPeople,
  upcomingWithin,
  whenText,
  yearsOn,
  type Person,
} from './people.ts';

const NOW = new Date(2026, 11, 21, 9, 0);
const person = (id: string, first: string, last: string, extra: Partial<Person> = {}): Person => ({ ...blankPerson(id, NOW), first, last, ...extra });

test('names and initials', () => {
  assert.equal(fullName({ first: 'Sam', last: 'Lee' }), 'Sam Lee');
  assert.equal(initials({ first: 'sam', last: 'lee' }), 'SL');
  assert.equal(initials({ first: '', last: '' }), '?');
});

test('reciprocal relationship labels', () => {
  assert.equal(reciprocalOf('Parent'), 'Child');
  assert.equal(reciprocalOf('child'), 'Parent');
  assert.equal(reciprocalOf('Spouse'), 'Spouse');
  assert.equal(reciprocalOf('Sibling'), 'Sibling');
  assert.equal(reciprocalOf('Friend'), 'Friend');
  assert.equal(reciprocalOf('Coworker'), 'Coworker');
  assert.equal(reciprocalOf('Mentor'), 'Mentee');
  assert.equal(reciprocalOf('Introduced by'), 'Introduced');
  assert.equal(reciprocalOf('Godparent'), 'Godparent');
});

test('linking adds the reciprocal link, and replaces an older link', () => {
  let people = [person('a', 'Ann', 'Lee'), person('b', 'Bo', 'Lee')];
  people = linkPeople(people, 'a', 'b', 'Parent');
  assert.deepEqual(people[0].links, [{ personId: 'b', relation: 'Parent' }]);
  assert.deepEqual(people[1].links, [{ personId: 'a', relation: 'Child' }]);
  people = linkPeople(people, 'b', 'a', 'Sibling');
  assert.deepEqual(people[0].links, [{ personId: 'b', relation: 'Sibling' }]);
  assert.deepEqual(people[1].links, [{ personId: 'a', relation: 'Sibling' }]);
  assert.equal(edges(people).length, 1);
  // Self links, missing people and empty labels do nothing.
  assert.deepEqual(linkPeople(people, 'a', 'a', 'Friend'), people);
  assert.deepEqual(linkPeople(people, 'a', 'zz', 'Friend'), people);
  assert.deepEqual(linkPeople(people, 'a', 'b', '  '), people);
});

test('unlinking and removing a person clear both sides; restoring brings them back', () => {
  let people = linkPeople([person('a', 'Ann', 'Lee'), person('b', 'Bo', 'Lee'), person('c', 'Cy', 'Ng')], 'a', 'b', 'Spouse');
  people = linkPeople(people, 'c', 'a', 'Friend');
  assert.deepEqual(unlinkPeople(people, 'a', 'b')[1].links, []);
  const removed = people[0];
  const without = removePerson(people, 'a');
  assert.equal(without.length, 2);
  assert.ok(without.every((p) => p.links.every((l) => l.personId !== 'a')));
  const back = restorePerson(without, removed, 0);
  assert.equal(back[0].id, 'a');
  assert.deepEqual(back.find((p) => p.id === 'b')!.links, [{ personId: 'a', relation: 'Spouse' }]);
  assert.deepEqual(back.find((p) => p.id === 'c')!.links, [{ personId: 'a', relation: 'Friend' }]);
});

test('normalizeLinks makes links two-way and drops broken ones', () => {
  const people = normalizeLinks([
    person('a', 'Ann', 'Lee', { links: [{ personId: 'b', relation: 'Parent' }, { personId: 'gone', relation: 'Friend' }, { personId: 'a', relation: 'Self' }, { personId: 'b', relation: 'Friend' }] }),
    person('b', 'Bo', 'Lee'),
  ]);
  assert.deepEqual(people[0].links, [{ personId: 'b', relation: 'Parent' }]);
  assert.deepEqual(people[1].links, [{ personId: 'a', relation: 'Child' }]);
});

test('tags: defaults first, custom tags after, and multi-tag filtering', () => {
  const people = [person('a', 'A', 'A', { tags: ['Friends', 'Work'] }), person('b', 'B', 'B', { tags: ['Book club', 'family'] })];
  assert.deepEqual(allTags(people), ['Family', 'Friends', 'Work', 'Book club']);
  assert.ok(matchesTag(people[0], 'Friends'));
  assert.ok(matchesTag(people[0], 'Work'));
  assert.ok(matchesTag(people[1], 'Family'));
  assert.ok(!matchesTag(people[1], 'Work'));
  assert.ok(matchesTag(people[1], ''));
});

test('search looks at name, role, tags, details and notes', () => {
  const p = person('a', 'Sam', 'Lee', {
    role: 'College roommate',
    tags: ['Friends'],
    favorites: 'dark chocolate',
    notes: [{ id: 'n1', kind: 'gift', text: 'Wants a kayak', at: NOW.toISOString() }],
  });
  for (const q of ['sam', 'LEE', 'roommate', 'friends', 'chocolate', 'kayak', 'sam kayak', '']) assert.ok(matchesQuery(p, q), q);
  assert.ok(!matchesQuery(p, 'sam pizza'));
});

test('dates: validity, next occurrence, leap days and years', () => {
  assert.ok(isValidDate('2024-02-29'));
  assert.ok(!isValidDate('2023-02-29'));
  assert.ok(isValidDate('--02-29'));
  assert.ok(!isValidDate('--13-01'));
  assert.equal(nextOccurrence('1990-12-25', NOW), '2026-12-25');
  assert.equal(nextOccurrence('1990-12-21', NOW), '2026-12-21');
  assert.equal(nextOccurrence('--01-05', NOW), '2027-01-05');
  assert.equal(nextOccurrence('2000-02-29', NOW), '2027-02-28');
  assert.equal(yearsOn('1990-12-25', '2026-12-25'), 36);
  assert.equal(yearsOn('--12-25', '2026-12-25'), null);
});

test('check-ins: due dates by cadence, and never checked in is due from when added', () => {
  const base = { createdAt: NOW.toISOString() };
  assert.equal(checkInDue({ ...base, cadence: 'none', lastCheckIn: '2026-12-01' }), null);
  assert.equal(checkInDue({ ...base, cadence: 'weekly', lastCheckIn: '2026-12-01' }), '2026-12-08');
  assert.equal(checkInDue({ ...base, cadence: 'monthly', lastCheckIn: '2026-01-31' }), '2026-02-28');
  assert.equal(checkInDue({ ...base, cadence: 'quarterly', lastCheckIn: '2026-11-15' }), '2027-02-15');
  assert.equal(checkInDue({ ...base, cadence: 'yearly', lastCheckIn: '2026-03-01' }), '2027-03-01');
  assert.equal(checkInDue({ ...base, cadence: 'monthly', lastCheckIn: '' }), '2026-12-21');
});

test('upcoming within 14 days, with overdue check-ins, and the card pill', () => {
  const people = [
    person('a', 'Ann', 'Lee', { birthday: '1990-12-25' }),
    person('b', 'Bo', 'Lee', { anniversary: '--03-01' }),
    person('c', 'Cy', 'Ng', { cadence: 'weekly', lastCheckIn: '2026-12-10' }),
    person('d', 'Di', 'Ng', { dates: [{ id: 'x', label: 'Graduation', date: '2026-12-22' }] }),
  ];
  const soon = upcomingWithin(people, NOW, 14);
  assert.deepEqual(soon.map((u) => u.personId + ':' + u.kind), ['c:checkin', 'd:date', 'a:birthday']);
  assert.equal(whenText('2026-12-17', NOW, 'checkin'), '4 days overdue');
  assert.equal(whenText('2026-12-21', NOW, 'birthday'), 'Today');
  assert.equal(whenText('2026-12-22', NOW), 'Tomorrow');
  assert.equal(whenText('2026-12-25', NOW), 'In 4 days');
  assert.deepEqual(cardPill(people[0], NOW), { text: 'Birthday · In 4 days', due: false });
  assert.deepEqual(cardPill(people[2], NOW), { text: 'Check-in · 4 days overdue', due: true });
  assert.equal(cardPill(people[1], NOW), null);
});
