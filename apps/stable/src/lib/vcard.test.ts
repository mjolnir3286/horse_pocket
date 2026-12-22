import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_TAGS } from './people.ts';
import {
  cardName,
  decodeQuotedPrintable,
  dedupeEmails,
  dedupePhones,
  parseVcardDate,
  parseVcf,
  phoneKey,
  pickedToCards,
  additionsSummary,
  previewImport,
  skipReason,
  skippedTotal,
  unfold,
  type RawCard,
} from './vcard.ts';

const vcf = (...lines: string[]) => ['BEGIN:VCARD', 'VERSION:3.0', ...lines, 'END:VCARD'].join('\r\n');
const one = (...lines: string[]): RawCard => {
  const cards = parseVcf(vcf(...lines));
  assert.equal(cards.length, 1);
  return cards[0];
};

// ---------- Parsing ----------

test('reads N, FN, TEL, EMAIL, ADR, BDAY, ORG, NOTE and CATEGORIES (vCard 3.0)', () => {
  const card = one(
    'N:Lee;Sam;;;',
    'FN:Sam Lee',
    'TEL;TYPE=CELL:+1 555 0100',
    'TEL;TYPE=WORK,VOICE:555-0101',
    'EMAIL;TYPE=INTERNET,HOME:sam@example.com',
    'ADR;TYPE=HOME:;;12 Oak St;Springfield;IL;62704;USA',
    'BDAY:1990-03-04',
    'ORG:Acme Widgets;Sales',
    'NOTE:Likes hiking\\, tea\\nand dogs',
    'CATEGORIES:Friends,Work'
  );
  assert.deepEqual(cardName(card), { first: 'Sam', last: 'Lee' });
  assert.deepEqual(card.tels, [
    { label: 'Mobile', value: '+1 555 0100' },
    { label: 'Work', value: '555-0101' },
  ]);
  assert.deepEqual(card.emails, [{ label: 'Home', value: 'sam@example.com' }]);
  assert.deepEqual(card.addresses, ['12 Oak St, Springfield, IL 62704, USA']);
  assert.equal(card.bday, '1990-03-04');
  assert.equal(card.org, 'Acme Widgets');
  assert.equal(card.note, 'Likes hiking, tea\nand dogs');
  assert.deepEqual(card.categories, ['Friends', 'Work']);
});

test('joins folded lines', () => {
  assert.deepEqual(unfold('NOTE:one\r\n  two\r\n\tthree\r\nFN:x'), ['NOTE:one twothree', 'FN:x']);
  const card = one('N:Lee;Sam', 'NOTE:a long', ' note');
  assert.equal(card.note, 'a longnote');
});

test('decodes vCard 2.1 QUOTED-PRINTABLE with CHARSET=UTF-8, bare types and soft line breaks', () => {
  const text = [
    'BEGIN:VCARD',
    'VERSION:2.1',
    'N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:M=C3=BCller;J=C3=BCrgen;;;',
    'FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:J=C3=BCrgen M=C3=BC=',
    'ller',
    'TEL;CELL;PREF:555-0199',
    'NOTE;ENCODING=QUOTED-PRINTABLE:Line one=0D=0ALine two',
    'END:VCARD',
  ].join('\r\n');
  const [card] = parseVcf(text);
  assert.deepEqual(cardName(card), { first: 'Jürgen', last: 'Müller' });
  assert.equal(card.fn, 'Jürgen Müller');
  assert.deepEqual(card.tels, [{ label: 'Mobile', value: '555-0199' }]);
  assert.equal(card.note, 'Line one\r\nLine two'.trim());
  assert.equal(decodeQuotedPrintable('caf=C3=A9'), 'café');
});

test('reads vCard 4.0 with KIND, tel: URIs and grouped properties', () => {
  const text = [
    'BEGIN:VCARD',
    'VERSION:4.0',
    'KIND:individual',
    'FN:Ana Ruiz',
    'N:Ruiz;Ana;;;',
    'TEL;VALUE=uri;TYPE="voice,cell":tel:+1-555-0111',
    'item1.EMAIL;TYPE=INTERNET:ana@example.org',
    'item1.X-ABLabel:Personal',
    'BDAY:--0412',
    'ANNIVERSARY:20150620',
    'END:VCARD',
  ].join('\n');
  const [card] = parseVcf(text);
  assert.equal(card.kind, 'individual');
  assert.deepEqual(card.tels, [{ label: 'Mobile', value: '+1-555-0111' }]);
  assert.deepEqual(card.emails, [{ label: 'Other', value: 'ana@example.org' }]);
  assert.deepEqual(card.labels, ['Personal']);
  assert.equal(card.bday, '--04-12');
  assert.equal(card.anniversary, '2015-06-20');
});

