/**
 * On-device text reading with Tesseract.js, loaded only on first use.
 *
 * Shared code does not depend on tesseract.js. The app passes `loadTesseract`
 * (`() => import('tesseract.js')`), so Vite splits Tesseract into its own lazy
 * chunk and resolves it from the app's `node_modules`. The worker, the
 * WebAssembly core, and the language model are copied into the app's
 * `public/ocr/` by `copyOcrAssets` (`@hp/shared/ocr-assets`) and served from
 * the app itself, never from a CDN. The app's CSP needs `'wasm-unsafe-eval'`
 * and a `worker-src` that allows `'self'` (the worker is loaded from the app, `workerBlobURL: false`), and no extra host.
 *
 * Browser only (canvas, `createImageBitmap`). Pure helpers are exported for tests.
 */

export interface OcrProgress {
  status: string;
  progress: number;
}

/** The slice of the tesseract.js module this loader uses. */
export interface TesseractModule {
  createWorker: (lang: string, oem: any, options: any) => Promise<TesseractWorker>;
  OEM: { LSTM_ONLY: unknown };
  /** Page segmentation modes, for `parameters`. */
  PSM: Record<string, string | number>;
}

export interface TesseractWorker {
  setParameters: (params: Record<string, string | number>) => Promise<unknown>;
  recognize: (image: HTMLCanvasElement) => Promise<{ data: { text?: string } }>;
}

export interface OcrReaderOptions {
  /** App name in lower case, such as `shed`. It names this app's model entry (`shed-ocr`). */
  app: string;
  /** `() => import('tesseract.js')`. Called once, on the first read. */
  loadTesseract: () => Promise<TesseractModule>;
  /** Turns `ocr/worker.min.js` and similar into an absolute URL on this site (the app's `absoluteAssetUrl`). */
  absoluteAssetUrl: (path: string) => string;
  /** Language model name. Default `eng`. It must match what `copyOcrAssets` copied. */
  lang?: string;
  /** Extra Tesseract settings, given the tesseract.js module so an app can use `PSM`. Default none. */
  parameters?: (tesseract: TesseractModule) => Record<string, string | number>;
  /** Plain-language progress text by Tesseract status. Unknown statuses show `Working`. */
  statusText?: Record<string, string>;
  /** Longest side of the photo given to the reader, in pixels. Default 2000. */
  maxImageSide?: number;
  /** Text shown while the photo is prepared. Default `Preparing photo`. */
  preparingText?: string;
  /** Replaces the default photo preparation (downscale, grayscale, contrast stretch). Mainly for tests. */
  prepareImage?: (photo: Blob, maxSide: number) => Promise<HTMLCanvasElement>;
}

export interface OcrReader {
  /** Prefix of this app's Tesseract model entry in IndexedDB ("keyval-store"), for Reset app data. */
  cachePath: string;
  /** Prepare the photo and read its text. Loads Tesseract on first use. */
  read: (photo: Blob, onProgress?: (p: OcrProgress) => void) => Promise<string>;
}

export const DEFAULT_OCR_STATUS_TEXT: Record<string, string> = {
  'loading tesseract core': 'Loading reader',
  'initializing tesseract': 'Starting reader',
  'loading language traineddata': 'Loading language model',
  'loaded language traineddata': 'Loading language model',
  'initializing api': 'Starting reader',
  'recognizing text': 'Reading text',
};

/** Per-app IndexedDB cache key prefix. Throws on a name that is not a plain lower-case app name. */
export function ocrCachePath(app: string): string {
  if (!/^[a-z][a-z0-9]*$/.test(app)) throw new Error(`OCR app name must be lower-case letters and digits: "${app}"`);
  return `${app}-ocr`;
}

/** Where Tesseract finds its worker, core, and language data, all under the app's own `ocr/` folder. */
export function ocrAssetPaths(absoluteAssetUrl: (path: string) => string) {
  return {
    workerPath: absoluteAssetUrl('ocr/worker.min.js'),
    corePath: absoluteAssetUrl('ocr/core/'),
    langPath: absoluteAssetUrl('ocr/lang'),
  };
}

export function ocrStatusText(status: string, table: Record<string, string> = DEFAULT_OCR_STATUS_TEXT): string {
  return table[status] ?? 'Working';
}

/** Size that fits `maxSide` on the longest side, never upscaling, at least 1 pixel each way. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Brightness range to stretch to full contrast: the value where the darkest
 * `tail` share of pixels ends, and where the brightest `tail` share starts.
 */
export function stretchRange(hist: ArrayLike<number>, total: number, tail = 0.02): { lo: number; hi: number } {
  let lo = 0;
  let hi = 255;
  for (let acc = 0, v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= total * tail) {
      lo = v;
      break;
    }
  }
  for (let acc = 0, v = 255; v >= 0; v--) {
    acc += hist[v];
    if (acc >= total * tail) {
      hi = v;
      break;
    }
  }
  return { lo, hi };
}

/**
 * Downscale, convert to grayscale, and stretch contrast. Printed text is dark on
 * light, so this helps on dim or tinted photos and keeps memory in check.
 */
async function prepareImage(file: Blob, maxSide: number): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const { width: w, height: h } = fitWithin(bitmap.width, bitmap.height, maxSide);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = g;
    hist[g]++;
  }
  const { lo, hi } = stretchRange(hist, w * h);
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((d[i] - lo) * 255) / range));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** One reader per app. Tesseract loads on the first `read`, and the worker is reused after that. */
export function createOcrReader(options: OcrReaderOptions): OcrReader {
  const cachePath = ocrCachePath(options.app);
  const lang = options.lang ?? 'eng';
  const statusTable = options.statusText ?? DEFAULT_OCR_STATUS_TEXT;
  const maxSide = options.maxImageSide ?? 2000;
  let workerPromise: Promise<TesseractWorker> | null = null;
  let progressListener: ((p: OcrProgress) => void) | null = null;

  const getWorker = (): Promise<TesseractWorker> => {
    if (!workerPromise) {
      workerPromise = (async () => {
        const tesseract = await options.loadTesseract();
        const worker = await tesseract.createWorker(lang, tesseract.OEM.LSTM_ONLY, {
          ...ocrAssetPaths(options.absoluteAssetUrl),
          // This app's own key in the origin-wide Tesseract IndexedDB cache, so Reset can find it.
          cachePath,
          workerBlobURL: false,
          logger: (m: { status: string; progress: number }) => {
            progressListener?.({ status: ocrStatusText(m.status, statusTable), progress: m.progress ?? 0 });
          },
        });
        const params = options.parameters?.(tesseract);
        if (params) await worker.setParameters(params);
        return worker;
      })();
      workerPromise.catch(() => {
        workerPromise = null;
      });
    }
    return workerPromise;
  };

  return {
    cachePath,
    async read(photo, onProgress) {
      progressListener = onProgress ?? null;
      try {
        onProgress?.({ status: options.preparingText ?? 'Preparing photo', progress: 0 });
        const canvas = await (options.prepareImage ?? prepareImage)(photo, maxSide);
        const worker = await getWorker();
        const { data } = await worker.recognize(canvas);
        return data.text ?? '';
      } finally {
        progressListener = null;
      }
    },
  };
}
