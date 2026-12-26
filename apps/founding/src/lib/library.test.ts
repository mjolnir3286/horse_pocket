import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DOCS, SECTION_ORDER, TOTAL_SECTIONS, sectionOf, stepSection } from './catalog.ts';
import { DAILY, dailyEntry, resolvePassage } from './daily.ts';
import { FOUNDERS, founderById, founderRefs, founderRole } from './founders.ts';
import { formatRef, parseReference, refExists, refText, searchLibrary, highlightParts, type Library } from './library.ts';
import { ERAS } from './timeline.ts';

const library = JSON.parse(readFileSync(new URL('../../public/data/library.json', import.meta.url), 'utf8')) as Library;
const names = (lines: string[]) => lines.flatMap((l) => l.split(': ')[1].split('; '));
const paras = (docId: string, sectionId: string): string[] => library.docs.find((d) => d.id === docId)!.sections.find((s) => s.id === sectionId)!.paras;

test('the bundled text has every document and section in the catalog, in order', () => {
  assert.deepEqual(library.docs.map((d) => d.id), DOCS.map((d) => d.id));
  for (const [i, d] of library.docs.entries()) {
    assert.deepEqual(d.sections.map((s) => s.id), DOCS[i].sections.map((s) => s.id), d.id);
    for (const s of d.sections) {
      assert.ok(s.paras.length > 0 && s.paras.every((p) => p.trim() === p && p !== ''), d.id + '/' + s.id);
      assert.ok(s.paras.length <= 500);
    }
  }
  assert.equal(TOTAL_SECTIONS, library.docs.reduce((n, d) => n + d.sections.length, 0));
});

test('the core texts are complete', () => {
  assert.ok(paras('declaration', 'text')[0].startsWith('In Congress, July 4, 1776'));
  assert.ok(paras('declaration', 'text').at(-1)!.endsWith('our sacred Honor.'));
  assert.equal(names(paras('declaration', 'signers')).length, 56);
  for (let n = 1; n <= 7; n++) assert.ok(sectionOf('constitution', 'article-' + n));
  assert.equal(DOCS.find((d) => d.id === 'amendments')!.sections.length, 27);
  assert.ok(paras('amendments', 'amendment-27')[0].startsWith('No law, varying the compensation'));
  assert.equal(DOCS.find((d) => d.id === 'federalist')!.sections.length, 85);
  assert.ok(paras('federalist', '85').join(' ').includes('PUBLIUS'));
  assert.ok(paras('articles', 'article-13')[0].startsWith('Article XIII.'));
  assert.equal(names(paras('articles', 'signers')).length, 48);
  assert.ok(paras('farewell', 'text').at(-1)!.startsWith('Geo. Washington'));
  assert.ok(paras('gettysburg', 'text').at(-1)!.endsWith('shall not perish from the earth.'));
});

test('no web-page or edition leftovers are in the text', () => {
  const all = library.docs.flatMap((d) => d.sections.flatMap((s) => [...s.paras, ...(s.notes ?? [])])).join('\n');
  assert.doesNotMatch(all, /Gutenberg|\(E1\)|\[sic\]|\{\d+\}|\[\d+\]|National Archives|Back to Main|Superseded by|https?:/);
});

test('the Anti-Federalist essays are whole, not excerpts', () => {
  assert.ok(paras('brutus-1', 'text').join(' ').includes('Momentous then is the question you have to determine'));
  assert.ok(paras('henry', 'text').join(' ').endsWith('by some abler advocate than I!'));
  for (const d of DOCS.filter((x) => x.group === 'antifederalist')) assert.doesNotMatch(paras(d.id, 'text').join(' '), /\. \. \./, d.id);
});

test('the Code of Conduct has all six articles, searchable by reference and words', () => {
  const articles = [1, 2, 3, 4, 5, 6].map((n) => paras('conduct', 'article-' + n).join(' '));
  assert.ok(articles.every((text) => text.startsWith('I ') || text.startsWith('If ') || text.startsWith('When ')));
  assert.ok(articles[0].startsWith('I am an American, fighting in the forces'));
  assert.ok(articles[5].endsWith('in the United States of America.'));
  ['I', 'II', 'III', 'IV', 'V', 'VI'].forEach((r, i) => {
    const want = { docId: 'conduct', sectionId: 'article-' + (i + 1) };
    assert.deepEqual(parseReference('Code of Conduct, Article ' + r, library), want);
    assert.deepEqual(parseReference('code of conduct art ' + (i + 1), library), want);
  });
  const hit = searchLibrary(library, 'neither parole nor special favors').hits[0];
  assert.equal(hit.ref.docId, 'conduct');
  assert.equal(hit.ref.sectionId, 'article-3');
});

const normalizePassage = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

