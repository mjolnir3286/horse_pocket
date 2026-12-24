import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { build } from 'rolldown';

// EventList is .tsx, which the strip-types test runner can't load, so it is bundled for Node first.
const root = fileURLToPath(new URL('../..', import.meta.url));
const out = mkdtempSync(join(root, 'node_modules', '.stall-ui-'));
await build({
  input: join(root, 'src/components/EventList.tsx'),
  platform: 'node',
  external: ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react'],
  output: { dir: out, format: 'esm' },
});
process.on('exit', () => rmSync(out, { recursive: true, force: true }));
const { EventList } = await import(pathToFileURL(join(out, 'EventList.js')).href);

const event = { id: 'e1', title: 'Oil change', date: '2026-12-01', time: '09:00', endDate: '', endTime: '', repeat: null, location: '', notes: 'Bring receipt', color: '#4f6fd8' };
const items = [{ event, when: { y: 2026, m: 12, d: 1, h: 9, min: 0 } }];
const noop = () => {};
const select = { itemProps: () => ({}) };
const render = (props: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(EventList, {
      items,
      empty: 'none',
      openedAt: new Date('2026-12-17T12:00:00'),
      highlightDueSoon: false,
      upcoming: true,
      select,
      onOpen: noop,
      onEdit: noop,
      onCopy: noop,
      onShare: noop,
      onCalendar: noop,
      onDelete: noop,
      ...props,
    }),
  ) as string;

test('rows open the details card, have a more-actions menu, and no longer show row buttons', () => {
  const html = render({});
  assert.match(html, /<button[^>]*aria-label="Details for Oil change"/);
  assert.match(html, /aria-label="More actions for Oil change"/);
  assert.doesNotMatch(html, /pill-btn|copy-icon-btn/);
});

test('the Upcoming tab is upcoming and the History tab is not, and search is the header search on both tabs', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const lists = app.split('<EventList').slice(1).map((s) => s.slice(0, s.indexOf('/>')));
  assert.equal(lists.length, 2);
  const [upcoming, history] = lists;
  assert.match(upcoming, /items=\{upcoming\}/);
  assert.match(upcoming, /\n\s+upcoming\n/);
  assert.match(history, /items=\{history\}/);
  assert.match(history, /upcoming=\{false\}/);
  assert.match(history, /onOpen=/);
  assert.equal(app.split('<HeaderSearch').length - 1, 1);
});

test('History details leave out Edit and Add to calendar, and past events still cannot be edited (#404)', () => {
  const details = readFileSync(new URL('../components/EventDetailsModal.tsx', import.meta.url), 'utf8');
  assert.match(details, /\{upcoming && \(\s*<button[^>]*title="Edit"/);
  assert.match(details, /upcoming \? \[\{ label: 'Add to calendar'/);
  const list = readFileSync(new URL('../components/EventList.tsx', import.meta.url), 'utf8');
  assert.match(list, /upcoming \? \[\{ label: 'Edit'/);
  const history = render({ upcoming: false });
  assert.match(history, /<button[^>]*aria-label="Details for Oil change"/);
});
