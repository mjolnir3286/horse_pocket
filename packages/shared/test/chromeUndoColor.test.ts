import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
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

test('Toast shows a slim countdown bar only when it has an action, timed by the toast duration', () => {
  const plain = render(Toast, { toast: { id: 1, message: 'Removed event.', durationMs: 3200 }, onDismiss: () => {} });
  assert.doesNotMatch(plain, /hp-toast-countdown/);
  const undo = render(Toast, {
    toast: { id: 2, message: 'Deleted note.', action: { label: 'Undo', onAction: () => {} }, durationMs: 5000 },
    onDismiss: () => {},
  });
  assert.match(undo, /<span class="hp-toast-countdown" aria-hidden="true" style="--hp-toast-duration:5000ms"><\/span><\/div>/);
  const custom = render(Toast, {
    toast: { id: 3, message: 'Deleted note.', action: { label: 'Undo', onAction: () => {} }, durationMs: 8000 },
    onDismiss: () => {},
  });
  assert.match(custom, /--hp-toast-duration:8000ms/);
  const src = readFileSync(join(root, 'src/ui/components/Toast.tsx'), 'utf8');
  // Each toast is keyed by its id, so a new toast remounts and restarts the countdown.
  assert.match(src, /<div key=\{toast\.id\} className=/);
  assert.match(src, /durationMs: toastDuration\(options\)/);
});

test('countdown bar CSS: slim accent bar that shrinks over the toast duration, clipped to the toast, still with reduced motion', () => {
  const css = readFileSync(join(root, 'src/styles/chrome.css'), 'utf8');
  const rule = css.match(/\n\.hp-toast-countdown \{[^}]*\}/)?.[0] ?? '';
  assert.match(rule, /height: 3px;/);
  assert.match(rule, /background: var\(--accent\);/);
  assert.match(rule, /transform-origin: left/);
  assert.match(rule, /animation: hpToastCountdown var\(--hp-toast-duration, 5000ms\) linear forwards;/);
  assert.match(css, /@keyframes hpToastCountdown \{\s*from \{\s*transform: scaleX\(1\);\s*\}\s*to \{\s*transform: scaleX\(0\);/);
  assert.match(css, /\n\.hp-toast \{[^}]*overflow: hidden;/);
  const reduced = css.slice(css.indexOf('/* ---------- Reduced motion for shared chrome'));
  assert.match(reduced.slice(0, reduced.indexOf('\n}\n')), /\.hp-toast-countdown \{\s*animation: none;/);
});

test('ConfirmSheet is a toast-style bottom bar with a circle X (cancel) and a circle check (confirm)', () => {
  const html = render(ConfirmSheet, { open: true, title: 'Delete bank?', body: 'This deletes the bank.', onConfirm: () => {}, onCancel: () => {} });
  assert.match(html, /^<div class="hp-confirm-backdrop" role="presentation"><div class="hp-confirm-bar" role="alertdialog" aria-modal="true"/);
  assert.doesNotMatch(html, /modal-sheet|hp-form-actions/);
  assert.match(html, /<p id="[^"]+" class="hp-confirm-title">Delete bank\?<\/p><div id="[^"]+" class="hp-confirm-body">This deletes the bank\.<\/div>/);
  assert.match(html, /<button type="button" class="hp-confirm-btn hp-confirm-cancel" aria-label="Cancel" title="Cancel"><svg[^>]*lucide-x/);
  assert.match(html, /<button type="button" class="hp-confirm-btn hp-confirm-ok tone-danger" aria-label="Delete" title="Delete"><svg[^>]*lucide-check/);
  assert.ok(html.indexOf('hp-confirm-cancel') < html.indexOf('hp-confirm-ok'));
  const custom = render(ConfirmSheet, { open: true, title: 'Reset?', confirmLabel: 'Reset', cancelLabel: 'Keep', tone: 'accent', onConfirm: () => {}, onCancel: () => {} });
  assert.match(custom, /class="hp-confirm-btn hp-confirm-cancel" aria-label="Keep"/);
  assert.match(custom, /class="hp-confirm-btn hp-confirm-ok tone-accent" aria-label="Reset"/);
  assert.doesNotMatch(custom, /hp-confirm-body/);
  assert.equal(render(ConfirmSheet, { open: false, title: 'x', onConfirm: () => {}, onCancel: () => {} }), '');
});

test('ConfirmSheet cancels on a backdrop tap, Escape, and Back, and sits above the side menu', () => {
  const src = readFileSync(join(root, 'src/ui/components/ConfirmSheet.tsx'), 'utf8');
  assert.match(src, /className="hp-confirm-backdrop"/);
  assert.match(src, /e\.stopPropagation\(\);\s*onCancel\(\);/);
  assert.match(src, /if \(event\.key !== 'Tab' \|\| !bar\) return;/);
  assert.match(src, /onClick=\{\(e\) => e\.stopPropagation\(\)\}/);
  assert.match(src, /useFocusTrap\(open, barRef, onCancel, cancelRef, restoreFocusRef\)/);
  assert.match(src, /useBackToClose\(open, onCancel\)/);
  assert.match(src, /document\.addEventListener\('keydown', onKeyDown, true\)/);
  assert.match(src, /createPortal\(bar, document\.body\)/);
  const css = readFileSync(join(root, 'src/styles/chrome.css'), 'utf8');
  const backdrop = css.match(/\n\.hp-confirm-backdrop \{[^}]*\}/)?.[0] ?? '';
  assert.match(backdrop, /z-index: 95;/);
  assert.match(backdrop, /background: rgba\(0, 0, 0, 0\.32\);/);
  assert.match(backdrop, /padding: 0 16px calc\(var\(--nav-height\) \+ env\(safe-area-inset-bottom\) \+ 80px\);/);
  const bar = css.match(/\n\.hp-confirm-bar \{[^}]*\}/)?.[0] ?? '';
  for (const decl of ['background: var(--toast-bg);', 'border: 1px solid var(--toast-border);', 'border-radius: 999px;', 'box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);', 'font-size: 0.84rem;']) {
    assert.ok(bar.includes(decl), decl);
    assert.ok((css.match(/\n\.hp-toast \{[^}]*\}/)?.[0] ?? '').includes(decl), 'toast ' + decl);
  }
  assert.match(css, /\n\.hp-confirm-btn \{[^}]*width: 38px;\s*height: 38px;[^}]*border-radius: 50%;/);
});

