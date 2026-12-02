import assert from 'node:assert/strict';
import test from 'node:test';
import { shiftDay, startOfWeek } from './dates.ts';
import { entriesForDay, historyBounds, indexLogByDate, stepWeek, summarizeWeek } from './history.ts';
import { emptyNutrients } from './nutrition.ts';
import type { LogEntry } from './storage.ts';

const entry = (id: string, date: string, calories: number, createdAt = `${date}T12:00:00.000Z`): LogEntry => ({
  id,
  date,
  meal: 'lunch',
  foodId: null,
  name: id,
  servings: 1,
  amountText: '1 serving',
  nutrients: { ...emptyNutrients(), calories },
  createdAt,
});

const today = '2026-12-02'; // a Wednesday

test('History reaches back to the first logged day, with no 60-day limit', () => {
  const log = [entry('a', '2024-11-03', 300), entry('b', '2026-12-01', 500)];
  const bounds = historyBounds(indexLogByDate(log), today);
  assert.equal(bounds.minDay, '2024-11-03');
  assert.equal(bounds.maxDay, today);
  assert.equal(bounds.minWeekStart, startOfWeek('2024-11-03'));
  assert.equal(bounds.maxWeekStart, startOfWeek(today));
});

test('with nothing logged, or only later days, History starts at today', () => {
  assert.equal(historyBounds(indexLogByDate([]), today).minDay, today);
  assert.equal(historyBounds(indexLogByDate([entry('f', '2027-01-05', 100)]), today).minDay, today);
});

test('entries for a day come back in the order they were logged', () => {
  const index = indexLogByDate([
    entry('late', today, 200, '2026-12-02T18:00:00.000Z'),
    entry('other', '2026-12-01', 999),
    entry('early', today, 100, '2026-12-02T08:00:00.000Z'),
  ]);
  assert.deepEqual(entriesForDay(index, today).map((e) => e.id), ['early', 'late']);
  assert.deepEqual(entriesForDay(index, '2020-01-01'), []);
});

test('a week summary only counts that week', () => {
  const index = indexLogByDate([
    entry('a', '2026-11-29', 400), // Sunday, week start
    entry('b', '2026-11-29', 100),
    entry('c', '2026-12-02', 250),
    entry('d', '2026-11-28', 9999), // the Saturday before
    entry('e', '2026-12-06', 9999), // the Saturday after
  ]);
  const week = summarizeWeek(index, '2026-11-29');
  assert.deepEqual([...week.keys()], ['2026-11-29', '2026-12-02']);
  assert.equal(week.get('2026-11-29')?.kcal, 500);
  assert.equal(week.get('2026-11-29')?.count, 2);
  assert.equal(week.get('2026-12-02')?.kcal, 250);
});

test('stepping a week keeps the weekday and stops at the ends', () => {
  const bounds = historyBounds(indexLogByDate([entry('a', '2026-11-20', 100)]), today);
  assert.equal(stepWeek('2026-12-02', -1, bounds), '2026-11-25');
  assert.equal(stepWeek('2026-11-25', -1, bounds), '2026-11-20'); // clamped to the first logged day
  assert.equal(stepWeek('2026-11-26', 1, bounds), '2026-12-02'); // clamped to today
  assert.equal(stepWeek(today, 1, bounds), today);
});

test('two years of daily logging is indexed correctly', () => {
  const log: LogEntry[] = [];
  const first = shiftDay(today, -730);
  for (let i = 0; i <= 730; i += 1) {
    const date = shiftDay(first, i);
    for (let n = 0; n < 6; n += 1) log.push(entry(`${date}-${n}`, date, 100 + n));
  }
  const index = indexLogByDate(log);
  const bounds = historyBounds(index, today);
  assert.equal(bounds.minDay, first);
  assert.equal(index.size, 731);
  const week = summarizeWeek(index, bounds.minWeekStart);
  assert.ok(week.size > 0 && week.size <= 7);
  assert.equal(entriesForDay(index, today).length, 6);
});
