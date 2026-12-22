/**
 * Offline vCard (.vcf) import for Stable: a small parser for vCard 2.1, 3.0 and 4.0, and the rules
 * for who gets offered. Pure TypeScript with no React or `@hp/shared` imports, so `node --test` can run it.
 *
 * Only people are offered: an entry needs a first AND last name and at least one phone, email or
 * street address, and company-only or spam/junk entries are skipped.
 */
import { DEFAULT_TAGS, NAME_MAX, FIELD_MAX, NOTE_MAX, isValidDate, type ContactLabel, type ContactValue } from './people.ts';

/** A contact as read from a file (or the browser's contact picker), before any rule runs. */
export interface RawCard {
  /** Structured name parts (N), when present. */
  given: string;
  family: string;
  hasN: boolean;
  fn: string;
  org: string;
  kind: string;
  showAs: string;
  tels: ContactValue[];
  emails: ContactValue[];
  addresses: string[];
  bday: string;
  anniversary: string;
  note: string;
  categories: string[];
  /** Custom labels (X-ABLabel) on the card, such as "Spam". */
  labels: string[];
}

export type SkipReason = 'name' | 'contact' | 'company' | 'spam';

export interface ImportCandidate {
  /** Stable key within one import: lowercase name plus position. */
  key: string;
  first: string;
  last: string;
  phones: ContactValue[];
  emails: ContactValue[];
  address: string;
  workplace: string;
  birthday: string;
  anniversary: string;
  tags: string[];
  note: string;
}

export const MAX_IMPORT_CARDS = 5000;

// ---------- Parsing ----------

/** Joins folded lines (a line starting with a space or tab continues the one before). */
export function unfold(text: string): string[] {
  const raw = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  const out: string[] = [];
  let qpOpen = false;
  for (const line of raw) {
    if (qpOpen && out.length > 0) {
      // vCard 2.1 quoted-printable soft break: the previous line ended with "=".
      out[out.length - 1] = out[out.length - 1].slice(0, -1) + line.replace(/^[ \t]/, '');
    } else if ((line.startsWith(' ') || line.startsWith('\t')) && out.length > 0) {
      out[out.length - 1] += line.slice(1);
    } else {
      out.push(line);
    }
    const last = out[out.length - 1] ?? '';
    qpOpen = /ENCODING=QUOTED-PRINTABLE|;QUOTED-PRINTABLE[;:]/i.test(last.split(':')[0] ?? '') && last.endsWith('=');
  }
  return out;
}

interface Prop {
  name: string;
  params: Record<string, string[]>;
  /** Bare 2.1-style parameters such as CELL or HOME, upper-cased. */
  bare: string[];
  value: string;
}

/** Splits on a separator that isn't escaped with a backslash. */
function splitUnescaped(value: string, sep: string): string[] {
  const parts: string[] = [];
  let current = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === '\\' && i + 1 < value.length) {
      current += ch + value[i + 1];
      i++;
    } else if (ch === sep) {
      parts.push(current);
      current = '';
    } else current += ch;
  }
  parts.push(current);
  return parts;
}

export function unescapeValue(value: string): string {
  return value.replace(/\\([nN,;:\\])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c));
}

export function decodeQuotedPrintable(value: string, charset = 'utf-8'): string {
  const bytes: number[] = [];
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === '=' && /^[0-9A-Fa-f]{2}$/.test(value.slice(i + 1, i + 3))) {
      bytes.push(parseInt(value.slice(i + 1, i + 3), 16));
      i += 2;
    } else if (ch === '=' && i === value.length - 1) {
      // trailing soft break
    } else {
      const code = ch.charCodeAt(0);
      if (code < 128) bytes.push(code);
      else for (const b of new TextEncoder().encode(ch)) bytes.push(b);
    }
  }
  const label = charset.toLowerCase();
  try {
    return new TextDecoder(label === 'utf-8' || label === 'utf8' ? 'utf-8' : label).decode(new Uint8Array(bytes));
  } catch {
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  }
}

