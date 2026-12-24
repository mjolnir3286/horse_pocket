import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { eventFile, saveEventFile, shareEventFile, type ShareDeps } from './shareFile.ts';
import type { StallEvent } from './events.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const event: StallEvent = {
  id: 'e1',
  title: 'Oil change',
  date: '2027-01-15',
  time: '09:00',
  endDate: '',
  endTime: '',
  repeat: null,
  location: '',
  notes: '',
  color: '#4f6fd8',
};

function fakeDeps(canShare: boolean, result: 'shared' | 'cancelled' | 'failed' = 'shared') {
  const calls = { shared: [] as string[], saved: [] as string[] };
  const deps: ShareDeps = {
    canShare: () => canShare,
    share: async (file) => {
      calls.shared.push(file.name);
      return result;
    },
    download: (filename) => {
      calls.saved.push(filename);
    },
  };
  return { deps, calls };
}

test('the event file keeps the Stall share names and { events } payload', () => {
  const now = new Date(2026, 11, 24);
  const one = eventFile([event], 'Stall', now);
  assert.equal(one.filename, 'hp-stall-event-oil-change-2026-12-24.json');
  assert.equal(one.title, 'Oil change');
  assert.deepEqual(JSON.parse(one.text), { events: [event] });
  const several = eventFile([event, { ...event, id: 'e2' }], 'Stall', now);
  assert.equal(several.filename, 'hp-stall-events-2026-12-24.json');
  assert.equal(several.title, 'Stall events');
});

test('Share opens the share sheet directly when files can be shared', async () => {
  const { deps, calls } = fakeDeps(true);
  assert.equal(await shareEventFile(eventFile([event], 'Stall', new Date(2026, 11, 24)), deps), true);
  assert.deepEqual(calls.shared, ['hp-stall-event-oil-change-2026-12-24.json']);
  assert.deepEqual(calls.saved, []);
});

test('Share downloads the file where files cannot be shared, or when the browser refuses the share', async () => {
  const unsupported = fakeDeps(false);
  assert.equal(await shareEventFile(eventFile([event], 'Stall'), unsupported.deps), true);
  assert.deepEqual(unsupported.calls.shared, []);
  assert.equal(unsupported.calls.saved.length, 1);
  const refused = fakeDeps(true, 'failed');
  assert.equal(await shareEventFile(eventFile([event], 'Stall'), refused.deps), true);
  assert.equal(refused.calls.saved.length, 1);
});

test('closing the share sheet is a quiet cancel with no download', async () => {
  const { deps, calls } = fakeDeps(true, 'cancelled');
  assert.equal(await shareEventFile(eventFile([event], 'Stall'), deps), false);
  assert.deepEqual(calls.saved, []);
});

test('Save file downloads the .json file', () => {
  const { deps, calls } = fakeDeps(true);
  saveEventFile(eventFile([event], 'Stall', new Date(2026, 11, 24)), deps);
  assert.deepEqual(calls.saved, ['hp-stall-event-oil-change-2026-12-24.json']);
});

test('no inline Save file / Share panel is left in Stall', () => {
  for (const path of ['../App.tsx', '../components/EventDetailsModal.tsx', '../components/EventList.tsx']) {
    assert.doesNotMatch(read(path), /SaveShareChooser|useSaveOrShare|shareChooser|sharer\./, path);
  }
});

test('the details card Share button shares directly, and its ... menu has Save file', () => {
  const details = read('../components/EventDetailsModal.tsx');
  assert.match(details, /title="Share" onClick=\{\(\) => onShare\(event\)\}/);
  assert.match(details, /\{ label: 'Save file', icon: FileDown, onSelect: \(\) => onSave\(event\) \},\n\s+\.\.\.\(upcoming \? \[\{ label: 'Add to calendar'/);
  const app = read('../App.tsx');
  assert.match(app, /onShare=\{\(e\) => void shareEvents\(\[e\]\)\}\n\s+onSave=\{\(e\) => saveEvents\(\[e\]\)\}/);
});

test('row ... menus list Share and Save file separately in order', () => {
  const list = read('../components/EventList.tsx');
  const labels = [...list.matchAll(/label: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(labels, ['Edit', 'Copy', 'Share', 'Save file', 'Add to calendar', 'Delete']);
  assert.match(list, /\{ label: 'Save file', icon: FileDown, onSelect: \(\) => onSave\(event\) \}/);
});

test('multi-select Share shares directly and clears the selection only when the share or download finished', () => {
  const app = read('../App.tsx');
  const bar = app.slice(app.indexOf('<SelectionActionBar'), app.indexOf('\n      />', app.indexOf('<SelectionActionBar')));
  assert.match(bar, /void shareEvents\(data\.events\.filter\(\(e\) => select\.selectedIds\.includes\(e\.id\)\)\)\.then\(\(done\) => \{\n\s+if \(done\) select\.exit\(\);/);
  assert.doesNotMatch(bar, /saveEvents/);
});
