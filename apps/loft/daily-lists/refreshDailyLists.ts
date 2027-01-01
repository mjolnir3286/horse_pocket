/**
 * Refreshes Loft's daily lists. Run from `apps/loft` (`npm run refresh-daily-lists -- <previous> <output>`).
 * Two paced Open Library requests (Upcoming, then the weekly Popular list).
 * On a failed run, the last good file is left as it is.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parsePrebuiltFile } from '../src/lib/prebuilt.ts';
import { OL_USER_AGENT, REQUEST_GAP_MS, refreshLists } from './refresh.ts';

const defaultFile = path.join(os.tmpdir(), 'horsepocket-loft-daily-lists', 'open-library-lists.json');
const PREVIOUS = path.resolve(process.argv[2] ?? defaultFile);
const OUT = path.resolve(process.argv[3] ?? defaultFile);

function readPrevious() {
  if (!existsSync(PREVIOUS)) return null;
  try {
    return parsePrebuiltFile(JSON.parse(readFileSync(PREVIOUS, 'utf8')));
  } catch (err) {
    console.warn('[loft-daily-lists] Could not read the existing lists file:', (err as Error).message);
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
  console.log(`[loft-daily-lists] Fetching the Upcoming list and the weekly Popular list, ${REQUEST_GAP_MS}ms apart…`);
  const result = await refreshLists({ now, previous, fetchJson, sleep });
  for (const url of result.requests) console.log(`[loft-daily-lists] requested ${url}`);
  if (!result.file) {
    console.warn('[loft-daily-lists] No list was fetched. Leaving the existing file in place.');
    return;
  }
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(result.file, null, 2)}\n`);
  const counts = result.file.fetches.map((f) => `${f.name}=${f.status}:${f.bookCount}`).join(', ');
  console.log(`[loft-daily-lists] Wrote ${OUT} (${counts})`);
}

run().catch((err: unknown) => {
  console.error('[loft-daily-lists] Fatal error:', err);
  process.exit(1);
});