function parseLine(line: string): Prop | null {
  // The value starts after the first colon that isn't inside a quoted parameter value.
  let inQuote = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') inQuote = !inQuote;
    else if (line[i] === ':' && !inQuote) {
      colon = i;
      break;
    }
  }
  if (colon < 0) return null;
  const head = line.slice(0, colon);
  let value = line.slice(colon + 1);
  const pieces = head.split(';');
  const fullName = pieces[0].trim();
  const name = fullName.slice(fullName.lastIndexOf('.') + 1).toUpperCase();
  const params: Record<string, string[]> = {};
  const bare: string[] = [];
  for (const piece of pieces.slice(1)) {
    const eq = piece.indexOf('=');
    if (eq < 0) {
      if (piece.trim()) bare.push(piece.trim().toUpperCase());
      continue;
    }
    const key = piece.slice(0, eq).trim().toUpperCase();
    const vals = piece
      .slice(eq + 1)
      .split(',')
      .map((v) => v.replace(/^"|"$/g, '').trim())
      .filter(Boolean);
    params[key] = [...(params[key] ?? []), ...vals];
  }
  const encoding = (params.ENCODING?.[0] ?? '').toUpperCase();
  if (encoding === 'QUOTED-PRINTABLE' || bare.includes('QUOTED-PRINTABLE')) {
    value = decodeQuotedPrintable(value, params.CHARSET?.[0] ?? 'utf-8');
  } else if (encoding === 'B' || encoding === 'BASE64' || bare.includes('BASE64')) {
    value = ''; // photos and other binary data are ignored
  }
  return { name, params, bare, value };
}

function typesOf(prop: Prop): string[] {
  return [...(prop.params.TYPE ?? []).map((t) => t.toUpperCase()), ...prop.bare];
}

function contactLabel(types: string[]): ContactLabel {
  if (types.includes('CELL') || types.includes('MOBILE') || types.includes('IPHONE')) return 'Mobile';
  if (types.includes('WORK')) return 'Work';
  if (types.includes('HOME')) return 'Home';
  return 'Other';
}

const clean = (v: string, max: number) => v.replace(/\s+/g, ' ').trim().slice(0, max);

/** Reads a vCard BDAY or ANNIVERSARY: 1990-03-04, 19900304, --0304, --03-04, 1990-03-04T00:00:00Z. Empty when unusable. */
export function parseVcardDate(raw: string): string {
  const value = raw.trim();
  let m = /^(\d{4})-?(\d{2})-?(\d{2})(?:T.*)?$/.exec(value);
  if (m) {
    const out = m[1] + '-' + m[2] + '-' + m[3];
    if (m[1] === '1604') return isValidDate('--' + m[2] + '-' + m[3]) ? '--' + m[2] + '-' + m[3] : ''; // Apple's "no year"
    return isValidDate(out) ? out : '';
  }
  m = /^--(\d{2})-?(\d{2})$/.exec(value);
  if (m) {
    const out = '--' + m[1] + '-' + m[2];
    return isValidDate(out) ? out : '';
  }
  return '';
}

function emptyCard(): RawCard {
  return { given: '', family: '', hasN: false, fn: '', org: '', kind: '', showAs: '', tels: [], emails: [], addresses: [], bday: '', anniversary: '', note: '', categories: [], labels: [] };
}

