import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEADERS, hpSubdomain, receiverFiles, rewriteManifest, rewriteServiceWorker, rewriteSite } from './subdomain.mjs';
import { ensureProject, hasProject } from './ensure-project.mjs';

const root = new URL('../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const APPS = [
  'bleat',
  'couch',
  'founding',
  'handkerchief',
  'jockey',
  'leaf',
  'loft',
  'pffft',
  'shed',
  'sift',
  'stable',
  'stall',
  'tencryption',
  'turn',
  'vibeco',
  'wad',
];

// Each app's IndexedDB, read from its openAppDatabase call and store constants. dbVersion is 1 when
// the app passes no version. Update subdomain.json and this table together.
const DATABASES = {
  bleat: { dbVersion: 2, stores: ['_meta', 'notes', 'tags', 'achievements'] },
  couch: { dbVersion: 3, stores: ['_meta', 'follows', 'alerts', 'watched', 'leads', 'lists', 'achievements'] },
  founding: { dbVersion: 1, stores: ['_meta', 'fields', 'bookmarks', 'highlights', 'notes', 'achievements'] },
  handkerchief: { dbVersion: 1, stores: ['_meta', 'fields', 'rooms', 'creations', 'achievements'] },
  jockey: { dbVersion: 1, stores: ['_meta', 'fields', 'sites', 'satellites', 'links', 'achievements'] },
  leaf: { dbVersion: 1, stores: ['_meta', 'leaf', 'achievements'] },
  loft: { dbVersion: 3, stores: ['_meta', 'library', 'follows', 'view', 'lists', 'achievements'] },
  pffft: { dbVersion: 1, stores: ['_meta', 'fields', 'creations', 'achievements'] },
  shed: {
    dbVersion: 3,
    stores: ['_meta', 'profile', 'foods', 'log', 'plan', 'water_days', 'water_settings', 'journal', 'journal_filter', 'meals', 'achievements'],
  },
  sift: { dbVersion: 1, stores: ['_meta', 'fields', 'bookmarks', 'highlights', 'notes', 'achievements'] },
  stable: { dbVersion: 2, stores: ['_meta', 'people', 'settings', 'alert_items', 'achievements'] },
  stall: { dbVersion: 5, stores: ['_meta', 'alerts', 'data', 'events', 'alert_items', 'achievements'] },
  tencryption: { dbVersion: 1, stores: ['_meta', 'fields'] },
  turn: { dbVersion: 3, stores: ['_meta', 'data', 'lists', 'fields', 'achievements'] },
  vibeco: { dbVersion: 1, stores: ['_meta', 'fields', 'achievements'] },
  wad: { dbVersion: 3, stores: ['_meta', 'data', 'income', 'taxes', 'expenses', 'fields', 'achievements'] },
};

test('the plugin is off unless HP_SUBDOMAIN is 1', () => {
  assert.deepEqual(hpSubdomain({ appId: 'turn' }, {}), []);
  assert.deepEqual(hpSubdomain({ appId: 'turn' }, { HP_SUBDOMAIN: '0' }), []);
  assert.equal(hpSubdomain({ appId: 'turn' }, { HP_SUBDOMAIN: '1' }).config().base, '/');
});

for (const app of APPS) {
  const file = (name) => read('apps/' + app + '/' + name);
  const config = JSON.parse(file('subdomain.json'));

  test(app + ': the real sources can be rewritten for the subdomain', () => {
    const site = rewriteSite(file('src/config/site.ts'), app);
    assert.match(site, /export const BASE_PATH = '\/';/);
    assert.match(site, /portalUrl: 'https:\/\/horsepocket\.com\/',/);

    const manifest = JSON.parse(rewriteManifest(file('public/manifest.webmanifest'), app));
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.scope, '/');
    for (const icon of manifest.icons) assert.ok(!icon.src.startsWith('/' + app + '/'), icon.src);

    assert.match(rewriteServiceWorker(file('public/sw.js')), /url\.pathname\.startsWith\('\/migrate\/'\)\) return;/);
  });

  test(app + ': subdomain.json matches the database the app opens', () => {
    assert.equal(config.appId, app);
    assert.equal(config.dbName, app + '_data');
    assert.equal(config.localStoragePrefix, app + '_');
    assert.equal(config.appUrl, 'https://' + app + '.horsepocket.com/');
    assert.equal(config.appName, JSON.parse(file('portal.json')).name);
    assert.equal(config.dbVersion, DATABASES[app].dbVersion);
    assert.deepEqual([...config.stores].sort(), [...DATABASES[app].stores].sort());
    // The app opens this database with the same version (none means 1).
    const open = /openAppDatabase\(\{[^}]*\}\)/.exec(file('src/App.tsx'));
    assert.ok(open, app + ': openAppDatabase call not found in src/App.tsx');
    const version = /version: (\w+)/.exec(open[0]);
    let dbVersion = 1;
    if (version) {
      const sources = ['src/lib/data.ts', 'src/lib/stores.ts', 'src/lib/persist.ts', 'src/services/persist.ts']
        .map((name) => {
          try {
            return file(name);
          } catch {
            return '';
          }
        })
        .join('\n');
      const declared = new RegExp('export const ' + version[1] + ' = (\\d+);').exec(sources);
      dbVersion = declared ? Number(declared[1]) : Number(version[1]);
    }
    assert.equal(config.dbVersion, dbVersion, app + ': dbVersion');
    assert.match(file('vite.config.ts'), /hpSubdomain\(subdomain\)/);
  });

  test(app + ': the receiver files carry the config and nothing inline', () => {
    const files = receiverFiles(config);
    assert.ok(files['migrate/migrate.js'].includes('const CONFIG = ' + JSON.stringify(config) + ';'));
    const html = files['migrate/index.html'];
    assert.doesNotMatch(html, /\{\{|<style|style=|\son\w+=/);
    assert.equal(html.match(/<script/g).length, 1);
    assert.match(html, /<script type="module" src="\/migrate\/migrate\.js"><\/script>/);
  });
}

test('a source file that changed shape fails the build instead of shipping the wrong paths', () => {
  assert.throws(() => rewriteSite('export const BASE_PATH = "/x/";', 'turn'), /expected exactly one/);
  assert.throws(() => rewriteServiceWorker("self.addEventListener('fetch', () => {});"), /expected exactly one/);
  assert.throws(() => rewriteManifest('{"start_url":"/elsewhere/","scope":"/turn/","icons":[]}', 'turn'), /unexpected path/);
});

test('_headers limits who can frame /migrate and sets no HSTS', () => {
  assert.equal(HEADERS.match(/frame-ancestors https:\/\/horsepocket\.com/g).length, 2);
  assert.doesNotMatch(HEADERS, /Strict-Transport-Security|includeSubDomains/);
});

test('a Pages project is created only when the list does not have it', () => {
  const calls = [];
  const run = (args) => (calls.push(args.join(' ')), JSON.stringify([{ 'Project Name': 'hp-turn' }]));
  assert.equal(ensureProject('hp-turn', run), 'exists');
  assert.equal(calls.length, 1);
  assert.equal(ensureProject('hp-founding', run), 'created');
  assert.equal(calls.at(-1), 'pages project create hp-founding --production-branch=main');
  assert.throws(() => hasProject('Authentication error', 'hp-turn'));
  assert.throws(() => hasProject('[{}]', 'hp-turn'), /Unexpected output/);
  assert.throws(() => ensureProject('hp-turn', () => { throw new Error('API down'); }), /API down/);
});
