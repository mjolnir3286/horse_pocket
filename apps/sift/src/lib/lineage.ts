/**
 * Lineage groups: an original, simple flow of names across biblical time. Each group is one collapsible era.
 * A `descent` lane draws generations as rows (parents above children); a `succession` lane is a chain of
 * rulers in order, not necessarily father to son; a `set` lane is a group of people with no lines between them.
 */
import { figureById, type Figure } from './figures.ts';

export type LaneKind = 'descent' | 'succession' | 'set';

export interface Lane {
  label?: string;
  kind: LaneKind;
  ids: readonly string[];
}

export interface LineageGroup {
  id: string;
  title: string;
  /** Approximate span, as a short label. */
  span: string;
  lanes: readonly Lane[];
}

export const LINEAGE: readonly LineageGroup[] = [
  {
    id: 'adam-noah',
    title: 'Adam to Noah',
    span: 'Genesis 4–5',
    lanes: [{ kind: 'descent', ids: ['adam', 'eve', 'cain', 'abel', 'seth', 'enosh', 'kenan', 'mahalalel', 'jared', 'enoch', 'methuselah', 'lamech', 'noah'] }],
  },
  {
    id: 'noah-abraham',
    title: 'Noah to Abraham',
    span: 'Genesis 10–11',
    lanes: [{ kind: 'descent', ids: ['noah', 'shem', 'ham', 'japheth', 'arphaxad', 'shelah', 'eber', 'peleg', 'reu', 'serug', 'nahor', 'terah', 'abraham'] }],
  },
  {
    id: 'patriarchs',
    title: 'Patriarchs and the Twelve Tribes',
    span: 'Genesis 12–50, Exodus 6',
    lanes: [
      {
        kind: 'descent',
        ids: ['abraham', 'sarah', 'ishmael', 'isaac', 'rebekah', 'esau', 'jacob', 'reuben', 'simeon', 'levi', 'judah', 'dan', 'naphtali', 'gad', 'asher', 'issachar', 'zebulun', 'joseph', 'benjamin', 'manasseh-tribe', 'ephraim'],
      },
      { label: 'Levi to Moses', kind: 'descent', ids: ['levi', 'kohath', 'amram', 'miriam', 'aaron', 'moses'] },
    ],
  },
  {
    id: 'judah-david',
    title: 'Line of Judah to David',
    span: 'Ruth 4, Matthew 1',
    lanes: [{ kind: 'descent', ids: ['judah', 'tamar', 'perez', 'hezron', 'ram', 'amminadab', 'nahshon', 'salmon', 'rahab', 'boaz', 'ruth', 'obed', 'jesse', 'david'] }],
  },
  {
    id: 'kings',
    title: 'Kings of Judah and Israel',
    span: '1 Samuel – 2 Kings',
    lanes: [
      { label: 'United kingdom', kind: 'succession', ids: ['saul', 'david', 'solomon'] },
      {
        label: 'Judah',
        kind: 'descent',
        ids: ['david', 'bathsheba', 'solomon', 'rehoboam', 'abijah', 'asa', 'jehoshaphat', 'jehoram', 'ahaziah', 'joash', 'amaziah', 'uzziah', 'jotham', 'ahaz', 'hezekiah', 'manasseh', 'amon', 'josiah', 'jehoiakim', 'zedekiah', 'jehoiachin'],
      },
      { label: 'Israel (some of its kings)', kind: 'succession', ids: ['jeroboam', 'omri', 'ahab', 'jehu', 'jeroboam2', 'hoshea'] },
    ],
  },
  {
    id: 'exile-return',
    title: 'Exile to Return',
    span: '2 Kings 24 – Nehemiah',
    lanes: [
      { kind: 'descent', ids: ['jehoiachin', 'shealtiel', 'zerubbabel'] },
      { label: 'Also in this era', kind: 'set', ids: ['daniel', 'ezekiel', 'esther', 'mordecai', 'ezra', 'nehemiah'] },
    ],
  },
  {
    id: 'royal-line',
    title: 'Royal Line to Jesus',
    span: 'Matthew 1, Luke 3',
    lanes: [{ kind: 'descent', ids: ['zerubbabel', 'abiud', 'eliakim', 'azor', 'zadok', 'achim', 'eliud', 'eleazar', 'matthan', 'jacob-nt', 'joseph-nt', 'mary', 'jesus'] }],
  },
  {
    id: 'prophets',
    title: 'Prophets and Key Figures',
    span: 'Joshua – Acts',
    lanes: [
      { label: 'Judges and prophets', kind: 'set', ids: ['joshua', 'deborah', 'gideon', 'samson', 'hannah', 'samuel', 'elijah', 'elisha', 'jonah', 'isaiah', 'micah', 'habakkuk', 'zephaniah', 'jeremiah', 'job', 'asaph'] },
      { label: 'New Testament', kind: 'set', ids: ['john-baptist', 'peter', 'john', 'james', 'thomas', 'stephen', 'paul', 'jude'] },
    ],
  },
];

export interface LaneRow {
  figures: Figure[];
}

/**
 * The rows of a lane. Descent: each person sits one row below the lowest of their parents in the lane, and a
 * person with no parent in the lane sits beside the partner they share a child with, or on the top row.
 * Succession and set: one person per row, or one row of everyone.
 */
export function laneRows(lane: Lane): Figure[][] {
  const people = lane.ids.map((id) => figureById(id)).filter((f): f is Figure => !!f);
  if (lane.kind === 'set') return [people];
  if (lane.kind === 'succession') return people.map((f) => [f]);
  const inLane = new Set(lane.ids);
  const depth = new Map<string, number>();
  const depthOf = (f: Figure): number => {
    const known = depth.get(f.id);
    if (known !== undefined) return known;
    const parents = (f.parents ?? []).filter((p) => inLane.has(p));
    let d = 0;
    if (parents.length > 0) {
      d = 1 + Math.max(...parents.map((p) => depthOf(figureById(p)!)));
    } else {
      // A partner with no parents here (Eve, Sarah, Tamar, Ruth...) sits beside the other parent of their child.
      const child = people.find((c) => c.parents?.includes(f.id));
      const partner = child?.parents?.find((p) => p !== f.id && inLane.has(p) && (figureById(p)?.parents ?? []).some((pp) => inLane.has(pp)));
      if (partner) d = depthOf(figureById(partner)!);
    }
    depth.set(f.id, d);
    return d;
  };
  const rows: Figure[][] = [];
  for (const f of people) {
    const d = depthOf(f);
    (rows[d] ??= []).push(f);
  }
  return rows.filter((r) => r && r.length > 0);
}
