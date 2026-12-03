import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDay,
  formatWeekRange,
  PLAN_WEEKS_AHEAD,
  planBounds,
  shiftDay,
  startOfWeek,
  weekDays,
} from './dates.ts';
import { cleanPlanEntry, logEntryFromPlan, LEGACY_KEYS, type PlanEntry } from './storage.ts';
import { dropOlderThanPending, dropPastPlans, pendingPlanDay, pendingPlanItems, summarizePlanByDate } from './plan.ts';
import { DATA_VERSION, importSummary, readShedData } from './backup.ts';
import { DEFAULT_PROFILE } from './energy.ts';
import { emptyNutrients } from './nutrition.ts';

test('plan bounds run from today to the current week + 4 weeks', () => {
  // 2026-11-25 is a Wednesday
  const today = '2026-11-25';
  assert.equal(startOfWeek(today), '2026-11-22');
  const days = weekDays('2026-11-22');
  assert.equal(days.length, 7);
  assert.equal(days[0], '2026-11-22');
  assert.equal(days[6], '2026-11-28');

  const bounds = planBounds(today);
  assert.equal(bounds.minDay, today);
  assert.equal(bounds.minWeekStart, '2026-11-22');
  assert.equal(bounds.currentWeekStart, '2026-11-22');
  assert.equal(bounds.maxWeekStart, shiftDay('2026-11-22', PLAN_WEEKS_AHEAD * 7));
  assert.equal(bounds.maxDay, shiftDay(bounds.maxWeekStart, 6));
});

test('formatDay labels Today, Yesterday, Tomorrow', () => {
  const today = '2026-11-25';
  assert.equal(formatDay('2026-11-25', today), 'Today');
  assert.equal(formatDay('2026-11-24', today), 'Yesterday');
  assert.equal(formatDay('2026-11-26', today), 'Tomorrow');
  assert.notEqual(formatDay('2026-11-28', today), 'Tomorrow');
});

test('formatWeekRange formats same-month and cross-month ranges', () => {
  const same = formatWeekRange('2026-11-22', '2026-11-25');
  assert.ok(same.includes('Nov'));
  assert.ok(same.includes('22'));
  assert.ok(same.includes('28'));

  const cross = formatWeekRange('2026-11-29', '2026-11-25');
  assert.ok(cross.includes('Nov'));
  assert.ok(cross.includes('Dec'));
});

test('old storage key uses shed_ prefix and cleanPlanEntry validates fields', () => {
  assert.equal(LEGACY_KEYS.plan, 'shed_plan_v1');

  assert.equal(cleanPlanEntry(null), null);
  assert.equal(cleanPlanEntry({ date: 'bad', name: 'Oats' }), null);
  assert.equal(cleanPlanEntry({ date: '2026-11-26', name: '   ' }), null);

  const cleaned = cleanPlanEntry({
    id: 'p1',
    date: '2026-11-26',
    meal: 'invalid-meal',
    foodId: 'f1',
    name: '  Oatmeal  ',
    servings: -2,
    amountText: '1 serving',
    nutrients: { calories: 300, protein: 10 },
    extraField: 'should-drop',
  })!;
  assert.equal(cleaned.id, 'p1');
  assert.equal(cleaned.meal, 'snacks');
  assert.equal(cleaned.name, 'Oatmeal');
  assert.equal(cleaned.servings, 1);
  assert.equal(cleaned.nutrients.calories, 300);
  assert.equal(cleaned.nutrients.protein, 10);
  assert.equal('extraField' in cleaned, false);
});

test('logEntryFromPlan copies a planned item into a LogEntry without mutating the plan', () => {
  const planItem: PlanEntry = {
    id: 'plan-1',
    date: '2026-11-25',
    meal: 'dinner',
    foodId: 'food-1',
    name: 'Salmon & rice',
    servings: 1.5,
    amountText: '1.5 servings',
    nutrients: { ...emptyNutrients(), calories: 620, protein: 42, carbs: 55, fat: 22 },
    createdAt: '2026-11-24T12:00:00.000Z',
  };
  const now = new Date('2026-11-25T18:30:00.000Z');
  const logEntry = logEntryFromPlan(planItem, '2026-11-25', now);

  assert.notEqual(logEntry.id, planItem.id);
  assert.equal(logEntry.date, '2026-11-25');
  assert.equal(logEntry.meal, 'dinner');
  assert.equal(logEntry.foodId, 'food-1');
  assert.equal(logEntry.name, 'Salmon & rice');
  assert.equal(logEntry.servings, 1.5);
  assert.equal(logEntry.amountText, '1.5 servings');
  assert.equal(logEntry.nutrients.calories, 620);
  assert.equal(logEntry.createdAt, '2026-11-25T18:30:00.000Z');
});

