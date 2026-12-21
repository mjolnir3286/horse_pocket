/**
 * Daily Bread: one verse a day, paired with the person who wrote or spoke it. The pick depends only on the
 * local date, so everyone sees the same verse on the same day, and it changes at local midnight. Pure TypeScript.
 *
 * `check` is a word from the verse in the WEB text; content.test.ts uses it to catch a wrong reference.
 */
import type { Ref } from './bible.ts';
import { parseReference } from './bible.ts';

export interface DailyVerse {
  ref: string;
  /** A Figure id (figures.ts): who wrote or spoke the words. */
  figure: string;
  /** How they relate to the verse, shown under their name. */
  role: string;
  check: string;
}

const D = (ref: string, figure: string, role: string, check: string): DailyVerse => ({ ref, figure, role, check });
const PSALM = 'Wrote this psalm';
const WROTE = 'Wrote these words';
const SAID = 'Said these words';
const PROPHET = 'Spoke and wrote this prophecy';
const LETTER = 'Wrote this in a letter';

export const DAILY_VERSES: readonly DailyVerse[] = [
  D('Ps 23:1', 'david', PSALM, 'shepherd'),
  D('Ps 27:14', 'david', PSALM, 'wait'),
  D('Ps 34:8', 'david', PSALM, 'taste'),
  D('Ps 37:4', 'david', PSALM, 'delight'),
  D('Ps 51:10', 'david', PSALM, 'clean heart'),
  D('Ps 103:2', 'david', PSALM, 'benefits'),
  D('Ps 139:14', 'david', PSALM, 'wonderfully'),
  D('Ps 145:18', 'david', PSALM, 'near'),
  D('Ps 19:14', 'david', PSALM, 'meditation'),
  D('Ps 16:11', 'david', PSALM, 'path of life'),
  D('Ps 18:2', 'david', PSALM, 'rock'),
  D('Ps 62:8', 'david', PSALM, 'trust'),
  D('Ps 40:8', 'david', PSALM, 'delight'),
  D('Ps 90:12', 'moses', 'Prayed this psalm', 'count our days'),
  D('Ps 73:26', 'asaph', PSALM, 'strength of my heart'),
  D('Deut 31:6', 'moses', SAID, 'courageous'),
  D('Deut 6:5', 'moses', SAID, 'all your heart'),
  D('Josh 24:15', 'joshua', SAID, 'my house'),
  D('Ruth 1:16', 'ruth', SAID, 'where you go'),
  D('1 Sam 2:2', 'hannah', 'Prayed these words', 'holy'),
  D('1 Kgs 18:21', 'elijah', SAID, 'follow him'),
  D('Neh 8:10', 'nehemiah', SAID, 'joy'),
  D('Esth 4:14', 'mordecai', SAID, 'such a time'),
  D('Job 19:25', 'job', SAID, 'redeemer'),
  D('Prov 3:5', 'solomon', WROTE, 'trust'),
  D('Prov 16:3', 'solomon', WROTE, 'commit'),
  D('Prov 18:10', 'solomon', WROTE, 'strong tower'),
  D('Eccl 3:1', 'solomon', 'Traditionally wrote these words', 'season'),
  D('Isa 40:31', 'isaiah', PROPHET, 'eagles'),
  D('Isa 26:3', 'isaiah', PROPHET, 'perfect peace'),
  D('Isa 41:10', 'isaiah', PROPHET, 'with you'),
  D('Jer 29:11', 'jeremiah', PROPHET, 'hope'),
  D('Jer 17:7', 'jeremiah', PROPHET, 'blessed'),
  D('Lam 3:22', 'jeremiah', 'Traditionally wrote these words', 'consumed'),
  D('Dan 2:20', 'daniel', SAID, 'wisdom'),
  D('Mic 6:8', 'micah', PROPHET, 'humbly'),
  D('Hab 3:19', 'habakkuk', PROPHET, 'strength'),
  D('Zeph 3:17', 'zephaniah', PROPHET, 'singing'),
  D('Matt 5:9', 'jesus', SAID, 'peacemakers'),
  D('Matt 6:33', 'jesus', SAID, 'seek first'),
  D('Matt 11:28', 'jesus', SAID, 'rest'),
  D('John 8:12', 'jesus', SAID, 'light of the world'),
  D('John 14:6', 'jesus', SAID, 'the way'),
  D('John 14:27', 'jesus', SAID, 'peace'),
  D('John 15:5', 'jesus', SAID, 'vine'),
  D('Matt 5:14', 'jesus', SAID, 'light of the world'),
  D('Luke 1:46', 'mary', SAID, 'magnifies'),
  D('John 1:29', 'john-baptist', SAID, 'lamb of god'),
  D('John 3:30', 'john-baptist', SAID, 'increase'),
  D('Matt 16:16', 'peter', SAID, 'living god'),
  D('John 20:28', 'thomas', SAID, 'my lord and my god'),
  D('Rom 8:28', 'paul', LETTER, 'work together'),
  D('Rom 12:12', 'paul', LETTER, 'hope'),
  D('Rom 15:13', 'paul', LETTER, 'god of hope'),
  D('1 Cor 13:4', 'paul', LETTER, 'love'),
  D('2 Cor 5:17', 'paul', LETTER, 'new creation'),
  D('Gal 5:22', 'paul', LETTER, 'fruit of the spirit'),
  D('Eph 2:8', 'paul', LETTER, 'grace'),
  D('Phil 4:6', 'paul', LETTER, 'anxious'),
  D('Phil 4:13', 'paul', LETTER, 'strengthens'),
  D('Col 3:23', 'paul', LETTER, 'heart'),
  D('Jas 1:5', 'james', LETTER, 'wisdom'),
  D('Jas 1:17', 'james', LETTER, 'perfect gift'),
  D('1 Pet 5:7', 'peter', LETTER, 'worries'),
  D('1 John 1:9', 'john', LETTER, 'confess'),
  D('1 John 4:19', 'john', LETTER, 'first loved'),
  D('Jude 1:24', 'jude', LETTER, 'stumbling'),
];

/** Days since 1970-01-01 for a `YYYY-MM-DD` calendar day. */
export function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86_400_000);
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** A step through the list that reaches every verse before any repeats, so nearby days differ. */
const STRIDE = (() => {
  let s = 37;
  while (gcd(s, DAILY_VERSES.length) !== 1) s++;
  return s;
})();

/** Today's verse for a local calendar day (`YYYY-MM-DD`). */
export function dailyVerse(day: string): DailyVerse & { reference: Ref } {
  const n = DAILY_VERSES.length;
  const i = (((dayNumber(day) * STRIDE) % n) + n) % n;
  const entry = DAILY_VERSES[i];
  return { ...entry, reference: parseReference(entry.ref)! };
}
