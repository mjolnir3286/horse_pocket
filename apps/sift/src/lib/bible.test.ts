import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BOOKS, TOTAL_CHAPTERS, findBook, stepChapter } from './books.ts';
import {
  LORDS_PRAYER_REF,
  formatRef,
  highlightParts,
  lordsPrayerText,
  parseReference,
  searchBible,
  validateBible,
  verseText,
  type BibleText,
  type TranslationId,
} from './bible.ts';

// The full text of both translations, as the app loads it (public/data/<id>.json, built by scripts/bible.mjs).
const load = (id: TranslationId): BibleText => {
  const raw = JSON.parse(readFileSync(new URL(`../../public/data/${id}.json`, import.meta.url), 'utf8'));
  const bible = validateBible(raw, id);
  assert.ok(bible, `${id}.json has the expected shape`);
  return bible;
};
const web = load('web');
const kjv = load('kjv');

const count = (b: BibleText) => ({
  books: b.books.length,
  chapters: b.books.reduce((n, c) => n + c.length, 0),
  verses: b.books.reduce((n, c) => n + c.reduce((m, v) => m + v.length, 0), 0),
});

test('both translations have all 66 books, 1,189 chapters, and about 31,100 verses', () => {
  assert.equal(BOOKS.length, 66);
  assert.equal(TOTAL_CHAPTERS, 1189);
  assert.deepEqual(count(web), { books: 66, chapters: 1189, verses: 31103 });
  assert.deepEqual(count(kjv), { books: 66, chapters: 1189, verses: 31102 });
  // Every chapter has text, and only WEB's five omitted verses are empty.
  const empty = (b: BibleText) =>
    b.books.flatMap((chapters, bi) => chapters.flatMap((verses, ci) => verses.flatMap((t, vi) => (t ? [] : [`${BOOKS[bi].id} ${ci + 1}:${vi + 1}`]))));
  assert.deepEqual(empty(web), ['LUK 17:36', 'ACT 8:37', 'ACT 15:34', 'ACT 24:7', 'ROM 16:25']);
  assert.deepEqual(empty(kjv), []);
});

test('key verses read correctly in both translations', () => {
  const v = (b: BibleText, ref: string) => verseText(b, parseReference(ref)!);
  assert.equal(v(web, 'Gen 1:1'), 'In the beginning, God created the heavens and the earth.');
  assert.equal(v(kjv, 'Gen 1:1'), 'In the beginning God created the heaven and the earth.');
  assert.equal(v(web, 'Ps 23:1'), 'A Psalm by David. The LORD is my shepherd; I shall lack nothing.');
  assert.equal(v(kjv, 'Ps 23:1'), 'A Psalm of David. The LORD is my shepherd; I shall not want.');
  assert.match(v(web, 'John 3:16'), /^For God so loved the world, that he gave his only born Son/);
  assert.match(v(kjv, 'John 3:16'), /^For God so loved the world, that he gave his only begotten Son/);
  assert.equal(v(web, 'Rev 22:21'), 'The grace of the Lord Jesus Christ be with all the saints. Amen.');
  assert.equal(v(kjv, 'Rev 22:21'), 'The grace of our Lord Jesus Christ be with you all. Amen.');
});

test('the KJV text has no bracket or pilcrow markup left', () => {
  const all = kjv.books.flat(2).join(' ');
  assert.doesNotMatch(all, /[[\]¶]/);
  assert.doesNotMatch(all, / {2}/);
});

test('book names, short names, and aliases resolve', () => {
  assert.equal(findBook('John')?.id, 'JHN');
  assert.equal(findBook('1 John')?.id, '1JN');
  assert.equal(findBook('1 Cor')?.id, '1CO');
  assert.equal(findBook('Psalm')?.id, 'PSA');
  assert.equal(findBook('song of songs')?.id, 'SNG');
  assert.equal(findBook('Revel')?.id, 'REV');
  assert.equal(findBook('Phili')?.id, 'PHP');
  assert.equal(findBook('Philem')?.id, 'PHM');
  assert.equal(findBook('x'), undefined);
});

