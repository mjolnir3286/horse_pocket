import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { LOFT_LISTS_ATTRIBUTION, parsePrebuiltFile } from '../src/lib/prebuilt.ts';
import { OL_USER_AGENT, REQUEST_GAP_MS, refreshLists, listRequestPlan, type ListKind } from './refresh.ts';

const searchFixture = JSON.parse(readFileSync(new URL('../src/lib/fixtures/search-dune.json', import.meta.url), 'utf8')) as unknown;
const trendingFixture = JSON.parse(readFileSync(new URL('../src/lib/fixtures/trending-weekly.json', import.meta.url), 'utf8')) as unknown;

const NOW = new Date('2026-12-02T12:00:00.000Z');
const OLD = '2026-11-01T00:00:00.000Z';

const previousBook = {
  key: '/works/OL1W',
  title: 'Kept',
  authors: [{ key: null, name: 'Ada' }],
  year: 2024,
  coverId: 42,
  editionKey: null,
  isbn: null,
  formats: [] as const,
  subjects: [],
  series: null,
};

function previousFile() {
  return parsePrebuiltFile({
    generatedAt: OLD,
    attribution: LOFT_LISTS_ATTRIBUTION,
    upcoming: { fetchedAt: OLD, books: [previousBook] },
    popular: {
      daily: { fetchedAt: OLD, books: [{ ...previousBook, key: '/works/OL2W', title: 'Daily only' }] },
      weekly: { fetchedAt: OLD, books: [previousBook] },
      monthly: { fetchedAt: OLD, books: [{ ...previousBook, key: '/works/OL3W', title: 'Monthly only' }] },
    },
  });
}

test('the daily list script identifies itself with the public repo contact and no personal email', () => {
  assert.equal(OL_USER_AGENT, 'HorsePocket/1.0 (+https://github.com/mjolnir3286/horse_pocket)');
  assert.equal(OL_USER_AGENT.includes('@'), false);
  assert.equal(REQUEST_GAP_MS >= 1000, true);
});

test('one daily run makes two Open Library reads and does not plan search, authors, or works', () => {
  const plan = listRequestPlan(2026);
  assert.deepEqual(
    plan.map((p) => p.kind),
    ['upcoming', 'weekly']
  );
  assert.equal(plan.length, 2);
  for (const req of plan) {
    const url = new URL(req.url);
    assert.equal(url.origin, 'https://openlibrary.org');
    assert.equal(url.pathname.includes('/search/authors'), false);
    assert.equal(url.pathname.includes('/works/'), false);
    assert.equal(url.pathname.includes('/trending/daily'), false);
    assert.equal(url.pathname.includes('/trending/monthly'), false);
  }
  const upcoming = new URL(plan[0].url);
  assert.equal(upcoming.pathname, '/search.json');
  assert.equal(upcoming.searchParams.get('q'), 'first_publish_year:[2025 TO 2027]');
  assert.equal(upcoming.searchParams.get('limit'), '40');
  assert.equal(new URL(plan[1].url).pathname, '/trending/weekly.json');
  assert.equal(new URL(plan[1].url).searchParams.get('limit'), '24');
});

test('requests are paced, and a failed or empty read keeps the last good list', async () => {
  const log: string[] = [];
  const result = await refreshLists({
    now: NOW,
    previous: previousFile(),
    sleep: async (ms) => {
      log.push(`sleep:${ms}`);
    },
    fetchJson: async (url) => {
      log.push(`fetch:${new URL(url).pathname}`);
      if (url.includes('/trending/')) throw new Error('HTTP 503');
      return searchFixture;
    },
  });

  assert.deepEqual(log, ['fetch:/search.json', `sleep:${REQUEST_GAP_MS}`, 'fetch:/trending/weekly.json']);
  assert.ok(result.file, 'upcoming succeeded, so the file is written');
  assert.equal(result.requests.length, 2);
  assert.ok((result.file.upcoming?.books.length ?? 0) > 0);
  assert.equal(result.file.upcoming?.fetchedAt, NOW.toISOString());
  assert.equal(result.file.popular?.books[0]?.title, 'Kept', 'a failed weekly read keeps the last weekly list');
  assert.equal(result.file.popular?.fetchedAt, OLD);
  const raw = JSON.stringify(result.file);
  assert.equal(raw.includes('Daily only'), false);
  assert.equal(raw.includes('Monthly only'), false);
  assert.deepEqual(
    result.file.fetches.map((f) => f.status),
    ['ok', 'kept']
  );
});

test('when every fetch fails, the result says not to overwrite the file', async () => {
  const result = await refreshLists({
    now: NOW,
    previous: previousFile(),
    fetchJson: async () => {
      throw new Error('HTTP 429');
    },
  });
  assert.equal(result.file, null);
  assert.equal(result.requests.length, 2);

  const firstRun = await refreshLists({
    now: NOW,
    previous: null,
    fetchJson: async () => ({ docs: [], works: [] }),
  });
  assert.equal(firstRun.file, null, 'an empty first run does not publish an empty file');
});

