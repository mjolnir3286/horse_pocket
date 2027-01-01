import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { DAILY_LISTS_ATTRIBUTION, type DailyListsOutput } from '../src/types/dailyLists.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function refresh(withPrevious: boolean) {
  const dir = mkdtempSync(join(tmpdir(), 'couch-daily-lists-'));
  try {
    const previous = join(dir, 'previous.json');
    const output = join(dir, 'output.json');
    const mock = join(dir, 'mock.mjs');
    const airdate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    writeFileSync(mock, [
      'Date.now = (() => { let t = Date.now(); return () => (t += 10000); })();',
      'globalThis.fetch = async (input) => {',
      '  const url = new URL(String(input));',
      '  if (url.origin !== "https://api.tvmaze.com") throw new Error("Unexpected URL: " + url);',
      '  const data = url.searchParams.get("country") === "US" && url.searchParams.get("date") === "' + airdate + '"',
      '    ? [{ id: 1, name: "Pilot", airdate: "' + airdate + '", show: { id: 1, name: "New Show", language: "English", webChannel: { name: "Netflix" } } }] : [];',
      '  return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });',
      '};',
    ].join('\n'));
    if (withPrevious) {
      const now = new Date().toISOString();
      writeFileSync(previous, JSON.stringify({
        generatedAt: now,
        leads: [{
          id: 'previous', showTitle: 'Previous Show', platformId: 'netflix', sourceName: 'TVmaze web schedule',
          parsedDateIso: airdate, firstSeenAt: now, lastSeenAt: now, publishedAt: now,
        }],
      }));
    }
    const run = spawnSync(process.execPath, [
      '--import', pathToFileURL(mock).href, '--import', pathToFileURL(join(root, 'node_modules/tsx/dist/loader.mjs')).href, join(root, 'daily-lists/refreshDailyLists.ts'), previous, output,
    ], { cwd: dir, encoding: 'utf8', env: { ...process.env, TSX_TSCONFIG_PATH: join(root, 'tsconfig.json') }, timeout: 30000 });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.equal(existsSync(join(dir, 'public')), false);
    return JSON.parse(readFileSync(output, 'utf8')) as DailyListsOutput;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('DAILY_LISTS_ATTRIBUTION credits TVmaze and links CC BY-SA 4.0', () => {
  assert.equal(
    DAILY_LISTS_ATTRIBUTION.tvmaze,
    'Show data from TVmaze (https://www.tvmaze.com), licensed CC BY-SA'
  );
  assert.equal(DAILY_LISTS_ATTRIBUTION.license, 'https://creativecommons.org/licenses/by-sa/4.0/');
});

test('the refreshed Upcoming list has file-level attribution and still has leads', () => {
  const data = refresh(false);
  assert.equal(typeof data.generatedAt, 'string');
  assert.deepEqual(data.attribution, DAILY_LISTS_ATTRIBUTION);
  assert.ok(Array.isArray(data.leads));
  assert.equal(data.leads.length, data.totalLeads);
  assert.deepEqual(data.leads.map((l) => l.showTitle), ['New Show']);
});

test('refreshing merges the previous Upcoming list', () => {
  const data = refresh(true);
  assert.deepEqual(data.leads.map((l) => l.showTitle).sort(), ['New Show', 'Previous Show']);
});

test('an older Upcoming file without attribution still has a readable leads list', () => {
  const raw = JSON.stringify({
    generatedAt: '2026-11-01T00:00:00.000Z',
    feedsPolled: [],
    totalRawItems: 0,
    totalLeads: 1,
    upcomingCount: 1,
    availableNowCount: 0,
    leads: [{ id: 'x', showTitle: 'Example' }],
  });
  const data = JSON.parse(raw) as DailyListsOutput;
  assert.equal(data.attribution, undefined);
  assert.equal(data.leads[0]?.showTitle, 'Example');
});
