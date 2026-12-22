/** Milestones from 1620 to the 27th Amendment, in order. Summaries are Founding's own short notes. */
import type { Ref } from './library.ts';

export interface TimelineEvent {
  id: string;
  date: string;
  title: string;
  summary: string;
  people: string[];
  refs: Ref[];
}

export interface Era {
  id: string;
  title: string;
  span: string;
  events: TimelineEvent[];
}

const doc = (docId: string, sectionId = 'text'): Ref => ({ docId, sectionId });
const am = (n: number): Ref => ({ docId: 'amendments', sectionId: 'amendment-' + n });
const fed = (n: number): Ref => ({ docId: 'federalist', sectionId: String(n) });
const e = (date: string, title: string, summary: string, refs: Ref[] = [], people: string[] = []): TimelineEvent => ({
  id: (date + '-' + title).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  date,
  title,
  summary,
  refs,
  people,
});

export const ERAS: readonly Era[] = [
  {
    id: 'colonies',
    title: 'Colonies',
    span: '1620–1764',
    events: [
      e('Nov 11, 1620', 'Mayflower Compact', 'Passengers on the Mayflower agreed to form a civil body politic before going ashore.', [doc('mayflower')], ['William Bradford', 'William Brewster', 'Myles Standish']),
      e('1754', 'Albany Congress', 'Delegates met at Albany and approved a plan to unite the colonies. It was not adopted.', [], ['Benjamin Franklin']),
    ],
  },
  {
    id: 'resistance',
    title: 'Resistance',
    span: '1765–1775',
    events: [
      e('1765', 'Stamp Act', "Parliament taxed printed paper in the colonies, and a colonial congress met to protest.", []),
      e('Mar 5, 1770', 'Boston Massacre', 'British soldiers fired into a crowd in Boston, killing five.', []),
      e('Dec 16, 1773', 'Boston Tea Party', 'Colonists dumped East India Company tea into Boston Harbor.', [], ['Samuel Adams']),
      e('Sep 5, 1774', 'First Continental Congress', 'Delegates from twelve colonies met in Philadelphia.', [], ['George Washington', 'John Adams', 'Patrick Henry']),
      e('Apr 19, 1775', 'Lexington and Concord', 'Fighting between colonial militia and British troops began the war.', []),
      e('May 10, 1775', 'Second Continental Congress', 'Congress met again and took charge of the war.', [], ['John Hancock']),
    ],
  },
  {
    id: 'independence',
    title: 'Independence',
    span: '1776–1783',
    events: [
      e('Jun 12, 1776', 'Virginia Declaration of Rights', 'Virginia adopted a statement of rights ahead of its constitution.', [doc('virginia')], ['George Mason']),
      e('Jul 4, 1776', 'Declaration of Independence', 'Congress adopted the Declaration.', [doc('declaration')], ['Thomas Jefferson', 'John Adams', 'Benjamin Franklin']),
      e('Nov 15, 1777', 'Articles of Confederation', 'Congress adopted the Articles and sent them to the states.', [doc('articles', 'preamble')], ['John Dickinson']),
      e('Mar 1, 1781', 'Articles ratified', 'Maryland became the last state to ratify the Articles.', [doc('articles', 'ratification')]),
      e('Oct 19, 1781', 'Yorktown', 'Cornwallis surrendered to the American and French armies.', [], ['George Washington']),
      e('Sep 3, 1783', 'Treaty of Paris', 'Britain recognized American independence.', [], ['Benjamin Franklin', 'John Adams', 'John Jay']),
    ],
  },
  {
    id: 'constitution',
    title: 'Making the Constitution',
    span: '1786–1791',
    events: [
      e('Sep 1786', 'Annapolis Convention', 'Delegates from five states called for a convention in Philadelphia.', [], ['Alexander Hamilton', 'James Madison']),
      e('May 25, 1787', 'Constitutional Convention', 'The convention opened in Philadelphia with Washington presiding.', [doc('constitution', 'preamble')], ['George Washington', 'James Madison']),
      e('Jul 13, 1787', 'Northwest Ordinance', 'Congress set out government for the territory northwest of the Ohio River.', [doc('northwest')], ['Nathan Dane']),
      e('Sep 17, 1787', 'Constitution signed', 'Thirty-nine delegates signed the Constitution.', [doc('constitution', 'signers')], ['George Washington']),
      e('Oct 27, 1787', 'The Federalist begins', 'The first essay signed Publius appeared in New York.', [fed(1), doc('brutus-1'), doc('centinel-1')], ['Alexander Hamilton', 'James Madison', 'John Jay']),
      e('Jun 5, 1788', 'Virginia debates ratification', 'Patrick Henry spoke against the Constitution in the Virginia convention.', [doc('henry')], ['Patrick Henry']),
      e('Jun 21, 1788', 'Ninth state ratifies', 'New Hampshire ratified, meeting the number set by Article VII.', [doc('constitution', 'article-7')]),
      e('Apr 30, 1789', 'Washington inaugurated', 'Washington took the oath of office in New York.', [doc('constitution', 'article-2')], ['George Washington']),
      e('Sep 25, 1789', 'Bill of Rights proposed', 'Congress sent twelve proposed amendments to the states.', [am(1)], ['James Madison']),
      e('Dec 15, 1791', 'Bill of Rights ratified', 'Amendments I through X became part of the Constitution.', [am(1), am(10)]),
    ],
  },
  {
    id: 'republic',
    title: 'Early Republic',
    span: '1795–1804',
    events: [
      e('Feb 7, 1795', '11th Amendment', 'Limits lawsuits against states in federal court.', [am(11)]),
      e('Sep 19, 1796', 'Farewell Address', 'Washington announced he would not serve again.', [doc('farewell')], ['George Washington']),
      e('Jun 15, 1804', '12th Amendment', 'Separate electoral votes for President and Vice President.', [am(12)]),
    ],
  },
  {
    id: 'civil-war',
    title: 'Civil War and Reconstruction',
    span: '1863–1870',
    events: [
      e('Nov 19, 1863', 'Gettysburg Address', 'Lincoln spoke at the dedication of the soldiers’ cemetery at Gettysburg.', [doc('gettysburg')], ['Abraham Lincoln']),
      e('Dec 6, 1865', '13th Amendment', 'Ends slavery.', [am(13)]),
      e('Jul 9, 1868', '14th Amendment', 'Citizenship, due process, and equal protection.', [am(14)]),
      e('Feb 3, 1870', '15th Amendment', 'The right to vote may not be denied because of race.', [am(15)]),
    ],
  },
  {
    id: 'modern',
    title: 'Later Amendments',
    span: '1913–1992',
    events: [
      e('Feb 3, 1913', '16th Amendment', 'Income tax.', [am(16)]),
      e('Apr 8, 1913', '17th Amendment', 'Senators are elected by the people.', [am(17)]),
      e('Jan 16, 1919', '18th Amendment', 'Prohibition.', [am(18)]),
      e('Aug 18, 1920', '19th Amendment', 'Women’s right to vote.', [am(19)]),
      e('Jan 23, 1933', '20th Amendment', 'Start dates for terms of office.', [am(20)]),
      e('Dec 5, 1933', '21st Amendment', 'Repeals Prohibition.', [am(21)]),
      e('Feb 27, 1951', '22nd Amendment', 'Two-term limit for Presidents.', [am(22)]),
      e('Mar 29, 1961', '23rd Amendment', 'Electoral votes for the District of Columbia.', [am(23)]),
      e('Jan 23, 1964', '24th Amendment', 'No poll tax in federal elections.', [am(24)]),
      e('Feb 10, 1967', '25th Amendment', 'Presidential succession and disability.', [am(25)]),
      e('Jul 1, 1971', '26th Amendment', 'Voting age of eighteen.', [am(26)]),
      e('May 7, 1992', '27th Amendment', 'Changes to congressional pay wait for an election.', [am(27)]),
    ],
  },
];
