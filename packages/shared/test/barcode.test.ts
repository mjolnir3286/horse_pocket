import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { canReadBarcodes, readBarcode, readBarcodes } from '../src/web/barcode.ts';
import { BARCODE_CAMERA_TEXT, BARCODE_CAPTURE_PAD, BARCODE_FRAME_ASPECT, BARCODE_SCAN_HINTS, barcodeCameraProps } from '../src/ui/barcodePreset.ts';
import { checkScanConfig } from '../src/core/frameAnalysis.ts';

const g = globalThis as unknown as Record<string, unknown>;
const realDetector = g.BarcodeDetector;
const realBitmap = g.createImageBitmap;

afterEach(() => {
  if (realDetector === undefined) delete g.BarcodeDetector;
  else g.BarcodeDetector = realDetector;
  if (realBitmap === undefined) delete g.createImageBitmap;
  else g.createImageBitmap = realBitmap;
});

interface Calls {
  constructed: Array<string[] | undefined>;
  detected: unknown[];
  supportedCalls: number;
  closed: number;
}

/** Installs a fake BarcodeDetector (and createImageBitmap) that finds `found` in any image. */
function install(opts: { supported?: string[] | 'none' | 'throws'; found?: Array<{ rawValue?: string; format?: string }>; detectThrows?: boolean }): Calls {
  const calls: Calls = { constructed: [], detected: [], supportedCalls: 0, closed: 0 };
  class FakeDetector {
    constructor(o?: { formats: string[] }) {
      calls.constructed.push(o?.formats);
    }
    async detect(source: unknown) {
      calls.detected.push(source);
      if (opts.detectThrows) throw new Error('decode failed');
      return opts.found ?? [];
    }
    static getSupportedFormats?: () => Promise<string[]>;
  }
  if (opts.supported === 'none') delete FakeDetector.getSupportedFormats;
  else {
    FakeDetector.getSupportedFormats = async () => {
      calls.supportedCalls++;
      if (opts.supported === 'throws') throw new Error('nope');
      return Array.isArray(opts.supported) ? opts.supported : ['ean_13', 'upc_a', 'ean_8', 'upc_e', 'qr_code'];
    };
  }
  g.BarcodeDetector = FakeDetector;
  g.createImageBitmap = async () => ({
    close() {
      calls.closed++;
    },
  });
  return calls;
}

test('canReadBarcodes is false without a BarcodeDetector', async () => {
  delete g.BarcodeDetector;
  assert.equal(await canReadBarcodes(['ean_13']), false);
});

test('canReadBarcodes is true when at least one requested format is supported', async () => {
  install({ supported: ['ean_13', 'qr_code'] });
  assert.equal(await canReadBarcodes(['ean_13']), true);
  assert.equal(await canReadBarcodes(['upc_a', 'ean_13']), true);
  assert.equal(await canReadBarcodes(['upc_a', 'upc_e']), false);
  assert.equal(await canReadBarcodes([]), false);
});

test('canReadBarcodes tries every format when the detector cannot list its own, and is false when listing fails', async () => {
  install({ supported: 'none' });
  assert.equal(await canReadBarcodes(['ean_13']), true);
  install({ supported: 'throws' });
  assert.equal(await canReadBarcodes(['ean_13']), false);
});

test('a failed supported-formats listing is not cached, so a later call tries again', async () => {
  const calls = install({ found: [{ rawValue: '036000291452', format: 'upc_a' }] });
  const D = g.BarcodeDetector as { getSupportedFormats?: () => Promise<string[]> };
  const good = D.getSupportedFormats!;
  let thrown = 0;
  D.getSupportedFormats = async () => {
    if (thrown === 0) {
      thrown++;
      throw new Error('listing failed');
    }
    return good();
  };
  assert.equal(await canReadBarcodes(['upc_a']), false, 'the call that hits the failure');
  assert.equal(await canReadBarcodes(['upc_a']), true, 'the next call asks again and succeeds');
  assert.deepEqual(await readBarcode(new Blob(['p']), ['upc_a']), { rawValue: '036000291452', format: 'upc_a' });
  assert.equal(thrown, 1);
  assert.equal(calls.supportedCalls, 1, 'after success the listing is cached');
});

test('the supported list is asked once per detector, not once per call', async () => {
  const calls = install({});
  await canReadBarcodes(['ean_13']);
  await canReadBarcodes(['upc_a']);
  await readBarcode(new Blob(['x']), ['ean_13']);
  assert.equal(calls.supportedCalls, 1);
});

test('readBarcode returns the raw value and format of the first code, and closes the bitmap', async () => {
  const calls = install({ found: [{ rawValue: '9780306406157', format: 'ean_13' }, { rawValue: '036000291452', format: 'upc_a' }] });
  const photo = new Blob(['photo']);
  assert.deepEqual(await readBarcode(photo, ['ean_13', 'upc_a']), { rawValue: '9780306406157', format: 'ean_13' });
  assert.deepEqual(calls.constructed, [['ean_13', 'upc_a']]);
  assert.equal(calls.closed, 1);
  assert.ok(!(calls.detected[0] instanceof Blob), 'a Blob is decoded to a bitmap first');
});

