/**
 * Daily Loft lists collector. Run from `apps/loft` (`npm run collect`).
 * Two paced Open Library requests (Upcoming, then the weekly Popular list).
 * On a failed run, the last good file is left as it is.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parsePrebuiltFile } from '../src/lib/prebuilt.ts';
import { OL_USER_AGENT, REQUEST_GAP_MS, collectLists } from './collect.ts';

const OUT = path.resolve(process.cwd(), 'public/data/open-library-lists.json');

function readPrevious() {
  if (!existsSync(OUT)) return null;
  try {
    return parsePrebuiltFile(JSON.parse(readFileSync(OUT, 'utf8')));
  } catch (err) {
    console.warn('[loft-collector] Could not read the existing lists file:', (err as Error).message);
    return null;
  }
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': OL_USER_AGENT },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json() as Promise<unknown>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function run() {
  const now = new Date();
  const previous = readPrevious();
  console.log(`[loft-collector] Fetching the Upcoming list and the weekly Popular list, ${REQUEST_GAP_MS}ms apart…`);
  const result = await collectLists({ now, previous, fetchJson, sleep });
  for (const url of result.requests) console.log(`[loft-collector] requested ${url}`);
  if (!result.file) {
    console.warn('[loft-collector] No list was fetched. Leaving the existing file in place.');
    return;
  }
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(result.file, null, 2)}\n`);
  const counts = result.file.fetches.map((f) => `${f.name}=${f.status}:${f.bookCount}`).join(', ');
  console.log(`[loft-collector] Wrote ${OUT} (${counts})`);
}

run().catch((err: unknown) => {
  console.error('[loft-collector] Fatal error:', err);
  process.exit(1);
});