test('reads many cards, ignores text outside cards and skips photos', () => {
  const text = 'junk line\n' + vcf('N:A;B', 'PHOTO;ENCODING=b;TYPE=JPEG:AAAA') + '\n' + vcf('N:C;D') + '\n';
  const cards = parseVcf(text);
  assert.equal(cards.length, 2);
  assert.equal(cards[1].given, 'D');
});

test('parses birthday formats and drops bad ones', () => {
  assert.equal(parseVcardDate('1990-03-04'), '1990-03-04');
  assert.equal(parseVcardDate('19900304'), '1990-03-04');
  assert.equal(parseVcardDate('1990-03-04T00:00:00Z'), '1990-03-04');
  assert.equal(parseVcardDate('--0304'), '--03-04');
  assert.equal(parseVcardDate('--03-04'), '--03-04');
  assert.equal(parseVcardDate('1604-03-04'), '--03-04');
  assert.equal(parseVcardDate('1990-02-30'), '');
  assert.equal(parseVcardDate('sometime in May'), '');
});

// ---------- Rule 1: first AND last name ----------

test('rule 1: needs both a first and a last name', () => {
  assert.equal(skipReason(one('N:Lee;Sam', 'TEL:555-0100')), null);
  assert.equal(skipReason(one('N:;Mom', 'FN:Mom', 'TEL:555-0100')), 'name');
  assert.equal(skipReason(one('N:Smith;', 'FN:Smith', 'TEL:555-0100')), 'name');
  assert.equal(skipReason(one('FN:Grandma', 'TEL:555-0100')), 'name');
  assert.equal(skipReason(one('TEL:555-0100')), 'name');
});

test('rule 1: phone numbers and emails are not names', () => {
  assert.equal(skipReason(one('FN:+1 555 0100', 'TEL:+1 555 0100')), 'name');
  assert.equal(skipReason(one('FN:sam@example.com', 'EMAIL:sam@example.com')), 'name');
  assert.equal(skipReason(one('N:0100;555', 'TEL:555-0100')), 'name');
});

test('rule 1: a two-word FN counts when N is missing or empty', () => {
  assert.deepEqual(cardName(one('FN:Mary Jo Kim', 'EMAIL:mj@example.com')), { first: 'Mary', last: 'Kim' });
  assert.equal(skipReason(one('N:;;;;', 'FN:Mary Kim', 'EMAIL:mj@example.com')), null);
});

// ---------- Rule 2: at least one way to reach them ----------

test('rule 2: needs a phone, email or street address', () => {
  assert.equal(skipReason(one('N:Lee;Sam')), 'contact');
  assert.equal(skipReason(one('N:Lee;Sam', 'BDAY:1990-01-01', 'NOTE:hi')), 'contact');
  assert.equal(skipReason(one('N:Lee;Sam', 'TEL:555-0100')), null);
  assert.equal(skipReason(one('N:Lee;Sam', 'EMAIL:sam@example.com')), null);
  assert.equal(skipReason(one('N:Lee;Sam', 'ADR:;;1 Main St;Town;;;')), null);
  // Empty or unusable values don't count.
  assert.equal(skipReason(one('N:Lee;Sam', 'TEL:', 'EMAIL:not-an-email', 'ADR:;;;;;;')), 'contact');
});

// ---------- Rule 3: no company-only entries ----------

test('rule 3: X-ABShowAs:COMPANY and KIND:org are skipped', () => {
  assert.equal(skipReason(one('N:Lee;Sam', 'X-ABShowAs:COMPANY', 'TEL:555-0100')), 'company');
  assert.equal(skipReason(one('KIND:org', 'N:Lee;Sam', 'TEL:555-0100')), 'company');
  assert.equal(skipReason(one('KIND:group', 'FN:Book Club', 'TEL:555-0100')), 'company');
});

test('rule 3: FN equal to ORG without a separate first and last name is skipped', () => {
  assert.equal(skipReason(one('N:;;;;', 'FN:Northwind Traders', 'ORG:Northwind Traders', 'TEL:555-0100')), 'company');
  assert.equal(skipReason(one('FN:Northwind Traders', 'ORG:Northwind Traders', 'TEL:555-0100')), 'company');
  // A person who works somewhere is kept.
  assert.equal(skipReason(one('N:Lee;Sam', 'FN:Sam Lee', 'ORG:Northwind Traders', 'TEL:555-0100')), null);
});

