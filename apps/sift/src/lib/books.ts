/**
 * The 66 books in canonical (Protestant) order, matching public/data/<translation>.json. Pure TypeScript,
 * so `node --test` can run it. Chapter counts are checked against both translations in bible.test.ts.
 */

export type Testament = 'OT' | 'NT';

export interface BookDef {
  /** Position in the data file, 0 to 65. */
  index: number;
  /** Three-character id (USFM style), used in saved keys such as `JHN.3`. */
  id: string;
  name: string;
  /** Short label for chips and references, such as "1 Cor". */
  short: string;
  testament: Testament;
  chapters: number;
  /** Other names people type in search, lowercase with no spaces or dots. */
  aliases: readonly string[];
}

// [id, name, short, chapters, aliases]
const RAW: readonly [string, string, string, number, string[]][] = [
  ['GEN', 'Genesis', 'Gen', 50, ['gen', 'ge', 'gn']],
  ['EXO', 'Exodus', 'Exod', 40, ['exod', 'exo', 'ex']],
  ['LEV', 'Leviticus', 'Lev', 27, ['lev', 'le', 'lv']],
  ['NUM', 'Numbers', 'Num', 36, ['num', 'nu', 'nm']],
  ['DEU', 'Deuteronomy', 'Deut', 34, ['deut', 'deu', 'dt']],
  ['JOS', 'Joshua', 'Josh', 24, ['josh', 'jos']],
  ['JDG', 'Judges', 'Judg', 21, ['judg', 'jdg', 'jg']],
  ['RUT', 'Ruth', 'Ruth', 4, ['ru', 'rut', 'rth']],
  ['1SA', '1 Samuel', '1 Sam', 31, ['1sam', '1sa', '1sm', 'isamuel']],
  ['2SA', '2 Samuel', '2 Sam', 24, ['2sam', '2sa', '2sm', 'iisamuel']],
  ['1KI', '1 Kings', '1 Kgs', 22, ['1kgs', '1ki', '1kin', 'ikings']],
  ['2KI', '2 Kings', '2 Kgs', 25, ['2kgs', '2ki', '2kin', 'iikings']],
  ['1CH', '1 Chronicles', '1 Chr', 29, ['1chr', '1ch', '1chron', 'ichronicles']],
  ['2CH', '2 Chronicles', '2 Chr', 36, ['2chr', '2ch', '2chron', 'iichronicles']],
  ['EZR', 'Ezra', 'Ezra', 10, ['ezr']],
  ['NEH', 'Nehemiah', 'Neh', 13, ['neh', 'ne']],
  ['EST', 'Esther', 'Esth', 10, ['esth', 'est', 'es']],
  ['JOB', 'Job', 'Job', 42, ['jb']],
  ['PSA', 'Psalms', 'Ps', 150, ['psalm', 'ps', 'psa', 'pss', 'psm']],
  ['PRO', 'Proverbs', 'Prov', 31, ['prov', 'pro', 'prv', 'pr']],
  ['ECC', 'Ecclesiastes', 'Eccl', 12, ['eccl', 'ecc', 'ec', 'qoh']],
  ['SNG', 'Song of Solomon', 'Song', 8, ['song', 'sng', 'songofsongs', 'sos', 'canticles']],
  ['ISA', 'Isaiah', 'Isa', 66, ['isa', 'is']],
  ['JER', 'Jeremiah', 'Jer', 52, ['jer', 'je', 'jr']],
  ['LAM', 'Lamentations', 'Lam', 5, ['lam', 'la']],
  ['EZK', 'Ezekiel', 'Ezek', 48, ['ezek', 'eze', 'ezk']],
  ['DAN', 'Daniel', 'Dan', 12, ['dan', 'da', 'dn']],
  ['HOS', 'Hosea', 'Hos', 14, ['hos', 'ho']],
  ['JOL', 'Joel', 'Joel', 3, ['joe', 'jl']],
  ['AMO', 'Amos', 'Amos', 9, ['amo', 'am']],
  ['OBA', 'Obadiah', 'Obad', 1, ['obad', 'oba', 'ob']],
  ['JON', 'Jonah', 'Jonah', 4, ['jon', 'jnh']],
  ['MIC', 'Micah', 'Mic', 7, ['mic', 'mi']],
  ['NAM', 'Nahum', 'Nah', 3, ['nah', 'na']],
  ['HAB', 'Habakkuk', 'Hab', 3, ['hab', 'hb']],
  ['ZEP', 'Zephaniah', 'Zeph', 3, ['zeph', 'zep', 'zp']],
  ['HAG', 'Haggai', 'Hag', 2, ['hag', 'hg']],
  ['ZEC', 'Zechariah', 'Zech', 14, ['zech', 'zec', 'zc']],
  ['MAL', 'Malachi', 'Mal', 4, ['mal', 'ml']],
  ['MAT', 'Matthew', 'Matt', 28, ['matt', 'mat', 'mt']],
  ['MRK', 'Mark', 'Mark', 16, ['mrk', 'mar', 'mk']],
  ['LUK', 'Luke', 'Luke', 24, ['luk', 'lk']],
  ['JHN', 'John', 'John', 21, ['jhn', 'joh', 'jn']],
  ['ACT', 'Acts', 'Acts', 28, ['act', 'ac']],
  ['ROM', 'Romans', 'Rom', 16, ['rom', 'ro', 'rm']],
  ['1CO', '1 Corinthians', '1 Cor', 16, ['1cor', '1co', 'icorinthians']],
  ['2CO', '2 Corinthians', '2 Cor', 13, ['2cor', '2co', 'iicorinthians']],
  ['GAL', 'Galatians', 'Gal', 6, ['gal', 'ga']],
  ['EPH', 'Ephesians', 'Eph', 6, ['eph', 'ep']],
  ['PHP', 'Philippians', 'Phil', 4, ['phil', 'php', 'pp']],
  ['COL', 'Colossians', 'Col', 4, ['col']],
  ['1TH', '1 Thessalonians', '1 Thess', 5, ['1thess', '1th', '1thes', 'ithessalonians']],
  ['2TH', '2 Thessalonians', '2 Thess', 3, ['2thess', '2th', '2thes', 'iithessalonians']],
  ['1TI', '1 Timothy', '1 Tim', 6, ['1tim', '1ti', 'itimothy']],
  ['2TI', '2 Timothy', '2 Tim', 4, ['2tim', '2ti', 'iitimothy']],
  ['TIT', 'Titus', 'Titus', 3, ['tit', 'ti']],
  ['PHM', 'Philemon', 'Phlm', 1, ['phlm', 'phm', 'philem']],
  ['HEB', 'Hebrews', 'Heb', 13, ['heb']],
  ['JAS', 'James', 'Jas', 5, ['jas', 'jam', 'jm']],
  ['1PE', '1 Peter', '1 Pet', 5, ['1pet', '1pe', '1pt', 'ipeter']],
  ['2PE', '2 Peter', '2 Pet', 3, ['2pet', '2pe', '2pt', 'iipeter']],
  ['1JN', '1 John', '1 John', 5, ['1jn', '1jo', '1joh', 'ijohn']],
  ['2JN', '2 John', '2 John', 1, ['2jn', '2jo', '2joh', 'iijohn']],
  ['3JN', '3 John', '3 John', 1, ['3jn', '3jo', '3joh', 'iiijohn']],
  ['JUD', 'Jude', 'Jude', 1, ['jud', 'jd']],
  ['REV', 'Revelation', 'Rev', 22, ['rev', 're', 'rv', 'revelations', 'apocalypse']],
];

