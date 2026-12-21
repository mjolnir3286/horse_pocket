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
const out = mkdtempSync(join(root, 'node_modules', '.hp-shared-ui-'));
execFileSync(
  process.execPath,
  [
    join(root, 'node_modules/typescript/bin/tsc'),
    '--ignoreConfig',
    'src/ui/components/ModalSheet.tsx',
    'src/ui/components/TrashDeleteButton.tsx',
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

const { ModalSheet } = await import(pathToFileURL(join(out, 'components/ModalSheet.js')).href);
const { TrashDeleteButton } = await import(pathToFileURL(join(out, 'components/TrashDeleteButton.js')).href);

const sheet = (props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(ModalSheet, { open: true, onClose: () => {}, kicker: 'Help', title: 'Shed', closeLabel: 'Close help', ...props }, 'Body')
  ) as string;

test('ModalSheet has no close X and one bottom Close button by default', () => {
  const html = sheet();
  assert.equal((html.match(/<button/g) ?? []).length, 1);
  assert.doesNotMatch(html, /lucide-x/);
  assert.match(html, /<div class="sheet-actions"><button type="button" class="primary-btn">Close<\/button>/);
});

test('ModalSheet dismiss="cancel" labels the bottom button Cancel; closeButtonText still overrides', () => {
  assert.match(sheet({ dismiss: 'cancel' }), />Cancel<\/button>/);
  assert.match(sheet({ dismiss: 'cancel', closeButtonText: 'Got it' }), />Got it<\/button>/);
});

test('ModalSheet showDismissButton=false renders no back-out button, for sheets with their own Cancel', () => {
  assert.doesNotMatch(sheet({ showDismissButton: false }), /<button/);
});

test('ModalSheet dismissDisabled disables the bottom button', () => {
  assert.match(sheet({ dismissDisabled: true, closeButtonText: 'Done' }), /<button type="button" class="primary-btn" disabled="">Done/);
});

test('ModalSheet closed renders nothing', () => {
  assert.equal(sheet({ open: false }), '');
});

test('TrashDeleteButton is a labeled ghost icon button with the trash icon', () => {
  const html = renderToStaticMarkup(createElement(TrashDeleteButton, { label: 'Delete expense 2', onClick: () => {} })) as string;
  assert.match(html, /class="ghost-btn icon-btn trash-delete-btn"/);
  assert.match(html, /aria-label="Delete expense 2"/);
  assert.match(html, /title="Delete expense 2"/);
  assert.match(html, /lucide-trash/);
  assert.doesNotMatch(html, /disabled/);
});

test('chrome.css colors the trash button with the danger token and keeps row deletes at the trailing edge', () => {
  const css = readFileSync(join(root, 'src/styles/chrome.css'), 'utf8');
  assert.match(css, /\.trash-delete-btn \{\s*color: var\(--danger-text\);/);
  assert.match(css, /\.row-delete \{\s*margin-left: auto;/);
});

test('ModalSheet dismissStyle="x" renders a pinned top-right circle X and no bottom Close (#404)', () => {
  const html = sheet({ dismissStyle: 'x', closeLabel: 'Close about' });
  assert.equal((html.match(/<button/g) ?? []).length, 1);
  assert.match(html, /<button type="button" class="sheet-close-x" aria-label="Close about"/);
  assert.match(html, /lucide-x/);
  assert.doesNotMatch(html, /sheet-actions/);
  assert.match(sheet({ dismissStyle: 'x', closeLabel: undefined }), /aria-label="Close"/);
});

test('ModalSheet wraps intro and content in the scrolling .sheet-body, after the pinned header (#404)', () => {
  const html = sheet({ intro: 'Lead' });
  assert.match(html, /<\/div><div class="sheet-body"><p id="[^"]+" class="sheet-intro">Lead<\/p>Body<\/div><div class="sheet-actions">/);
});
