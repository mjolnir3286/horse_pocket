import assert from 'node:assert/strict';
import test from 'node:test';
import { ACHIEVEMENTS_STORE, createAchievements, type AchievementsDatabase } from '../../../../packages/shared/src/core/achievements.ts';
import { BOOKWORM_COUNT, LOFT_ACHIEVEMENTS, achievementsFor, type LoftAchievementEvent } from './achievements.ts';

/** In-memory stand-in for Loft's database, with the achievements store. */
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

const books = (finished: number, unfinished = 0) => [
  ...Array.from({ length: finished }, () => ({ finished: true })),
  ...Array.from({ length: unfinished }, () => ({ finished: false })),
];

async function engine(db = new FakeDatabase()) {
  const a = createAchievements({ database: db, list: LOFT_ACHIEVEMENTS, now: () => new Date('2026-12-10T12:00:00Z') });
  await a.load();
  return a;
}

const earn = (a: { earn: (id: string) => void }, event: LoftAchievementEvent) => {
  for (const id of achievementsFor(event)) a.earn(id);
};
const earnedIds = (a: { getState: () => { earned: Readonly<Record<string, string>> } }) => Object.keys(a.getState().earned).sort();

test("Loft's list is the nine approved achievements (#126), with unique ids", () => {
  assert.deepEqual(
    LOFT_ACHIEVEMENTS.map((d) => d.name),
    ['Book Hunt', 'On the List', 'Page Turner', 'Scan & Shelve', 'Followed!', 'Five Stars', 'Margin Notes', "What's Next", 'Bookworm']
  );
  assert.equal(new Set(LOFT_ACHIEVEMENTS.map((d) => d.id)).size, LOFT_ACHIEVEMENTS.length);
  for (const d of LOFT_ACHIEVEMENTS) assert.ok(d.hint.length > 0, d.id);
});

test('each action earns its own achievement, once', async () => {
  const cases: [LoftAchievementEvent, string][] = [
    [{ type: 'discover-search' }, 'book-hunt'],
    [{ type: 'readlist-add' }, 'on-the-list'],
    [{ type: 'finished', library: books(1) }, 'page-turner'],
    [{ type: 'barcode-add' }, 'scan-and-shelve'],
    [{ type: 'author-followed' }, 'followed'],
    [{ type: 'rating', rating: 3 }, 'five-stars'],
    [{ type: 'note', notes: 'Great ending.' }, 'margin-notes'],
    [{ type: 'read-next-open' }, 'whats-next'],
  ];
  for (const [event, id] of cases) {
    const a = await engine();
    earn(a, event);
    assert.deepEqual(earnedIds(a), [id], event.type);
    const first = a.getState().earned[id];
    a.dismissToast();
    earn(a, event);
    assert.deepEqual(earnedIds(a), [id], `${event.type} again`);
    assert.equal(a.getState().earned[id], first);
    assert.equal(a.getState().toast, null, `${event.type} shows no second toast`);
  }
});

test('clearing a rating or saving an empty note earns nothing', async () => {
  const a = await engine();
  earn(a, { type: 'rating', rating: null });
  earn(a, { type: 'rating', rating: undefined });
  earn(a, { type: 'note', notes: '   ' });
  assert.deepEqual(earnedIds(a), []);
});

test('Bookworm is earned with the 10th finished book, together with Page Turner', async () => {
  assert.equal(BOOKWORM_COUNT, 10);
  const a = await engine();
  earn(a, { type: 'finished', library: books(9, 4) });
  assert.deepEqual(earnedIds(a), ['page-turner']);
  earn(a, { type: 'finished', library: books(10, 4) });
  assert.deepEqual(earnedIds(a), ['bookworm', 'page-turner']);
});

test('nothing is earned on load for existing users with saved books, and saved records come back', async () => {
  const db = new FakeDatabase();
  const fresh = await engine(db);
  assert.deepEqual(earnedIds(fresh), []);
  earn(fresh, { type: 'discover-search' });
  const again = await engine(db);
  assert.deepEqual(earnedIds(again), ['book-hunt']);
  assert.equal(again.getState().toast, null);
  assert.equal(db.stores.get(ACHIEVEMENTS_STORE)?.size, 1);
});
