// Copy Tesseract.js worker, WebAssembly cores, and the English model into
// public/ocr/ so the app serves them itself (no CDN). public/ocr/ is gitignored
// and rebuilt on every `npm run dev` / `npm run build`. The copy logic is shared.
import { fileURLToPath } from 'node:url';
import { copyOcrAssets } from '@hp/shared/ocr-assets';

copyOcrAssets({ appRoot: fileURLToPath(new URL('..', import.meta.url)) });
