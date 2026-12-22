// Receives one app's saved data from https://horsepocket.com on the app's new subdomain (#228).
// subdomain.mjs copies this file to dist/migrate/migrate.js with the app's subdomain.json as CONFIG.
//
// Messages (plain objects, sent with postMessage from the portal origin):
//   { type: 'hp-migrate-ping' }
//     -> { type: 'hp-migrate-ready', appId, hasExistingData, existingCounts }
//   { type: 'hp-migrate-write', appId, dbName, force?, stores: { <store>: [{ key, value }] },
//     localStorage: { <key>: <string> } }
//     -> { type: 'hp-migrate-result', ok: true, counts, digest }
//     -> { type: 'hp-migrate-result', ok: false, reason, existingCounts? }
// A count object is { stores: { <store>: number }, localStorage: number }. See digestOf for the digest.

export const PORTAL_ORIGIN = 'https://horsepocket.com';
export const MAX_BYTES = 50 * 1024 * 1024;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const META_STORE = '_meta';

const CONFIG = null; /* HP_MIGRATE_CONFIG */

class Refused extends Error {
  constructor(reason, existingCounts) {
    super(reason);
    this.reason = reason;
    this.existingCounts = existingCounts;
  }
}

const isPlainObject = (value) => {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === null || Object.getPrototypeOf(proto) === null;
};

/** JSON text with sorted object keys. Refuses unsafe keys and anything JSON can't hold. */
export function canonical(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map((v) => (v === undefined ? 'null' : canonical(v))).join(',') + ']';
  if (isPlainObject(value)) {
    const parts = [];
    for (const key of Object.keys(value).sort()) {
      if (UNSAFE_KEYS.has(key)) throw new Refused('bad-entry');
      if (value[key] !== undefined) parts.push(JSON.stringify(key) + ':' + canonical(value[key]));
    }
    return '{' + parts.join(',') + '}';
  }
  throw new Refused('bad-entry');
}

const byKey = (a, b) => {
  if (typeof a !== typeof b) return typeof a === 'number' ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
};

/**
 * The text the digest covers: every configured store (empty ones included) with its entries in key
 * order, then the written localStorage pairs in key order.
 */
function digestText(config, stores, local) {
  const storePart = [...config.stores]
    .sort()
    .map((name) => [name, [...(stores[name] ?? [])].sort((a, b) => byKey(a.key, b.key)).map((e) => [e.key, e.value])]);
  const localPart = Object.keys(local).sort().map((key) => [key, local[key]]);
  return canonical({ localStorage: localPart, stores: storePart });
}

/** SHA-256, in hex, of the saved data. The sender computes the same over what it sent. */
export async function digestOf(config, stores, local) {
  const bytes = new TextEncoder().encode(digestText(config, stores, local));
  const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Checks a write message and returns only its allowed parts. */
export function validateWrite(config, message) {
  if (message.appId !== config.appId) throw new Refused('wrong-app');
  if (message.dbName !== config.dbName) throw new Refused('wrong-database');
  if (!isPlainObject(message.stores) || !isPlainObject(message.localStorage)) throw new Refused('bad-payload');

  const stores = {};
  for (const name of Object.keys(message.stores)) {
    if (!config.stores.includes(name)) throw new Refused('unknown-store');
    const entries = message.stores[name];
    if (!Array.isArray(entries)) throw new Refused('bad-payload');
    const seen = new Set();
    stores[name] = entries.map((entry) => {
      if (!isPlainObject(entry) || entry.value === undefined) throw new Refused('bad-entry');
      const { key, value } = entry;
      const goodKey = (typeof key === 'string' && !UNSAFE_KEYS.has(key)) || (typeof key === 'number' && Number.isFinite(key));
      if (!goodKey || seen.has(key)) throw new Refused('bad-entry');
      seen.add(key);
      return { key, value };
    });
  }

  const local = {};
  for (const key of Object.keys(message.localStorage)) {
    const value = message.localStorage[key];
    if (!key.startsWith(config.localStoragePrefix) || typeof value !== 'string') throw new Refused('bad-local-key');
    local[key] = value;
  }

  // digestText also rejects unsafe or non-JSON values anywhere inside the records.
  if (new TextEncoder().encode(digestText(config, stores, local)).length > MAX_BYTES) throw new Refused('too-large');
  return { stores, local };
}

/** This app's localStorage keys. */
function ownKeys(config, storage) {
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key !== null && key.startsWith(config.localStoragePrefix)) keys.push(key);
  }
  return keys;
}

/**
 * Whether anything here is worth protecting. The database's own notes (_meta) and the first-visit
 * legal acknowledgment appear just by opening the app, so they don't count.
 */
function hasUserData(config, counts, keys) {
  const records = config.stores.some((name) => name !== META_STORE && counts.stores[name] > 0);
  return records || keys.some((key) => key !== config.localStoragePrefix + 'legal_ack_v1');
}

/** Opens the app's database with the same layout the app itself creates. */
function openDatabase(config, idb) {
  return new Promise((resolve, reject) => {
    const request = idb.open(config.dbName, config.dbVersion);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of config.stores) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(new Refused('storage-unavailable'));
    request.onblocked = () => reject(new Refused('storage-unavailable'));
  });
}

const finished = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Refused('storage-failed'));
    tx.onabort = () => reject(new Refused('storage-failed'));
  });

