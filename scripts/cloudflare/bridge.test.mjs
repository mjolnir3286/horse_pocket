import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BACKUP_LAYOUT, bridgeConfig, bridgeFiles, writeBridges } from './bridge.mjs';
import { backupData, backupFile, hasUserData, movedKey, readSaved } from './bridge/page.mjs';
import { backupFilename, readBackup } from '../../packages/shared/published/0.29.1/src/core/backup/format.ts';
import { entriesById, fieldEntries, listEntries } from '../../packages/shared/published/0.29.1/src/core/recordDiff.ts';
import * as founding from '../../apps/founding/src/lib/data.ts';
import * as turn from '../../apps/turn/src/lib/data.ts';
import * as turnStores from '../../apps/turn/src/lib/stores.ts';

const apps = Object.keys(BACKUP_LAYOUT);
const records = (map) => [...map].map(([key, value]) => ({ key, value })).sort((a, b) => (a.key < b.key ? -1 : 1));
const listRecords = (items) => records(listEntries(items, (item) => item.id));

/** What prepareImport in the app's App.tsx does with a backup file's text. */
function importBackup(lib, appId, text) {
  const read = readBackup(text, appId);
  assert.equal(read.ok, true, read.message);
  assert.ok(read.dataVersion <= lib.DATA_VERSION);
  return lib.sanitizeData(read.data);
}

const at = '2026-12-01T00:00:00.000Z';
// Ids sort in the opposite order to the saved order, so order has to come from the positions.
const foundingData = {
  read: ['federalist/51'],
  lastRead: { docId: 'federalist', sectionId: '51' },
  bookmarks: [
    { id: 'z', docId: 'federalist', sectionId: '51', para: 2, createdAt: at },
    { id: 'a', docId: 'federalist', sectionId: '10', para: null, createdAt: at },
  ],
  highlights: [{ id: 'federalist/51/2', docId: 'federalist', sectionId: '51', para: 2, color: 'green' }],
  notes: [{ id: 'n', ref: null, text: 'A note', createdAt: at, updatedAt: at }],
};
const turnData = {
  wheel: ['Pizza', 'Tacos'],
  lists: [
    { id: 'z', name: 'Dinner', entries: ['Pizza'] },
    { id: 'a', name: 'Chores', entries: ['Dishes'] },
  ],
  recent: ['Pizza'],
  settings: { vibrate: true },
  d20Crits: { successes: 2, failures: 1 },
};
const foundingStores = {
  fields: records(fieldEntries(founding.dataFields(foundingData))),
  bookmarks: listRecords(foundingData.bookmarks),
  highlights: listRecords(foundingData.highlights),
  notes: listRecords(foundingData.notes),
  achievements: [{ key: 'x', value: { id: 'x' } }],
};
const turnSplit = turnStores.splitData(turnData);
const turnSaved = {
  _meta: [{ key: 'split_v1', value: at }],
  fields: records(turnSplit.get('fields')),
  lists: records(turnSplit.get('lists')),
};

test('BACKUP_LAYOUT matches each app: data version and stores', () => {
  assert.equal(BACKUP_LAYOUT.founding.version, founding.DATA_VERSION);
  assert.equal(BACKUP_LAYOUT.turn.version, turn.DATA_VERSION);
  assert.deepEqual(BACKUP_LAYOUT.founding.lists, [...founding.LIST_STORES]);
  assert.equal(BACKUP_LAYOUT.turn.legacy.store, turn.DATA_STORE);
  assert.deepEqual(BACKUP_LAYOUT.turn.lists, [turnStores.STORES.lists]);
  for (const appId of apps) {
    const config = bridgeConfig(appId);
    const { fields, lists } = config.backup;
    for (const name of [fields, ...lists]) assert.ok(config.stores.includes(name), name);
  }
});

test("Export gives a file Founding's Import reads back unchanged", () => {
  const config = bridgeConfig('founding');
  const now = new Date(2026, 11, 22, 12);
  const file = backupFile(config, foundingStores, now);
  assert.equal(file.name, backupFilename('founding', now));
  assert.deepEqual(importBackup(founding, 'founding', file.text), founding.sanitizeData(foundingData));
  assert.deepEqual(importBackup(founding, 'founding', file.text).bookmarks.map((b) => b.id), ['z', 'a']);
});

test("Export gives a file Turn's Import reads back unchanged", () => {
  const file = backupFile(bridgeConfig('turn'), turnSaved);
  assert.deepEqual(importBackup(turn, 'turn', file.text), turn.sanitizeData(turnData));
});

