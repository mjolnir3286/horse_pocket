import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BACKUP_LAYOUT, SUBDOMAIN_ONLY, bridgeConfig, bridgeFiles, writeBridges } from './bridge.mjs';
import { APPS } from './changed-apps.mjs';
import { backupData, backupFile, hasUserData, movedKey, readSaved } from './bridge/page.mjs';
import { backupFilename, readBackup } from '../../packages/shared/published/0.29.2/src/core/backup/format.ts';
import { entriesById, fieldEntries, listEntries } from '../../packages/shared/published/0.29.2/src/core/recordDiff.ts';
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
    const { fields, lists = [], collections = {}, doc, legacy } = config.backup;
    const used = [fields, doc, legacy?.store, ...lists, ...Object.values(collections)].filter(Boolean);
    if (config.backup.shape === 'loft') used.push('library', 'follows', 'view', 'lists');
    if (config.backup.shape === 'shed') used.push('profile', 'foods', 'log', 'plan', 'water_days', 'water_settings', 'journal', 'journal_filter', 'meals');
    if (config.backup.shape === 'couch') used.push('follows', 'watched', 'leads', 'lists');
    for (const name of used) assert.ok(config.stores.includes(name), appId + ': ' + name);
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
    for (const app of [...apps, ...SUBDOMAIN_ONLY, 'portal']) {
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
    for (const app of SUBDOMAIN_ONLY) assert.equal(existsSync(path.join(site, app)), false, app);
    assert.equal(readFileSync(path.join(site, 'portal/index.html'), 'utf8'), 'old');
    assert.ok(existsSync(path.join(site, 'portal/assets/a.js')));
    assert.equal(readFileSync(path.join(site, 'index.html'), 'utf8'), 'old');
    rmSync(path.join(site, 'turn/manifest.webmanifest'));
    assert.throws(() => writeBridges(site), /missing/);
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});

// ---- The other 11 apps (stage 2) ----
import * as leaf from '../../apps/leaf/src/lib/data.ts';
import * as loft from '../../apps/loft/src/lib/books.ts';
import * as pffft from '../../apps/pffft/src/lib/data.ts';
import * as sift from '../../apps/sift/src/lib/data.ts';
import * as stable from '../../apps/stable/src/lib/data.ts';
import * as stall from '../../apps/stall/src/lib/data.ts';
import * as stallStores from '../../apps/stall/src/lib/stores.ts';
import * as tencryption from '../../apps/tencryption/src/lib/data.ts';
import * as wad from '../../apps/wad/src/lib/data.ts';
import * as wadStores from '../../apps/wad/src/lib/stores.ts';
import { start } from './bridge/page.mjs';

// Bleat, Couch and Shed import '@hp/shared', which isn't installed where these tests run in CI, so their
// data versions are checked against the values in their code (bleat/src/lib/data.ts, couch/src/services/backup.ts,
// shed/src/lib/backup.ts).
const versions = {
  bleat: 1, couch: 2, founding: founding.DATA_VERSION, leaf: leaf.DATA_VERSION,
  loft: loft.DATA_VERSION, pffft: pffft.DATA_VERSION, shed: 1, sift: sift.DATA_VERSION,
  stable: stable.DATA_VERSION, stall: stall.DATA_VERSION, tencryption: tencryption.DATA_VERSION,
  turn: turn.DATA_VERSION, wad: wad.DATA_VERSION,
};
const sorted = (items) => [...items].sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
const collectionRecords = (items, id = (item) => item.id) => items.map((item) => ({ key: id(item), value: item }));
const fieldRecords = (fields) => Object.entries(fields).map(([key, value]) => ({ key, value }));
const splitRecords = (split) => Object.fromEntries([...split].map(([store, map]) => [store, records(map)]));

test('all 13 bridged apps get a bridge, and BACKUP_LAYOUT has each data version', () => {
  assert.deepEqual([...apps].sort(), Object.keys(versions).sort());
  assert.equal(apps.length, 13);
  for (const [appId, version] of Object.entries(versions)) assert.equal(BACKUP_LAYOUT[appId].version, version, appId);
});

const at2 = '2026-12-01T00:00:00.000Z';

