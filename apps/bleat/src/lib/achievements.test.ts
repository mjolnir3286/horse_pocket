import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ACHIEVEMENTS_STORE, createAchievements, type AchievementsDatabase } from '../../../../packages/shared/published/0.29.1/src/core/achievements.ts';
import { BLEAT_ACHIEVEMENTS, achievementsFor, addedTagCount, type BleatAchievementEvent } from './achievements.ts';
import { DB_VERSION } from './data.ts';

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
  const a = createAchievements({ database: db, list: BLEAT_ACHIEVEMENTS, now: () => new Date('2026-12-19T12:00:00Z') });
  await a.load();
  return a;
}

const earn = (a: { earn: (id: string) => void }, event: BleatAchievementEvent) => {
  for (const id of achievementsFor(event)) a.earn(id);
};
const earnedIds = (a: { getState: () => { earned: Readonly<Record<string, string>> } }) => Object.keys(a.getState().earned).sort();

test("Bleat's list is the eight approved achievements (#327), with unique ids", () => {
  assert.deepEqual(
    BLEAT_ACHIEVEMENTS.map((d) => d.name),
    ['Jotted Down', 'First Words', 'Keep Talking', 'Tape Deck', 'Tagged', 'Tag Manager', 'Word Search', 'Narrowed Down']
  );
  assert.equal(new Set(BLEAT_ACHIEVEMENTS.map((d) => d.id)).size, BLEAT_ACHIEVEMENTS.length);
  for (const d of BLEAT_ACHIEVEMENTS) assert.ok(d.hint.length > 0, d.id);
});

test('the database version is raised so existing users get the achievements store', () => {
  assert.equal(DB_VERSION, 2);
});

test('each action earns its own achievement, once', async () => {
  const cases: [BleatAchievementEvent, string[]][] = [
    [{ type: 'note-saved' }, ['jotted-down']],
    [{ type: 'voice-text', source: 'mic', intoExisting: false }, ['first-words']],
    [{ type: 'voice-text', source: 'mic', intoExisting: true }, ['first-words', 'keep-talking']],
    [{ type: 'voice-text', source: 'import', intoExisting: false }, ['tape-deck']],
    [{ type: 'note-tags', added: 1 }, ['tagged']],
    [{ type: 'tag-managed' }, ['tag-manager']],
    [{ type: 'search', query: 'groceries' }, ['word-search']],
    [{ type: 'filter', tag: 't1', date: 'all' }, ['narrowed-down']],
    [{ type: 'filter', tag: 'all', date: 'week' }, ['narrowed-down']],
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

test('an import into an existing note, removed tags, an empty search, and clearing filters earn nothing extra', async () => {
  const a = await engine();
  earn(a, { type: 'voice-text', source: 'import', intoExisting: true });
  assert.deepEqual(earnedIds(a), ['tape-deck']);
  earn(a, { type: 'note-tags', added: 0 });
  earn(a, { type: 'note-tags', added: addedTagCount(['a', 'b'], ['a']) });
  earn(a, { type: 'search', query: '  ' });
  earn(a, { type: 'filter', tag: 'all', date: 'all' });
  assert.deepEqual(earnedIds(a), ['tape-deck']);
  assert.equal(addedTagCount(['a'], ['a', 'b', 'c']), 2);
});

test('nothing is earned on load, and saved records come back after a restart', async () => {
  const db = new FakeDatabase();
  const fresh = await engine(db);
  assert.deepEqual(earnedIds(fresh), []);
  earn(fresh, { type: 'tag-managed' });
  await new Promise((r) => setTimeout(r, 0));
  const again = await engine(db);
  assert.deepEqual(earnedIds(again), ['tag-manager']);
  assert.equal(again.getState().toast, null);
  assert.equal(db.stores.get(ACHIEVEMENTS_STORE)?.size, 1);
});

test('achievements stay out of backups, and Reset removes the database that holds them', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const exportLine = app.split('\n').find((l) => l.includes('exportData: () =>'));
  assert.ok(exportLine && !/achievement/i.test(exportLine), 'export has no achievements');
  assert.match(app, /createResetPlan\(\{ appId: APP_ID, basePath: BASE_PATH, extra: deleteModelStore \}\)/);
  assert.match(app, /ACHIEVEMENTS_STORE/);
});
