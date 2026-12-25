/**
 * Tappable names in the Read tab (#486). Finds names from the Lineage figure list (`figures.ts`) in verse text
 * and decides which person each mention means from the book, chapter, verse, and nearby words. Pure TypeScript,
 * so `node --test` can run it.
 */
import { FIGURES } from './figures.ts';

export interface NameSegment {
  text: string;
  /** Figure ids this mention can mean. More than one means the reader picks. Absent for plain text. */
  ids?: readonly string[];
}

export interface NamePlace {
  bookId: string;
  chapter: number;
  verse: number;
}

/** Spellings that differ from the figure list, mostly in the KJV and in Luke's genealogy. */
const ALIASES: Readonly<Record<string, string>> = {
  Enos: 'enosh',
  Cainan: 'kenan',
  Mahalaleel: 'mahalalel',
  Maleleel: 'mahalalel',
  Mathusala: 'methuselah',
  Noe: 'noah',
  Sem: 'shem',
  Arpachshad: 'arphaxad',
  Salah: 'shelah',
  Sala: 'shelah',
  Phalec: 'peleg',
  Ragau: 'reu',
  Saruch: 'serug',
  Nachor: 'nahor',
  Thara: 'terah',
  Sara: 'sarah',
  Sheth: 'seth',
  Juda: 'judah',
  Thamar: 'tamar',
  Phares: 'perez',
  Esrom: 'hezron',
  Naasson: 'nahshon',
  Rachab: 'rahab',
  Booz: 'boaz',
  Roboam: 'rehoboam',
  Ozias: 'uzziah',
  Ezekias: 'hezekiah',
  Josias: 'josiah',
  Jechonias: 'jehoiachin',
  Salathiel: 'shealtiel',
  Zorobabel: 'zerubbabel',
  Nepthalim: 'naphtali',
  Zabulon: 'zebulun',
  Aser: 'asher',
  Elias: 'elijah',
  Eliseus: 'elisha',
  Jonas: 'jonah',
  Esaias: 'isaiah',
  Jeremy: 'jeremiah',
  Jeremias: 'jeremiah',
};

/** Name spellings to figure ids. "Israel" is left out: in the text it nearly always means the people or the land. */
const NAMES = new Map<string, string[]>();
const addName = (name: string, id: string) => {
  const ids = NAMES.get(name) ?? [];
  if (!ids.includes(id)) ids.push(id);
  NAMES.set(name, ids);
};
for (const f of FIGURES) {
  const plain = f.name.replace(/\s*\(.*\)\s*$/, '');
  if (plain.includes(' ')) continue; // "John the Baptist" and "Joseph of Nazareth" are matched through "John" and "Joseph".
  addName(plain, f.id);
  for (const m of f.name.matchAll(/\(([^)]+)\)/g)) if (m[1] !== 'Israel') addName(m[1], f.id);
}
for (const [alias, id] of Object.entries(ALIASES)) addName(alias, id);

/** John in these chapters is the Baptist throughout. */
const JOHN_CHAPTERS: Readonly<Record<string, string>> = {
  'MAT.3': 'john-baptist',
  'MAT.11': 'john-baptist',
  'MAT.14': 'john-baptist',
  'MAT.21': 'john-baptist',
  'MRK.2': 'john-baptist',
  'MRK.6': 'john-baptist',
  'MRK.11': 'john-baptist',
  'LUK.7': 'john-baptist',
  'LUK.20': 'john-baptist',
};

const JOHN_VERSES: Readonly<Record<string, string>> = {
  'MAT.4.12': 'john-baptist',
  'MAT.9.14': 'john-baptist',
  'LUK.5.33': 'john-baptist',
  'LUK.11.1': 'john-baptist',
  'LUK.16.16': 'john-baptist',
  'ACT.13.24': 'john-baptist',
  'ACT.13.25': 'john-baptist',
  'MRK.9.38': 'john',
  'LUK.9.49': 'john',
};

const NT = new Set(['MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV']);

/** Words next to a name that make it part of a place or another person's name. */
const PLACE_BEFORE = new Set(['Tubal', 'Baal', 'Hazazon', 'Hazezon', 'Mahaneh', 'Abel', 'Beth', 'Dibon', 'Migdal', 'No']);
const PLACE_AFTER = new Set(['Edom', 'edom', 'Meholah', 'meholah', 'Beth', 'beth', 'Mizraim', 'mizraim', 'Shittim', 'shittim', 'Maim', 'maim', 'Jaan', 'jaan', 'Uzzah', 'uzzah', 'Uzza', 'uzza']);

