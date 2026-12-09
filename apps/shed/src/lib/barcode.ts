/**
 * Reads a product barcode from a photo on the device with the browser's BarcodeDetector (Chrome
 * and Edge on Android, ChromeOS, and macOS). Where it isn't available, the barcode can be typed.
 * The photo comes from the shared camera; nothing is uploaded.
 */
import { cleanUpc, expandUpcE } from './foodSearch.ts';

const FORMATS = ['ean_13', 'upc_a', 'ean_8', 'upc_e'] as const;

interface DetectedBarcode {
  rawValue: string;
  format: string;
}
interface Detector {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}
interface DetectorClass {
  new (options?: { formats: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
}

const detectorClass = (): DetectorClass | null =>
  (globalThis as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector ?? null;

let supported: Promise<boolean> | null = null;

/** True when this browser can read product barcodes from a photo. */
export function canReadBarcodes(): Promise<boolean> {
  supported ??= (async () => {
    const D = detectorClass();
    if (!D) return false;
    try {
      const formats = (await D.getSupportedFormats?.()) ?? [...FORMATS];
      return FORMATS.some((f) => formats.includes(f));
    } catch {
      return false;
    }
  })();
  return supported;
}

/** The barcode in the photo, as digits the relay accepts, or null when none could be read. */
export async function readBarcode(photo: Blob): Promise<string | null> {
  const D = detectorClass();
  if (!D) return null;
  const bitmap = await createImageBitmap(photo);
  try {
    const found = await new D({ formats: [...FORMATS] }).detect(bitmap);
    for (const b of found) {
      const code = b.format === 'upc_e' ? expandUpcE(b.rawValue) : cleanUpc(b.rawValue);
      if (code) return code;
    }
    return null;
  } finally {
    bitmap.close();
  }
}