const planItem = (id: string, date: string, createdAt = '2026-11-20T12:00:00.000Z'): PlanEntry => ({
  id,
  date,
  meal: 'dinner',
  foodId: null,
  name: id,
  servings: 1,
  amountText: '1 serving',
  nutrients: { ...emptyNutrients(), calories: 100 },
  createdAt,
});

test('summarizePlanByDate totals planned calories per day', () => {
  const map = summarizePlanByDate([planItem('a', '2026-11-26'), planItem('b', '2026-11-26'), planItem('c', '2026-11-27')]);
  assert.equal(map.get('2026-11-26')?.kcal, 200);
  assert.equal(map.get('2026-11-26')?.count, 2);
  assert.equal(map.get('2026-11-27')?.kcal, 100);
});

test('the prompt covers the most recent past planned day, even days back', () => {
  const today = '2026-11-25';
  assert.equal(pendingPlanDay([], today), null);
  assert.equal(pendingPlanDay([planItem('t', today), planItem('f', '2026-11-27')], today), null);
  const plan = [planItem('old', '2026-11-10'), planItem('a', '2026-11-20'), planItem('b', '2026-11-20', '2026-11-20T13:00:00.000Z'), planItem('t', today)];
  assert.equal(pendingPlanDay(plan, today), '2026-11-20');
  assert.deepEqual(pendingPlanItems(plan, '2026-11-20').map((e) => e.id), ['a', 'b']);
});

test('older plans are dropped silently, and closing the prompt drops every past plan', () => {
  const today = '2026-11-25';
  const plan = [planItem('old', '2026-11-10'), planItem('a', '2026-11-20'), planItem('t', today), planItem('f', '2026-11-27')];
  assert.deepEqual(dropOlderThanPending(plan, today).map((e) => e.id), ['a', 't', 'f']);
  assert.deepEqual(dropPastPlans(plan, today).map((e) => e.id), ['t', 'f']);

  const clean = [planItem('t', today)];
  assert.equal(dropOlderThanPending(clean, today), clean);
  assert.equal(dropPastPlans(clean, today), clean);
});

test('backup data rebuilds from known fields, tolerates a missing plan, and summarizes', () => {
  assert.equal(DATA_VERSION, 1);
  assert.equal(readShedData(null), null);
  assert.equal(readShedData([]), null);

  const withoutPlan = readShedData({
    profile: DEFAULT_PROFILE,
    foods: [],
    log: [
      {
        id: 'l1',
        date: '2026-08-15',
        meal: 'lunch',
        foodId: null,
        name: 'Turkey wrap',
        servings: 1,
        amountText: '1 serving',
        nutrients: { ...emptyNutrients(), calories: 410 },
        createdAt: '2026-08-15T12:00:00.000Z',
        extra: 'dropped',
      },
    ],
  });
  assert.ok(withoutPlan);
  if (!withoutPlan) return;
  assert.deepEqual(withoutPlan.plan, []);
  assert.equal(withoutPlan.log.length, 1);
  assert.equal('extra' in withoutPlan.log[0], false);
  const legacySummary = importSummary(withoutPlan, '2026-11-01T10:00:00.000Z');
  assert.equal(legacySummary.includes('planned'), false);
  assert.ok(legacySummary.includes('including any existing meal plans'));

  const plan: PlanEntry[] = [
    {
      id: 'p1',
      date: '2026-11-27',
      meal: 'breakfast',
      foodId: 'f1',
      name: 'Greek yogurt',
      servings: 1,
      amountText: '1 serving',
      nutrients: { ...emptyNutrients(), calories: 150, protein: 15 },
      createdAt: '2026-11-25T12:00:00.000Z',
    },
  ];
  const roundTrip = readShedData(JSON.parse(JSON.stringify({ profile: DEFAULT_PROFILE, foods: [], log: [], plan })));
  assert.equal(roundTrip?.plan.length, 1);
  if (!roundTrip) return;
  assert.ok(importSummary(roundTrip, '').includes('1 planned item over 1 day'));
});