test("Bleat's Export writes its notes and tags as stored, one record per item", () => {
  const notes = [
    { id: 'n2', title: 'Second', text: 'Two', tags: ['t1'], createdAt: at2, updatedAt: at2 },
    { id: 'n1', title: '', text: 'One', tags: [], createdAt: at2, updatedAt: at2 },
  ];
  const tags = [{ id: 't1', name: 'Work', color: null }];
  const file = backupFile(bridgeConfig('bleat'), { notes: collectionRecords(notes), tags: collectionRecords(tags) });
  const section = JSON.parse(file.text).apps.bleat;
  assert.equal(section.version, 1);
  assert.deepEqual(sorted(section.data.notes), sorted(notes));
  assert.deepEqual(section.data.tags, tags);
});

test("Couch's Export writes its watchlist, watched marks and lead names in Couch's backup shape", () => {
  const follows = [
    { key: 'tv-1', mediaType: 'tv', tmdbId: 1, tvmazeId: 2, title: 'Show', year: '2020', posterPath: null, followedAt: at2 },
    { key: 'movie-5', mediaType: 'movie', tmdbId: 5, tvmazeId: null, title: 'Film', year: '2021', posterPath: null, followedAt: at2 },
  ];
  const watchedEntry = { key: 'movie-9', mediaType: 'movie', tmdbId: 9, tvmazeId: null, title: 'Seen', year: null, posterPath: null };
  const stores = {
    follows: collectionRecords(follows, (f) => f.key),
    watched: collectionRecords([watchedEntry], (w) => w.key),
    leads: [{ key: 'names', value: ['Ada Lovelace'] }],
    lists: [{ key: 'lists', value: [{ id: 'l1', name: 'Date night', itemIds: ['tv-1'] }] }],
  };
  const local = { couch_last_episode_check_v1: at2, couch_hide_watched_v1: 'true', couch_watchlist_only_v1: 'true' };
  const data = JSON.parse(backupFile(bridgeConfig('couch'), stores, new Date(), local).text).apps.couch.data;
  assert.deepEqual(sorted(data.watchlist.follows), sorted(follows));
  assert.deepEqual(data.watchlist.followedLeadNames, ['Ada Lovelace']);
  assert.equal(data.watchlist.lastCheckedAt, at2);
  assert.deepEqual(data.watched, { 'movie-9': watchedEntry });
  assert.deepEqual(data.watchlist.lists, stores.lists[0].value);
  assert.equal(data.settings.hideWatched, true);
  assert.equal(typeof data.settings.welcomeDismissed, 'boolean');
  assert.equal(data.filters.watchlistOnly, true);
  assert.equal(data.filters.upcomingSort, 'date-soonest');
  assert.ok(Array.isArray(data.filters.upcomingPlatforms));
  // The old 'leads' document is read until Couch moves it into field records.
  const old = backupData(bridgeConfig('couch'), { ...stores, leads: [{ key: 'doc', value: { names: ['Grace Hopper'] } }] });
  assert.deepEqual(old.watchlist.followedLeadNames, ['Grace Hopper']);
});

test("Export gives a file Leaf's Import reads back unchanged", () => {
  const data = leaf.sanitizeData({
    banks: [{ id: 'b1', name: 'Bio', questions: [{ id: 'q1', prompt: 'Good?', choices: ['A', 'B'], correctIndices: [0] }] }],
    quizzes: [{ id: 'qz1', name: 'Test', bankIds: ['b1'], questionIds: ['q1'], questionCount: 1 }],
    results: [],
    starterSeeded: true,
  });
  assert.ok(data);
  const back = importBackup(leaf, 'leaf', backupFile(bridgeConfig('leaf'), { leaf: fieldRecords(data) }).text);
  assert.deepEqual(back, data);
});

test("Export gives a file Loft's Import reads back with its library, follows, and lists", () => {
  const library = [{ key: '/works/OL893414W', title: 'Dune', authors: [{ key: 'OL79034A', name: 'Frank Herbert' }], year: 1965, coverId: 11481354, editionKey: null, isbn: null, formats: [] }];
  // A fixed followedAt, so both reads keep it instead of each stamping the current time (which could differ by 1 ms).
  const follows = [{ key: 'OL1A', name: 'Frank Herbert', followedAt: '2026-12-01T00:00:00.000Z' }];
  const view = { hideFinished: false };
  const lists = [{ id: 'l1', name: 'Book club', itemIds: ['/works/OL893414W'] }];
  const stores = { library: collectionRecords(library, (b) => b.key), follows: collectionRecords(follows, (f) => f.key), view: fieldRecords(view), lists: [{ key: 'lists', value: lists }] };
  const read = readBackup(backupFile(bridgeConfig('loft'), stores).text, 'loft');
  assert.equal(read.ok, true, read.message);
  const back = loft.readLoftData(read.data);
  const want = loft.readLoftData({ library, follows, view });
  assert.deepEqual(back.library.map((b) => b.key), ['/works/OL893414W']);
  assert.equal(back.library[0].title, 'Dune');
  assert.deepEqual(back.follows, want.follows);
  assert.equal(back.follows[0].followedAt, '2026-12-01T00:00:00.000Z');
  assert.equal(back.library.length, 1);
  assert.deepEqual(read.data.lists, lists);
  // Without a saved lists record, the Export writes no lists, which Loft reads as none.
  assert.deepEqual(backupData(bridgeConfig('loft'), { ...stores, lists: [] }).lists, []);
  const old = backupData(bridgeConfig('loft'), { ...stores, view: [{ key: 'doc', value: view }] });
  assert.deepEqual(old.view, view);
});

