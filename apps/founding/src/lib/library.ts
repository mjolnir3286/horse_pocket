/**
 * The bundled text (`public/data/library.json`), references, and search. A paragraph is to Founding what a
 * verse is to Sift: the unit you tap, highlight, bookmark, and note. Pure TypeScript.
 */
import { DOCS, ROMAN, SECTION_ORDER, docById, sectionName, sectionOf, type DocDef } from './catalog.ts';

export interface SectionText {
  id: string;
  label: string;
  paras: string[];
  /** Essay title (Federalist). */
  title?: string;
  /** Essay author (Federalist). */
  author?: string;
  /** A heading shown above a paragraph, keyed by the paragraph's 0-based index ("Section 8."). */
  heads?: Record<string, string>;
  /** The authors' own footnotes. */
  notes?: string[];
}

export interface DocText {
  id: string;
  author: string;
  /** ISO date. */
  date: string;
  sections: SectionText[];
}

export interface Library {
  version: number;
  docs: DocText[];
}

export interface Ref {
  docId: string;
  sectionId: string;
  /** 1-based paragraph. */
  para?: number;
  paraEnd?: number;
}

export function loadLibrary(baseUrl: string): Promise<Library> {
  return fetch(baseUrl + 'data/library.json').then((res) => {
    if (!res.ok) throw new Error("Couldn't load the text.");
    return res.json() as Promise<Library>;
  });
}

export function docText(library: Library, docId: string): DocText | undefined {
  return library.docs.find((d) => d.id === docId);
}

export function sectionText(library: Library, docId: string, sectionId: string): SectionText | undefined {
  return docText(library, docId)?.sections.find((s) => s.id === sectionId);
}

export function refExists(library: Library, ref: Ref): boolean {
  const s = sectionText(library, ref.docId, ref.sectionId);
  return !!s && (ref.para === undefined || (ref.para >= 1 && ref.para <= s.paras.length));
}

/** The referenced paragraph or paragraphs as one string; the first paragraph for a whole section. */
export function refText(library: Library, ref: Ref): string {
  const s = sectionText(library, ref.docId, ref.sectionId);
  if (!s) return '';
  const from = ref.para ?? 1;
  return s.paras.slice(from - 1, ref.paraEnd ?? from).join(' ');
}

/** "Article I ¶3", "Federalist 51 ¶2–4". */
export function formatRef(ref: Ref): string {
  const name = sectionName(ref.docId, ref.sectionId);
  if (ref.para === undefined) return name;
  return name + ' ¶' + ref.para + (ref.paraEnd && ref.paraEnd > ref.para ? '–' + ref.paraEnd : '');
}

/** Library order, then section, then paragraph. */
export function refOrder(a: Ref, b: Ref): number {
  const da = docById(a.docId);
  const db = docById(b.docId);
  const at = (d: DocDef | undefined, id: string) => d?.sections.findIndex((s) => s.id === id) ?? 0;
  return (da?.index ?? 0) - (db?.index ?? 0) || at(da, a.sectionId) - at(db, b.sectionId) || (a.para ?? 0) - (b.para ?? 0);
}

// ---------- References ----------

/** "4", "IV", "4th", or "fourth" as a number, or 0. */
function number(word: string): number {
  const w = word.toLowerCase().replace(/(\d)(st|nd|rd|th)$/, '$1');
  if (/^\d+$/.test(w)) return Number(w);
  const roman = ROMAN.findIndex((r) => r.toLowerCase() === w);
  if (roman >= 0) return roman + 1;
  const words = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  return words.indexOf(w) + 1;
}

const whole = (docId: string, sectionId: string): Ref | null => (sectionOf(docId, sectionId) ? { docId, sectionId } : null);

/**
 * Reads a typed reference: "Amendment IV", "4th amendment", "Federalist 51", "Article I Section 8",
 * "Articles of Confederation 5", "Brutus XI", "Preamble", or a document's name. Null when it isn't one.
 * A "Section" needs the text, so pass the library to land on its paragraph.
 */
