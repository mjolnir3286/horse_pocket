/**
 * The library's shape: every document and section id, known without loading the text, so saved data and
 * imported backups can be checked, and the contents list can show before `data/library.json` arrives.
 * `library.test.ts` checks it against the bundled file. Pure TypeScript.
 */
export type GroupId = 'charters' | 'federalist' | 'antifederalist' | 'early' | 'service';

export const GROUPS: readonly { id: GroupId; name: string }[] = [
  { id: 'charters', name: 'Core Charters' },
  { id: 'federalist', name: 'The Federalist Papers' },
  { id: 'antifederalist', name: 'Anti-Federalist Papers' },
  { id: 'early', name: 'Early Charters & Speeches' },
  { id: 'service', name: 'Armed Forces' },
];

export interface SectionDef {
  id: string;
  /** Full label, such as "Article I" or "Federalist 51". */
  label: string;
  /** Short label for the contents grid, such as "I" or "51". */
  tile: string;
  /** A group heading inside the grid, such as "Bill of Rights". */
  part?: string;
}

export interface DocDef {
  id: string;
  group: GroupId;
  title: string;
  /** Short name for chips and lists. */
  short: string;
  sections: readonly SectionDef[];
  /** Position in the library. */
  index: number;
}

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII'];

const articles = (n: number): SectionDef[] => ROMAN.slice(0, n).map((r, i) => ({ id: 'article-' + (i + 1), label: 'Article ' + r, tile: r }));
const named = (id: string, label: string): SectionDef => ({ id, label, tile: label });
const whole = (id: string, group: GroupId, title: string, short: string): Omit<DocDef, 'index'> => ({ id, group, title, short, sections: [{ id: 'text', label: short, tile: short }] });

const LIST: readonly Omit<DocDef, 'index'>[] = [
  { id: 'declaration', group: 'charters', title: 'Declaration of Independence', short: 'Declaration', sections: [named('text', 'Declaration'), named('signers', 'Signers')] },
  { id: 'constitution', group: 'charters', title: 'Constitution of the United States', short: 'Constitution', sections: [named('preamble', 'Preamble'), ...articles(7), named('signers', 'Signers')] },
  {
    id: 'amendments',
    group: 'charters',
    title: 'Amendments to the Constitution',
    short: 'Amendments',
    sections: ROMAN.map((r, i) => ({ id: 'amendment-' + (i + 1), label: 'Amendment ' + r, tile: r, part: i < 10 ? 'Bill of Rights' : 'Later Amendments' })),
  },
  { id: 'articles', group: 'charters', title: 'Articles of Confederation', short: 'Articles of Confederation', sections: [named('preamble', 'Preamble'), ...articles(13), named('ratification', 'Ratification'), named('signers', 'Signers')] },
  {
    id: 'federalist',
    group: 'federalist',
    title: 'The Federalist Papers',
    short: 'Federalist',
    sections: Array.from({ length: 85 }, (_, i) => ({ id: String(i + 1), label: 'Federalist ' + (i + 1), tile: String(i + 1) })),
  },
  whole('centinel-1', 'antifederalist', 'Centinel, Number I', 'Centinel I'),
  whole('federal-farmer-1', 'antifederalist', 'Federal Farmer, Letter I', 'Federal Farmer I'),
  whole('federal-farmer-2', 'antifederalist', 'Federal Farmer, Letter II', 'Federal Farmer II'),
  whole('brutus-1', 'antifederalist', 'Brutus, Number I', 'Brutus I'),
  whole('cato-3', 'antifederalist', 'Cato, Number III', 'Cato III'),
  whole('brutus-10', 'antifederalist', 'Brutus, Number X', 'Brutus X'),
  whole('brutus-11', 'antifederalist', 'Brutus, Number XI', 'Brutus XI'),
  whole('brutus-15', 'antifederalist', 'Brutus, Number XV', 'Brutus XV'),
  whole('henry', 'antifederalist', 'Speech in the Virginia Ratifying Convention', 'Patrick Henry'),
  whole('mayflower', 'early', 'Mayflower Compact', 'Mayflower Compact'),
  whole('virginia', 'early', 'Virginia Declaration of Rights', 'Virginia Declaration'),
  whole('northwest', 'early', 'Northwest Ordinance', 'Northwest Ordinance'),
  whole('farewell', 'early', "Washington's Farewell Address", 'Farewell Address'),
  whole('gettysburg', 'early', 'Gettysburg Address', 'Gettysburg Address'),
  { id: 'conduct', group: 'service', title: 'Code of Conduct for Members of the United States Armed Forces', short: 'Code of Conduct', sections: articles(6) },
];

export const DOCS: readonly DocDef[] = LIST.map((d, index) => ({ ...d, index }));

const BY_ID = new Map(DOCS.map((d) => [d.id, d]));

export const docById = (id: string): DocDef | undefined => BY_ID.get(id);

export function sectionOf(docId: string, sectionId: string): SectionDef | undefined {
  return docById(docId)?.sections.find((s) => s.id === sectionId);
}

export const sectionKey = (docId: string, sectionId: string) => docId + '/' + sectionId;

export function parseSectionKey(key: string): { docId: string; sectionId: string } | null {
  const [docId, sectionId, extra] = key.split('/');
  return extra === undefined && sectionOf(docId, sectionId ?? '') ? { docId, sectionId } : null;
}

/** Every section in library order. */
export const SECTION_ORDER: readonly { docId: string; sectionId: string }[] = DOCS.flatMap((d) => d.sections.map((s) => ({ docId: d.id, sectionId: s.id })));

export const TOTAL_SECTIONS = SECTION_ORDER.length;

/** The section before or after, across the whole library, or null at either end. */
export function stepSection(docId: string, sectionId: string, by: 1 | -1): { docId: string; sectionId: string } | null {
  const at = SECTION_ORDER.findIndex((s) => s.docId === docId && s.sectionId === sectionId);
  return at < 0 ? null : (SECTION_ORDER[at + by] ?? null);
}

/** "Constitution, Article I", "Federalist 51", or "Gettysburg Address". */
export function sectionName(docId: string, sectionId: string): string {
  const doc = docById(docId);
  const sec = sectionOf(docId, sectionId);
  if (!doc || !sec) return '';
  if (doc.id === 'federalist' || doc.id === 'amendments') return sec.label;
  return doc.sections.length === 1 || sec.label === doc.short ? doc.short : doc.short + ', ' + sec.label;
}
