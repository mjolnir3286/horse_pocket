/**
 * On-device label reading with Tesseract.js, through the shared reader
 * (@hp/shared createOcrReader). Tesseract, its WebAssembly core, and the English
 * model are copied into public/ocr/ at build time (scripts/copy-ocr-assets.mjs)
 * and served from this site, so scanning never calls a third-party server.
 * Loaded only on first scan.
 */
import { absoluteAssetUrl, createOcrReader, type OcrProgress } from '@hp/shared';

export type { OcrProgress };

const STATUS_TEXT: Record<string, string> = {
  'loading tesseract core': 'Loading reader',
  'initializing tesseract': 'Starting reader',
  'loading language traineddata': 'Loading English model',
  'loaded language traineddata': 'Loading English model',
  'initializing api': 'Starting reader',
  'recognizing text': 'Reading label',
};

const reader = createOcrReader({
  app: 'shed',
  loadTesseract: () => import('tesseract.js'),
  absoluteAssetUrl: (path) => absoluteAssetUrl(import.meta.env.BASE_URL, path),
  statusText: STATUS_TEXT,
  parameters: ({ PSM }) => ({
    tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
    preserve_interword_spaces: '1',
  }),
});

/** Prefix of Shed's Tesseract model entry in IndexedDB ("keyval-store"). */
export const OCR_IDB_CACHE_PATH = reader.cachePath;

export const readLabelText = reader.read;
