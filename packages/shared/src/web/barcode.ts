/**
 * Generic barcode reading from a still photo, with the browser's `BarcodeDetector` (Chrome and Edge
 * on Android, ChromeOS, and macOS; not Safari or Firefox). Everything runs on the device; nothing is
 * uploaded. This module only reads: it knows nothing about UPC, ISBN, or any other check, so the app
 * decides which formats to ask for and what to do with the raw value.
 */

/** One code found in a photo. `format` is the detector's name for it, for example `ean_13` or `upc_a`. */
export interface DetectedBarcode {
  rawValue: string;
  format: string;
}

interface Detector {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string; format?: string }>>;
}
interface DetectorClass {
  new (options?: { formats: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
}

const detectorClass = (): DetectorClass | null =>
  (globalThis as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector ?? null;

/** What each detector class reports as supported. Keyed by class so a different detector never reuses an answer. */
const supportedByClass = new WeakMap<DetectorClass, Promise<string[] | null>>();

/**
 * The detector's supported formats, or null when it has no `getSupportedFormats` (then every requested format is tried).
 * Only a successful answer is cached. A failed listing is not, so a later call asks again, and it rejects for this call.
 */
async function supportedFormats(D: DetectorClass): Promise<string[] | null> {
  const known = supportedByClass.get(D);
  if (known) return known;
  if (typeof D.getSupportedFormats !== 'function') {
    const none = Promise.resolve(null);
    supportedByClass.set(D, none);
    return none;
  }
  const listing = Promise.resolve().then(() => D.getSupportedFormats!());
  supportedByClass.set(D, listing);
  try {
    return await listing;
  } catch (err) {
    if (supportedByClass.get(D) === listing) supportedByClass.delete(D);
    throw err;
  }
}

/** The requested formats this browser can read, without repeats. Empty when there is no detector. */
async function usableFormats(formats: readonly string[]): Promise<string[]> {
  const D = detectorClass();
  if (!D) return [];
  const requested = [...new Set(formats)];
  let supported: string[] | null;
  try {
    supported = await supportedFormats(D);
  } catch {
    return [];
  }
  return supported ? requested.filter((f) => supported.includes(f)) : requested;
}

/**
 * True when this browser has a `BarcodeDetector` that can read at least one of the formats
 * (`ean_13`, `upc_a`, `qr_code`, ...). Formats it can't read are left out when reading, so a
 * browser that lacks one of several still counts.
 */
export async function canReadBarcodes(formats: readonly string[]): Promise<boolean> {
  return (await usableFormats(formats)).length > 0;
}

/**
 * Every code the detector finds in the photo, in the detector's order. Empty when none is found, when
 * `formats` is empty, or when the browser can't read any of them. `photo` is what the shared
 * `CameraScanner` gives `onCapture` (a Blob), or anything `createImageBitmap` accepts.
 * A photo that can't be decoded throws, so the caller can tell that from "no barcode".
 */
export async function readBarcodes(photo: ImageBitmapSource, formats: readonly string[]): Promise<DetectedBarcode[]> {
  const use = await usableFormats(formats);
  const D = detectorClass();
  if (!D || use.length === 0) return [];
  const bitmap = typeof Blob !== 'undefined' && photo instanceof Blob ? await createImageBitmap(photo) : null;
  try {
    const found = await new D({ formats: use }).detect(bitmap ?? photo);
    const codes: DetectedBarcode[] = [];
    for (const b of found) {
      if (typeof b.rawValue === 'string' && b.rawValue !== '') codes.push({ rawValue: b.rawValue, format: String(b.format ?? '') });
    }
    return codes;
  } finally {
    bitmap?.close();
  }
}

/** The first code in the photo (raw value and format), or null when none was found. See `readBarcodes`. */
export async function readBarcode(photo: ImageBitmapSource, formats: readonly string[]): Promise<DetectedBarcode | null> {
  return (await readBarcodes(photo, formats))[0] ?? null;
}