/** Reads every contact in a .vcf file. Lines outside BEGIN:VCARD / END:VCARD are ignored. */
export function parseVcf(text: string): RawCard[] {
  const cards: RawCard[] = [];
  let card: RawCard | null = null;
  let depth = 0;
  for (const line of unfold(text)) {
    if (!line.trim()) continue;
    const upper = line.trim().toUpperCase();
    if (upper === 'BEGIN:VCARD') {
      depth++;
      if (depth === 1) card = emptyCard();
      continue;
    }
    if (upper === 'END:VCARD') {
      depth = Math.max(0, depth - 1);
      if (depth === 0 && card) {
        cards.push(card);
        card = null;
        if (cards.length >= MAX_IMPORT_CARDS) break;
      }
      continue;
    }
    if (!card || depth !== 1) continue;
    const prop = parseLine(line);
    if (!prop) continue;
    const v = prop.value;
    switch (prop.name) {
      case 'N': {
        const parts = splitUnescaped(v, ';').map((p) => clean(unescapeValue(p), NAME_MAX));
        card.family = parts[0] ?? '';
        card.given = parts[1] ?? '';
        card.hasN = true;
        break;
      }
      case 'FN':
        card.fn = clean(unescapeValue(v), NAME_MAX * 2);
        break;
      case 'ORG':
        card.org = clean(unescapeValue(splitUnescaped(v, ';')[0] ?? ''), FIELD_MAX);
        break;
      case 'KIND':
      case 'X-ADDRESSBOOKSERVER-KIND':
        card.kind = v.trim().toLowerCase();
        break;
      case 'X-ABSHOWAS':
        card.showAs = v.trim().toUpperCase();
        break;
      case 'TEL': {
        const value = clean(unescapeValue(v).replace(/^tel:/i, ''), FIELD_MAX);
        if (/\d/.test(value)) card.tels.push({ label: contactLabel(typesOf(prop)), value });
        break;
      }
      case 'EMAIL': {
        const value = clean(unescapeValue(v).replace(/^mailto:/i, ''), FIELD_MAX);
        if (/^[^@\s]+@[^@\s]+$/.test(value)) card.emails.push({ label: contactLabel(typesOf(prop)), value });
        break;
      }
      case 'ADR': {
        const parts = splitUnescaped(v, ';').map((p) => clean(unescapeValue(p), FIELD_MAX));
        // PO box; extended; street; city; region; postal code; country
        const street = [parts[0], parts[1], parts[2]].filter(Boolean).join(' ');
        const cityLine = [parts[3], [parts[4], parts[5]].filter(Boolean).join(' ')].filter(Boolean).join(', ');
        const address = [street, cityLine, parts[6]].filter(Boolean).join(', ');
        if (address) card.addresses.push(address.slice(0, FIELD_MAX));
        break;
      }
      case 'BDAY':
        card.bday = parseVcardDate(v);
        break;
      case 'ANNIVERSARY':
      case 'X-ANNIVERSARY':
        card.anniversary = parseVcardDate(v);
        break;
      case 'NOTE':
        card.note = unescapeValue(v).trim().slice(0, NOTE_MAX);
        break;
      case 'CATEGORIES':
        card.categories.push(
          ...splitUnescaped(v, ',')
            .map((c) => clean(unescapeValue(c), NAME_MAX))
            .filter(Boolean)
        );
        break;
      case 'X-ABLABEL':
        card.labels.push(clean(unescapeValue(v), NAME_MAX));
        break;
    }
  }
  return cards;
}

// ---------- Rules ----------

/** Words in a name, note, category or label that mark a spam or junk entry. */
const SPAM_RE =
  /\b(spam|spammer|scam|scammer|scam likely|do not answer|don'?t answer|dont answer|do not call|don'?t pick up|telemarket(?:er|ing)?|robo ?call(?:er)?|junk|fraud|blocked|block(?:ed)? number|unknown|no caller id|potential spam|suspected spam|solicitor|solicitation|phishing|spoof(?:ed)?|ignore)\b/i;

