import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MIGRATION_FLAG,
  diffEntries,
  entriesById,
  migrateFromLocalStorage,
  recordSignature,
  type MigrationDatabase,
} from '../src/core/index.ts';

interface Item {
  id: string;
  n: number;
}

const saved = (items: Item[]) => new Map(items.map((i) => [i.id, recordSignature(i)]));

test('diffEntries writes only new and changed records, and deletes the missing', () => {
  const before = saved([
    { id: 'a', n: 1 },
    { id: 'b', n: 2 },
    { id: 'c', n: 3 },
  ]);
  const next = entriesById(
    [
      { id: 'a', n: 1 },
      { id: 'b', n: 99 },
      { id: 'd', n: 4 },
    ],
    (i) => i.id
  );
  const changes = diffEntries(before, next);
  assert.deepEqual(
    changes.puts.map((p) => p.id),
    ['b', 'd']
  );
  assert.deepEqual(changes.deletes, ['c']);
  assert.equal(diffEntries(before, entriesById([{ id: 'a', n: 1 }, { id: 'b', n: 2 }, { id: 'c', n: 3 }], (i) => i.id)).puts.length, 0);
});

test('entriesById keeps the later record when ids repeat', () => {
  const entries = entriesById(
    [
      { id: 'a', n: 1 },
      { id: 'a', n: 2 },
    ],
    (i) => i.id
  );
  assert.equal(entries.size, 1);
  assert.equal(entries.get('a')?.n, 2);
});

class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

function fakeDatabase(options: { failFlag?: boolean; dropWrites?: boolean } = {}) {
  const meta = new Map<string, unknown>();
  const counts = new Map<string, number>();
  const database: MigrationDatabase & { counts: Map<string, number>; meta: Map<string, unknown> } = {
    counts,
    meta,
    readMeta: async (key) => meta.get(key),
    writeMeta: async (key, value) => {
      if (options.failFlag) return false;
      meta.set(key, value);
      return true;
    },
    countRecords: async (store) => counts.get(store) ?? 0,
  };
  const write = (store: string, count: number) => {
    if (!options.dropWrites) counts.set(store, count);
  };
  return { database, write };
}

function setup(options?: Parameters<typeof fakeDatabase>[0]) {
  const storage = new MemoryStorage() as unknown as Storage;
  storage.setItem('shed_log', '[1,2,3]');
  storage.setItem('shed_foods', '[1]');
  storage.setItem('shed_settings', '{}');
  const { database, write } = fakeDatabase(options);
  let copies = 0;
  const run = () =>
    migrateFromLocalStorage({
      appId: 'shed',
      database,
      storage,
      locks: null,
      keys: ['shed_log', 'shed_foods', 'shed_missing'],
      copy: async (old) => {
        copies++;
        write('log', (JSON.parse(old.shed_log ?? '[]') as unknown[]).length);
        write('foods', (JSON.parse(old.shed_foods ?? '[]') as unknown[]).length);
        return { log: 3, foods: 1 };
      },
    });
  return { storage, database, run, copies: () => copies };
}

test('migration copies, verifies, marks done, then removes only the listed old keys', async () => {
  const { storage, database, run } = setup();
  assert.equal(await run(), 'moved');
  assert.equal(database.meta.get(MIGRATION_FLAG), true);
  assert.equal(storage.getItem('shed_log'), null);
  assert.equal(storage.getItem('shed_foods'), null);
  assert.equal(storage.getItem('shed_settings'), '{}');
});

test('migration runs once: a second start copies nothing and cleans leftovers', async () => {
  const { storage, run, copies } = setup();
  assert.equal(await run(), 'moved');
  storage.setItem('shed_log', '[9,9,9,9]');
  assert.equal(await run(), 'already-done');
  assert.equal(copies(), 1);
  assert.equal(storage.getItem('shed_log'), null);
});

test('migration keeps the old data when the copy does not verify', async () => {
  const { storage, database, run } = setup({ dropWrites: true });
  assert.equal(await run(), 'failed');
  assert.equal(database.meta.has(MIGRATION_FLAG), false);
  assert.equal(storage.getItem('shed_log'), '[1,2,3]');
});

test('migration keeps the old data when the done mark cannot be saved', async () => {
  const { storage, run } = setup({ failFlag: true });
  assert.equal(await run(), 'failed');
  assert.equal(storage.getItem('shed_log'), '[1,2,3]');
});

test('migration with nothing to move just marks the start as done', async () => {
  const { database, write } = fakeDatabase();
  const result = await migrateFromLocalStorage({
    appId: 'shed',
    database,
    storage: new MemoryStorage() as unknown as Storage,
    locks: null,
    keys: ['shed_log'],
    copy: async () => {
      write('log', 0);
      return { log: 0 };
    },
  });
  assert.equal(result, 'nothing-to-move');
  assert.equal(database.meta.get(MIGRATION_FLAG), true);
});

test('migration never throws: a failing copy returns failed and keeps the data', async () => {
  const { database } = fakeDatabase();
  const storage = new MemoryStorage() as unknown as Storage;
  storage.setItem('shed_log', '[1]');
  const result = await migrateFromLocalStorage({
    appId: 'shed',
    database,
    storage,
    locks: null,
    keys: ['shed_log'],
    copy: async () => {
      throw new Error('boom');
    },
  });
  assert.equal(result, 'failed');
  assert.equal(storage.getItem('shed_log'), '[1]');
});