test('a written file round-trips, credits Open Library, and stores cover ids only', async () => {
  const result = await refreshLists({
    now: NOW,
    previous: null,
    year: 2026,
    fetchJson: async (url) => (url.includes('/trending/') ? trendingFixture : searchFixture),
  });
  assert.ok(result.file);
  assert.deepEqual(result.file.attribution, LOFT_LISTS_ATTRIBUTION);
  assert.equal(result.file.generatedAt, NOW.toISOString());
  assert.equal(result.file.fetches.every((f) => f.status === 'ok'), true);

  const raw = JSON.stringify(result.file);
  assert.equal(raw.includes('covers.openlibrary.org'), false);
  assert.equal(raw.includes('coverUrl'), false);
  for (const list of [result.file.upcoming, result.file.popular]) {
    assert.ok(list);
    for (const book of list.books) {
      assert.match(book.key, /^\/works\/OL\d+W$/);
      if (book.coverId !== null) assert.equal(Number.isInteger(book.coverId) && book.coverId > 0, true);
      const keys = Object.keys(book).sort();
      assert.deepEqual(keys, ['authors', 'coverId', 'editionKey', 'formats', 'isbn', 'key', 'series', 'subjects', 'title', 'year']);
    }
  }

  const parsed = parsePrebuiltFile(JSON.parse(raw));
  assert.equal(parsed?.upcoming?.books[0]?.title, result.file.upcoming?.books[0]?.title);
  assert.equal(parsed?.popular?.books.length, result.file.popular?.books.length);
  assert.deepEqual(parsed?.attribution, LOFT_LISTS_ATTRIBUTION);
});

test('the refreshed lists file credits Open Library and stores cover ids only', () => {
  const dir = mkdtempSync(join(tmpdir(), 'loft-daily-lists-'));
  try {
    const previous = join(dir, 'previous.json');
    const output = join(dir, 'output.json');
    const mock = join(dir, 'mock.mjs');
    writeFileSync(mock, [
      'import { readFileSync } from "node:fs";',
      'const originalTimeout = globalThis.setTimeout;',
      'globalThis.setTimeout = (fn, ms, ...args) => originalTimeout(fn, 0, ...args);',
      'globalThis.fetch = async (input) => {',
      '  const url = String(input);',
      '  if (!url.startsWith("https://openlibrary.org/")) throw new Error("Unexpected URL: " + url);',
      '  if (process.env.MOCK_OPEN_LIBRARY_FAIL) return new Response("{}", { status: 503 });',
      '  const fixture = url.includes("/trending/") ? "trending-weekly.json" : "search-dune.json";',
      '  return new Response(readFileSync(new URL(' + JSON.stringify(new URL('../src/lib/fixtures/', import.meta.url).href) + ' + fixture)));',
      '};',
    ].join('\n'));
    const script = fileURLToPath(new URL('./refreshDailyLists.ts', import.meta.url));
    const run = (fail: boolean) => spawnSync(process.execPath, [
      '--import', pathToFileURL(mock).href, '--experimental-strip-types', script, previous, output,
    ], {
      cwd: dir,
      encoding: 'utf8',
      timeout: 30000,
      env: { ...process.env, MOCK_OPEN_LIBRARY_FAIL: fail ? '1' : '' },
    });

    writeFileSync(previous, JSON.stringify(previousFile()));
    const failed = run(true);
    assert.equal(failed.status, 0, failed.stdout + failed.stderr);
    assert.equal(existsSync(output), false);

    const first = run(false);
    assert.equal(first.status, 0, first.stdout + first.stderr);
    assert.equal(existsSync(join(dir, 'public')), false);
    const raw = readFileSync(output, 'utf8');
    assert.equal(raw.includes('covers.openlibrary.org'), false);
    assert.equal(raw.includes('@'), false);
    const data = JSON.parse(raw) as { fetches?: unknown };
    const parsed = parsePrebuiltFile(data);
    assert.ok(parsed);
    assert.equal(typeof parsed.generatedAt, 'string');
    assert.deepEqual(parsed.attribution, LOFT_LISTS_ATTRIBUTION);
    assert.ok(parsed.upcoming && parsed.upcoming.books.length > 0);
    assert.ok(parsed.popular && parsed.popular.books.length > 0);
    assert.equal(raw.includes('"daily"'), false);
    assert.equal(raw.includes('"monthly"'), false);
    assert.equal(Array.isArray(data.fetches) && data.fetches.length === 2, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('list kinds stay Upcoming and the weekly Popular list', () => {
  const kinds: ListKind[] = ['upcoming', 'weekly'];
  assert.deepEqual(listRequestPlan(2026).map((p) => p.kind), kinds);
});