test('every daily passage is an exact run of the bundled text', () => {
  assert.ok(DAILY.length >= 366, 'daily passages: ' + DAILY.length);
  const seen = new Map<string, string>();
  for (const entry of DAILY) {
    const passage = resolvePassage(library, entry);
    assert.ok(passage, entry.docId + ' ' + entry.start);
    assert.ok(refText(library, passage.ref).includes(passage.text));
    assert.ok(passage.text.length >= 60 && passage.text.length <= 500, passage.text.length + ' ' + passage.text);
    const key = normalizePassage(passage.text);
    assert.ok(!seen.has(key), 'duplicate passage: ' + passage.text + ' / ' + seen.get(key));
    seen.set(key, passage.text);
    assert.ok(entry.author.trim() !== '', entry.start);
    if (entry.founder) assert.ok(founderById(entry.founder), entry.founder);
  }
  assert.equal(seen.size, DAILY.length);
  assert.equal(dailyEntry('2026-12-22'), dailyEntry('2026-12-22'));
  assert.notEqual(dailyEntry('2026-12-22'), dailyEntry('2026-12-23'));
});

test('the daily passage does not repeat within a leap year', () => {
  const start = Date.UTC(2028, 0, 1);
  const seen = new Set<unknown>();
  for (let i = 0; i < 366; i++) {
    const day = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    seen.add(dailyEntry(day));
  }
  assert.equal(seen.size, 366);
  // A full cycle visits every passage exactly once before repeating.
  const cycle = new Set<unknown>();
  for (let i = 0; i < DAILY.length; i++) {
    const day = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    cycle.add(dailyEntry(day));
  }
  assert.equal(cycle.size, DAILY.length);
});

test('references are read the ways people type them', () => {
  const to = (q: string) => {
    const ref = parseReference(q, library);
    return ref && formatRef(ref);
  };
  assert.equal(to('Amendment IV'), 'Amendment IV');
  assert.equal(to('4th amendment'), 'Amendment IV');
  assert.equal(to('Federalist 51'), 'Federalist 51');
  assert.equal(to('Federalist No. 10'), 'Federalist 10');
  assert.equal(to('Article II'), 'Constitution, Article II');
  assert.equal(to('Confederation 5'), 'Articles of Confederation, Article V');
  assert.equal(to('Brutus XI'), 'Brutus XI');
  assert.equal(to('federal farmer 2'), 'Federal Farmer II');
  assert.equal(to('Bill of Rights'), 'Amendment I');
  assert.equal(to('Gettysburg Address'), 'Gettysburg Address');
  const section = parseReference('Article I Section 8', library)!;
  assert.ok(refText(library, section).startsWith('The Congress shall have Power To lay'));
  assert.equal(to('Amendment 28'), null);
  assert.equal(to('liberty'), null);
});

test('every written reference reads back', () => {
  for (const s of SECTION_ORDER) {
    const ref = { ...s, para: 1 };
    assert.deepEqual(parseReference(formatRef(ref), library), ref, formatRef(ref));
  }
});

test('search finds words and phrases', () => {
  assert.ok(searchLibrary(library, 'liberty faction').total > 0);
  assert.ok(searchLibrary(library, '"more perfect Union"').hits.some((h) => h.ref.docId === 'constitution'));
  assert.ok(searchLibrary(library, 'the', { limit: 5 }).hits.length === 5);
  assert.ok(searchLibrary(library, 'liberty', { scope: 'doc', docId: 'gettysburg' }).total === 1);
  assert.ok(highlightParts('We the People', 'people').some((p) => p.match && p.text === 'People'));
});

test('previous and next walk the whole library', () => {
  assert.equal(stepSection('declaration', 'text', -1), null);
  assert.deepEqual(stepSection('federalist', '85', 1), { docId: 'centinel-1', sectionId: 'text' });
  assert.deepEqual(stepSection('gettysburg', 'text', 1), { docId: 'conduct', sectionId: 'article-1' });
  assert.equal(stepSection('conduct', 'article-6', 1), null);
});

test('the Founders directory matches the signature counts and every jump exists', () => {
  const signed = (c: string) => FOUNDERS.filter((f) => f.signed.includes(c as never)).length;
  assert.equal(signed('declaration'), 56);
  assert.equal(signed('articles'), 48);
  assert.equal(signed('constitution'), 39);
  assert.equal(FOUNDERS.filter((f) => f.framer).length, 16);
  assert.equal(new Set(FOUNDERS.map((f) => f.id)).size, FOUNDERS.length);
  for (const f of FOUNDERS) {
    assert.ok(f.state && founderRole(f), f.name);
    for (const ref of founderRefs(f)) assert.ok(refExists(library, ref), f.name);
  }
});

test('timeline events are complete and their links exist', () => {
  const events = ERAS.flatMap((e) => e.events);
  assert.equal(new Set(events.map((e) => e.id)).size, events.length);
  assert.ok(events[0].date.endsWith('1620') && events.at(-1)!.title === '27th Amendment');
  for (const ev of events) for (const ref of ev.refs) assert.ok(refExists(library, ref), ev.title);
});