test('rule 3: business and service words in the name are skipped', () => {
  for (const fn of [
    'Smith Plumbing',
    'Acme LLC',
    'Widgets Inc',
    'Big Corp',
    'Tools Ltd',
    'Family Dental',
    'Main Street Clinic',
    'Joe Auto',
    'Cable Customer Care',
    'Tech Support',
    'Lawn Service',
    'Doctor Office',
    'First Bank',
    'State Insurance',
    'Corner Pharmacy',
    'General Hospital',
    'Thai Restaurant',
    'Pizza Delivery',
  ]) {
    assert.equal(skipReason(one('FN:' + fn, 'TEL:555-0100')), 'company', fn);
  }
});

test('rule 3: names that only contain a business word inside another word are kept', () => {
  for (const [last, first] of [
    ['Banks', 'Tyra'],
    ['Otto', 'Anna'],
    ['Corpuz', 'Ria'],
    ['Officer', 'Dee'],
  ]) {
    assert.equal(skipReason(one('N:' + last + ';' + first, 'TEL:555-0100')), null, first + ' ' + last);
  }
});

// ---------- Rule 4: no spam or junk ----------

test('rule 4: spam words in the name are skipped', () => {
  for (const fn of ['Spam Caller', 'Scam Likely', 'Do Not Answer', "Don't Answer", 'Telemarketer Bob', 'Robocall Line', 'Junk Number', 'Fraud Alert', 'Blocked Caller', 'Unknown Caller', 'Potential Spam', 'Suspected Spam', 'Solicitor Guy', 'Phishing Text']) {
    assert.equal(skipReason(one('FN:' + fn, 'TEL:555-0100')), 'spam', fn);
  }
});

test('rule 4: spam in notes, categories or custom labels is skipped', () => {
  assert.equal(skipReason(one('N:Lee;Sam', 'TEL:555-0100', 'NOTE:telemarketer - do not answer')), 'spam');
  assert.equal(skipReason(one('N:Lee;Sam', 'TEL:555-0100', 'CATEGORIES:Spam')), 'spam');
  assert.equal(skipReason(one('N:Lee;Sam', 'TEL:555-0100', 'CATEGORIES:Blocked')), 'spam');
  assert.equal(skipReason(one('N:Lee;Sam', 'item1.TEL:555-0100', 'item1.X-ABLabel:Junk')), 'spam');
});

test('rule 4: ordinary words that merely contain a spam word are kept', () => {
  assert.equal(skipReason(one('N:Spamer;Lou', 'TEL:555-0100')), null);
  assert.equal(skipReason(one('N:Lee;Sam', 'TEL:555-0100', 'NOTE:Knows the unknowable')), null);
});

// ---------- Preview ----------

test('previewImport counts ready, skipped by reason, and matches already up to date', () => {
  const text = [
    vcf('N:Lee;Sam', 'TEL:555-0100', 'CATEGORIES:Friends,Family,starred'),
    vcf('N:Kim;Mary', 'EMAIL:mary@example.com'),
    vcf('FN:Mom', 'TEL:555-0101'),
    vcf('N:Lee;Pat'),
    vcf('FN:Ace Plumbing', 'TEL:555-0102'),
    vcf('FN:Scam Likely', 'TEL:555-0103'),
    vcf('N:Lee;Sam', 'TEL:555-0104'),
    vcf('N:Ortiz;Jo', 'TEL:555-0105'),
  ].join('\r\n');
  const preview = previewImport(parseVcf(text), [{ first: 'jo', last: 'ORTIZ', phones: [{ label: 'Mobile', value: '(555) 010-5' }] }]);
  assert.deepEqual(
    preview.ready.map((c) => c.first + ' ' + c.last),
    ['Sam Lee', 'Mary Kim']
  );
  // The repeated Sam Lee folds into the first card, bringing its extra number.
  assert.deepEqual(preview.ready[0].phones.map((p) => p.value), ['555-0100', '555-0104']);
  assert.deepEqual(preview.skipped, { name: 1, contact: 1, company: 1, spam: 1 });
  assert.equal(skippedTotal(preview), 4);
  assert.equal(preview.duplicates, 1);
  assert.deepEqual(preview.ready[0].tags, ['Family', 'Friends']);
  assert.equal(new Set(preview.ready.map((c) => c.key)).size, 2);
});

