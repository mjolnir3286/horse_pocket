/**
 * Reading a book's barcode from a photo (#104). The reader is the shared one (`readBarcodes` in @hp/shared, which
 * uses the browser's BarcodeDetector); Loft only keeps the EAN-13 reads and decides what they mean (isbnScan.ts).
 */
import { canReadBarcodes, readBarcodes } from '@hp/shared';
import { ISBN_BARCODE_FORMATS, classifyRead, type ReadOutcome } from './isbnScan.ts';

/** True when this browser can read EAN-13 barcodes from a photo. */
export const canReadIsbnBarcodes = (): Promise<boolean> => canReadBarcodes(ISBN_BARCODE_FORMATS);

/** Reads one photo. Throws when the reader fails, so the card can say so. */
export async function readIsbnBarcode(photo: Blob): Promise<ReadOutcome> {
  return classifyRead(await readBarcodes(photo, ISBN_BARCODE_FORMATS));
}
