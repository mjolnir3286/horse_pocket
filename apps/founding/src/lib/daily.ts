/**
 * The daily passage. Each entry is an exact run of words from the bundled text (checked by
 * `library.test.ts`), so nothing here is retyped from memory or reworded. Pure TypeScript.
 */
import { sectionText, type Library, type Ref } from './library.ts';

export interface DailyEntry {
  docId: string;
  sectionId: string;
  /** Where the passage starts and ends, both copied from the text. */
  start: string;
  end: string;
  /** Who wrote it, as a Founders id. */
  founder?: string;
  /** Shown when there is no Founders card. */
  author: string;
}

const d = (docId: string, sectionId: string, author: string, founder: string | undefined, start: string, end: string): DailyEntry => ({ docId, sectionId, author, founder, start, end });

export const DAILY: readonly DailyEntry[] = [
  d('declaration', 'text', 'Thomas Jefferson', 'thomas-jefferson', 'We hold these truths', 'pursuit of Happiness.'),
  d('federalist', '51', 'James Madison', 'james-madison', 'If men were angels', 'oblige it to control itself.'),
  d('constitution', 'preamble', 'Constitutional Convention', undefined, 'We the People', 'United States of America.'),
  d('federalist', '1', 'Alexander Hamilton', 'alexander-hamilton', 'It has been frequently remarked', 'accident and force.'),
  d('amendments', 'amendment-1', 'First Congress', undefined, 'Congress shall make', 'redress of grievances.'),
  d('farewell', 'text', 'George Washington', 'george-washington', 'Of all the dispositions', 'indispensable supports.'),
  d('federalist', '10', 'James Madison', 'james-madison', 'Liberty is to faction', 'instantly expires.'),
  d('virginia', 'text', 'George Mason', 'george-mason', 'That the freedom of the press', 'despotic governments.'),
  d('gettysburg', 'text', 'Abraham Lincoln', undefined, 'Four score', 'created equal.'),
  d('federalist', '78', 'Alexander Hamilton', 'alexander-hamilton', 'It may truly be said', 'but merely judgment'),
  d('northwest', 'text', 'Congress of the Confederation', undefined, 'Religion, morality', 'forever be encouraged.'),
  d('federalist', '47', 'James Madison', 'james-madison', 'The accumulation of all powers', 'definition of tyranny.'),
  d('amendments', 'amendment-14', 'Thirty-ninth Congress', undefined, 'All persons born or naturalized', 'equal protection of the laws.'),
  d('mayflower', 'text', 'Plymouth settlers', undefined, 'covenant and combine', 'Furtherance of the Ends aforesaid'),
  d('federalist', '57', 'James Madison', 'james-madison', 'The aim of every political constitution', 'their public trust.'),
  d('henry', 'text', 'Patrick Henry', 'patrick-henry', 'Guard with jealous attention', 'that jewel.'),
  d('articles', 'article-3', 'Continental Congress', undefined, 'The said states hereby', 'any other pretence whatever.'),
  d('federalist', '64', 'John Jay', 'john-jay', 'The power of making treaties', 'conducive to the public good.'),
  d('amendments', 'amendment-4', 'First Congress', undefined, 'The right of the people to be secure', 'things to be seized.'),
  d('farewell', 'text', 'George Washington', 'george-washington', 'Observe good faith', 'harmony with all.'),
  d('federalist', '70', 'Alexander Hamilton', 'alexander-hamilton', 'Energy in the Executive', 'good government.'),
  d('virginia', 'text', 'George Mason', 'george-mason', 'That all men are by nature', 'happiness and safety.'),
  d('federalist', '45', 'James Madison', 'james-madison', 'The powers delegated by the proposed Constitution', 'numerous and indefinite.'),
  d('amendments', 'amendment-10', 'First Congress', undefined, 'The powers not delegated', 'or to the people.'),
  d('constitution', 'article-6', 'Constitutional Convention', undefined, 'but no religious Test', 'under the United States.'),
  d('declaration', 'text', 'Thomas Jefferson', 'thomas-jefferson', 'And for the support of this Declaration', 'sacred Honor.'),
  d('gettysburg', 'text', 'Abraham Lincoln', undefined, 'that government of the people', 'perish from the earth.'),
  d('federalist', '55', 'James Madison', 'james-madison', 'As there is a degree of depravity', 'esteem and confidence.'),
];

export interface Passage {
  entry: DailyEntry;
  ref: Ref;
  text: string;
}

/** The entry's paragraph and words in the loaded text, or null if it isn't there. */
export function resolvePassage(library: Library, entry: DailyEntry): Passage | null {
  const s = sectionText(library, entry.docId, entry.sectionId);
  if (!s) return null;
  for (let i = 0; i < s.paras.length; i++) {
    const from = s.paras[i].indexOf(entry.start);
    if (from < 0) continue;
    const to = s.paras[i].indexOf(entry.end, from);
    if (to < 0) continue;
    return { entry, ref: { docId: entry.docId, sectionId: entry.sectionId, para: i + 1 }, text: s.paras[i].slice(from, to + entry.end.length) };
  }
  return null;
}

/** One entry per local day (`YYYY-MM-DD`), cycling through the list in order. */
export function dailyEntry(day: string): DailyEntry {
  const [y, m, dd] = day.split('-').map(Number);
  const n = Math.round(Date.UTC(y, m - 1, dd) / 86_400_000);
  return DAILY[((n % DAILY.length) + DAILY.length) % DAILY.length];
}