test('picked contacts go through the same rules', () => {
  const cards = pickedToCards([
    { name: ['Sam Lee'], tel: ['555-0100'] },
    { name: ['Dentist'], tel: ['555-0101'] },
    { name: ['Lee Kim'], email: ['bad'], tel: [] },
    { name: ['Ana Ruiz'], address: [{ addressLine: ['1 Main St'], city: 'Town', region: 'CA', postalCode: '90000', country: 'US' }] },
  ]);
  const preview = previewImport(cards, []);
  assert.deepEqual(preview.ready.map((c) => c.first + ' ' + c.last), ['Sam Lee', 'Ana Ruiz']);
  assert.equal(preview.ready[1].address, '1 Main St, Town, CA 90000, US');
  assert.deepEqual(preview.skipped, { name: 0, contact: 1, company: 1, spam: 0 });
});

// ---------- Duplicate numbers and emails ----------

test('phoneKey matches the same number in any format', () => {
  for (const v of ['+15559678444', '(555) 967-8444', '555-967-8444', '1 555 967 8444', '555.967.8444']) assert.equal(phoneKey(v), '5559678444', v);
  assert.equal(phoneKey('+44 20 7946 0958'), '442079460958');
});

test('import keeps one entry per phone number, preferring a specific label and nicer formatting', () => {
  const card = one(
    'N:Lee;Sam',
    'TEL:+15559678444',
    'TEL;TYPE=CELL:(555) 967-8444',
    'TEL;TYPE=HOME:555-967-8444',
    'TEL;TYPE=WORK:(555) 967-0000',
    'TEL:+44 20 7946 0958',
    'TEL:+442079460958'
  );
  const [ready] = previewImport([card], []).ready;
  assert.deepEqual(ready.phones, [
    { label: 'Mobile', value: '(555) 967-8444' },
    { label: 'Work', value: '(555) 967-0000' },
    { label: 'Other', value: '+44 20 7946 0958' },
  ]);
});

test('dedupePhones: raw first then formatted, distinct numbers kept in order', () => {
  assert.deepEqual(
    dedupePhones([
      { label: 'Other', value: '+15559678444' },
      { label: 'Other', value: '(555) 967-8444' },
      { label: 'Mobile', value: '555-0100' },
    ]),
    [
      { label: 'Other', value: '(555) 967-8444' },
      { label: 'Mobile', value: '555-0100' },
    ]
  );
  // A specific label wins over Other even when it arrives later; the first specific label is kept on a tie.
  assert.deepEqual(
    dedupePhones([
      { label: 'Home', value: '5559678444' },
      { label: 'Work', value: '+1 555 967 8444' },
    ]),
    [{ label: 'Home', value: '+1 555 967 8444' }]
  );
});

test('dedupeEmails ignores case and keeps the more specific label', () => {
  assert.deepEqual(
    dedupeEmails([
      { label: 'Other', value: 'Sam@Example.com' },
      { label: 'Home', value: 'sam@example.com' },
      { label: 'Work', value: 'sam@work.example' },
    ]),
    [
      { label: 'Home', value: 'Sam@Example.com' },
      { label: 'Work', value: 'sam@work.example' },
    ]
  );
});

test('picked contacts drop repeated numbers too', () => {
  const cards = pickedToCards([{ name: ['Sam Lee'], tel: ['+15559678444', '(555) 967-8444'], email: ['a@b.co', 'A@B.CO'] }]);
  const [ready] = previewImport(cards, []).ready;
  assert.deepEqual(ready.phones, [{ label: 'Mobile', value: '(555) 967-8444' }]);
  assert.equal(ready.emails.length, 1);
});

// ---------- Merge-add for people already in Stable ----------

const defs = { fields: [{ id: 'f-work', name: 'Workplace' }], dateFields: [{ id: 'd-anniv', name: 'Anniversary' }] };

const jo = {
  id: 'p-jo',
  first: 'Jo',
  last: 'Ortiz',
  phones: [{ label: 'Mobile' as const, value: '(555) 010-1234' }],
  emails: [{ label: 'Home' as const, value: 'jo@example.com' }],
  address: '1 Main St',
  birthday: '1990-01-02',
  tags: ['Family'],
  fields: [{ fieldId: 'f-work', value: 'Old Co' }],
  dates: [{ fieldId: 'd-anniv', date: '2010-06-01' }],
  notes: [{ text: 'Likes tea' }],
};

