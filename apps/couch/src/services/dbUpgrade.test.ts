import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
// By path: the package entry also loads React, which these Node tests don't need.
import { ACHIEVEMENTS_STORE } from '../../../../packages/shared/published/0.30.0/src/core/achievements.ts';
import { openAppDatabase } from '../../../../packages/shared/published/0.30.0/src/core/appDatabase.ts';
import { ACHIEVEMENTS_STORE_NAME, DB_VERSION, STORES, STORE_NAMES } from './persist.ts';

/**
 * A tiny stand-in for IndexedDB's open and upgrade steps: databases by name with a version and object
 * stores (each a map of records). It runs `onupgradeneeded` only when the requested version is higher.
 */
class FakeIdb {
  dbs = new Map<string, { version: number; stores: Map<string, Map<string, unknown>> }>();
  open(name: string, version = 1) {
    const request: Record<string, unknown> & { result?: unknown; error?: unknown } = {};
    setTimeout(() => {
      let db = this.dbs.get(name);
      const upgrading = !db || version > db.version;
      if (db && version < db.version) {
        request.error = new Error('VersionError');
        (request.onerror as (() => void) | undefined)?.();
        return;
      }
      if (!db) {
        db = { version, stores: new Map() };
        this.dbs.set(name, db);
      }
      const current = db;
      request.result = {
        objectStoreNames: { contains: (n: string) => current.stores.has(n) },
        createObjectStore: (n: string) => current.stores.set(n, new Map()),
        close: () => undefined,
      };
      if (upgrading) {
        current.version = version;
        (request.onupgradeneeded as (() => void) | undefined)?.();
      }
      (request.onsuccess as (() => void) | undefined)?.();
    }, 0);
    return request;
  }
}

const g = globalThis as unknown as { indexedDB?: unknown };
const original = g.indexedDB;
afterEach(() => {
  g.indexedDB = original;
});

const V1_STORES = [STORES.follows, STORES.alerts, STORES.watched, STORES.leads];

/** What a version 1 Couch database holds: the first four stores, with saved records. */
async function seedVersion1(idb: FakeIdb) {
  g.indexedDB = idb;
  (await openAppDatabase({ appId: 'couch', stores: V1_STORES })).close(); // closes the cross-tab channel so Node can exit
  const db = idb.dbs.get('couch_data');
  assert.ok(db);
  db.stores.get('follows')?.set('tv-1', { key: 'tv-1', title: 'Show' });
  db.stores.get('watched')?.set('movie-2', { key: 'movie-2', title: 'Film' });
}

test('the achievements store name matches the shared one, and the version is 3', () => {
  assert.equal(ACHIEVEMENTS_STORE_NAME, ACHIEVEMENTS_STORE);
  assert.ok(STORE_NAMES.includes(ACHIEVEMENTS_STORE));
  assert.deepEqual([...STORE_NAMES], [...Object.values(STORES), ACHIEVEMENTS_STORE]);
  assert.equal(DB_VERSION, 3);
});

test('upgrading a version 1 database adds the achievements store and keeps every saved record', async () => {
  const idb = new FakeIdb();
  await seedVersion1(idb);
  assert.equal(idb.dbs.get('couch_data')?.version, 1);
  assert.ok(!idb.dbs.get('couch_data')?.stores.has(ACHIEVEMENTS_STORE));

  (await openAppDatabase({ appId: 'couch', stores: STORE_NAMES, version: DB_VERSION })).close();
  const db = idb.dbs.get('couch_data');
  assert.equal(db?.version, 3);
  assert.ok(db?.stores.has(ACHIEVEMENTS_STORE));
  for (const name of Object.values(STORES)) assert.ok(db?.stores.has(name), name);
  assert.equal(db?.stores.get(STORES.lists)?.size, 0);
  assert.deepEqual(db?.stores.get('follows')?.get('tv-1'), { key: 'tv-1', title: 'Show' });
  assert.deepEqual(db?.stores.get('watched')?.get('movie-2'), { key: 'movie-2', title: 'Film' });
  assert.equal(db?.stores.get(ACHIEVEMENTS_STORE)?.size, 0);
});

test('a fresh install creates every store at version 3, and a second open changes nothing', async () => {
  const idb = new FakeIdb();
  g.indexedDB = idb;
  (await openAppDatabase({ appId: 'couch', stores: STORE_NAMES, version: DB_VERSION })).close();
  const db = idb.dbs.get('couch_data');
  assert.equal(db?.version, 3);
  for (const name of STORE_NAMES) assert.ok(db?.stores.has(name), name);
  db?.stores.get('follows')?.set('tv-9', { key: 'tv-9' });
  (await openAppDatabase({ appId: 'couch', stores: STORE_NAMES, version: DB_VERSION })).close();
  assert.deepEqual(db?.stores.get('follows')?.get('tv-9'), { key: 'tv-9' });
});

test('upgrading a version 2 database adds the lists store, empty, and keeps every saved record (#444)', async () => {
  const idb = new FakeIdb();
  g.indexedDB = idb;
  (await openAppDatabase({ appId: 'couch', stores: [...V1_STORES, ACHIEVEMENTS_STORE], version: 2 })).close();
  const db = idb.dbs.get('couch_data');
  db?.stores.get('follows')?.set('tv-1', { key: 'tv-1', title: 'Show' });
  (await openAppDatabase({ appId: 'couch', stores: STORE_NAMES, version: DB_VERSION })).close();
  assert.equal(db?.version, 3);
  assert.equal(db?.stores.get(STORES.lists)?.size, 0);
  assert.deepEqual(db?.stores.get('follows')?.get('tv-1'), { key: 'tv-1', title: 'Show' });
});

test('without the version bump the store would never be created (why DB_VERSION is raised)', async () => {
  const idb = new FakeIdb();
  await seedVersion1(idb);
  (await openAppDatabase({ appId: 'couch', stores: STORE_NAMES })).close();
  assert.ok(!idb.dbs.get('couch_data')?.stores.has(ACHIEVEMENTS_STORE));
});

test('App opens the database with DB_VERSION', () => {
  // Read as text: App.tsx loads React, which these Node tests don't need.
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /openAppDatabase\(\{ appId: APP_ID, stores: STORE_NAMES, version: DB_VERSION \}\)/);
});
