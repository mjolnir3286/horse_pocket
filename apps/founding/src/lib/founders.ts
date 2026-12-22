/**
 * The Founders directory: everyone who signed the Declaration (56), the Articles (48), or the Constitution
 * (39), the Convention delegates who did not sign (16), and the other authors in the library. Signer lists
 * follow the bundled signature blocks, with names written out in full. Pure TypeScript.
 */
import { sectionName } from './catalog.ts';
import type { Ref } from './library.ts';

export type Charter = 'declaration' | 'articles' | 'constitution';

export interface Founder {
  id: string;
  name: string;
  state: string;
  signed: Charter[];
  /** Attended the Constitutional Convention but did not sign. */
  framer: boolean;
  wrote: Ref[];
  /** Essays written, as a count label, when there are too many to list. */
  essays?: string;
}

const STATES: Record<string, string> = {'NH': 'New Hampshire', 'MA': 'Massachusetts', 'RI': 'Rhode Island', 'CT': 'Connecticut', 'NY': 'New York', 'NJ': 'New Jersey', 'PA': 'Pennsylvania', 'DE': 'Delaware', 'MD': 'Maryland', 'VA': 'Virginia', 'NC': 'North Carolina', 'SC': 'South Carolina', 'GA': 'Georgia'};

/** name | state | D Declaration, A Articles, C Constitution, F Convention delegate who did not sign */
const PEOPLE = `
Josiah Bartlett|NH|DA
William Whipple|NH|D
Matthew Thornton|NH|D
John Wentworth Jr.|NH|A
John Langdon|NH|C
Nicholas Gilman|NH|C
John Hancock|MA|DA
Samuel Adams|MA|DA
John Adams|MA|D
Robert Treat Paine|MA|D
Elbridge Gerry|MA|DAF
Francis Dana|MA|A
James Lovell|MA|A
Samuel Holten|MA|A
Nathaniel Gorham|MA|C
Rufus King|MA|C
Caleb Strong|MA|F
Stephen Hopkins|RI|D
William Ellery|RI|DA
John Collins|RI|A
Henry Marchant|RI|A
Roger Sherman|CT|DAC
Samuel Huntington|CT|DA
William Williams|CT|D
Oliver Wolcott|CT|DA
Titus Hosmer|CT|A
Andrew Adams|CT|A
William Samuel Johnson|CT|C
Oliver Ellsworth|CT|F
William Floyd|NY|D
Philip Livingston|NY|D
Francis Lewis|NY|DA
Lewis Morris|NY|D
James Duane|NY|A
William Duer|NY|A
Alexander Hamilton|NY|C
John Lansing Jr.|NY|F
Robert Yates|NY|F
John Jay|NY|
Richard Stockton|NJ|D
John Witherspoon|NJ|DA
Francis Hopkinson|NJ|D
John Hart|NJ|D
Abraham Clark|NJ|D
Nathaniel Scudder|NJ|A
William Livingston|NJ|C
David Brearley|NJ|C
William Paterson|NJ|C
Jonathan Dayton|NJ|C
William Houston|NJ|F
Robert Morris|PA|DAC
Benjamin Rush|PA|D
Benjamin Franklin|PA|DC
John Morton|PA|D
George Clymer|PA|DC
James Smith|PA|D
George Taylor|PA|D
James Wilson|PA|DC
George Ross|PA|D
William Clingan|PA|A
Daniel Roberdeau|PA|A
Joseph Reed|PA|A
Jonathan Bayard Smith|PA|A
Thomas Mifflin|PA|C
Thomas FitzSimons|PA|C
Jared Ingersoll|PA|C
Gouverneur Morris|PA|AC
Caesar Rodney|DE|D
George Read|DE|DC
Thomas McKean|DE|DA
John Dickinson|DE|AC
Nicholas Van Dyke|DE|A
Gunning Bedford Jr.|DE|C
Richard Bassett|DE|C
Jacob Broom|DE|C
Samuel Chase|MD|D
William Paca|MD|D
Thomas Stone|MD|D
Charles Carroll of Carrollton|MD|D
John Hanson|MD|A
Daniel Carroll|MD|AC
James McHenry|MD|C
Daniel of St. Thomas Jenifer|MD|C
Luther Martin|MD|F
John Francis Mercer|MD|F
George Wythe|VA|DF
Richard Henry Lee|VA|DA
Thomas Jefferson|VA|D
Benjamin Harrison|VA|D
Thomas Nelson Jr.|VA|D
Francis Lightfoot Lee|VA|DA
Carter Braxton|VA|D
John Harvie|VA|A
John Banister|VA|A
Thomas Adams|VA|A
George Washington|VA|C
John Blair|VA|C
James Madison|VA|C
George Mason|VA|F
Edmund Randolph|VA|F
James McClurg|VA|F
Patrick Henry|VA|
William Hooper|NC|D
Joseph Hewes|NC|D
John Penn|NC|DA
Cornelius Harnett|NC|A
John Williams|NC|A
William Blount|NC|C
Richard Dobbs Spaight|NC|C
Hugh Williamson|NC|C
William Richardson Davie|NC|F
Alexander Martin|NC|F
Edward Rutledge|SC|D
Thomas Heyward Jr.|SC|DA
Thomas Lynch Jr.|SC|D
Arthur Middleton|SC|D
Henry Laurens|SC|A
Richard Hutson|SC|A
William Henry Drayton|SC|A
John Mathews|SC|A
John Rutledge|SC|C
Charles Cotesworth Pinckney|SC|C
Charles Pinckney|SC|C
Pierce Butler|SC|C
Button Gwinnett|GA|D
Lyman Hall|GA|D
George Walton|GA|D
John Walton|GA|A
Edward Telfair|GA|A
Edward Langworthy|GA|A
William Few|GA|C
Abraham Baldwin|GA|C
William Houstoun|GA|F
William Pierce|GA|F
`;