test("Export gives a file Pffft!'s Import reads back unchanged", () => {
  const data = pffft.sanitizeData({ ...pffft.EMPTY_DATA, mode: 'challenge' });
  const creations = pffft.sanitizeCreations([]);
  const stores = { fields: fieldRecords(data), creations: listRecords(creations) };
  const read = readBackup(backupFile(bridgeConfig('pffft'), stores).text, 'pffft');
  assert.equal(read.ok, true, read.message);
  assert.deepEqual(pffft.sanitizeBackup(read.data), { data, creations });
});

test("Shed's Export rebuilds profile, foods, log, plan, water, journal and meals, including the old documents", () => {
  const profile = { units: 'imperial' };
  const foods = [{ id: 'f1', name: 'Rice', createdAt: at2 }];
  const log = [{ id: 'l1', date: '2026-08-15', meal: 'lunch', name: 'Turkey wrap', createdAt: at2 }];
  const plan = [{ id: 'p1', date: '2026-08-16', meal: 'dinner', name: 'Soup', createdAt: at2 }];
  const waterSettings = { unit: 'floz', goalFlOz: 64, show: true, collapsed: false };
  const days = [{ date: '2026-08-15', flOz: 24 }];
  const entries = [{ id: 'j1', kind: 'food', text: 'Note', createdAt: at2 }];
  const meals = [{ id: 'm1', name: 'Oatmeal bowl', category: 'breakfast', itemIds: ['f1'], quantities: { f1: 2 } }];
  const stores = {
    profile: fieldRecords(profile),
    foods: collectionRecords(foods),
    log: collectionRecords(log),
    plan: collectionRecords(plan),
    water_days: collectionRecords(days, (d) => d.date),
    water_settings: fieldRecords(waterSettings),
    journal: collectionRecords(entries),
    journal_filter: [{ key: 'filter', value: ['food'] }],
    meals: [{ key: 'meals', value: meals }],
  };
  const want = { profile, foods, log, plan, water: { settings: waterSettings, days }, journal: { filter: ['food'], entries }, meals };
  assert.deepEqual(backupData(bridgeConfig('shed'), stores), want);
  // Without a saved meals record, the Export writes no meals, which Shed reads as none.
  assert.deepEqual(backupData(bridgeConfig('shed'), { ...stores, meals: [] }).meals, []);
  // Old documents, before Shed moved them into field records.
  const old = backupData(bridgeConfig('shed'), {
    ...stores,
    profile: [{ key: 'doc', value: profile }],
    water_settings: [{ key: 'doc', value: waterSettings }],
    journal_filter: [{ key: 'doc', value: { filter: ['food'] } }],
  });
  assert.deepEqual(old, want);
});

test("Export gives a file Sift's Import reads back unchanged", () => {
  const data = sift.sanitizeData({
    bookmarks: [{ id: 'b1', bookId: 'GEN', chapter: 1, verse: 1, createdAt: at2 }],
    highlights: [{ id: 'x', bookId: 'JHN', chapter: 3, verse: 16, color: 'green' }],
    notes: [{ id: 'n1', text: 'hi', ref: null, createdAt: at2, updatedAt: at2 }],
  });
  assert.ok(data);
  const stores = {
    fields: fieldRecords(sift.dataFields(data)),
    bookmarks: listRecords(data.bookmarks),
    highlights: listRecords(data.highlights),
    notes: listRecords(data.notes),
  };
  assert.deepEqual(importBackup(sift, 'sift', backupFile(bridgeConfig('sift'), stores).text), data);
});

