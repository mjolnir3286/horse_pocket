#!/usr/bin/env node
/**
 * Builds Sift's Bible text from eBible.org's public-domain verse-per-line (VPL) files:
 *   - WEB: World English Bible (engwebp, the Protestant-canon edition)
 *   - KJV: King James Version (eng-kjv2006, the 66 canonical books are used)
 *
 * Usage: node scripts/bible.mjs            (downloads, then writes public/data/web.json and kjv.json)
 *        node scripts/bible.mjs --from DIR (uses already-downloaded <id>_vpl.zip files in DIR)
 *
 * The output is committed, so the build and CI never download anything. Run this only to refresh the text,
 * then run npm test (src/lib/bible.test.ts checks every book, chapter, and verse count) and bump the
 * data cache in public/sw.js. Needs the unzip command.
 *
 * Output shape: { id, name, books: string[][][] }, books in canonical order (Genesis to Revelation),
 * books[b][c][v] is the text of chapter c + 1, verse v + 1. A verse the translation leaves out
 * (WEB has five, such as Acts 8:37) is an empty string, so verse numbers stay aligned.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CODES = [
  'GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST',
  'JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'ISA', 'JER', 'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM',
  'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL',
  'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT',
  'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV',
];
/** eBible's VPL files use a few older book codes. */
const ALIASES = { JOH: 'JHN', EZE: 'EZK', JOE: 'JOL', NAH: 'NAM', MAR: 'MRK', PHI: 'PHP', JAM: 'JAS', '1JO': '1JN', '2JO': '2JN', '3JO': '3JN', SOL: 'SNG' };

const SOURCES = [
  { id: 'web', name: 'World English Bible', ebible: 'engwebp', clean: (t) => t },
  // The KJV file marks words the translators supplied with [brackets] and paragraphs with a pilcrow; plain text drops both.
  { id: 'kjv', name: 'King James Version', ebible: 'eng-kjv2006', clean: (t) => t.replace(/¶/g, '').replace(/[[\]]/g, '') },
];

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const fromArg = process.argv.indexOf('--from');
const fromDir = fromArg > 0 ? process.argv[fromArg + 1] : null;

async function zipFor(source, dir) {
  const file = join(dir, source.ebible + '_vpl.zip');
  if (fromDir) return join(fromDir, source.ebible + '_vpl.zip');
  const res = await fetch('https://ebible.org/Scriptures/' + source.ebible + '_vpl.zip');
  if (!res.ok) throw new Error(source.ebible + ': HTTP ' + res.status);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

export function parseVpl(text, clean) {
  const books = new Map();
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = /^(\S+) (\d+):(\d+) ?(.*)$/.exec(line);
    if (!m) continue;
    const code = ALIASES[m[1]] ?? m[1];
    if (!CODES.includes(code)) continue; // deuterocanonical books in the KJV file
    const chapter = Number(m[2]);
    const verse = Number(m[3]);
    const body = clean(m[4]).replace(/\s+/g, ' ').trim();
    if (!books.has(code)) books.set(code, []);
    const chapters = books.get(code);
    while (chapters.length < chapter) chapters.push([]);
    const verses = chapters[chapter - 1];
    while (verses.length < verse - 1) verses.push('');
    verses[verse - 1] = body;
  }
  const missing = CODES.filter((c) => !books.has(c));
  if (missing.length) throw new Error('missing books: ' + missing.join(', '));
  return CODES.map((c) => books.get(c));
}

const tmp = mkdtempSync(join(tmpdir(), 'sift-bible-'));
try {
  for (const source of SOURCES) {
    const zip = await zipFor(source, tmp);
    const text = execFileSync('unzip', ['-p', zip, source.ebible + '_vpl.txt'], { maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
    const books = parseVpl(text, source.clean);
    const out = { id: source.id, name: source.name, books };
    writeFileSync(join(appRoot, 'public/data', source.id + '.json'), JSON.stringify(out) + '\n');
    const chapters = books.reduce((n, b) => n + b.length, 0);
    const verses = books.reduce((n, b) => n + b.reduce((m, c) => m + c.length, 0), 0);
    console.log(source.id + ': ' + books.length + ' books, ' + chapters + ' chapters, ' + verses + ' verses');
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