test('merge-add fills missing info without overwriting what the person already has', () => {
  const blank = { ...jo, address: '', birthday: '', fields: [], dates: [], tags: [] };
  const card = one(
    'N:Ortiz;Jo',
    'TEL:555-010-1234',
    'ADR:;;9 Oak Ave;Town;CA;90000;US',
    'BDAY:1991-03-04',
    'ORG:New Co',
    'ANNIVERSARY:2011-07-08',
    'CATEGORIES:Friends'
  );
  const [row] = previewImport([card], [blank], DEFAULT_TAGS, defs).ready;
  assert.equal(row.merge?.personId, 'p-jo');
  assert.equal(row.merge?.address, '9 Oak Ave, Town, CA 90000, US');
  assert.equal(row.merge?.birthday, '1991-03-04');
  assert.equal(row.merge?.workplace, 'New Co');
  assert.equal(row.merge?.anniversary, '2011-07-08');
  assert.deepEqual(row.merge?.tags, ['Friends']);

  // Jo already has all of these, so the card's different values are not offered.
  const full = one('N:Ortiz;Jo', 'TEL:555-010-1234', 'ADR:;;9 Oak Ave;Town', 'BDAY:1991-03-04', 'ORG:New Co', 'ANNIVERSARY:2011-07-08');
  const preview = previewImport([full], [jo], DEFAULT_TAGS, defs);
  assert.equal(preview.ready.length, 0);
  assert.equal(preview.duplicates, 1);
});

test('merge-add dedupes phones by digits and emails ignoring case against the existing person', () => {
  const card = one('N:ortiz;JO', 'TEL:+15550101234', 'TEL;TYPE=WORK:555-010-9999', 'EMAIL:JO@example.com', 'EMAIL:jo.work@example.com');
  const preview = previewImport([card], [jo], DEFAULT_TAGS, defs);
  assert.equal(preview.ready.length, 1);
  const a = preview.ready[0].merge!;
  assert.deepEqual(a.phones, [{ label: 'Work', value: '555-010-9999' }]);
  assert.deepEqual(a.emails, [{ label: 'Other', value: 'jo.work@example.com' }]);
  assert.equal(additionsSummary(a), '+1 phone, +1 email');
});

test('a matching contact that adds nothing new is already up to date', () => {
  const card = one('N:Ortiz;Jo', 'TEL:1 555 010 1234', 'EMAIL:jo@example.com', 'NOTE:Likes tea', 'CATEGORIES:Family');
  const preview = previewImport([card], [jo], DEFAULT_TAGS, defs);
  assert.equal(preview.ready.length, 0);
  assert.equal(preview.duplicates, 1);
});

test('a note already on the person is not added again, and a new note is', () => {
  const same = previewImport([one('N:Ortiz;Jo', 'TEL:555-010-1234', 'NOTE:  likes   tea ')], [jo], DEFAULT_TAGS, defs);
  assert.equal(same.ready.length, 0);
  const fresh = previewImport([one('N:Ortiz;Jo', 'TEL:555-010-1234', 'NOTE:Plays chess')], [jo], DEFAULT_TAGS, defs);
  assert.equal(fresh.ready[0].merge?.note, 'Plays chess');
  assert.equal(additionsSummary(fresh.ready[0].merge!), 'note');
});

test('cards for the same person repeated in one file are folded together', () => {
  const cards = parseVcf(
    [vcf('N:Ortiz;Jo', 'TEL:555-010-1234'), vcf('N:Ortiz;Jo', 'TEL:555-010-2222', 'EMAIL:two@example.com'), vcf('N:Ortiz;Jo', 'TEL:555-010-2222')].join('\n')
  );
  const preview = previewImport(cards, [jo], DEFAULT_TAGS, defs);
  assert.equal(preview.ready.length, 1);
  assert.deepEqual(preview.ready[0].merge?.phones.map((p) => p.value), ['555-010-2222']);
  assert.equal(preview.ready[0].merge?.emails.length, 1);
  assert.equal(preview.duplicates, 0);

  const fresh = previewImport(parseVcf([vcf('N:Lee;Sam', 'TEL:555-0100'), vcf('N:Lee;Sam', 'EMAIL:sam@example.com', 'BDAY:1980-05-06')].join('\n')), []);
  assert.equal(fresh.ready.length, 1);
  assert.equal(fresh.ready[0].merge, undefined);
  assert.deepEqual(fresh.ready[0].emails.map((e) => e.value), ['sam@example.com']);
  assert.equal(fresh.ready[0].birthday, '1980-05-06');
  assert.equal(fresh.duplicates, 0);
});
