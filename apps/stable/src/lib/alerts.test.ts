import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alertBody, alertCandidates, alertTitle, pruneAlertItems, pruneDeletedAlertIds, sanitizeAlertItems } from './alerts.ts';
import { blankPerson, type Person } from './people.ts';

const NOW = new Date(2026, 11, 21, 9, 0);
const person = (id: string, extra: Partial<Person>): Person => ({ ...blankPerson(id, NOW), first: 'Ann', last: id.toUpperCase(), ...extra });
const WEEK = new Date(2026, 11, 28, 9, 0).getTime();

const DATE_FIELDS = [{ id: 'f-surgery', name: 'Surgery', isDefault: false }];

test('candidates cover birthdays, custom dates and check-ins in the window', () => {
  const people = [
    person('a', { birthday: '1990-12-25', dates: [{ fieldId: 'f-surgery', date: '2010-01-15' }] }),
    person('b', { cadence: 'weekly', lastCheckIn: '2026-12-01' }),
    person('c', { dates: [{ fieldId: 'f-surgery', date: '2026-12-23' }] }),
  ];
  const list = alertCandidates(people, NOW, WEEK);
  assert.deepEqual(list.map((a) => a.personId + ':' + a.kind + ':' + a.on), ['b:checkin:2026-12-08', 'c:date:2026-12-23', 'a:birthday:2026-12-25']);
  assert.equal(alertTitle(list[0], people), 'Check in with Ann B');
  assert.equal(alertTitle(list[1], people, DATE_FIELDS), 'Ann C: Surgery');
  assert.equal(alertTitle(list[1], people), 'Ann C: Date');
  assert.equal(alertTitle(list[2], people), "Ann A's birthday");
  assert.equal(alertBody(['One']), 'One.');
  assert.equal(alertBody(['One', 'Two', 'Three']), 'One and 2 more.');
});

test('alerts drop off when the person, date or check-in changes', () => {
  const people = [person('a', { birthday: '1990-12-25' }), person('b', { cadence: 'weekly', lastCheckIn: '2026-12-01' })];
  const list = alertCandidates(people, NOW, WEEK);
  assert.equal(pruneAlertItems(list, people, NOW).length, 2);
  const checkedIn = [people[0], { ...people[1], lastCheckIn: '2026-12-21' }];
  assert.equal(pruneAlertItems(list, checkedIn, NOW).length, 1);
  assert.equal(pruneAlertItems(list, [people[1]], NOW).length, 1);
  assert.equal(pruneAlertItems(list, people, new Date(2026, 11, 26)).length, 1);
  assert.deepEqual(pruneDeletedAlertIds([list[0].id, 'x|birthday|-|2020-01-01'], people, NOW), [list[0].id]);
});

test('sanitizeAlertItems keeps only well-formed rows', () => {
  const people = [person('a', { birthday: '1990-12-25' })];
  const [row] = alertCandidates(people, NOW, WEEK);
  assert.deepEqual(sanitizeAlertItems([row, { ...row }, { ...row, id: 'forged' }, { ...row, kind: 'x' }, null]), [row]);
  assert.deepEqual(sanitizeAlertItems('nope'), []);
});
