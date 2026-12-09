/**
 * ISBN barcode scanning for the add card (#104). Pure TypeScript, so `node --test` can run it.
 *
 * Reading a photo is the shared reader's job (`readBarcodes` in @hp/shared, see barcode.ts). This file only
 * decides what a read means: which codes count as an ISBN, what to tell the person when none does, and which
 * way in to offer when the browser can't scan.
 *
 * A book's ISBN barcode is an EAN-13 that starts 978 or 979 (Bookland). Anything else, such as a price add-on,
 * a store's own label, or a UPC from a magazine, is not accepted. The ISBN-13 check digit is the same one
 * `isValidIsbn13` checks for typed entries.
 */
import { compactIsbn, isValidIsbn13 } from './isbn.ts';

/** The only barcode format asked for: ISBN-13 is printed as EAN-13. */
export const ISBN_BARCODE_FORMATS = ['ean_13'] as const;

/** What the shared reader returns for one barcode. */
export interface BarcodeRead {
  rawValue: string;
  format: string;
}

/**
 * The ISBN-13 in one barcode read, or null. Needs the EAN-13 format, 13 digits starting 978 or 979, and a good
 * check digit. Spaces and hyphens are ignored in case a reader returns them; a letter or a different length is not accepted.
 */
export function isbnFromBarcode(read: BarcodeRead): string | null {
  if (read.format !== 'ean_13') return null;
  const s = compactIsbn(read.rawValue);
  return isValidIsbn13(s) ? s : null;
}

/** What a photo's reads amount to. */
export type ReadOutcome =
  /** The first ISBN-13 found. */
  | { kind: 'isbn'; isbn: string }
  /** An EAN-13 was read but it isn't a book (wrong prefix or check digit). */
  | { kind: 'not-a-book' }
  /** No barcode was read. */
  | { kind: 'nothing' };

/** Picks the first ISBN among everything read from one photo. */
export function classifyRead(reads: readonly BarcodeRead[]): ReadOutcome {
  for (const r of reads) {
    const isbn = isbnFromBarcode(r);
    if (isbn) return { kind: 'isbn', isbn };
  }
  return reads.some((r) => r.format === 'ean_13') ? { kind: 'not-a-book' } : { kind: 'nothing' };
}

/** The plain sentence for a read that gave no ISBN. */
export function readFailureText(outcome: Exclude<ReadOutcome, { kind: 'isbn' }>): string {
  return outcome.kind === 'not-a-book'
    ? 'That barcode isn’t a book’s ISBN. An ISBN barcode starts with 978 or 979. Try the one on the back cover, or type the ISBN.'
    : 'Couldn’t read a barcode. Fill the frame with the one on the back cover, or type the ISBN.';
}

/**
 * How the card offers a scan:
 * - `camera`: the live camera (the shared scanner).
 * - `photo`: no live camera API (or it was refused), so the phone's camera app or a chosen photo is read instead.
 * - `typed`: the browser can't read barcodes at all (no `BarcodeDetector`), so no scan button is shown and the ISBN is typed.
 */
export type ScanMode = 'camera' | 'photo' | 'typed';

export function scanMode(input: { canReadBarcodes: boolean; liveCamera: boolean }): ScanMode {
  if (!input.canReadBarcodes) return 'typed';
  return input.liveCamera ? 'camera' : 'photo';
}

/** After the live camera reports a problem, only a missing or refused camera switches to the camera app for good. */
export function liveCameraLost(problem: 'denied' | 'none' | 'busy' | 'other'): boolean {
  return problem === 'denied' || problem === 'none';
}

/** What the card shows after an ISBN taken from a scan has been looked up. */
export type ScanStep = 'confirm' | 'no-match' | 'lookup-failed';

export function scanStep(result: { status: 'match' | 'none' | 'error' }): ScanStep {
  return result.status === 'match' ? 'confirm' : result.status === 'none' ? 'no-match' : 'lookup-failed';
}

/** The picker's two choices. To Read adds the book to the Readlist; Read adds it already finished. */
export type ShelfChoice = 'to-read' | 'read';

export const finishedFor = (choice: ShelfChoice): boolean => choice === 'read';

/** The three fields of the add form. */
export interface FormFields {
  title: string;
  author: string;
  year: string;
}

/** What a lookup found, in the form's shape. */
export interface LookupDetails {
  title: string;
  /** Already joined, as the form shows it. */
  author: string;
  year: string;
}

/**
 * The form after a lookup's details are offered: only fields that are still empty are filled, so nothing the
 * person typed is overwritten. Used when leaving the scanned confirm card with "Not this book".
 */
export function fillEmptyFields(current: FormFields, details: LookupDetails): FormFields {
  return {
    title: current.title.trim() ? current.title : details.title,
    author: current.author.trim() ? current.author : details.author,
    year: current.year.trim() ? current.year : details.year,
  };
}