const doc = (docId: string, sectionId = 'text'): Ref => ({ docId, sectionId });
const fed = (n: number): Ref => doc('federalist', String(n));

const WROTE: Record<string, { wrote: Ref[]; essays?: string }> = {
  'thomas-jefferson': { wrote: [doc('declaration')] },
  'alexander-hamilton': { wrote: [fed(1), fed(70), fed(78)], essays: 'The Federalist (with Madison and Jay)' },
  'james-madison': { wrote: [fed(10), fed(51)], essays: 'The Federalist (with Hamilton and Jay)' },
  'john-jay': { wrote: [fed(2), fed(64)], essays: 'The Federalist (with Hamilton and Madison)' },
  'george-mason': { wrote: [doc('virginia')] },
  'george-washington': { wrote: [doc('farewell')] },
  'patrick-henry': { wrote: [doc('henry')] },
  'john-dickinson': { wrote: [doc('articles', 'preamble')] },
};

export const founderId = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '');

const CHARTERS: readonly (readonly [string, Charter])[] = [
  ['D', 'declaration'],
  ['A', 'articles'],
  ['C', 'constitution'],
];

export const FOUNDERS: readonly Founder[] = PEOPLE.trim()
  .split('\n')
  .map((line) => {
    const [name, state, flags] = line.split('|');
    const id = founderId(name);
    return {
      id,
      name,
      state: STATES[state],
      signed: CHARTERS.filter(([f]) => flags.includes(f)).map(([, c]) => c),
      framer: flags.includes('F'),
      wrote: WROTE[id]?.wrote ?? [],
      essays: WROTE[id]?.essays,
    };
  })
  .sort((a, b) => surname(a.name).localeCompare(surname(b.name)) || a.name.localeCompare(b.name));

/** The word a name sorts by. */
export function surname(name: string): string {
  const words = name.replace(/ (Jr\.|of Carrollton)$/, '').split(' ');
  return words[words.length - 1];
}

export const founderById = (id: string) => FOUNDERS.find((f) => f.id === id);

/** "Signer · Framer · Author". */
export function founderRole(f: Founder): string {
  const roles: string[] = [];
  if (f.signed.length) roles.push('Signer');
  if (f.framer || f.signed.includes('constitution')) roles.push('Framer');
  if (f.wrote.length) roles.push('Author');
  return roles.join(' · ');
}

/** Jump targets: the signature blocks they're in, then what they wrote. */
export function founderRefs(f: Founder): Ref[] {
  return [...f.signed.map((c) => doc(c, 'signers')), ...f.wrote];
}

export const refLabel = (ref: Ref) => sectionName(ref.docId, ref.sectionId);
