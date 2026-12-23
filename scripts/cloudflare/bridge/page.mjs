// The one-time bridge at https://horsepocket.com/<app>/ for an app that moved to its own subdomain
// (#228). bridge.mjs copies this file to bridge.js with the app's settings as CONFIG.
//
// It reads the app's saved data here, hands it to the /migrate receiver on the subdomain (see
// migrate-receiver/receiver.mjs for the messages) and checks what was saved. It never deletes or
// changes the old data. The only thing it writes here is a "moved" mark in localStorage.
import { digestOf } from '../migrate-receiver/receiver.mjs';

const CONFIG = null; /* HP_BRIDGE_CONFIG */

export const TIMING = { handshake: 5000, popupHandshake: 30000, write: 30000, every: 250, redirect: 2000 };

export const movedKey = (config) => config.localStoragePrefix + 'migrated_to_subdomain_v1';
const receiverUrl = (config) => new URL('migrate/', config.appUrl).href;

/** This app's localStorage entries, without the moved mark. */
function readLocal(config, storage) {
  const local = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key === null || !key.startsWith(config.localStoragePrefix) || key === movedKey(config)) continue;
    const value = storage.getItem(key);
    if (value !== null) local[key] = value;
  }
  return local;
}

/** Opens the app's database only if it is already there: a new one is never created. */
function openExisting(config, idb) {
  return new Promise((resolve, reject) => {
    let missing = false;
    const request = idb.open(config.dbName);
    request.onupgradeneeded = () => {
      // Only a database that did not exist is "upgraded" when opened without a version.
      missing = true;
      request.transaction.abort();
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = (event) => {
      event?.preventDefault?.();
      if (missing) resolve(null);
      else reject(request.error ?? new Error('storage-unavailable'));
    };
  });
}

/** Every record of the app's stores, as { <store>: [{ key, value }] }. */
async function readStores(config, idb) {
  const db = await openExisting(config, idb);
  if (!db) return {};
  try {
    const names = config.stores.filter((name) => db.objectStoreNames.contains(name));
    if (names.length === 0) return {};
    const tx = db.transaction(names, 'readonly');
    const requests = names.map((name) => [name, tx.objectStore(name).getAllKeys(), tx.objectStore(name).getAll()]);
    await new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('storage-failed'));
      tx.onabort = () => reject(tx.error ?? new Error('storage-failed'));
    });
    return Object.fromEntries(
      requests.map(([name, keys, values]) => [name, keys.result.map((key, i) => ({ key, value: values.result[i] }))])
    );
  } finally {
    db.close();
  }
}

/** Throws if storage can't be read, so unreadable data is never taken for no data. */
export async function readSaved(config, { indexedDB, localStorage }) {
  return { stores: await readStores(config, indexedDB), local: readLocal(config, localStorage) };
}

/** The same rule as the receiver: _meta and the legal acknowledgment alone are not saved data. */
export function hasUserData(config, { stores, local }) {
  const records = Object.entries(stores).some(([name, entries]) => name !== '_meta' && entries.length > 0);
  return records || Object.keys(local).some((key) => key !== config.localStoragePrefix + 'legal_ack_v1');
}