const at = (p: NamePlace, bookId: string, chapter?: number, verse?: number) =>
  p.bookId === bookId && (chapter === undefined || p.chapter === chapter) && (verse === undefined || p.verse === verse);

const words = (text: string) => [...text.matchAll(/[A-Za-z]+/g)].map((m) => m[0]);

/** The words right before and after a mention, nearest first. */
function neighbors(text: string, start: number, end: number) {
  const before = words(text.slice(0, start)).reverse();
  const after = words(text.slice(end));
  return { before, after };
}

/**
 * Which figures a mention can mean, or an empty list when it names someone else, a place, or can't be told.
 */
function resolve(name: string, ids: string[], text: string, start: number, end: number, p: NamePlace): readonly string[] {
  const { before, after } = neighbors(text, start, end);
  const prev = before[0] ?? '';
  const next = after[0] ?? '';
  const prev2 = before[1] ?? '';

  // Hyphenated compounds (Obed-Edom, Abel-meholah, Tubal-cain) and place names of two words (Obed Edom, Baal Gad).
  const beforeChar = text[start - 1] ?? '';
  const afterChar = text[end] ?? '';
  if ((beforeChar === '-' || beforeChar === '–') && /[A-Za-z]/.test(text[start - 2] ?? '')) return [];
  if ((afterChar === '-' || afterChar === '–') && /[A-Za-z]/.test(text[end + 1] ?? '')) return [];
  if (PLACE_BEFORE.has(prev) || PLACE_AFTER.has(next)) return [];

  switch (name) {
    case 'Joseph': {
      if (/Arimath/.test(text) || /Barsabbas|Barsabas/.test(text)) return [];
      if (!NT.has(p.bookId)) return p.bookId === 'EZR' || p.bookId === 'NEH' ? [] : ['joseph'];
      if (at(p, 'MAT', 1) || at(p, 'MAT', 2) || at(p, 'LUK', 1) || at(p, 'LUK', 2) || at(p, 'LUK', 4, 22)) return ['joseph-nt'];
      if (at(p, 'LUK', 3)) return p.verse === 23 ? ['joseph-nt'] : [];
      if (at(p, 'JHN', 1, 45) || at(p, 'JHN', 6, 42)) return ['joseph-nt'];
      if (at(p, 'JHN', 4) || at(p, 'ACT', 7) || at(p, 'HEB', 11) || at(p, 'REV', 7)) return ['joseph'];
      return [];
    }
    case 'Jacob':
      if (at(p, 'MAT', 1, 15) || at(p, 'MAT', 1, 16)) return ['jacob-nt'];
      return ['jacob'];
    case 'Mary': {
      if (/^(Magdalene|Magdalen)$/.test(next) || (next === 'who' && /Magdalene/.test(text))) return [];
      if (at(p, 'MAT', 1) || at(p, 'MAT', 2) || at(p, 'MAT', 13, 55) || at(p, 'MRK', 6, 3) || at(p, 'LUK', 1) || at(p, 'LUK', 2) || at(p, 'ACT', 1, 14)) return ['mary'];
      return [];
    }
    case 'James': {
      if (prev === 'of' && (prev2 === 'mother' || prev2 === 'son')) return [];
      if (next === 'the' && (after[1] === 'son' || after[1] === 'less')) return [];
      if (
        at(p, 'MAT', 13, 55) ||
        at(p, 'MRK', 6, 3) ||
        at(p, 'ACT', 12, 17) ||
        at(p, 'ACT', 15, 13) ||
        at(p, 'ACT', 21, 18) ||
        at(p, '1CO', 15, 7) ||
        p.bookId === 'GAL' ||
        p.bookId === 'JAS' ||
        p.bookId === 'JUD'
      )
        return ['james'];
      return [];
    }
    case 'John': {
      if (next === 'Mark' || ((next === 'who' || next === 'whose') && /\bMark\b/.test(after.slice(0, 5).join(' ')))) return [];
      if (at(p, 'ACT', 4, 6) || at(p, 'ACT', 13, 5) || at(p, 'ACT', 13, 13)) return [];
      if (p.bookId === 'JHN' || at(p, 'LUK', 1) || at(p, 'LUK', 3)) return ['john-baptist'];
      if (p.bookId === 'REV' || p.bookId === 'GAL') return ['john'];
      const context = text;
      if (/baptis|baptiz/i.test(context)) return ['john-baptist'];
      if (/\b(Peter|James)\b/.test(context)) return ['john'];
      if (/\b(prison|beheaded|Herod)\b/.test(context)) return ['john-baptist'];
      // Chapters and verses where the surrounding story settles which John it is.
      if (JOHN_CHAPTERS[p.bookId + '.' + p.chapter]) return [JOHN_CHAPTERS[p.bookId + '.' + p.chapter]];
      const key = p.bookId + '.' + p.chapter + '.' + p.verse;
      if (JOHN_VERSES[key]) return [JOHN_VERSES[key]];
      if (at(p, 'MRK', 1)) return [p.verse <= 14 ? 'john-baptist' : 'john'];
      return ['john-baptist', 'john'];
    }
    case 'Saul':
      if (p.bookId === 'GEN') return [];
      if (p.bookId === 'ACT') return at(p, 'ACT', 13, 21) ? ['saul'] : ['paul'];
      return ['saul'];
    case 'Manasseh':
      if (p.bookId === 'EZR') return [];
      if ((p.bookId === '2KI' && p.chapter >= 20) || at(p, '2CH', 33) || at(p, '1CH', 3, 13) || at(p, 'JER', 15, 4)) return ['manasseh'];
      return ['manasseh-tribe'];
    case 'Shelah':
    case 'Salah':
    case 'Sala':
      if (at(p, 'GEN', 38) || at(p, 'GEN', 46) || at(p, 'NUM', 26) || at(p, '1CH', 2) || at(p, '1CH', 4) || at(p, 'NEH', 3) || at(p, 'NEH', 11)) return [];
      return ['shelah'];
    case 'Ram':
      if (p.bookId === 'JOB' || at(p, '1CH', 2, 25) || at(p, '1CH', 2, 27)) return [];
      return ['ram'];
    case 'Job':
      if (p.bookId === 'GEN') return [];
      return ['job'];
    case 'Lamech':
      if (at(p, 'GEN', 4)) return [];
      return ['lamech'];
    case 'Enoch':
      if (at(p, 'GEN', 4)) return [];
      return ['enoch'];
    case 'Noah':
      if (/Zelophehad|Hoglah/.test(text)) return [];
      return ['noah'];
    case 'Cainan':
      if (at(p, 'LUK', 3, 36)) return [];
      return ['kenan'];
    case 'Jonas':
      if (prev === 'of' && prev2 === 'son') return [];
      return ['jonah'];
    case 'Sheth':
      return p.bookId === '1CH' ? ['seth'] : [];
    case 'Hoshea':
      if (/son of Nun/.test(text) || at(p, 'DEU', 32, 44) || at(p, '1CH', 27) || p.bookId === 'NEH' || at(p, 'NUM', 13)) return [];
      return ['hoshea'];
    default:
      return ids;
  }
}