export const BOOKS: readonly BookDef[] = RAW.map(([id, name, short, chapters, aliases], index) => ({
  index,
  id,
  name,
  short,
  testament: index < 39 ? 'OT' : 'NT',
  chapters,
  aliases,
}));

export const TOTAL_CHAPTERS = BOOKS.reduce((n, b) => n + b.chapters, 0);

const BY_ID = new Map(BOOKS.map((b) => [b.id, b]));

export function bookById(id: string): BookDef | undefined {
  return BY_ID.get(id);
}

/** Lowercase with spaces and dots removed, and "first"/"second"/"third" as digits. */
function squash(text: string): string {
  return text
    .toLowerCase()
    .replace(/^(first|1st)\s*/, '1')
    .replace(/^(second|2nd)\s*/, '2')
    .replace(/^(third|3rd)\s*/, '3')
    .replace(/[\s.]/g, '');
}

const LOOKUP = new Map<string, BookDef>();
for (const b of BOOKS) {
  for (const key of [squash(b.name), squash(b.short), b.id.toLowerCase(), ...b.aliases]) {
    if (!LOOKUP.has(key)) LOOKUP.set(key, b);
  }
}

/** The book a typed name means ("John", "jn", "1 Cor", "Psalm"), or undefined. Exact names and aliases only. */
export function findBook(text: string): BookDef | undefined {
  const key = squash(text);
  if (!key) return undefined;
  const hit = LOOKUP.get(key);
  if (hit) return hit;
  // A unique prefix of a full name, at least 3 letters: "genes", "revel", "philip" (Philippians before Philemon).
  if (key.length < 3) return undefined;
  const matches = BOOKS.filter((b) => squash(b.name).startsWith(key));
  if (matches.length === 1) return matches[0];
  // "phili" could be Philippians or Philemon; people mean Philippians far more often.
  return key.startsWith('phili') ? bookById('PHP') : undefined;
}

/** Saved key for one chapter, such as `JHN.3`. */
export function chapterKey(bookId: string, chapter: number): string {
  return `${bookId}.${chapter}`;
}

export function parseChapterKey(key: string): { bookId: string; chapter: number } | null {
  const m = /^([1-3A-Z]{3})\.(\d{1,3})$/.exec(key);
  if (!m) return null;
  const book = bookById(m[1]);
  const chapter = Number(m[2]);
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  return { bookId: book.id, chapter };
}

/** The chapter before or after, crossing into the previous or next book. Null at Genesis 1 and Revelation 22. */
export function stepChapter(bookId: string, chapter: number, delta: 1 | -1): { bookId: string; chapter: number } | null {
  const book = bookById(bookId);
  if (!book) return null;
  const next = chapter + delta;
  if (next >= 1 && next <= book.chapters) return { bookId, chapter: next };
  const other = BOOKS[book.index + delta];
  if (!other) return null;
  return { bookId: other.id, chapter: delta === 1 ? 1 : other.chapters };
}
