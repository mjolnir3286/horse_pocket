/**
 * Product barcodes for food lookup (#40). Reading a photo is done by the shared reader
 * (`readBarcodes` in @hp/shared, which uses the browser's BarcodeDetector). Shed only turns what
 * it finds into digits the relay accepts (cleanUpc, expandUpcE in foodSearch.ts).
 */
import { canReadBarcodes, readBarcodes } from '@hp/shared';
import { cleanUpc, expandUpcE } from './foodSearch.ts';

/** Product barcode formats USDA branded foods use: EAN-13, UPC-A, EAN-8, and UPC-E. */
export const PRODUCT_BARCODE_FORMATS = ['ean_13', 'upc_a', 'ean_8', 'upc_e'] as const;

/** True when this browser can read product barcodes from a photo. */
export const canReadProductBarcodes = (): Promise<boolean> => canReadBarcodes(PRODUCT_BARCODE_FORMATS);

/** The first product barcode in the photo, as 8-14 digits the relay accepts, or null when none could be read. */
export async function readProductBarcode(photo: Blob): Promise<string | null> {
  const found = await readBarcodes(photo, PRODUCT_BARCODE_FORMATS);
  for (const b of found) {
    const code = b.format === 'upc_e' ? expandUpcE(b.rawValue) : cleanUpc(b.rawValue);
    if (code) return code;
  }
  return null;
}