test('references parse and format', () => {
  assert.deepEqual(parseReference('John 3:16'), { bookId: 'JHN', chapter: 3, verse: 16 });
  assert.deepEqual(parseReference('Ps 23'), { bookId: 'PSA', chapter: 23 });
  assert.deepEqual(parseReference('1 Cor 13:4-7'), { bookId: '1CO', chapter: 13, verse: 4, verseEnd: 7 });
  assert.deepEqual(parseReference('II Kings 2.11'), { bookId: '2KI', chapter: 2, verse: 11 });
  assert.equal(parseReference('Genesis 51'), null);
  assert.equal(parseReference('love one another'), null);
  assert.equal(formatRef({ bookId: '1CO', chapter: 13, verse: 4, verseEnd: 7 }), '1 Corinthians 13:4–7');
  assert.equal(formatRef({ bookId: 'EXO', chapter: 14, verse: 21, verseEnd: 31 }, true), 'Exod 14:21–31');
});

test('chapter steps cross book boundaries and stop at the ends', () => {
  assert.deepEqual(stepChapter('GEN', 50, 1), { bookId: 'EXO', chapter: 1 });
  assert.deepEqual(stepChapter('EXO', 1, -1), { bookId: 'GEN', chapter: 50 });
  assert.equal(stepChapter('GEN', 1, -1), null);
  assert.equal(stepChapter('REV', 22, 1), null);
});

test('search finds words, phrases, and references, filtered by testament or book', () => {
  const ref = searchBible(web, 'John 3:16');
  assert.deepEqual(ref.reference, { bookId: 'JHN', chapter: 3, verse: 16 });
  assert.equal(ref.hits.length, 0);
  const phrase = searchBible(kjv, '"only begotten son"');
  assert.ok(phrase.total >= 3);
  assert.ok(phrase.hits.some((h) => h.ref.bookId === 'JHN' && h.ref.chapter === 3 && h.ref.verse === 16));
  const shepherd = searchBible(web, 'shepherd', { scope: 'NT' });
  assert.ok(shepherd.hits.every((h) => BOOKS.find((b) => b.id === h.ref.bookId)!.testament === 'NT'));
  const inBook = searchBible(web, 'shepherd', { scope: 'book', bookId: 'PSA' });
  assert.ok(inBook.total > 0 && inBook.hits.every((h) => h.ref.bookId === 'PSA'));
  // Words match at word starts, so "love" doesn't match "glove" and curly apostrophes fold.
  assert.equal(searchBible(web, "don't be afraid").total > 0, true);
  assert.equal(searchBible(web, 'zzzz').total, 0);
});

test('highlight parts mark each match and trim long text around the first one', () => {
  const parts = highlightParts('For God so loved the world', 'loved world');
  assert.deepEqual(
    parts.filter((p) => p.match).map((p) => p.text),
    ['loved', 'world']
  );
  const long = highlightParts('a '.repeat(200) + 'needle ' + 'b '.repeat(200), 'needle', 80);
  assert.equal(long[0].text, '…');
  assert.ok(long.some((p) => p.match && p.text === 'needle'));
  assert.ok(long.map((p) => p.text).join('').length < 100);
});

test("the Lord's Prayer starts at \"Our Father\" and drops the introduction and quotation marks in WEB and KJV", () => {
  assert.equal(formatRef(LORDS_PRAYER_REF), 'Matthew 6:9–13');
  assert.ok(verseText(web, LORDS_PRAYER_REF).startsWith('Pray like this:'));
  assert.ok(verseText(kjv, LORDS_PRAYER_REF).startsWith('After this manner therefore pray ye:'));
  assert.equal(
    lordsPrayerText(web),
    'Our Father in heaven, may your name be kept holy. Let your Kingdom come. Let your will be done on earth as it is in heaven. ' +
      'Give us today our daily bread. Forgive us our debts, as we also forgive our debtors. Bring us not into temptation, ' +
      'but deliver us from the evil one. For yours is the Kingdom, the power, and the glory forever. Amen.'
  );
  assert.equal(
    lordsPrayerText(kjv),
    'Our Father which art in heaven, Hallowed be thy name. Thy kingdom come. Thy will be done in earth, as it is in heaven. ' +
      'Give us this day our daily bread. And forgive us our debts, as we forgive our debtors. And lead us not into temptation, ' +
      'but deliver us from evil: For thine is the kingdom, and the power, and the glory, for ever. Amen.'
  );
});
