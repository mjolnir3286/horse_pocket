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

const event = { id: 'e1', title: 'Oil change', date: '2026-12-01', time: '09:00', endDate: '', endTime: '', repeat: null, location: '', notes: '', color: '#4f6fd8' };
const items = [{ event, when: { y: 2026, m: 12, d: 1, h: 9, min: 0 } }];
const noop = () => {};
const render = (props: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(EventList, { items, empty: 'none', openedAt: new Date('2026-12-17T12:00:00'), highlightDueSoon: false, onEdit: noop, onCopy: noop, ...props }),
  ) as string;

test('Upcoming rows keep Add to calendar, and History rows leave it out but keep Copy', () => {
  const upcoming = render({ highlightDueSoon: true });
  assert.match(upcoming, /Add Oil change to calendar/);
  assert.match(upcoming, /Copy Oil change/);
  const history = render({ showCalendar: false });
  assert.doesNotMatch(history, /to calendar/);
  assert.match(history, /Copy Oil change/);
});

test('the History tab passes showCalendar={false} and the Upcoming tab does not', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const lists = app.split('<EventList').slice(1).map((s) => s.slice(0, s.indexOf('/>')));
  assert.equal(lists.length, 2);
  const [upcoming, history] = lists;
  assert.match(upcoming, /items=\{upcoming\}/);
  assert.doesNotMatch(upcoming, /showCalendar/);
  assert.match(history, /items=\{history\}/);
  assert.match(history, /showCalendar=\{false\}/);
});

test('History rows cannot be opened for editing and have a trash icon to delete them (#404)', () => {
  const upcoming = render({ highlightDueSoon: true });
  assert.match(upcoming, /<button[^>]*aria-label="Edit Oil change"/);
  assert.doesNotMatch(upcoming, /Delete Oil change/);
  const history = render({ showCalendar: false, onEdit: undefined, onDelete: noop });
  assert.doesNotMatch(history, /Edit Oil change/);
  assert.doesNotMatch(history, /<button[^>]*class="event-main"/);
  assert.match(history, /aria-label="Delete Oil change"/);
  assert.match(history, /Copy Oil change/);
});

test('the History tab passes onDelete and no onEdit, and search is the header search on both tabs (#404)', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const lists = app.split('<EventList').slice(1).map((s) => s.slice(0, s.indexOf('/>')));
  const [upcoming, history] = lists;
  assert.match(upcoming, /onEdit=\{openEdit\}/);
  assert.doesNotMatch(history, /onEdit/);
  assert.match(history, /onDelete=\{deleteEvent\}/);
  assert.doesNotMatch(app, /search-box/);
  assert.equal(app.split('<HeaderSearch').length - 1, 1);
  assert.doesNotMatch(app, /header-below" hidden/);
});