test("Export gives a file Stable's Import reads back unchanged", () => {
  const data = stable.sanitizeData({
    people: [
      { id: 'p-2', first: 'Jo', last: 'Lee', tags: [], phones: [], emails: [] },
      { id: 'p-1', first: 'Sam', last: 'Lee', tags: [], phones: [], emails: [] },
    ],
    meName: 'Kale',
  });
  assert.ok(data);
  const stores = {
    people: listRecords(data.people),
    settings: [{ key: 'doc', value: stable.settingsOf(data) }],
  };
  const back = importBackup(stable, 'stable', backupFile(bridgeConfig('stable'), stores).text);
  assert.deepEqual(back, data);
  assert.deepEqual(back.people.map((p) => p.id), data.people.map((p) => p.id));
});

test("Export gives a file Stall's Import reads back unchanged, including the old single record", () => {
  const ev = (id, title) => ({ id, title, date: '2026-12-20', time: '09:00', endDate: '', endTime: '', note: '', repeat: 'none', createdAt: at2, updatedAt: at2 });
  const data = stall.sanitizeData({ events: [ev('z', 'Oil change'), ev('a', 'Tires')] });
  assert.ok(data);
  assert.equal(data.events.length, 2);
  const stores = { _meta: [{ key: 'split_v1', value: at2 }], ...splitRecords(stallStores.splitData(data)) };
  const back = importBackup(stall, 'stall', backupFile(bridgeConfig('stall'), stores).text);
  assert.deepEqual(back, data);
  assert.deepEqual(back.events.map((e) => e.id), ['z', 'a']);
  const old = { data: [{ key: 'doc', value: data }] };
  assert.deepEqual(importBackup(stall, 'stall', backupFile(bridgeConfig('stall'), old).text), data);
});

test("Export gives a file Tencryption's Import reads back unchanged", () => {
  const data = tencryption.sanitizeData({ ...tencryption.EMPTY_DATA, introSeen: true, sound: false });
  assert.ok(data);
  assert.deepEqual(importBackup(tencryption, 'tencryption', backupFile(bridgeConfig('tencryption'), { fields: fieldRecords(data) }).text), data);
});

test("Export gives a file Wad's Import reads back unchanged, including the old single record", () => {
  const data = wad.sanitizeData({
    timeframe: 'monthly',
    incomeRows: [
      { id: 'b', name: 'Side', category: 'Payroll', amount: 5, timeframe: 'monthly' },
      { id: 'a', name: 'Job', category: 'Payroll', amount: 10, timeframe: 'hourly', hoursPerWeek: 40 },
    ],
    expenses: [{ id: 'e', name: 'Rent', type: 'Bill', amount: 500 }],
  });
  assert.ok(data);
  const stores = { _meta: [{ key: 'split_v1', value: at2 }], ...splitRecords(wadStores.splitData(data)) };
  const back = importBackup(wad, 'wad', backupFile(bridgeConfig('wad'), stores).text);
  assert.deepEqual(back, data);
  assert.deepEqual(back.incomeRows.map((r) => r.id), ['b', 'a']);
  assert.deepEqual(importBackup(wad, 'wad', backupFile(bridgeConfig('wad'), { data: [{ key: 'doc', value: data }] }).text), data);
});

test('bridge Export file names match the shared backup file name', () => {
  const now = new Date(2026, 11, 22, 12);
  for (const appId of apps) assert.equal(backupFile(bridgeConfig(appId), {}, now).name, backupFilename(appId, now));
});

// ---- Installed-app Copy link ----

function fakeElement(tag) {
  const el = {
    tag, children: [], attrs: {}, style: {}, dataset: {}, listeners: {}, textContent: '', className: '', hidden: false,
    setAttribute(k, v) { this.attrs[k] = v; },
    append(...kids) { this.children.push(...kids); },
    remove() {},
    select() {},
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    replaceChildren(...kids) { this.children = kids; },
    click() { for (const fn of this.listeners.click ?? []) fn(); },
  };
  return el;
}

