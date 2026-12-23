import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
// By path: the package entry also loads React, which these Node tests don't need.
import { ACHIEVEMENTS_STORE } from '../../../../packages/shared/published/0.31.3/src/core/achievements.ts';
import { openAppDatabase } from '../../../../packages/shared/published/0.31.3/src/core/appDatabase.ts';
import { DB_VERSION, STORES, STORE_NAMES } from './persist.ts';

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

const OPEN_STORES = [...STORE_NAMES, ACHIEVEMENTS_STORE];
const V2_STORES = [STORES.library, STORES.follows, STORES.view, ACHIEVEMENTS_STORE];

test('the lists store is new in version 3, next to the existing stores', () => {
  assert.equal(DB_VERSION, 3);
  assert.deepEqual([...STORE_NAMES], [STORES.library, STORES.follows, STORES.view, STORES.lists]);
});

test('upgrading a version 2 database adds the lists store, empty, and keeps every saved record (#444)', async () => {
  const idb = new FakeIdb();
  g.indexedDB = idb;
  (await openAppDatabase({ appId: 'loft', stores: V2_STORES, version: 2 })).close();
  const db = idb.dbs.get('loft_data');
  assert.ok(db);
  db.stores.get('library')?.set('/works/OL1W', { key: '/works/OL1W', title: 'Dune' });
  db.stores.get('follows')?.set('OL1A', { key: 'OL1A', name: 'Frank Herbert' });
  db.stores.get(ACHIEVEMENTS_STORE)?.set('first', { id: 'first' });

  (await openAppDatabase({ appId: 'loft', stores: OPEN_STORES, version: DB_VERSION })).close();
  assert.equal(db.version, 3);
  assert.equal(db.stores.get(STORES.lists)?.size, 0);
  for (const name of OPEN_STORES) assert.ok(db.stores.has(name), name);
  assert.deepEqual(db.stores.get('library')?.get('/works/OL1W'), { key: '/works/OL1W', title: 'Dune' });
  assert.deepEqual(db.stores.get('follows')?.get('OL1A'), { key: 'OL1A', name: 'Frank Herbert' });
  assert.deepEqual(db.stores.get(ACHIEVEMENTS_STORE)?.get('first'), { id: 'first' });
});

test('a fresh install creates every store at version 3, and a second open changes nothing', async () => {
  const idb = new FakeIdb();
  g.indexedDB = idb;
  (await openAppDatabase({ appId: 'loft', stores: OPEN_STORES, version: DB_VERSION })).close();
  const db = idb.dbs.get('loft_data');
  assert.equal(db?.version, 3);
  for (const name of OPEN_STORES) assert.ok(db?.stores.has(name), name);
  db?.stores.get('library')?.set('/works/OL9W', { key: '/works/OL9W' });
  (await openAppDatabase({ appId: 'loft', stores: OPEN_STORES, version: DB_VERSION })).close();
  assert.deepEqual(db?.stores.get('library')?.get('/works/OL9W'), { key: '/works/OL9W' });
});

test('without the version bump the lists store would never be created (why DB_VERSION is raised)', async () => {
  const idb = new FakeIdb();
  g.indexedDB = idb;
  (await openAppDatabase({ appId: 'loft', stores: V2_STORES, version: 2 })).close();
  (await openAppDatabase({ appId: 'loft', stores: OPEN_STORES, version: 2 })).close();
  assert.ok(!idb.dbs.get('loft_data')?.stores.has(STORES.lists));
});

test('App opens the database with DB_VERSION', () => {
  // Read as text: App.tsx loads React, which these Node tests don't need.
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /openAppDatabase\(\{ appId: APP_ID, stores: \[\.\.\.STORE_NAMES, ACHIEVEMENTS_STORE\], version: DB_VERSION \}\)/);
});
