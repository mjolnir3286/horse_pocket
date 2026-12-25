import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateBible, type BibleText, type TranslationId } from './bible.ts';
import { figureById } from './figures.ts';
import { nameSegments, type NamePlace } from './readNames.ts';

const load = (id: TranslationId): BibleText =>
  validateBible(JSON.parse(readFileSync(new URL(`../../public/data/${id}.json`, import.meta.url), 'utf8')), id)!;

const place = (bookId: string, chapter: number, verse: number): NamePlace => ({ bookId, chapter, verse });

/** The tappable mentions in a piece of text, as "text=>id/id". */
const links = (text: string, p: NamePlace) =>
  nameSegments(text, p)
    .filter((s) => s.ids)
    .map((s) => `${s.text}=>${s.ids!.join('/')}`);

const joined = (text: string, p: NamePlace) => nameSegments(text, p).map((s) => s.text).join('');

test('names match whole words only, with punctuation and possessives around them', () => {
  assert.deepEqual(links('And Adam knew Eve his wife; and she conceived, and bare Cain,', place('GEN', 4, 1)), ['Adam=>adam', 'Eve=>eve', 'Cain=>cain']);
  assert.deepEqual(links('(David’s) “Moses,” Abraham.', place('GEN', 1, 1)), ['David=>david', 'Moses=>moses', 'Abraham=>abraham']);
  assert.deepEqual(links("Abraham's son", place('GEN', 1, 1)), ['Abraham=>abraham']);
  // Substrings and longer words aren't names.
  assert.deepEqual(links('Adams Adamson Moseses Johning', place('GEN', 1, 1)), []);
  // Lowercase common words aren't names.
  assert.deepEqual(links('he cast a lot, and the ram, and a job', place('GEN', 1, 1)), []);
  // Israel is the people or land far more often than Jacob, so it isn't linked.
  assert.deepEqual(links('Hear, Israel', place('DEU', 6, 4)), []);
});

test('segments join back into the verse text', () => {
  for (const id of ['web', 'kjv'] as const) {
    const bible = load(id);
    for (const book of Object.values(bible.books)) {
      for (const chapter of book) {
        for (const verse of chapter) assert.equal(joined(verse, place('GEN', 1, 1)), verse);
      }
    }
  }
});

test('every linked id is a figure in the Lineage list', () => {
  const bible = load('kjv');
  for (const book of Object.values(bible.books)) {
    for (const chapter of book) {
      for (const verse of chapter) {
        for (const seg of nameSegments(verse, place('GEN', 1, 1))) for (const id of seg.ids ?? []) assert.ok(figureById(id), id);
      }
    }
  }
});

test('hyphenated and two-word place names and other people are not linked', () => {
  assert.deepEqual(links('Obed-Edom the Gittite', place('2SA', 6, 10)), []);
  assert.deepEqual(links('the house of Obed Edom', place('2SA', 6, 11)), []);
  assert.deepEqual(links('Obed-edom', place('2SA', 6, 10)), []);
  assert.deepEqual(links('Tubal Cain, an instructor', place('GEN', 4, 22)), []);
  assert.deepEqual(links('Tubal-cain', place('GEN', 4, 22)), []);
  assert.deepEqual(links('Baal Gad in the valley', place('JOS', 11, 17)), []);
  assert.deepEqual(links('Hazazon Tamar', place('GEN', 14, 7)), []);
  assert.deepEqual(links('in Mahaneh Dan', place('JDG', 18, 12)), []);
  assert.deepEqual(links('Abel Beth Maacah', place('1KI', 15, 20)), []);
  assert.deepEqual(links('Abel-meholah', place('JDG', 7, 22)), []);
  // Noah, a daughter of Zelophehad.
  assert.deepEqual(links('Mahlah, Noah, Hoglah, Milcah, and Tirzah.', place('NUM', 26, 33)), []);
  // Obed himself still links.
  assert.deepEqual(links('and they called his name Obed', place('RUT', 4, 17)), ['Obed=>obed']);
});