export function parseReference(input: string, library: Library | null = null): Ref | null {
  // A paragraph mark, as formatRef writes it: "Amendment IV ¶1" or "Federalist 51 ¶2–4".
  const marked = /^(.*?)\s*¶\s*(\d+)(?:\s*[–-]\s*(\d+))?\s*$/.exec(input);
  if (marked) {
    const base = parseReference(marked[1], library);
    const para = Number(marked[2]);
    if (!base || para < 1) return null;
    const end = Number(marked[3]);
    return { docId: base.docId, sectionId: base.sectionId, para, ...(end > para ? { paraEnd: end } : {}) };
  }
  const text = input.trim().toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ');
  if (!text) return null;
  let m = /^(?:amendment|amend|am) (\w+)$/.exec(text) ?? /^(\w+) amendment$/.exec(text);
  if (m) return whole('amendments', 'amendment-' + number(m[1]));
  if (text === 'bill of rights') return whole('amendments', 'amendment-1');
  m = /^(?:the )?(?:federalist|fed)(?: paper)?(?: no| number| #)? ?(\d+)$/.exec(text);
  if (m) return whole('federalist', String(Number(m[1])));
  if (text === 'preamble') return whole('constitution', 'preamble');
  m = /^(?:(constitution|articles of confederation|confederation|code of conduct) )?(?:article |art )?(\w+)(?: (?:section|sec|§) ?(\d+))?$/.exec(text);
  if (m && (m[1] || /(^| )(article|art) /.test(text)) && number(m[2])) {
    const docId = !m[1] || m[1] === 'constitution' ? 'constitution' : m[1] === 'code of conduct' ? 'conduct' : 'articles';
    const ref = whole(docId, 'article-' + number(m[2]));
    if (!ref || !m[3] || !library) return ref;
    const heads = sectionText(library, docId, ref.sectionId)?.heads ?? {};
    const at = Object.entries(heads).find(([, head]) => head.replace(/\D/g, '') === m![3]);
    return at ? { ...ref, para: Number(at[0]) + 1 } : null;
  }
  m = /^(brutus|cato|centinel|federal farmer)(?: no| number| letter| #)? ?(\w+)$/.exec(text);
  if (m) return whole(m[1].replace(' ', '-') + '-' + number(m[2]), 'text');
  const doc = DOCS.find((d) => d.title.toLowerCase().replace(/[.,]/g, '') === text || d.short.toLowerCase() === text);
  if (doc) return { docId: doc.id, sectionId: doc.sections[0].id };
  // A section's own name, such as "Constitution, Signers".
  const named = SECTION_ORDER.find((s) => sectionName(s.docId, s.sectionId).toLowerCase().replace(/,/g, '') === text);
  return named ? { ...named } : null;
}

// ---------- Search ----------

export type SearchScope = 'all' | 'doc';

export interface SearchHit {
  ref: Ref;
  text: string;
}

export interface SearchResult {
  /** The query read as a reference, or null. */
  reference: Ref | null;
  hits: SearchHit[];
  total: number;
}

const fold = (s: string) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');

/** The words to match: one phrase when quoted, otherwise every word. */
function terms(query: string): string[] {
  const q = fold(query.trim());
  const phrase = /^"(.+?)"?$/.exec(q);
  if (phrase) return [phrase[1]];
  return q.split(/\s+/).filter(Boolean);
}

export function searchLibrary(library: Library, query: string, options: { scope?: SearchScope; docId?: string; limit?: number } = {}): SearchResult {
  const { scope = 'all', docId, limit = 200 } = options;
  const reference = parseReference(query, library);
  if (reference) return { reference, hits: [], total: 0 };
  const words = terms(query);
  const hits: SearchHit[] = [];
  let total = 0;
  if (!words.length) return { reference: null, hits, total };
  for (const doc of library.docs) {
    if (scope === 'doc' && doc.id !== docId) continue;
    for (const s of doc.sections) {
      s.paras.forEach((text, i) => {
        const folded = fold(text);
        if (!words.every((w) => folded.includes(w))) return;
        total++;
        if (hits.length < limit) hits.push({ ref: { docId: doc.id, sectionId: s.id, para: i + 1 }, text });
      });
    }
  }
  return { reference: null, hits, total };
}

/** A short piece of a long paragraph around the first match, split so matches can be marked. */
export function highlightParts(text: string, query: string): { text: string; match: boolean }[] {
  const words = terms(query);
  const folded = fold(text);
  const first = words.reduce((min, w) => {
    const at = folded.indexOf(w);
    return at >= 0 && (min < 0 || at < min) ? at : min;
  }, -1);
  let start = 0;
  if (first > 80) start = folded.lastIndexOf(' ', first - 60) + 1;
  const end = Math.min(text.length, start + 220);
  const cut = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
  const cutFolded = fold(cut);
  const parts: { text: string; match: boolean }[] = [];
  let i = 0;
  while (i < cut.length) {
    let at = -1;
    let len = 0;
    for (const w of words) {
      const found = cutFolded.indexOf(w, i);
      if (found >= 0 && (at < 0 || found < at)) {
        at = found;
        len = w.length;
      }
    }
    if (at < 0) break;
    if (at > i) parts.push({ text: cut.slice(i, at), match: false });
    parts.push({ text: cut.slice(at, at + len), match: true });
    i = at + len;
  }
  if (i < cut.length) parts.push({ text: cut.slice(i), match: false });
  return parts;
}