test("Turn's old single record is exported until Turn has split it up", () => {
  const config = bridgeConfig('turn');
  const doc = { store: 'data', key: 'doc' };
  const old = { [doc.store]: [{ key: doc.key, value: turnData }] };
  assert.deepEqual(backupData(config, old), turnData);
  assert.deepEqual(backupData(config, { ...turnSaved, ...old, data: [{ key: 'doc', value: { wheel: ['stale'] } }] }).wheel, turnData.wheel);
});

test('_meta and the legal acknowledgment alone are not saved data', () => {
  const config = bridgeConfig('turn');
  const none = { stores: { _meta: turnSaved._meta, lists: [] }, local: { turn_legal_ack_v1: '{}' } };
  assert.equal(hasUserData(config, none), false);
  assert.equal(hasUserData(config, { stores: turnSaved, local: {} }), true);
  assert.equal(hasUserData(config, { stores: {}, local: { turn_other: '1' } }), true);
});

/** localStorage, and an IndexedDB where no database exists yet: opening one starts an upgrade. */
function emptyBrowser(local) {
  const keys = Object.keys(local);
  let created = false;
  return {
    created: () => created,
    localStorage: { length: keys.length, key: (i) => keys[i], getItem: (k) => local[k] ?? null },
    indexedDB: {
      open(name, version) {
        assert.equal(version, undefined);
        const request = {};
        setImmediate(() => {
          let aborted = false;
          request.transaction = { abort: () => (aborted = true) };
          request.onupgradeneeded();
          created = !aborted;
          request.onerror({ preventDefault() {} });
        });
        return request;
      },
    },
  };
}

test('reading never creates a database, and leaves out other apps and the moved mark', async () => {
  const config = bridgeConfig('founding');
  const env = emptyBrowser({ founding_add_button_v1: '{}', [movedKey(config)]: at, turn_x: '1' });
  assert.deepEqual(await readSaved(config, env), { stores: {}, local: { founding_add_button_v1: '{}' } });
  assert.equal(env.created(), false);
});

test('bridge pages: exact CSP, nothing inline, and versioned files', () => {
  for (const appId of apps) {
    const config = bridgeConfig(appId);
    const files = bridgeFiles(config);
    const html = files['index.html'];
    assert.ok(
      html.includes(
        "content=\"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; frame-src https://" + appId + '.horsepocket.com"'
      )
    );
    assert.doesNotMatch(html, /<style|style=|\son\w+=|<script(?![^>]*\ssrc=)/);
    assert.doesNotMatch(html + files['sw.js'], /\{\{/);
    const version = /bridge\.js\?v=(\w+)/.exec(html)[1];
    assert.ok(files['bridge.js'].includes("'./receiver.js?v=" + version + "'"));
    assert.ok(files['bridge.js'].includes('"appId":"' + appId + '"'));
    assert.doesNotMatch(files['bridge.js'], /deleteDatabase|\.clear\(\)|removeItem|readwrite/);
    assert.doesNotMatch(files['sw.js'].replace(/^\/\/.*$/gm, ''), /indexedDB|localStorage|'fetch'/);
    assert.ok(files['sw.js'].includes("'" + appId + "-shell-'"));
  }
});

test('writeBridges replaces only the moved apps, keeping icons and manifest', () => {
  const site = mkdtempSync(path.join(os.tmpdir(), 'bridge-'));
  const put = (file, text = 'old') => {
    mkdirSync(path.dirname(path.join(site, file)), { recursive: true });
    writeFileSync(path.join(site, file), text);
  };
  try {
    for (const app of [...apps, 'shed']) {
      for (const file of ['index.html', 'sw.js', 'favicon.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'assets/a.js']) {
        put(app + '/' + file);
      }
    }
    put('index.html');
    writeBridges(site);
    for (const app of apps) {
      assert.deepEqual(readdirSync(path.join(site, app)).sort(), [
        'bridge.css', 'bridge.js', 'favicon.svg', 'icons', 'index.html', 'manifest.webmanifest', 'receiver.js', 'sw.js',
      ]);
      assert.equal(readFileSync(path.join(site, app, 'manifest.webmanifest'), 'utf8'), 'old');
    }
    assert.equal(readFileSync(path.join(site, 'shed/index.html'), 'utf8'), 'old');
    assert.ok(existsSync(path.join(site, 'shed/assets/a.js')));
    assert.equal(readFileSync(path.join(site, 'index.html'), 'utf8'), 'old');
    rmSync(path.join(site, 'turn/manifest.webmanifest'));
    assert.throws(() => writeBridges(site), /missing/);
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});