test('Joseph: patriarch in the Old Testament, Mary’s husband in the birth stories, others not linked', () => {
  assert.deepEqual(links('Now Israel loved Joseph more than all his children', place('GEN', 37, 3)), ['Joseph=>joseph']);
  assert.deepEqual(links('Jacob became the father of Joseph, the husband of Mary', place('MAT', 1, 16)), ['Jacob=>jacob-nt', 'Joseph=>joseph-nt', 'Mary=>mary']);
  assert.deepEqual(links('Joseph also went up from Galilee', place('LUK', 2, 4)), ['Joseph=>joseph-nt']);
  assert.deepEqual(links('being the son (as was supposed) of Joseph, the son of Heli', place('LUK', 3, 23)), ['Joseph=>joseph-nt']);
  assert.deepEqual(links('the son of Joseph, the son of Judah', place('LUK', 3, 26)), ['Judah=>judah']);
  assert.deepEqual(links('the parcel of ground that Jacob gave to his son Joseph.', place('JHN', 4, 5)), ['Jacob=>jacob', 'Joseph=>joseph']);
  assert.deepEqual(links('Isn’t this Jesus, the son of Joseph', place('JHN', 6, 42)), ['Jesus=>jesus', 'Joseph=>joseph-nt']);
  assert.deepEqual(links('moved with jealousy against Joseph', place('ACT', 7, 9)), ['Joseph=>joseph']);
  // Joseph of Arimathaea and Joseph called Barsabbas aren't in the figure list.
  assert.deepEqual(links('a rich man from Arimathaea named Joseph', place('MAT', 27, 57)), []);
  assert.deepEqual(links('Joseph of Arimathaea, a prominent council member', place('MRK', 15, 43)), []);
  assert.deepEqual(links('Joseph called Barsabbas, who was also called Justus', place('ACT', 1, 23)), []);
  assert.deepEqual(links('Shallum, Amariah, and Joseph.', place('EZR', 10, 42)), []);
});

test('Jacob in Matthew 1:15–16 is Joseph’s father; elsewhere the patriarch', () => {
  assert.deepEqual(links('Matthan became the father of Jacob.', place('MAT', 1, 15)), ['Matthan=>matthan', 'Jacob=>jacob-nt']);
  assert.deepEqual(links('Isaac became the father of Jacob.', place('MAT', 1, 2)), ['Isaac=>isaac', 'Jacob=>jacob']);
  assert.deepEqual(links('the God of Jacob', place('PSA', 20, 1)), ['Jacob=>jacob']);
});

test('Mary links only where she is the mother of Jesus', () => {
  assert.deepEqual(links('The virgin’s name was Mary.', place('LUK', 1, 27)), ['Mary=>mary']);
  assert.deepEqual(links('Mary the mother of Jesus', place('ACT', 1, 14)), ['Mary=>mary', 'Jesus=>jesus']);
  assert.deepEqual(links('Mary Magdalene, Mary the mother of James and Joses', place('MAT', 27, 56)), []);
  assert.deepEqual(links('She had a sister called Mary', place('LUK', 10, 39)), []);
  assert.deepEqual(links('of the village of Mary and her sister, Martha', place('JHN', 11, 1)), []);
  assert.deepEqual(links('Greet Mary, who labored much for us.', place('ROM', 16, 6)), []);
});

test('James links only where he is the Lord’s brother', () => {
  assert.deepEqual(links('his brothers James, Joses, Simon, and Judas?', place('MAT', 13, 55)), ['James=>james']);
  assert.deepEqual(links('James, a servant of God', place('JAS', 1, 1)), ['James=>james']);
  assert.deepEqual(links('James the son of Zebedee, and John his brother', place('MAT', 4, 21)), ['John=>john']);
  assert.deepEqual(links('James the son of Alphaeus', place('MAT', 10, 3)), []);
  assert.deepEqual(links('Mary the mother of James the less', place('MRK', 15, 40)), []);
  assert.deepEqual(links('He killed James, the brother of John, with the sword.', place('ACT', 12, 2)), ['John=>john']);
});

test('John: the Baptist or the apostle by context, and John Mark not linked', () => {
  assert.deepEqual(links('In those days, John the Baptizer came', place('MAT', 3, 1)), ['John the Baptizer=>john-baptist']);
  assert.deepEqual(links('came John the Baptist, preaching', place('MAT', 3, 1)), ['John the Baptist=>john-baptist']);
  assert.deepEqual(links('whose name was John.', place('JHN', 1, 6)), ['John=>john-baptist']);
  assert.deepEqual(links('Then Jesus came from Galilee to the Jordan to John, to be baptized by him.', place('MAT', 3, 13)), ['Jesus=>jesus', 'John=>john-baptist']);
  assert.deepEqual(links('he saw James the son of Zebedee, and John his brother', place('MAT', 4, 21)), ['John=>john']);
  assert.deepEqual(links('Peter and John were going up into the temple', place('ACT', 3, 1)), ['Peter=>peter', 'John=>john']);
  assert.deepEqual(links('I John, your brother', place('REV', 1, 9)), ['John=>john']);
  assert.deepEqual(links('John said to him, “Teacher, we saw someone', place('MRK', 9, 38)), ['John=>john']);
  assert.deepEqual(links('the house of Mary, the mother of John who was called Mark', place('ACT', 12, 12)), []);
  assert.deepEqual(links('taking with them John who was called Mark.', place('ACT', 12, 25)), []);
  assert.deepEqual(links('John, whose surname was Mark', place('ACT', 15, 37)), []);
  assert.deepEqual(links('Annas the high priest was there, with Caiaphas, John, and Alexander', place('ACT', 4, 6)), []);
});

