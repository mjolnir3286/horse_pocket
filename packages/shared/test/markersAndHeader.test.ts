import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Bookmark } from 'lucide-react';

// Like sheetAndTrash.test.ts: the .tsx components are compiled to a temp folder first.
const root = fileURLToPath(new URL('..', import.meta.url));
const out = mkdtempSync(join(root, 'node_modules', '.hp-shared-markers-'));
execFileSync(
  process.execPath,
  [
    join(root, 'node_modules/typescript/bin/tsc'),
    '--ignoreConfig',
    'src/ui/components/MarkerButtons.tsx',
    'src/ui/components/HeaderAlertsButton.tsx',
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

// HeaderAlertsButton imports ../tabBadge.ts, so the output keeps the ui/ layout: components/*.js.
const load = (name: string) => import(pathToFileURL(join(out, 'components', name)).href);
const { CheckMarkerButton, BookmarkMarkerButton } = await load('MarkerButtons.js');
const { HeaderIconButton } = await load('HeaderIconButton.js');
const { HeaderAlertsButton } = await load('HeaderAlertsButton.js');

const html = (el: unknown) => renderToStaticMarkup(el as never) as string;

test('CheckMarkerButton is a round pressed toggle with a heavier check when on', () => {
  const off = html(createElement(CheckMarkerButton, { on: false, onToggle: () => {}, label: 'Mark Genesis 1 as read' }));
  const on = html(createElement(CheckMarkerButton, { on: true, onToggle: () => {}, label: 'Mark Genesis 1 as unread' }));
  assert.match(off, /class="marker-btn check-marker-btn"/);
  assert.match(off, /aria-pressed="false"/);
  assert.match(off, /stroke-width="2"/);
  assert.match(on, /class="marker-btn check-marker-btn is-on"/);
  assert.match(on, /aria-pressed="true"/);
  assert.match(on, /stroke-width="3"/);
  assert.match(on, /aria-label="Mark Genesis 1 as unread"/);
});

test('BookmarkMarkerButton swaps Bookmark for BookmarkCheck when on', () => {
  const off = html(createElement(BookmarkMarkerButton, { on: false, onToggle: () => {}, label: 'Bookmark', className: 'extra' }));
  const on = html(createElement(BookmarkMarkerButton, { on: true, onToggle: () => {}, label: 'Remove bookmark' }));
  assert.match(off, /class="marker-btn bookmark-marker-btn extra"/);
  assert.match(off, /lucide-bookmark"/);
  assert.match(on, /class="marker-btn bookmark-marker-btn is-on"/);
  assert.match(on, /lucide-bookmark-check/);
});

test('HeaderIconButton shows a badge only for a count above 0', () => {
  const none = html(createElement(HeaderIconButton, { icon: Bookmark, label: 'Bookmarks', onClick: () => {} }));
  const some = html(createElement(HeaderIconButton, { icon: Bookmark, label: 'Bookmarks, 3', onClick: () => {}, badge: 3 }));
  const many = html(createElement(HeaderIconButton, { icon: Bookmark, label: 'Bookmarks', onClick: () => {}, badge: 150 }));
  assert.match(none, /class="header-icon-btn"/);
  assert.match(none, /aria-haspopup="dialog"/);
  assert.doesNotMatch(none, /header-icon-badge/);
  assert.doesNotMatch(html(createElement(HeaderIconButton, { icon: Bookmark, label: 'B', onClick: () => {}, badge: 0 })), /header-icon-badge/);
  assert.match(some, /<span class="header-icon-badge" aria-hidden="true">3<\/span>/);
  assert.match(many, />99\+<\/span>/);
});

test('HeaderAlertsButton keeps its markup on top of HeaderIconButton', () => {
  const on = html(createElement(HeaderAlertsButton, { unreadCount: 4, alertsOff: false, onOpen: () => {} }));
  assert.match(on, /^<button type="button" class="header-alerts-btn" aria-label="Alerts, 4 unread" title="Alerts, 4 unread" aria-haspopup="dialog">/);
  assert.match(on, /lucide-bell"/);
  assert.match(on, /<span class="header-alerts-badge" aria-hidden="true">4<\/span>/);
  const off = html(createElement(HeaderAlertsButton, { unreadCount: 4, alertsOff: true, onOpen: () => {} }));
  assert.match(off, /class="header-alerts-btn alerts-off" aria-label="Alerts: Off"/);
  assert.doesNotMatch(off, /header-alerts-badge/);
});