/** Words in a name that mark a business or service rather than a person. */
const BUSINESS_RE =
  /\b(llc|l\.l\.c|inc|incorporated|corp|corporation|company|ltd|limited|plc|gmbh|clinic|dental|dentist|dds|orthodontics?|medical|pediatrics|auto|automotive|plumbing|plumber|electric(?:al)?|hvac|roofing|service|services|support|customer care|customer service|help ?desk|helpline|hotline|office|bank|credit union|insurance|pharmacy|hospital|urgent care|restaurant|pizza|cafe|delivery|store|shop|salon|spa|repair|cleaners|towing|realty|properties|pest|veterinary|vet clinic|school|academy|agency|associates|group|center|centre|department|dept|airlines?|taxi|hotel)\b/i;

const hasLetter = (s: string) => /\p{L}/u.test(s);

/** A plausible name part: has a letter, no @, not mostly digits. */
function isNamePart(s: string): boolean {
  if (!s || !hasLetter(s) || s.includes('@')) return false;
  const digits = (s.match(/\d/g) ?? []).length;
  return digits * 2 < s.length;
}

/** The first and last name of a card: from N, or from a two-or-more-word FN when N is missing or empty. */
export function cardName(card: RawCard): { first: string; last: string } {
  if (card.hasN && (card.given || card.family)) return { first: card.given, last: card.family };
  const words = card.fn.split(/\s+/).filter(Boolean);
  if (words.length < 2) return { first: words[0] ?? '', last: '' };
  return { first: words[0], last: words[words.length - 1] };
}

/** Why a card is skipped, or null when it can be offered. Checked in this order: spam, company, name, contact info. */
export function skipReason(card: RawCard): SkipReason | null {
  const { first, last } = cardName(card);
  const nameText = [card.fn, first, last].join(' ');
  const spamText = [nameText, card.note, ...card.categories, ...card.labels].join('\n');
  if (SPAM_RE.test(spamText)) return 'spam';

  const kind = card.kind;
  if (kind && kind !== 'individual') return 'company';
  if (card.showAs === 'COMPANY') return 'company';
  if (card.org && card.fn && card.fn.toLowerCase() === card.org.toLowerCase() && !(card.given && card.family)) return 'company';
  if (BUSINESS_RE.test(nameText)) return 'company';

  if (!isNamePart(first) || !isNamePart(last)) return 'name';
  if (card.tels.length === 0 && card.emails.length === 0 && card.addresses.length === 0) return 'contact';
  return null;
}

/**
 * The comparable core of a phone number: digits only, with a leading US/Canada country code 1 dropped
 * from 11-digit numbers, so +1 555 967 8444, (555) 967-8444 and 555-967-8444 all match.
 */
export function phoneKey(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
}

const labelRank = (label: ContactLabel) => (label === 'Other' ? 0 : 1);
/** Prefers a number written for people, like (555) 967-8444, over a raw +15559678444. */
const formatRank = (value: string) => (/[\s()-]/.test(value) ? 1 : 0);

/**
 * One entry per phone number. Repeats keep the more specific label (Mobile, Home or Work over Other)
 * and, when that ties, the nicer formatting. Order follows each number's first appearance.
 */
export function dedupePhones(phones: readonly ContactValue[]): ContactValue[] {
  const out: ContactValue[] = [];
  const at = new Map<string, number>();
  for (const p of phones) {
    const key = phoneKey(p.value) || p.value;
    const i = at.get(key);
    if (i === undefined) {
      at.set(key, out.length);
      out.push({ ...p });
      continue;
    }
    const cur = out[i];
    out[i] = {
      label: labelRank(p.label) > labelRank(cur.label) ? p.label : cur.label,
      value: formatRank(p.value) > formatRank(cur.value) ? p.value : cur.value,
    };
  }
  return out;
}

/** One entry per email address, ignoring case. Repeats keep the more specific label. */
export function dedupeEmails(emails: readonly ContactValue[]): ContactValue[] {
  const out: ContactValue[] = [];
  const at = new Map<string, number>();
  for (const e of emails) {
    const key = e.value.trim().toLowerCase();
    const i = at.get(key);
    if (i === undefined) {
      at.set(key, out.length);
      out.push({ ...e });
    } else if (labelRank(e.label) > labelRank(out[i].label)) {
      out[i] = { ...out[i], label: e.label };
    }
  }
  return out;
}

