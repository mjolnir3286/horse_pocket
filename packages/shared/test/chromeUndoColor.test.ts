import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// UI components are .tsx, which the strip-types test runner can't load, so they are compiled to a temp folder first.
const root = fileURLToPath(new URL('..', import.meta.url));
const out = mkdtempSync(join(root, 'node_modules', '.hp-shared-chrome-'));
execFileSync(
  process.execPath,
  [
    join(root, 'node_modules/typescript/bin/tsc'),
    '--ignoreConfig',
    'src/ui/components/AppChrome.tsx',
    'src/ui/components/Toast.tsx',
    'src/ui/components/ConfirmSheet.tsx',
    'src/ui/components/ColorSelect.tsx',
    '--jsx', 'react-jsx',
    '--module', 'nodenext',
    '--moduleResolution', 'nodenext',
    '--target', 'es2022',
    '--rewriteRelativeImportExtensions',
    '--skipLibCheck',
    '--outDir', out,
  ],
  { cwd: root }
);
process.on('exit', () => rmSync(out, { recursive: true, force: true }));

const load = (name: string) => import(pathToFileURL(join(out, 'components', `${name}.js`)).href);
const { AppChrome } = await load('AppChrome');
const { Toast, toastDuration, TOAST_MS, TOAST_ACTION_MS } = await load('Toast');
const { ConfirmSheet } = await load('ConfirmSheet');
const { ColorSelect } = await load('ColorSelect');

const render = (component: unknown, props: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(component as never, props as never)) as string;

const tabs = [
  { key: 'a', label: 'A', icon: () => null },
  { key: 'b', label: 'B', icon: () => null },
];
const chrome = (props: Record<string, unknown> = {}) =>
  render(AppChrome, { appName: 'Sift', byline: 'by Horse Pocket', iconSrc: '/sift/favicon.svg', onOpenMenu: () => {}, menuOpen: false, ...props });

test('AppChrome renders the header like the apps: menu button, brand mark, title, byline', () => {
  const html = chrome();
  assert.match(html, /<div class="top-chrome"><header class="app-header"><div class="header-row"><div class="header-left">/);
  assert.match(html, /class="menu-btn" aria-label="Open menu" aria-haspopup="dialog" aria-expanded="false" aria-controls="app-menu"/);
  assert.match(html, /<img class="app-mark" src="\/sift\/favicon.svg" alt="" width="28" height="28"\/>/);
  assert.match(html, /<h1 class="brand-title">Sift<\/h1><span class="brand-byline">by Horse Pocket<\/span>/);
  assert.doesNotMatch(html, /header-actions|header-below|primary-nav/);
});

test('AppChrome puts one header-below right after the header and the tab bar after it', () => {
  const html = chrome({
    headerBelow: createElement('div', { className: 'search' }),
    actions: createElement('button', { type: 'button' }, 'Bookmarks'),
    tabs,
    activeTab: 'a',
    onTabChange: () => {},
  });
  assert.equal((html.match(/class="header-below"/g) ?? []).length, 1);
  assert.match(html, /<\/header><div class="header-below"><div class="search"><\/div><\/div><nav class="primary-nav"/);
  assert.match(html, /<div class="header-actions"><button type="button">Bookmarks<\/button><\/div>/);
});

test('AppChrome keeps header-below mounted but hidden with headerBelowHidden, and drops it when there is no content', () => {
  assert.match(chrome({ headerBelow: 'Search', headerBelowHidden: true, tabs, activeTab: 'a', onTabChange: () => {} }), /<\/header><div class="header-below" hidden="">Search<\/div><nav/);
  assert.doesNotMatch(chrome({ headerBelow: false }), /header-below/);
  assert.doesNotMatch(chrome({ headerBelow: null }), /header-below/);
});

test('AppChrome hideTabs leaves the tab bar out, and menuBadge, menuId, and brandMark work', () => {
  assert.doesNotMatch(chrome({ tabs, activeTab: 'a', onTabChange: () => {}, hideTabs: true }), /primary-nav/);
  const html = chrome({ menuBadge: 120, menuId: 'shed-side-menu', brandMark: createElement('span', { className: 'shed-mark' }), className: 'x' });
  assert.match(html, /^<div class="top-chrome x">/);
  assert.match(html, /aria-label="Open menu, 99\+"/);
  assert.match(html, /aria-controls="shed-side-menu"/);
  assert.match(html, /<span class="header-icon-badge menu-btn-badge" aria-hidden="true">99\+<\/span>/);
  assert.match(html, /<span class="shed-mark"><\/span>/);
  assert.doesNotMatch(html, /<img/);
});