/** A list saved one record per item ({ position, value }), back in order (as @hp/shared reads it). */
function orderedList(entries = []) {
  return entries
    .filter((e) => typeof e.value === 'object' && e.value !== null && 'value' in e.value)
    .map(({ key, value }) => ({
      key: String(key),
      position: Number.isFinite(value.position) ? value.position : Number.MAX_SAFE_INTEGER,
      value: value.value,
    }))
    .sort((a, b) => a.position - b.position || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map((row) => row.value);
}

const values = (entries = []) => entries.map((e) => e.value);
const fieldsOf = (entries = []) => Object.fromEntries(entries.map((e) => [e.key, e.value]));

/** A document store's one record ('doc'), as older versions saved it. */
const docOf = (entries = []) => entries.find((e) => e.key === 'doc')?.value;
const isRecord = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Field records, or the old document if the app hasn't moved them into fields yet (#152).
 * Same rule as the apps: a 'doc' record means the old layout.
 */
function oldDocOrFields(entries = []) {
  const fields = fieldsOf(entries);
  return Object.hasOwn(fields, 'doc') ? fields.doc : fields;
}

function parseJson(text) {
  if (typeof text !== 'string') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Loft: library and follows one record per item, view as field records (or the old 'view' document), and custom lists as the 'lists' field record. */
function loftData(stores) {
  const { lists } = fieldsOf(stores.lists);
  return {
    library: values(stores.library),
    follows: values(stores.follows),
    view: oldDocOrFields(stores.view) ?? null,
    lists: Array.isArray(lists) ? lists : [],
  };
}

/** Shed: profile, water settings and journal filter as field records (or old documents), meals as the 'meals' field record, the rest one record per item. */
function shedData(stores) {
  const { meals } = fieldsOf(stores.meals);
  const filterFields = fieldsOf(stores.journal_filter);
  const filter = Object.hasOwn(filterFields, 'filter')
    ? filterFields.filter
    : isRecord(filterFields.doc)
      ? filterFields.doc.filter
      : undefined;
  return {
    profile: oldDocOrFields(stores.profile),
    foods: values(stores.foods),
    log: values(stores.log),
    plan: values(stores.plan),
    water: { settings: oldDocOrFields(stores.water_settings), days: values(stores.water_days) },
    journal: { filter, entries: values(stores.journal) },
    meals: Array.isArray(meals) ? meals : [],
  };
}

/**
 * Couch: follows and watched marks one record per title (watched marks keyed by title in the backup),
 * lead names as the 'names' field record (or the old 'leads' document), and custom lists as the 'lists' field record. The small settings come from
 * Couch's prefixed localStorage keys; its unprefixed preference keys are left at their defaults.
 */
function couchData(stores, local) {
  const leads = fieldsOf(stores.leads);
  const leadNames = Object.hasOwn(leads, 'names') ? leads.names : isRecord(leads.doc) ? leads.doc.names : [];
  const watched = {};
  for (const entry of values(stores.watched)) {
    if (isRecord(entry) && typeof entry.key === 'string') watched[entry.key] = entry;
  }
  const { lists } = fieldsOf(stores.lists);
  const lastCheckedAt = local.couch_last_episode_check_v1;
  const myServices = parseJson(local.couch_my_services_v1);
  const watchlistOnly = parseJson(local.couch_watchlist_only_v1) === true;
  return {
    watchlist: {
      follows: values(stores.follows),
      followedLeadNames: Array.isArray(leadNames) ? leadNames : [],
      lastCheckedAt: typeof lastCheckedAt === 'string' ? lastCheckedAt : null,
      lists: Array.isArray(lists) ? lists : [],
    },
    watched,
    settings: {
      welcomeDismissed: false,
      discoverTypeFilter: 'all',
      hideWatched: local.couch_hide_watched_v1 === 'true',
      myServices: Array.isArray(myServices) ? myServices : [],
    },
    filters: {
      watchlistOnly,
      upcomingStatus: watchlistOnly ? 'followed' : 'all',
      upcomingPlatforms: [],
      upcomingSort: 'date-soonest',
    },
  };
}

/** The app's data as one object, the shape its Export writes and its Import reads. */
export function backupData(config, stores, local = {}) {
  const layout = config.backup;
  const { fields, lists = [], collections = {}, rename = {}, legacy, doc, shape } = layout;
  // An older version kept everything in one record, until the app split it up.
  if (legacy && !stores._meta?.some((e) => e.key === legacy.splitMark)) {
    const old = stores[legacy.store]?.find((e) => e.key === legacy.key);
    if (old) return old.value;
  }
  if (shape === 'loft') return loftData(stores);
  if (shape === 'shed') return shedData(stores);
  if (shape === 'couch') return couchData(stores, local);
  const data = fields ? fieldsOf(stores[fields]) : {};
  if (doc) {
    const settings = docOf(stores[doc]);
    if (isRecord(settings)) Object.assign(data, settings);
  }
  for (const [key, store] of Object.entries(collections)) data[key] = values(stores[store]);
  for (const name of lists) data[rename[name] ?? name] = orderedList(stores[name]);
  return data;
}

/** The unprotected Horse Pocket backup file (packages/shared, core/backup/format.ts). */
export function backupFile(config, stores, now = new Date(), local = {}) {
  const pad = (n) => String(n).padStart(2, '0');
  const date = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  const backup = {
    format: 'horse-pocket-backup',
    version: 1,
    exportedAt: now.toISOString(),
    apps: { [config.appId]: { version: config.backup.version, data: backupData(config, stores, local) } },
  };
  return { name: 'hp-' + config.appId + '-' + date + '.json', text: JSON.stringify(backup, null, 2) };
}

/**
 * Posts a message to the receiver in peer and waits for a reply of one of the wanted types. With
 * every, the message is sent again until answered, because the receiver may still be loading.
 */
function ask(win, config, peer, message, wanted, timeout, every) {
  const origin = new URL(config.appUrl).origin;
  return new Promise((resolve, reject) => {
    const send = () => peer.postMessage(message, origin);
    const end = (finish, value) => {
      win.clearTimeout(timer);
      win.clearInterval(repeat);
      win.removeEventListener('message', hear);
      finish(value);
    };
    const hear = (event) => {
      if (event.origin !== origin || event.source !== peer || !wanted.includes(event.data?.type)) return;
      end(resolve, event.data);
    };
    const timer = win.setTimeout(() => end(reject, new Error('timeout')), timeout);
    const repeat = win.setInterval(() => {
      // A tab-opened receiver that the user closed will never answer.
      if (peer.closed) end(reject, new Error('closed'));
      else if (every) send();
    }, every || TIMING.every);
    win.addEventListener('message', hear);
    send();
  });
}

/**
 * Moves the saved data to the receiver in peer. Returns 'done', or 'conflict' when the new address
 * already has saved data and force is not set. Throws if anything fails or can't be verified.
 */
export async function transfer(config, win, peer, { force = false, handshake = TIMING.handshake } = {}) {
  const ready = await ask(win, config, peer, { type: 'hp-migrate-ping' }, ['hp-migrate-ready', 'hp-migrate-result'], handshake, TIMING.every);
  if (ready.type !== 'hp-migrate-ready' || ready.appId !== config.appId) throw new Error(ready.reason ?? 'wrong-app');
  if (ready.hasExistingData && !force) return 'conflict';
  const { stores, local } = await readSaved(config, win);
  const message = { type: 'hp-migrate-write', appId: config.appId, dbName: config.dbName, stores, localStorage: local };
  if (force) message.force = true;
  const result = await ask(win, config, peer, message, ['hp-migrate-result'], TIMING.write);
  if (!result.ok && result.reason === 'existing-data' && !force) return 'conflict';
  if (!result.ok) throw new Error(result.reason);
  if (result.digest !== (await digestOf(config, stores, local))) throw new Error('verify-failed');
  win.localStorage.setItem(movedKey(config), new Date().toISOString());
  return 'done';
}

export function start(config, win) {
  const doc = win.document;
  const main = doc.querySelector('main');
  const status = doc.getElementById('status');
  const actions = doc.getElementById('actions');
  const host = new URL(config.appUrl).host;
  const openLabel = 'Open ' + config.appName;
  const standalone = () =>
    win.matchMedia('(display-mode: standalone)').matches || win.navigator.standalone === true;
  let frame = null;

  const text = {
    moving: 'Recovering on-device save data…',
    done: standalone()
      ? 'Your on-device save data is ready. Open ' + host + ' in your browser to install it again, then remove this old app.'
      : 'Your on-device save data is ready. If you installed this app, install it again from ' + host + '.',
    nothing: 'If you installed this app, install it again from ' + host + '.',
    fallback: 'Tap below to recover your on-device save data.',
    conflict: 'The new address already has on-device save data.',
    exportFailed: "Couldn't recover save data.",
  };

  const button = (label, onClick, secondary) => {
    const el = doc.createElement('button');
    el.type = 'button';
    el.textContent = label;
    if (secondary) el.className = 'secondary';
    el.addEventListener('click', onClick);
    return el;
  };
  const openLink = (onClick) => {
    const el = doc.createElement('a');
    el.href = config.appUrl;
    el.textContent = openLabel;
    if (onClick) el.addEventListener('click', onClick);
    return el;
  };
  /** Copies text: the clipboard API, else a hidden text area and the older copy command. */
  const copyText = async (value) => {
    try {
      await win.navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to the older way.
    }
    try {
      const area = doc.createElement('textarea');
      area.value = value;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      doc.body.append(area);
      area.select();
      const ok = doc.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  };
  /** An installed copy can't open the new address in the browser, so it offers the link to copy instead. */
  const copyLink = () => {
    const el = button('Copy link', async () => {
      if (!(await copyText(config.appUrl))) return;
      el.textContent = 'Copied';
      win.setTimeout(() => {
        el.textContent = 'Copy link';
      }, 2000);
    });
    return el;
  };
  const openAction = (onClick) => (standalone() ? copyLink() : openLink(onClick));
  const show = (state, message, ...controls) => {
    main.dataset.state = state;
    status.textContent = message;
    actions.replaceChildren(...controls);
  };
  const markMoved = () => {
    try {
      win.localStorage.setItem(movedKey(config), new Date().toISOString());
    } catch {
      // The bridge will just ask again next time.
    }
  };
  const goToApp = () => win.location.replace(config.appUrl);

  const showDone = () => {
    show('done', text.done, openAction());
    if (!standalone()) win.setTimeout(goToApp, TIMING.redirect);
  };

  const exportBackup = async () => {
    try {
      const { stores, local } = await readSaved(config, win);
      const file = backupFile(config, stores, new Date(), local);
      const url = win.URL.createObjectURL(new win.Blob([file.text], { type: 'application/json' }));
      const link = doc.createElement('a');
      link.href = url;
      link.download = file.name;
      doc.body.append(link);
      link.click();
      link.remove();
      win.setTimeout(() => win.URL.revokeObjectURL(url), 1000);
    } catch {
      status.textContent = text.exportFailed;
    }
  };

  const showFallback = () =>
    show('fallback', text.fallback, button('Recover save data', () => recoverInTab(false)), button('Export', exportBackup, true));

  const showConflict = (replace) =>
    show('conflict', text.conflict, openAction(markMoved), button('Replace with previous data', replace, true));

  /** Runs the transfer through a tab opened by this tap. */
  async function recoverInTab(force) {
    const tab = win.open(receiverUrl(config), '_blank');
    if (!tab) return showFallback();
    show('moving', text.moving);
    try {
      const outcome = await transfer(config, win, tab, { force, handshake: TIMING.popupHandshake });
      if (outcome === 'done') return showDone();
      // The question is on this page, so don't leave the other tab in front of it.
      tab.close();
      showConflict(() => recoverInTab(true));
    } catch {
      showFallback();
    }
  }

  /** Runs the transfer through a hidden frame. */
  async function recoverInFrame(force) {
    show('moving', text.moving);
    try {
      if (!frame) {
        frame = doc.createElement('iframe');
        frame.hidden = true;
        frame.title = config.appName;
        frame.src = receiverUrl(config);
        doc.body.append(frame);
      }
      const outcome = await transfer(config, win, frame.contentWindow, { force });
      if (outcome === 'done') return showDone();
      showConflict(() => recoverInFrame(true));
    } catch {
      frame?.remove();
      frame = null;
      showFallback();
    }
  }

  async function run() {
    let moved = false;
    let saved = null;
    try {
      moved = win.localStorage.getItem(movedKey(config)) !== null;
      if (!moved) saved = await readSaved(config, win);
    } catch {
      return showFallback();
    }
    if (!moved && hasUserData(config, saved)) return recoverInFrame(false);
    if (standalone()) return moved ? show('done', text.done, openAction()) : show('empty', text.nothing, openAction());
    show('redirect', '', openLink());
    goToApp();
  }

  win.navigator.serviceWorker?.register('sw.js').catch(() => {});
  return run();
}

if (CONFIG && typeof window !== 'undefined') start(CONFIG, window);