/** A bridge page with no saved data, in a browser or an installed app. */
function fakeWindow({ standalone = false, iosStandalone = false, clipboard = true } = {}) {
  const main = fakeElement('main');
  const status = fakeElement('p');
  const actions = fakeElement('div');
  const body = fakeElement('body');
  const copied = [];
  const local = { };
  const win = {
    document: {
      body,
      querySelector: () => main,
      getElementById: (id) => (id === 'status' ? status : actions),
      createElement: fakeElement,
      execCommand: (cmd) => { copied.push('exec:' + cmd); return true; },
    },
    navigator: {
      standalone: iosStandalone,
      clipboard: clipboard ? { writeText: async (t) => void copied.push(t) } : { writeText: async () => { throw new Error('denied'); } },
    },
    matchMedia: (q) => ({ matches: standalone && q === '(display-mode: standalone)' }),
    localStorage: {
      length: 0,
      key: () => null,
      getItem: (k) => local[k] ?? null,
      setItem: (k, v) => { local[k] = v; },
    },
    indexedDB: emptyBrowser({}).indexedDB,
    location: { replace: () => {} },
    setTimeout: (fn) => { fn.name; return 0; },
    addEventListener() {},
  };
  return { win, main, status, actions, copied };
}

const labels = (actions) => actions.children.map((c) => c.textContent);
const tick = () => new Promise((resolve) => setImmediate(resolve));

test('installed apps get Copy link and the installed-app message; browsers keep Open <App>', async () => {
  for (const appId of apps) {
    const config = bridgeConfig(appId);
    for (const mode of [{ standalone: true }, { iosStandalone: true }]) {
      const page = fakeWindow(mode);
      await start(config, page.win);
      assert.equal(page.main.dataset.state, 'empty', appId);
      assert.deepEqual(labels(page.actions), ['Copy link'], appId);
      page.actions.children[0].click();
      await tick();
      assert.deepEqual(page.copied, ['https://' + appId + '.horsepocket.com/'], appId);
      assert.equal(page.actions.children[0].textContent, 'Copied', appId);
    }
    const browser = fakeWindow();
    await start(config, browser.win);
    assert.deepEqual(labels(browser.actions), ['Open ' + config.appName], appId);
  }
});

test('installed apps: the ready message, and Copy link falls back when the clipboard is blocked', async () => {
  const config = bridgeConfig('shed');
  const page = fakeWindow({ standalone: true, clipboard: false });
  page.win.localStorage.length = 0;
  page.win.localStorage.getItem = (k) => (k === movedKey(config) ? at2 : null);
  await start(config, page.win);
  assert.equal(page.main.dataset.state, 'done');
  assert.equal(page.status.textContent, 'Your on-device save data is ready. Open shed.horsepocket.com in your browser to install it again, then remove this old app.');
  assert.deepEqual(labels(page.actions), ['Copy link']);
  page.actions.children[0].click();
  await tick();
  await tick();
  assert.deepEqual(page.copied, ['exec:copy']);

  const browser = fakeWindow();
  browser.win.localStorage.getItem = (k) => (k === movedKey(config) ? at2 : null);
  await start(config, browser.win);
  // A browser with nothing left to move goes straight to the new address.
  assert.equal(browser.main.dataset.state, 'redirect');
  assert.deepEqual(labels(browser.actions), ['Open Shed']);
});

test('every Cloudflare app is either bridged or subdomain-only', () => {
  for (const app of APPS) {
    const bridged = Object.hasOwn(BACKUP_LAYOUT, app);
    const only = SUBDOMAIN_ONLY.includes(app);
    assert.equal(Number(bridged) + Number(only), 1, app);
  }
  assert.equal(Object.keys(BACKUP_LAYOUT).length + SUBDOMAIN_ONLY.length, APPS.length);
});

test('subdomain-only portal tiles link to the app subdomain', () => {
  for (const app of SUBDOMAIN_ONLY) {
    const portal = JSON.parse(readFileSync(new URL(`../../apps/${app}/portal.json`, import.meta.url), 'utf8'));
    const subdomain = JSON.parse(readFileSync(new URL(`../../apps/${app}/subdomain.json`, import.meta.url), 'utf8'));
    assert.equal(portal.path, subdomain.appUrl, app);
  }
});

test('writeBridges fails before changing the site when a subdomain-only folder is missing', () => {
  const site = mkdtempSync(path.join(os.tmpdir(), 'bridge-'));
  const put = (file, text = 'old') => {
    mkdirSync(path.dirname(path.join(site, file)), { recursive: true });
    writeFileSync(path.join(site, file), text);
  };
  try {
    for (const app of [...apps, 'portal']) {
      for (const file of ['index.html', 'favicon.svg', 'manifest.webmanifest', 'icons/icon-192.png']) put(app + '/' + file);
    }
    assert.throws(() => writeBridges(site), /missing/);
    assert.equal(readFileSync(path.join(site, apps[0], 'index.html'), 'utf8'), 'old');
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});