test('toastDuration: about 3 s plain, 5 s with an action, or durationMs', () => {
  assert.equal(toastDuration(), TOAST_MS);
  assert.equal(TOAST_MS, 3200);
  assert.equal(toastDuration({ action: { label: 'Undo', onAction: () => {} } }), TOAST_ACTION_MS);
  assert.equal(TOAST_ACTION_MS, 5000);
  assert.equal(toastDuration({ durationMs: 1000 }), 1000);
});

test('Toast keeps an empty live region when there is no toast, and shows the message and action', () => {
  const empty = render(Toast, { toast: null, onDismiss: () => {} });
  assert.equal(empty, '<div class="hp-toast-region" role="status" aria-live="polite"></div>');
  const plain = render(Toast, { toast: { id: 1, message: 'Removed event.' }, onDismiss: () => {} });
  assert.match(plain, /<div class="hp-toast"><span class="hp-toast-message">Removed event.<\/span><\/div>/);
  assert.doesNotMatch(plain, /<button/);
  const undo = render(Toast, { toast: { id: 2, message: 'Deleted note.', action: { label: 'Undo', onAction: () => {} } }, onDismiss: () => {} });
  assert.match(undo, /class="hp-toast has-action"/);
  assert.match(undo, /<button type="button" class="hp-toast-action">Undo<\/button>/);
});

test('ConfirmSheet is a popup card with the circle X and pinned Cancel and danger Delete', () => {
  const html = render(ConfirmSheet, { open: true, title: 'Delete bank?', message: 'This deletes the bank.', onConfirm: () => {}, onCancel: () => {} });
  assert.match(html, /class="modal-sheet hp-confirm-sheet"/);
  assert.match(html, /class="sheet-close-x" aria-label="Cancel"/);
  assert.match(html, /<div class="hp-confirm-message">This deletes the bank.<\/div>/);
  assert.match(html, /<div class="hp-form-actions"><button type="button" class="secondary-btn">Cancel<\/button><button type="button" class="danger-btn">Delete<\/button><\/div>/);
  assert.doesNotMatch(html, /sheet-actions/);
  const custom = render(ConfirmSheet, { open: true, title: 'Reset?', message: 'x', confirmLabel: 'Reset', cancelLabel: 'Keep', danger: false, onConfirm: () => {}, onCancel: () => {} });
  assert.match(custom, />Keep<\/button><button type="button" class="primary-btn">Reset<\/button>/);
  assert.equal(render(ConfirmSheet, { open: false, title: 'x', message: 'x', onConfirm: () => {}, onCancel: () => {} }), '');
});

const colors = [
  { value: '#2563eb', label: 'Blue' },
  { value: '#0d9488', label: 'Teal', color: 'var(--teal)' },
];

test('ColorSelect is a compact native dropdown with the chosen color as a dot', () => {
  const html = render(ColorSelect, { value: '#0d9488', options: colors, onChange: () => {}, id: 'event-color' });
  assert.match(html, /<span class="hp-color-select-dot" style="background:var\(--teal\)" aria-hidden="true"><\/span>/);
  assert.match(html, /<select id="event-color" class="hp-color-select-field" aria-label="Color">/);
  assert.match(html, /<option value="#0d9488" selected="">Teal<\/option>/);
  assert.doesNotMatch(html, /<label/);
});

test('ColorSelect keeps an unknown saved color selectable, supports No color, and can show its label', () => {
  const unknown = render(ColorSelect, { value: '#123456', options: colors, onChange: () => {} });
  assert.match(unknown, /<option value="#123456" selected="">Current color<\/option>/);
  const none = render(ColorSelect, { value: '', options: colors, onChange: () => {}, noneLabel: 'No color', label: 'Color of the new tag' });
  assert.match(none, /class="hp-color-select-dot none"/);
  assert.match(none, /<option value="" selected="">No color<\/option>/);
  assert.match(none, /aria-label="Color of the new tag"/);
  assert.doesNotMatch(none, /Current color/);
  const shown = render(ColorSelect, { value: '#2563eb', options: colors, onChange: () => {}, showLabel: true, id: 'c' });
  assert.match(shown, /<label class="hp-color-select-label" for="c">Color<\/label>/);
  assert.doesNotMatch(shown, /aria-label/);
});
