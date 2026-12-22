import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEADERS, hpSubdomain, receiverFiles, rewriteManifest, rewriteServiceWorker, rewriteSite } from './subdomain.mjs';
import { ensureProject, hasProject } from './ensure-project.mjs';

const root = new URL('../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const APPS = ['founding', 'turn'];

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
    const source = app === 'turn' ? file('src/lib/stores.ts') : file('src/lib/data.ts');
    const names = [...source.matchAll(/_STORE = '(\w+)'/g)];
    if (app === 'turn') {
      names.push(...file('src/lib/data.ts').matchAll(/_STORE = '(\w+)'/g));
      names.push(...source.matchAll(/^ {2}\w+: '(\w+)',$/gm));
    }
    assert.equal(config.appId, app);
    assert.equal(config.dbName, app + '_data');
    assert.equal(config.localStoragePrefix, app + '_');
    assert.equal(config.appUrl, 'https://' + app + '.horsepocket.com/');
    assert.equal(config.dbVersion, Number(/export const DB_VERSION = (\d+);/.exec(source)[1]));
    assert.deepEqual([...config.stores].sort(), ['_meta', 'achievements', ...names.map((m) => m[1])].sort());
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