test('an unclear John offers both people', () => {
  assert.deepEqual(links('John said something.', place('LUK', 5, 20)), ['John=>john-baptist/john']);
});

test('Saul is Paul in Acts, except Saul son of Kish; Edom’s Saul isn’t linked', () => {
  assert.deepEqual(links('Saul, Saul, why are you persecuting me?', place('ACT', 9, 4)), ['Saul=>paul', 'Saul=>paul']);
  assert.deepEqual(links('God gave to them Saul the son of Kish', place('ACT', 13, 21)), ['Saul=>saul']);
  assert.deepEqual(links('Saul of Rehoboth by the river reigned', place('GEN', 36, 37)), []);
  assert.deepEqual(links('Then Saul said', place('1SA', 10, 14)), ['Saul=>saul']);
});

test('Manasseh: Joseph’s son or the king of Judah', () => {
  assert.deepEqual(links('Joseph named the firstborn Manasseh', place('GEN', 41, 51)), ['Joseph=>joseph', 'Manasseh=>manasseh-tribe']);
  assert.deepEqual(links('Manasseh was twelve years old when he began to reign', place('2KI', 21, 1)), ['Manasseh=>manasseh']);
  assert.deepEqual(links('Manasseh was twelve years old', place('2CH', 33, 1)), ['Manasseh=>manasseh']);
  assert.deepEqual(links('Hezekiah his son, Manasseh his son,', place('1CH', 3, 13)), ['Hezekiah=>hezekiah', 'Manasseh=>manasseh']);
  assert.deepEqual(links('because of Manasseh, the son of Hezekiah, king of Judah', place('JER', 15, 4)), ['Manasseh=>manasseh', 'Hezekiah=>hezekiah', 'Judah=>judah']);
  assert.deepEqual(links('the cities of Manasseh, Ephraim', place('2CH', 34, 6)), ['Manasseh=>manasseh-tribe', 'Ephraim=>ephraim']);
  assert.deepEqual(links('Binnui, and Manasseh.', place('EZR', 10, 30)), []);
});

test('same-name people elsewhere in the text are not linked to the figure', () => {
  assert.deepEqual(links('gave birth to Enoch', place('GEN', 4, 17)), []);
  assert.deepEqual(links('Lamech took two wives', place('GEN', 4, 19)), []);
  assert.deepEqual(links('named him Shelah', place('GEN', 38, 5)), []);
  assert.deepEqual(links('Shelah lived thirty years', place('GEN', 11, 14)), ['Shelah=>shelah']);
  assert.deepEqual(links('Ram the firstborn, Bunah', place('1CH', 2, 25)), []);
  assert.deepEqual(links('of the family of Ram', place('JOB', 32, 2)), []);
  assert.deepEqual(links('Hoshea the son of Nun', place('NUM', 13, 8)), []);
  assert.deepEqual(links('Hoshea the son of Elah', place('2KI', 17, 1)), ['Hoshea=>hoshea']);
});

test('spellings that differ in the KJV and Luke’s genealogy link to the same figures', () => {
  assert.deepEqual(links('the son of Enos, which was the son of Seth', place('LUK', 3, 38)), ['Enos=>enosh', 'Seth=>seth']);
  assert.deepEqual(links('the prophet Esaias', place('MAT', 4, 14)), ['Esaias=>isaiah']);
  assert.deepEqual(links('Elias', place('MAT', 11, 14)), ['Elias=>elijah']);
  assert.deepEqual(links('as Jonas was three days', place('MAT', 12, 40)), ['Jonas=>jonah']);
  assert.deepEqual(links('Simon, son of Jonas, lovest thou me?', place('JHN', 21, 15)), []);
  assert.deepEqual(links('the days of Noe', place('MAT', 24, 37)), ['Noe=>noah']);
  assert.deepEqual(links('Booz begat Obed of Ruth', place('MAT', 1, 5)), ['Booz=>boaz', 'Obed=>obed', 'Ruth=>ruth']);
  assert.deepEqual(links('the son of Cainan', place('LUK', 3, 36)), []);
  assert.deepEqual(links('the son of Cainan', place('LUK', 3, 37)), ['Cainan=>kenan']);
  assert.deepEqual(links('Sara shall have a son', place('ROM', 9, 9)), ['Sara=>sarah']);
});