test('SideMenu Reset app data confirms with the toast-style ConfirmSheet', () => {
  const src = readFileSync(join(root, 'src/ui/components/SideMenu.tsx'), 'utf8');
  assert.match(src, /import \{ ConfirmSheet \} from '\.\/ConfirmSheet\.tsx';/);
  assert.match(src, /<ConfirmSheet\s+open=\{confirmReset\}\s+title=\{`Reset \$\{appName\}\?`\}/);
  assert.match(src, /confirmLabel="Reset"/);
  assert.match(src, /onConfirm=\{\(\) => void resetAppData\(resetPlan\)\}/);
  assert.match(src, /onCancel=\{\(\) => setConfirmReset\(false\)\}/);
  assert.doesNotMatch(src, /drawer-reset-box|Export backup first/);
  // The bar stops click propagation, so its clicks don't reach the drawer backdrop and close the menu.
});

test('SideMenu Reset confirm bar uses the short shared text and ignores resetDescription (0.29.1)', () => {
  const src = readFileSync(join(root, 'src/ui/components/SideMenu.tsx'), 'utf8');
  assert.match(src, /export const RESET_CONFIRM_TEXT = 'All your data will be cleared\. Are you sure\?';/);
  assert.match(src, /body=\{RESET_CONFIRM_TEXT\}/);
  assert.match(src, /resetDescription\?: ReactNode;/);
  assert.doesNotMatch(src, /\{resetDescription\}|agree to the terms again|export a backup first/);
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