function nameKey(first: string, last: string): string {
  return (first + ' ' + last).toLowerCase().replace(/\s+/g, ' ').trim();
}

function toCandidate(card: RawCard, index: number, tagNames: readonly string[]): ImportCandidate {
  const { first, last } = cardName(card);
  const tags = tagNames.filter((t) => card.categories.some((c) => c.toLowerCase() === t.toLowerCase() || c.toLowerCase() === t.toLowerCase().replace(/s$/, '')));
  return {
    key: nameKey(first, last) + '#' + index,
    first: clean(first, NAME_MAX),
    last: clean(last, NAME_MAX),
    phones: dedupePhones(card.tels).slice(0, 10),
    emails: dedupeEmails(card.emails).slice(0, 10),
    address: card.addresses[0] ?? '',
    workplace: card.org,
    birthday: card.bday,
    anniversary: card.anniversary,
    tags: [...tags],
    note: card.note,
  };
}

export interface ImportPreview {
  ready: ImportCandidate[];
  skipped: Record<SkipReason, number>;
  /** Already in Stable (same first and last name), or repeated in the file. */
  duplicates: number;
}

/**
 * Applies the rules to a set of cards. A card whose first and last name match someone already in
 * Stable, or an earlier card in the same file, counts as a duplicate and isn't offered.
 */
export function previewImport(cards: readonly RawCard[], existing: readonly { first: string; last: string }[], tagNames: readonly string[] = DEFAULT_TAGS): ImportPreview {
  const skipped: Record<SkipReason, number> = { name: 0, contact: 0, company: 0, spam: 0 };
  const known = new Set(existing.map((p) => nameKey(p.first, p.last)));
  const ready: ImportCandidate[] = [];
  let duplicates = 0;
  cards.forEach((card, index) => {
    const reason = skipReason(card);
    if (reason) {
      skipped[reason]++;
      return;
    }
    const candidate = toCandidate(card, index, tagNames);
    const key = nameKey(candidate.first, candidate.last);
    if (known.has(key)) {
      duplicates++;
      return;
    }
    known.add(key);
    ready.push(candidate);
  });
  return { ready, skipped, duplicates };
}

export function skippedTotal(preview: ImportPreview): number {
  return preview.skipped.name + preview.skipped.contact + preview.skipped.company + preview.skipped.spam;
}

// ---------- Browser contact picker ----------

/** What the Contact Picker API returns for one contact (only the properties Stable asks for). */
export interface PickedContact {
  name?: string[];
  email?: string[];
  tel?: string[];
  address?: { addressLine?: string[]; city?: string; region?: string; postalCode?: string; country?: string }[];
}

/** Turns picked contacts into cards, so the same rules apply as for a file. */
export function pickedToCards(contacts: readonly PickedContact[]): RawCard[] {
  return contacts.slice(0, MAX_IMPORT_CARDS).map((c) => {
    const card = emptyCard();
    card.fn = clean(c.name?.[0] ?? '', NAME_MAX * 2);
    card.tels = (c.tel ?? []).map((t) => clean(String(t), FIELD_MAX)).filter((t) => /\d/.test(t)).map((value) => ({ label: 'Mobile' as const, value }));
    card.emails = (c.email ?? []).map((e) => clean(String(e), FIELD_MAX)).filter((e) => /^[^@\s]+@[^@\s]+$/.test(e)).map((value) => ({ label: 'Other' as const, value }));
    card.addresses = (c.address ?? [])
      .map((a) => [...(a.addressLine ?? []), [a.city, [a.region, a.postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', '), a.country ?? ''].filter(Boolean).join(', '))
      .map((a) => clean(a, FIELD_MAX))
      .filter(Boolean);
    return card;
  });
}
