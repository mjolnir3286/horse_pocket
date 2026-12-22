import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DATA_VERSION, LEGACY_ANNIVERSARY, sanitizeData, sanitizePerson } from './data.ts';
import { DEFAULT_TAGS, fieldsToShow } from './people.ts';

const good = {
  id: 'p-1',
  first: ' Sam ',
  last: 'Lee',
  role: 'Roommate',
  tags: ['Friends', 'friends', ' Work ', 5],
  color: 'lavender',
  phones: [{ label: 'Mobile', value: '555-0100' }, { label: 'Pager', value: '1' }, { value: '' }],
  emails: [{ label: 'Home', value: 'sam@example.com' }],
  birthday: '1990-03-04',
  anniversary: 'bad',
  dates: [{ id: 'd1', label: 'Grad', date: '--06-01' }, { id: 'd2', label: 'x', date: 'nope' }],
  cadence: 'monthly',
  lastCheckIn: '2026-12-01',
  links: [],
  notes: [{ id: 'n1', kind: 'gift', text: 'Kayak', at: '2026-12-01T10:00:00.000Z' }, { id: 'n2', text: '   ' }],
  createdAt: '2026-12-01T10:00:00.000Z',
  extra: 'dropped',
};

test('sanitizePerson keeps known fields only and fixes bad values', () => {
  const p = sanitizePerson(good)!;
  assert.equal(p.first, 'Sam');
  assert.deepEqual(p.tags, ['Friends', 'Work']);
  assert.deepEqual(p.phones, [{ label: 'Mobile', value: '555-0100' }, { label: 'Other', value: '1' }]);
  assert.equal(p.dates.length, 1);
  assert.equal(p.dates[0].date, '--06-01');
  assert.equal(p.cadence, 'monthly');
  assert.equal(p.notes.length, 1);
  assert.equal('kind' in p.notes[0], false);
  assert.equal('anniversary' in p, false);
  assert.equal('extra' in p, false);
});

test('sanitizePerson refuses people without an id or any name', () => {
  assert.equal(sanitizePerson({ ...good, id: 'bad id!' }), null);
  assert.equal(sanitizePerson({ ...good, first: '', last: ' ' }), null);
  assert.equal(sanitizePerson('x'), null);
});

test('sanitizeData drops duplicates, repairs links, and refuses non-objects', () => {
  const data = sanitizeData({
    people: [
      { ...good, links: [{ personId: 'p-2', relation: 'Spouse' }, { personId: 'missing', relation: 'Friend' }] },
      { ...good, id: 'p-2', first: 'Jo' },
      { ...good, id: 'p-2', first: 'Dup' },
    ],
    __proto__: { people: [] },
  })!;
  assert.equal(data.people.length, 2);
  assert.deepEqual(data.people[0].links, [{ personId: 'p-2', relation: 'Spouse' }]);
  assert.deepEqual(data.people[1].links, [{ personId: 'p-1', relation: 'Spouse' }]);
  assert.equal(sanitizeData(null), null);
  assert.equal(sanitizeData({ people: 'x' }), null);
});

test('0.1.0 data moves fixed details, anniversaries, custom dates and gift ideas forward without losing anything', () => {
  const data = sanitizeData({
    people: [
      {
        ...good,
        workplace: 'Acme',
        favorites: 'Dark chocolate',
        sizes: 'Shirt M',
        dietary: 'Lactose intolerant',
        anniversary: '2015-06-20',
        dates: [{ id: 'd1', label: 'Grad', date: '--06-01' }],
      },
      { ...good, id: 'p-2', first: 'Jo', workplace: 'Initech', tags: ['Neighbors'] },
    ],
  })!;
  const names = (ids: { fieldId: string }[], defs: { id: string; name: string }[]) => ids.map((f) => defs.find((d) => d.id === f.fieldId)?.name);
  const [sam, jo] = data.people;
  assert.deepEqual(names(sam.fields, data.fields), ['Workplace', 'Favorites', 'Sizes', 'Allergies & dietary']);
  assert.deepEqual(sam.fields.map((f) => f.value), ['Acme', 'Dark chocolate', 'Shirt M', 'Lactose intolerant']);
  assert.deepEqual(names(sam.dates, data.dateFields), ['Grad', LEGACY_ANNIVERSARY]);
  assert.deepEqual(sam.dates.map((d) => d.date), ['--06-01', '2015-06-20']);
  // One Workplace definition shared by everyone who had one.
  assert.equal(data.fields.filter((f) => f.name === 'Workplace').length, 1);
  assert.equal(jo.fields[0].fieldId, sam.fields[0].fieldId);
  assert.equal(sam.notes[0].text, 'Gift idea: Kayak');
  // Default tags are seeded, and tags people already have become managed tags.
  assert.deepEqual(data.tags.map((t) => t.name), [...DEFAULT_TAGS, 'Neighbors']);
  assert.equal(data.tags[0].color, 'rose');
  assert.equal(data.meName, '');
  assert.equal(DATA_VERSION, 2);
});

test('sanitizing again is stable: migrated data keeps its ids and values', () => {
  const once = sanitizeData({ people: [{ ...good, workplace: 'Acme', anniversary: '2015-06-20' }] })!;
  const twice = sanitizeData(JSON.parse(JSON.stringify(once)))!;
  assert.deepEqual(twice, once);
});

test('custom fields and dates: defaults show on everyone, unknown field ids and empty values are dropped', () => {
  const data = sanitizeData({
    people: [
      {
        ...good,
        fields: [{ fieldId: 'f-1', value: ' M ' }, { fieldId: 'f-1', value: 'dup' }, { fieldId: 'gone', value: 'x' }, { fieldId: 'f-2', value: '  ' }],
        dates: [{ fieldId: 'd-1', date: '2020-01-02' }, { fieldId: 'd-1', date: 'bad' }],
      },
    ],
    tags: [{ id: 't-1', name: 'Family', color: 'rose' }, { id: 't-2', name: 'family', color: 'sky' }, { id: 't-3', name: 'Golf', color: 'neon' }],
    fields: [{ id: 'f-1', name: 'Shirt size', isDefault: true }, { id: 'f-2', name: 'Pets', isDefault: false }, { id: 'f-3', name: 'shirt  SIZE' }],
    dateFields: [{ id: 'd-1', name: 'Graduation', isDefault: false }, { id: 'd-2', name: 'Name day', isDefault: true }],
    meName: '  Kale  ',
  })!;
  const p = data.people[0];
  assert.deepEqual(p.fields, [{ fieldId: 'f-1', value: 'M' }]);
  assert.deepEqual(p.dates, [{ fieldId: 'd-1', date: '2020-01-02' }]);
  assert.deepEqual(data.fields.map((f) => f.name), ['Shirt size', 'Pets']);
  assert.deepEqual(data.tags, [{ id: 't-1', name: 'Family', color: 'rose' }, { id: 't-3', name: 'Golf', color: null }, { id: data.tags[2].id, name: 'Friends', color: null }, { id: data.tags[3].id, name: 'Work', color: null }]);
  assert.equal(data.meName, 'Kale');
  // The form shows every default plus the person's own fields.
  assert.deepEqual(fieldsToShow(data.fields, p.fields).map((f) => f.name), ['Shirt size']);
  assert.deepEqual(fieldsToShow(data.dateFields, p.dates).map((f) => f.name), ['Graduation', 'Name day']);
  assert.deepEqual(fieldsToShow(data.fields, []).map((f) => f.name), ['Shirt size']);
});