/** Counts every store inside tx, then calls done with the counts while the transaction is still open. */
function countStores(config, tx, done) {
  const stores = {};
  let left = config.stores.length;
  for (const name of config.stores) {
    const request = tx.objectStore(name).count();
    request.onsuccess = () => {
      stores[name] = request.result;
      if (--left === 0) done(stores);
    };
  }
}

async function readExisting(config, db, storage) {
  const tx = db.transaction(config.stores, 'readonly');
  let stores;
  countStores(config, tx, (result) => (stores = result));
  await finished(tx);
  const keys = ownKeys(config, storage);
  const counts = { stores, localStorage: keys.length };
  return { counts, hasExistingData: hasUserData(config, counts, keys) };
}

/**
 * Replaces the stores' contents in one transaction: all of it is saved or none. The existing-data
 * check is inside the same transaction, so the app can't save in between.
 */
async function writeStores(config, db, storage, stores, force) {
  const tx = db.transaction(config.stores, 'readwrite');
  const done = finished(tx);
  let refused;
  countStores(config, tx, (before) => {
    try {
      const keys = ownKeys(config, storage);
      const counts = { stores: before, localStorage: keys.length };
      if (!force && hasUserData(config, counts, keys)) {
        refused = new Refused('existing-data', counts);
        return;
      }
      for (const name of config.stores) {
        const store = tx.objectStore(name);
        store.clear();
        for (const { key, value } of stores[name] ?? []) store.put(value, key);
      }
    } catch {
      tx.abort();
    }
  });
  await done;
  if (refused) throw refused;
}

async function readStores(config, db) {
  const tx = db.transaction(config.stores, 'readonly');
  const requests = config.stores.map((name) => {
    const store = tx.objectStore(name);
    return [name, store.getAllKeys(), store.getAll()];
  });
  await finished(tx);
  return Object.fromEntries(
    requests.map(([name, keys, values]) => [name, keys.result.map((key, i) => ({ key, value: values.result[i] }))])
  );
}

async function write(config, { indexedDB, localStorage }, message) {
  const { stores, local } = validateWrite(config, message);
  const db = await openDatabase(config, indexedDB);
  try {
    await writeStores(config, db, localStorage, stores, message.force === true);
    try {
      for (const [key, value] of Object.entries(local)) localStorage.setItem(key, value);
    } catch {
      throw new Refused('storage-failed');
    }
    const saved = await readStores(config, db);
    const savedLocal = {};
    for (const key of Object.keys(local)) {
      const value = localStorage.getItem(key);
      if (value !== null) savedLocal[key] = value;
    }
    const counts = {
      stores: Object.fromEntries(config.stores.map((name) => [name, saved[name].length])),
      localStorage: Object.keys(savedLocal).length,
    };
    const digest = await digestOf(config, saved, savedLocal);
    const countsMatch =
      config.stores.every((name) => counts.stores[name] === (stores[name]?.length ?? 0)) &&
      counts.localStorage === Object.keys(local).length;
    if (!countsMatch || digest !== (await digestOf(config, stores, local))) throw new Refused('verify-failed');
    return { type: 'hp-migrate-result', ok: true, counts, digest };
  } finally {
    db.close();
  }
}

async function ping(config, { indexedDB, localStorage }) {
  const db = await openDatabase(config, indexedDB);
  try {
    const { counts, hasExistingData } = await readExisting(config, db, localStorage);
    return { type: 'hp-migrate-ready', appId: config.appId, hasExistingData, existingCounts: counts };
  } finally {
    db.close();
  }
}

/** Tells an already open copy of the app to reload its stores instead of saving over the new data. */
function notifyOpenTabs(config, win) {
  if (!win.BroadcastChannel) return;
  const channel = new win.BroadcastChannel(config.dbName);
  for (const store of config.stores) channel.postMessage({ store });
  channel.close();
}

/**
 * Returns the message handler. It answers only the portal origin, and only the window that framed
 * (hidden iframe) or opened (tap-opened window) this page. onResult hears each write's outcome.
 */
export function createReceiver(config, win, onResult = () => {}) {
  let queue = Promise.resolve();
  return function handle(event) {
    if (event.origin !== PORTAL_ORIGIN) return undefined;
    const { data, source } = event;
    const fromParent = win.parent !== win && source === win.parent;
    if (!source || !(fromParent || source === win.opener)) return undefined;
    if (data?.type !== 'hp-migrate-ping' && data?.type !== 'hp-migrate-write') return undefined;

    queue = queue.then(async () => {
      let reply;
      try {
        const env = { indexedDB: win.indexedDB, localStorage: win.localStorage };
        reply = data.type === 'hp-migrate-ping' ? await ping(config, env) : await write(config, env, data);
      } catch (error) {
        reply = { type: 'hp-migrate-result', ok: false, reason: error instanceof Refused ? error.reason : 'storage-failed' };
        if (error?.existingCounts) reply.existingCounts = error.existingCounts;
      }
      if (data.type === 'hp-migrate-write') {
        onResult(reply);
        if (reply.ok) notifyOpenTabs(config, win);
      }
      source.postMessage(reply, PORTAL_ORIGIN);
    });
    return queue;
  };
}

if (CONFIG && typeof window !== 'undefined') {
  const status = document.getElementById('status');
  window.addEventListener(
    'message',
    createReceiver(CONFIG, window, (reply) => {
      if (status) status.textContent = reply.ok ? 'On-device save data ready.' : "Couldn't recover save data.";
    })
  );
}
