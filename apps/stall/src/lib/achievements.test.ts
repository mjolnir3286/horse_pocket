import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ACHIEVEMENTS_STORE, createAchievements, type AchievementsDatabase } from '../../../../packages/shared/published/0.24.0/src/core/achievements.ts';
import { STALL_ACHIEVEMENTS, achievementsFor, type StallAchievementEvent } from './achievements.ts';
import { DB_VERSION } from './stores.ts';

/** In-memory stand-in for the app's database, with the achievements store. */
class FakeDatabase implements AchievementsDatabase {
  stores = new Map<string, Map<string, unknown>>();
  meta = new Map<string, unknown>();
  async loadCollection<T>(store: string) {
    return [...(this.stores.get(store)?.values() ?? [])] as T[];
  }
  async saveCollection<T>(store: string, items: readonly T[], getId: (item: T) => string) {
    this.stores.set(store, new Map(items.map((i) => [getId(i), structuredClone(i)])));
    return true;
  }
  async readMeta(key: string) {
    return this.meta.get(key);
  }
  async writeMeta(key: string, value: unknown) {
    this.meta.set(key, value);
    return true;
  }
}
async function engine(db = new FakeDatabase()) {
  const a = createAchievements({ database: db, list: STALL_ACHIEVEMENTS, now: () => new Date('2026-12-19T12:00:00Z') });
  await a.load();
  return a;
}

const earn = (a: { earn: (id: string) => void }, event: StallAchievementEvent) => {
  for (const id of achievementsFor(event)) a.earn(id);
};
const earnedIds = (a: { getState: () => { earned: Readonly<Record<string, string>> } }) => Object.keys(a.getState().earned).sort();

const plain = { repeat: null, time: '09:00' };

test("Stall's list is the seven approved achievements (#327), with unique ids", () => {
  assert.deepEqual(
    STALL_ACHIEVEMENTS.map((d) => d.name),
    ['On the Docket', 'Like Clockwork', 'All Day Long', 'Double Take', 'Pencil It In', 'Heads Up', 'Track Down']
  );
  assert.equal(new Set(STALL_ACHIEVEMENTS.map((d) => d.id)).size, STALL_ACHIEVEMENTS.length);
  for (const d of STALL_ACHIEVEMENTS) assert.ok(d.hint.length > 0, d.id);
});

test('the database version is raised so existing users get the achievements store', () => {
  assert.equal(DB_VERSION, 5);
});

test('each action earns its own achievement, once', async () => {
  const cases: [StallAchievementEvent, string[]][] = [
    [{ type: 'form-saved', mode: 'add', event: plain }, ['on-the-docket']],
    [{ type: 'form-saved', mode: 'edit', event: { repeat: { freq: 'weekly', interval: 1 }, time: '09:00' } }, ['like-clockwork']],
    [{ type: 'form-saved', mode: 'edit', event: { repeat: null, time: '' } }, ['all-day-long']],
    [{ type: 'form-saved', mode: 'copy', event: plain }, ['double-take', 'on-the-docket']],
    [{ type: 'calendar' }, ['pencil-it-in']],
    [{ type: 'notifications', permission: 'granted' }, ['heads-up']],
    [{ type: 'search', query: 'dentist' }, ['track-down']],
  ];
  for (const [event, ids] of cases) {
    const a = await engine();
    earn(a, event);
    assert.deepEqual(earnedIds(a), [...ids].sort(), JSON.stringify(event));
    const first = { ...a.getState().earned };
    a.dismissToast();
    earn(a, event);
    assert.deepEqual({ ...a.getState().earned }, first, `${JSON.stringify(event)} again keeps the first date`);
    assert.equal(a.getState().toast, null, 'no second toast');
  }
});

test('a new repeating all-day event earns all three at once', async () => {
  const a = await engine();
  earn(a, { type: 'form-saved', mode: 'add', event: { repeat: { freq: 'daily', interval: 1 }, time: '' } });
  assert.deepEqual(earnedIds(a), ['all-day-long', 'like-clockwork', 'on-the-docket']);
});

test('editing a plain event, a declined notification request, and an empty search earn nothing', async () => {
  const a = await engine();
  earn(a, { type: 'form-saved', mode: 'edit', event: plain });
  earn(a, { type: 'notifications', permission: 'denied' });
  earn(a, { type: 'notifications', permission: 'default' });
  earn(a, { type: 'search', query: '   ' });
  assert.deepEqual(earnedIds(a), []);
});

test('nothing is earned on load, and saved records come back after a restart', async () => {
  const db = new FakeDatabase();
  const fresh = await engine(db);
  assert.deepEqual(earnedIds(fresh), []);
  earn(fresh, { type: 'calendar' });
  await new Promise((r) => setTimeout(r, 0));
  const again = await engine(db);
  assert.deepEqual(earnedIds(again), ['pencil-it-in']);
  assert.equal(again.getState().toast, null);
  assert.equal(db.stores.get(ACHIEVEMENTS_STORE)?.size, 1);
});

test('achievements stay out of backups, and Reset removes the database that holds them', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const exportLine = app.split('\n').find((l) => l.includes('exportData: () =>'));
  assert.ok(exportLine && !/achievement/i.test(exportLine), 'export has no achievements');
  assert.match(app, /createResetPlan\(\{ appId: APP_ID, basePath: BASE_PATH \}\)/);
  assert.match(app, /ACHIEVEMENTS_STORE/);
});
