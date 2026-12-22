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
const out = mkdtempSync(join(root, 'node_modules', '.hp-shared-items-'));
execFileSync(
  process.execPath,
  [
    join(root, 'node_modules/typescript/bin/tsc'),
    '--ignoreConfig',
    'src/ui/components/ItemManagerSheet.tsx',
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

const { ItemManagerSheet, cleanItemName, findItemByName } = await import(pathToFileURL(join(out, 'ui', 'components', 'ItemManagerSheet.js')).href);

const noop = () => {};
const render = (props: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(ItemManagerSheet as never, { open: true, onClose: noop, kicker: 'Menu', title: 'Tags', items: [], onAdd: noop, onChange: noop, onDelete: noop, ...props } as never)) as string;

const colors = [
  { value: '#8b5cf6', label: 'Purple' },
  { value: '#14b8a6', label: 'Teal' },
];

test('cleanItemName trims and collapses spaces; findItemByName ignores case and spaces', () => {
  assert.equal(cleanItemName('  Work   stuff '),'Work stuff');
  const items = [{ id: 'a', name: 'Family' }];
  assert.equal(findItemByName(items, ' family ')?.id, 'a');
  assert.equal(findItemByName(items, 'Friends'), undefined);
  assert.equal(findItemByName(items, '   '), undefined);
});

test('closed sheet renders nothing', () => {
  assert.equal(render({ open: false }), '');
});

test('tags use: color dropdowns and counts, no Default checkbox, circle X close', () => {
  const html = render({ colors, itemNoun: 'tag', maxLength: 40, items: [{ id: 'a', name: 'Work', color: '#14b8a6', count: 2 }, { id: 'b', name: 'Home', color: null, count: 0 }] });
  assert.match(html, /class="modal-sheet hp-item-manager"/);
  assert.match(html, /class="sheet-close-x"/);
  assert.doesNotMatch(html, /class="sheet-actions"/);
  assert.match(html, /placeholder="New tag" aria-label="New tag"/);
  assert.match(html, /maxLength="40"|maxlength="40"/);
  assert.equal((html.match(/hp-color-select-field/g) ?? []).length, 3, 'one color dropdown for add and one per tag');
  assert.match(html, /<option value="">No color<\/option>/);
  assert.match(html, /aria-label="Color of tag Work"/);
  assert.match(html, /class="muted small hp-item-manager-count"[^>]*>2</);
  assert.match(html, /aria-label="Delete tag Work"/);
  assert.doesNotMatch(html, /type="checkbox"/);
});

test('custom fields use: Default checkbox, no colors', () => {
  const html = render({ title: 'Custom fields', itemNoun: 'field', showDefault: true, items: [{ id: 'f', name: 'Allergies', isDefault: true }, { id: 'g', name: 'Sizes' }] });
  assert.doesNotMatch(html, /hp-color-select/);
  assert.equal((html.match(/type="checkbox"/g) ?? []).length, 3, 'add row plus each field');
  assert.match(html, /aria-label="Default: new field"/);
  assert.match(html, /aria-label="Default: field Allergies" checked=""/);
  assert.match(html, /placeholder="New field"/);
});

test('custom date label and empty text', () => {
  const html = render({ title: 'Custom dates', itemNoun: 'date', showDefault: true, defaultLabel: 'Default' });
  assert.match(html, /No dates yet\./);
  assert.match(html, /placeholder="New date"/);
});

test('locked items and canDelete hide the delete button', () => {
  const html = render({ items: [{ id: 'a', name: 'Family', locked: true }, { id: 'b', name: 'Work' }, { id: 'c', name: 'Gym' }], canDelete: (i: { id: string }) => i.id !== 'c' });
  assert.doesNotMatch(html, /aria-label="Delete item Family"/);
  assert.match(html, /aria-label="Delete item Work"/);
  assert.doesNotMatch(html, /aria-label="Delete item Gym"/);
});

test('bottom dismiss pins a Close/Done button instead of the circle X', () => {
  const html = render({ dismissStyle: 'bottom', closeButtonText: 'Done' });
  assert.doesNotMatch(html, /class="sheet-close-x"/);
  assert.match(html, /class="sheet-actions"[\s\S]*>Done<\/button>/);
});

test('chrome.css ships the manager styles', () => {
  const css = readFileSync(join(root, 'src/styles/chrome.css'), 'utf8');
  for (const cls of ['.hp-item-manager-add', '.hp-item-manager-list', '.hp-item-manager-row', '.hp-item-manager-line', '.hp-item-manager-default']) assert.ok(css.includes(cls), cls);
});