test('readBarcodes returns every code in order and skips empty values', async () => {
  install({ found: [{ rawValue: '', format: 'ean_13' }, { rawValue: 'A', format: 'qr_code' }, { rawValue: 'B' }] });
  assert.deepEqual(await readBarcodes(new Blob(['p']), ['qr_code']), [
    { rawValue: 'A', format: 'qr_code' },
    { rawValue: 'B', format: '' },
  ]);
});

test('readBarcode is null when nothing is found', async () => {
  install({ found: [] });
  assert.equal(await readBarcode(new Blob(['p']), ['ean_13']), null);
});

test('readBarcode asks the detector only for formats the browser supports, without repeats', async () => {
  const calls = install({ supported: ['ean_13', 'upc_a'], found: [{ rawValue: '1', format: 'ean_13' }] });
  await readBarcode(new Blob(['p']), ['ean_13', 'upc_e', 'upc_a', 'ean_13']);
  assert.deepEqual(calls.constructed, [['ean_13', 'upc_a']]);
});

test('readBarcode is null, and never builds a detector, with no BarcodeDetector, no formats, or no supported format', async () => {
  delete g.BarcodeDetector;
  assert.equal(await readBarcode(new Blob(['p']), ['ean_13']), null);
  const calls = install({ supported: ['qr_code'], found: [{ rawValue: 'x', format: 'qr_code' }] });
  assert.equal(await readBarcode(new Blob(['p']), []), null);
  assert.equal(await readBarcode(new Blob(['p']), ['ean_13']), null);
  assert.equal(calls.constructed.length, 0);
});

test('an image source that is not a Blob goes to the detector as is', async () => {
  const calls = install({ found: [{ rawValue: '1', format: 'ean_13' }] });
  const bitmap = { close() {} } as unknown as ImageBitmap;
  assert.deepEqual(await readBarcode(bitmap, ['ean_13']), { rawValue: '1', format: 'ean_13' });
  assert.equal(calls.detected[0], bitmap);
  assert.equal(calls.closed, 0, 'the caller owns a bitmap it passed in');
});

test('a detector failure throws and still closes the bitmap', async () => {
  const calls = install({ detectThrows: true });
  await assert.rejects(readBarcode(new Blob(['p']), ['ean_13']), /decode failed/);
  assert.equal(calls.closed, 1);
});

test('the barcode preset passes the camera config check and has every hint', () => {
  const p = barcodeCameraProps();
  assert.equal(p.frameAspect, BARCODE_FRAME_ASPECT);
  assert.equal(p.capturePad, BARCODE_CAPTURE_PAD);
  assert.ok(BARCODE_FRAME_ASPECT > 1, 'wide frame');
  assert.deepEqual(Object.keys(p.hints).sort(), Object.keys(BARCODE_SCAN_HINTS).sort());
  assert.deepEqual(Object.keys(p.hints).sort(), ['blurry', 'bright', 'dark', 'glare', 'moving', 'no-label', 'ok', 'starting']);
  assert.ok(Object.values(p.hints).every((h) => h.length > 0));
  const thresholds = { ANALYSIS_WIDTH: 240, ANALYSIS_INTERVAL_MS: 250, MIN_BRIGHTNESS: 70, MAX_BRIGHTNESS: 205, GLARE_LEVEL: 250, MAX_GLARE_SHARE: 0.06, MIN_CONTRAST: 18, MIN_SHARPNESS: 0.15, MAX_MOTION: 8, STABLE_SAMPLES: 2, ANNOUNCE_INTERVAL_MS: 3000 };
  assert.deepEqual(checkScanConfig({ thresholds, frameAspect: p.frameAspect, capturePad: p.capturePad }), []);
});

test('preset overrides replace only what they name, including single camera problems', () => {
  const p = barcodeCameraProps({
    frameAspect: 2.2,
    hints: { glare: 'Tilt the book.' },
    text: { title: 'Scan ISBN', problems: { none: 'No camera. Type the number.' } },
  });
  assert.equal(p.frameAspect, 2.2);
  assert.equal(p.capturePad, BARCODE_CAPTURE_PAD);
  assert.equal(p.hints.glare, 'Tilt the book.');
  assert.equal(p.hints.dark, BARCODE_SCAN_HINTS.dark);
  assert.equal(p.text.title, 'Scan ISBN');
  assert.equal(p.text.problems.none, 'No camera. Type the number.');
  assert.equal(p.text.problems.denied, BARCODE_CAMERA_TEXT.problems.denied);
  assert.equal(p.text.torchLabel, BARCODE_CAMERA_TEXT.torchLabel);
  assert.equal(BARCODE_SCAN_HINTS.glare, 'Glare on the barcode. Tilt the package a little.', 'the defaults are not mutated');
});
