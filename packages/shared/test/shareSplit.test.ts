import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { saveTextFile, shareOrDownloadTextFile, type ShareTextFileDeps } from '../src/web/shareFile.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

function fakeDeps(canShare: boolean, result: 'shared' | 'cancelled' | 'failed' = 'shared') {
  const calls = { shared: [] as { name: string; title?: string }[], saved: [] as string[] };
  const deps: ShareTextFileDeps = {
    canShare: () => canShare,
    share: async (file, title) => {
      calls.shared.push({ name: file.name, title });
      return result;
    },
    download: (filename) => {
      calls.saved.push(filename);
    },
  };
  return { deps, calls };
}

const listFile = { filename: 'hp-couch-list-date-night.json', text: '{"items":[]}', title: 'Date night' };

test('shareOrDownloadTextFile opens the share sheet directly when files can be shared (0.33.3)', async () => {
  const { deps, calls } = fakeDeps(true);
  assert.equal(await shareOrDownloadTextFile(listFile, deps), true);
  assert.deepEqual(calls.shared, [{ name: listFile.filename, title: 'Date night' }]);
  assert.deepEqual(calls.saved, []);
});

test('shareOrDownloadTextFile downloads where files cannot be shared, or when the browser refuses the share', async () => {
  const unsupported = fakeDeps(false);
  assert.equal(await shareOrDownloadTextFile(listFile, unsupported.deps), true);
  assert.deepEqual(unsupported.calls.shared, []);
  assert.deepEqual(unsupported.calls.saved, [listFile.filename]);
  const refused = fakeDeps(true, 'failed');
  assert.equal(await shareOrDownloadTextFile(listFile, refused.deps), true);
  assert.deepEqual(refused.calls.saved, [listFile.filename]);
});

test('shareOrDownloadTextFile treats a closed share sheet as a quiet cancel and saves nothing', async () => {
  const { deps, calls } = fakeDeps(true, 'cancelled');
  assert.equal(await shareOrDownloadTextFile(listFile, deps), false);
  assert.equal(calls.shared.length, 1);
  assert.deepEqual(calls.saved, []);
});

test('saveTextFile downloads the file', () => {
  const { deps, calls } = fakeDeps(true);
  saveTextFile(listFile, deps);
  assert.deepEqual(calls.saved, [listFile.filename]);
  assert.deepEqual(calls.shared, []);
});

test('ListManagerSheet lists Share and Save file separately and has no inline Save file / Share panel (0.33.3)', () => {
  const src = read('../src/ui/components/ListManagerSheet.tsx');
  assert.doesNotMatch(src, /useSaveOrShare|chooser\(/);
  const labels = [...src.matchAll(/label: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(labels, ['Rename', 'Share', 'Save file', 'Delete']);
  assert.match(src, /\{ label: 'Share', icon: Share2, onSelect: \(\) => exportList\(list\) \}/);
  assert.match(src, /\{ label: 'Save file', icon: FileDown, onSelect: \(\) => saveList\(list\) \}/);
  assert.match(src, /void shareOrDownloadTextFile\(file\)/);
  assert.match(src, /saveTextFile\(file\)/);
  assert.match(src, /aria-label="Save list file"/);
});

test('SideMenu closes its Export chooser and clears a share in progress when the menu closes', () => {
  const src = read('../src/ui/components/SideMenu.tsx');
  const start = src.indexOf('if (!open) {', src.indexOf('useBackToClose(open, onClose);'));
  const block = src.slice(start, src.indexOf('}, [open]);', start));
  assert.match(block, /setPreparedExport\(null\);/);
  assert.match(block, /setSharing\(false\);/);
});

test('useSaveOrShare and ListExportButton stay exported, and useSaveOrShare can reset (0.33.3)', () => {
  const src = read('../src/ui/components/ListFileButtons.tsx');
  assert.match(src, /export function useSaveOrShare\(\)/);
  assert.match(src, /export function ListExportButton/);
  assert.match(src, /return \{ start, chooser, error, reset \};/);
});