const TOKEN = /[A-Za-z]+/g;
const BAPTIST_PHRASE = /^\s+the\s+(Baptist|Baptizer)\b/;

/** Splits verse text into plain runs and tappable name mentions, in order. Joining the segments gives back the text. */
export function nameSegments(text: string, place: NamePlace): NameSegment[] {
  const out: NameSegment[] = [];
  let plainFrom = 0;
  TOKEN.lastIndex = 0;
  for (let m = TOKEN.exec(text); m; m = TOKEN.exec(text)) {
    const start = m.index;
    let end = start + m[0].length;
    const name = m[0];
    const ids = NAMES.get(name);
    if (!ids) continue;
    // The char before must not be a letter (handled by the token itself) — check apostrophes inside words like O'.
    let resolved = resolve(name, ids, text, start, end, place);
    if (name === 'John') {
      const phrase = BAPTIST_PHRASE.exec(text.slice(end));
      if (phrase) {
        end += phrase[0].length;
        TOKEN.lastIndex = end;
        resolved = ['john-baptist'];
      }
    }
    if (resolved.length === 0) continue;
    if (start > plainFrom) out.push({ text: text.slice(plainFrom, start) });
    out.push({ text: text.slice(start, end), ids: resolved });
    plainFrom = end;
  }
  if (plainFrom < text.length) out.push({ text: text.slice(plainFrom) });
  return out;
}
